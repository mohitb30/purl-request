import { knit, BODY } from "/sweater.mjs";
import { MOTIFS, YARNS } from "/motifs.mjs";
import { paint, animate, holeAt, W, H } from "/view.js";

const $ = (s) => document.querySelector(s), el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const canvas = $("#portrait"), g = canvas.getContext("2d"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches; let show = null, last = 0;

/** A motif in its own yarns, for the list beside the portrait. */
function swatch(b) { const m = MOTIFS[b.motif], c = el("canvas", { width: (m.w + 4) * 6, height: 15 * 6 }), q = c.getContext("2d"); q.fillStyle = YARNS[b.ground]; q.fillRect(0, 0, c.width, c.height); m.rows.forEach((r, y) => [...r].forEach((v, x) => { if (v !== ".") { q.fillStyle = YARNS[b.yarns["abc".indexOf(v)]]; q.fillRect((x + 2) * 6, (y + 2) * 6, 6, 6); } })); c.setAttribute("aria-hidden", "true"); return c; }
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`, since = (h) => h.what === "failing checks" ? (h.days ? `red for ${plural(h.days, "day")}` : "red since today") : `untouched for ${plural(h.days, "day")}`;
const link = (href, text) => el("a", { href, textContent: text, target: "_blank", rel: "noopener" });

function hang(s) {
  const w = s.sweater, d = w.design, k = knit(d, { holes: w.holes, darns: w.darns, quiet: w.quiet }); show = { s, d, k, still: paint(k, d, s.user + w.at) };
  $("#page-no").textContent = s.number; $("#item").textContent = `${s.user.slice(0, 3).toUpperCase()}-${String(new Date(w.at).getMonth() + 1).padStart(2, "0")}${String(new Date(w.at).getDate()).padStart(2, "0")}-${s.number}`;
  Object.assign($("#who"), { href: `https://github.com/${s.user}`, textContent: s.user }); $("#name").textContent = d.name; $("#blurb").textContent = d.blurb; $("#ugly").hidden = false; $("#score").textContent = w.score;
  $("#parts").replaceChildren(...w.parts.map((p) => { const m = el("i"); m.style.width = `${(p.got / p.of) * 100}%`; return el("li", {}, el("span", { textContent: p.name }), el("b", {}, m)); }));
  $("#bands").replaceChildren(...d.bands.map((b) => el("li", {}, swatch(b), el("div", {}, el("p", { textContent: b.story }), b.repo ? link(`https://github.com/${b.repo}`, b.repo) : ""))));
  const n = k.holes.length; $("#loose-title").textContent = n ? `Moth holes (${n})` : "Moth holes";
  $("#loose").replaceChildren(...[
    n ? el("ul", {}, ...k.holes.map((h) => el("li", {}, link(h.url, h.title), el("span", { textContent: `${h.what} on ${h.repo}, ${since(h)}` })))) : el("p", { textContent: "None. No stale pull requests, no forgotten issues, no failing checks. The moths left a complaint." }),
    ...k.darns.map((h) => el("p", { className: "darn", textContent: `Darned: ${h.title}` })), k.undone ? el("p", { className: "undone", textContent: `The hem has come undone by ${k.undone} row${k.undone > 1 ? "s" : ""}: no pushes for ${w.quiet} days. Pushing something knits it back.` }) : ""].filter(Boolean));
  $("#chart").href = `/chart?user=${encodeURIComponent(s.user)}`; canvas.setAttribute("aria-label", `${d.name}: an ugly sweater with bands of ${d.bands.map((b) => b.motif).join(", ")}, ${n} moth hole${n === 1 ? "" : "s"}.`); draw(0);
}
function draw(t) { if (!show) return; g.setTransform(2, 0, 0, 2, 0, 0); g.drawImage(show.still, 0, 0, W, H); animate(g, show.k, show.d, t, calm); }
if (!calm) requestAnimationFrame(function tick(t) { if (t - last > 40 && !document.hidden) { last = t; draw(t); } requestAnimationFrame(tick); });

const tag = $("#tag"), find = (e) => { const r = canvas.getBoundingClientRect(); return show && holeAt(show.k, ((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H); };
canvas.addEventListener("mousemove", (e) => { const h = find(e); canvas.style.cursor = h ? "pointer" : ""; tag.hidden = !h; if (h) { tag.textContent = h.darned ? `Darned: ${h.title}` : `${h.title}, ${since(h)}. Fix it and I'll darn it.`; const r = canvas.getBoundingClientRect(); tag.style.left = `${Math.min(e.clientX - r.left, r.width - 230)}px`; tag.style.top = `${e.clientY - r.top + 18}px`; } });
canvas.addEventListener("mouseleave", () => { tag.hidden = true; }); canvas.addEventListener("click", (e) => { const h = find(e); if (h) window.open(h.url, "_blank", "noopener"); });
$("#save").addEventListener("click", () => { if (!show) return; const c = el("canvas", { width: 1720, height: 1740 }), q = c.getContext("2d"); q.scale(2, 2); q.drawImage(show.still, 0, 0, W, H); animate(q, show.k, show.d, 0, true); q.fillStyle = "#fff8e6"; q.fillRect(0, H, W, 70); q.fillStyle = "#b3123f"; q.font = "26px Caprasimo"; q.fillText(show.d.name, 22, H + 44); q.fillStyle = "#14213d"; q.font = "600 15px Cabin"; q.textAlign = "right"; q.fillText(`Purl Request · ${show.s.user} · ${show.s.sweater.score}/100 ugly`, W - 22, H + 42); el("a", { href: c.toDataURL("image/png"), download: `purl-request-${show.s.user}.png` }).click(); });

function order(user) {
  const log = $("#log"), note = $("#order-note"), go = $("#order button"); note.textContent = ""; log.replaceChildren(); go.disabled = true; go.textContent = "Knitting…";
  const line = (kind, text) => { log.append(el("li", { className: kind, textContent: text })); log.scrollTop = log.scrollHeight; }, es = new EventSource(`/api/knit?user=${encodeURIComponent(user)}`), end = () => { es.close(); go.disabled = false; go.textContent = "Knit me one"; };
  es.addEventListener("step", (e) => { const { kind, text } = JSON.parse(e.data); line(kind, text); });
  es.addEventListener("done", (e) => { end(); const s = JSON.parse(e.data); hang(s); history.replaceState(null, "", `?user=${s.user}`); $(".portrait").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }); });
  es.addEventListener("fail", (e) => { end(); note.textContent = JSON.parse(e.data).error; line("oops", "Order cancelled."); }); es.onerror = () => { if (go.disabled) { end(); note.textContent = "The shop lost the line. Please try again."; } };
}
$("#order").addEventListener("submit", (e) => { e.preventDefault(); const u = $("#user").value.trim().replace(/^@|^https?:\/\/github\.com\//, "").replace(/\/.*$/, ""); if (u) order(u); });

const shop = await (await fetch("/api/shop")).json(), want = new URLSearchParams(location.search).get("user") || shop.owner, r = await fetch(`/api/sweater?user=${encodeURIComponent(want)}`);
await document.fonts.ready; if (r.ok) hang(await r.json()); else { $("#user").value = want; order(want); }
