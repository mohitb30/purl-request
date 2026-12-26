// Purl Request on a Sprite. Plain Node, no packages. State lives in ./data on the Sprite's own disk.
import { createServer } from "node:http";
import { readFile, writeFile, mkdir, rename, readdir } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { GitHub, validUser } from "./github.mjs";
import { chat } from "./models.mjs";
import { design } from "./agent.mjs";
import { watch } from "./connectors.mjs";
// /api/update pulls the newest version of this repository and nothing else, at most once a minute. The Sprite then restarts the service.

const HERE = fileURLToPath(new URL(".", import.meta.url)), DATA = process.env.DATA || join(HERE, "data"), OWNER = process.env.OWNER || "mohitb30";
const MODEL = process.env.MODEL || "gemini-3.5-flash-lite";
let github = new GitHub(process.env.GITHUB_BASE || "https://api.github.com"), model = process.env.MODEL_BASE ? chat(process.env.MODEL_BASE, MODEL) : null;
const wires = { github: watch("api.github.com", (base) => { github = new GitHub(base); }), model: watch("generativelanguage.googleapis.com", (base) => { model = chat(base, MODEL); }) };
if (process.env.GITHUB_BASE) wires.github.state = "connected"; if (process.env.MODEL_BASE) wires.model.state = "connected";
const wire = () => Promise.all([wires.github.check(), wires.model.check()]);
const HOUR = 36e5, FRESH = Number(process.env.FRESH_HOURS || 1) * HOUR, DAILY = Number(process.env.DAILY_KNITS || 150);
const file = (u) => join(DATA, `${u.toLowerCase()}.json`), load = async (u) => { try { return JSON.parse(await readFile(file(u), "utf8")); } catch { return null; } };
const save = async (u, s) => { await mkdir(DATA, { recursive: true }); await writeFile(file(u) + ".tmp", JSON.stringify(s)); await rename(file(u) + ".tmp", file(u)); };
const busy = new Map(); let day = "", knits = 0, updated = 0;

/** What a visitor may see: the newest sweater and the names of the older ones. */
const view = (s) => ({ user: s.user, name: s.name, knitted: s.knitted, number: s.wardrobe.length, sweater: s.wardrobe.at(-1), older: s.wardrobe.slice(0, -1).slice(-6).map((w) => ({ name: w.design.name, score: w.score, at: w.at })) });

async function knitFor(user, say) {
  const before = await load(user);
  if (before && Date.now() - before.knitted < FRESH && (!model || before.wardrobe.at(-1).by === "agent")) { say("rest", "Still warm from the needles. Come back later for a new one."); return view(before); }
  const today = new Date().toISOString().slice(0, 10); if (today !== day) { day = today; knits = 0; }
  if (++knits > DAILY) throw Object.assign(new Error("The knitter's hands hurt. More sweaters tomorrow."), { code: 429 });
  say("start", `Casting on for ${user}`); await wire();
  const [activity, loose] = await Promise.all([github.activity(user), github.looseEnds(user)]), s = before || { user: activity.user, wardrobe: [], ends: [], darned: [] };
  // an end that was loose last time and is not any more has been mended: it gets a patch, and keeps it for a month
  const open = new Set(loose.ends.map((e) => e.id)); if (loose.complete) for (const e of s.ends) if (!open.has(e.id) && !s.darned.some((d) => d.id === e.id)) { s.darned.push({ ...e, at: Date.now() }); say("darn", `Darned the hole for "${e.title}". Well done.`); }
  s.darned = s.darned.filter((d) => Date.now() - d.at < 30 * 24 * HOUR && !open.has(d.id));
  const r = await design({ activity, ends: loose.ends, wardrobe: s.wardrobe.slice(-4).map((w) => ({ name: w.design.name, motifs: w.design.bands.map((b) => b.motif) })), model, say });
  const links = new Map(activity.stories.map((x) => [x.id, x.repo])); r.design.bands.forEach((b) => { b.repo = links.get(b.story_id); });
  s.user = activity.user; s.name = activity.name; s.ends = loose.ends; s.knitted = Date.now(); s.wardrobe = [...s.wardrobe, { at: s.knitted, ...r, holes: loose.ends, darns: s.darned, quiet: activity.quiet_days }].slice(-30);
  await save(user, s); return view(s);
}
/** One knitting job per customer at a time; a second visitor listens in on the first. */
function job(user, say) {
  const k = user.toLowerCase(); let j = busy.get(k);
  if (!j) { j = { said: [], ears: new Set() }; const tell = (kind, text) => { j.said.push([kind, text]); for (const e of j.ears) e(kind, text); }; j.done = knitFor(user, tell).finally(() => busy.delete(k)); j.done.catch(() => {}); busy.set(k, j); }
  for (const x of j.said) say(...x); j.ears.add(say); return j.done.finally(() => j.ears.delete(say));
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg" };
const send = (res, code, body, type = "application/json; charset=utf-8") => { res.writeHead(code, { "content-type": type, "x-content-type-options": "nosniff", "cache-control": "no-cache", "content-security-policy": "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'" }); res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
const SHARED = new Set(["/sweater.mjs", "/motifs.mjs"]);

export const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://x"), user = url.searchParams.get("user") || OWNER;
  try {
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { error: "Only GET." });
    if (url.pathname.startsWith("/api/") && !validUser(user)) return send(res, 400, { error: "That is not a GitHub username." });
    if (url.pathname === "/api/shop") { wire(); const n = (await readdir(DATA).catch(() => [])).filter((f) => f.endsWith(".json")).length; return send(res, 200, { owner: OWNER, customers: n, agent: !!model, connectors: { github: wires.github.state, model: wires.model.state } }); }
    if (url.pathname === "/api/sweater") { const s = await load(user); return s ? send(res, 200, view(s)) : send(res, 404, { error: "Nothing knitted yet." }); }
    if (url.pathname === "/api/knit") {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", "x-accel-buffering": "no" }); const put = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      try { put("done", await job(user, (kind, text) => put("step", { kind, text }))); } catch (e) { put("fail", { error: e.code ? e.message : "The needles jammed. Please try again." }); if (!e.code) console.error(e); }
      return res.end();
    }
    if (url.pathname === "/api/nightly") { job(OWNER, () => {}).catch((e) => console.error(e.message)); return send(res, 202, { ok: true }); }
    if (url.pathname === "/api/update") { if (Date.now() - updated < 6e4) return send(res, 429, { error: "Just did." }); updated = Date.now(); execFile("git", ["-C", HERE, "pull", "--ff-only"], { timeout: 3e4 }, (err, out) => { const news = !err && !/up to date/i.test(out); send(res, err ? 500 : 200, { news }); if (news) setTimeout(() => process.exit(0), 1500); }); return; }
    const p = url.pathname === "/" ? "/index.html" : url.pathname === "/chart" ? "/chart.html" : normalize(url.pathname); if (p.includes("..")) return send(res, 404, { error: "No." });
    return send(res, 200, await readFile(SHARED.has(p) ? join(HERE, p) : join(HERE, "public", p)), TYPES[extname(p)] || "application/octet-stream");
  } catch (e) { return send(res, e.code === "ENOENT" ? 404 : 500, { error: e.code === "ENOENT" ? "Not here." : "Something came unstuck." }); }
});
if (process.argv[1] === fileURLToPath(import.meta.url)) server.listen(Number(process.env.PORT || 8080), "0.0.0.0", () => { console.log("Purl Request is open", { owner: OWNER }); wire().then(() => console.log("Connectors", { github: wires.github.state, model: wires.model.state })); });
