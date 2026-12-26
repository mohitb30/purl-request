// The knitter's arithmetic: a design goes in, a grid of stitches comes out. No drawing and no network here,
// so the page, the printable chart and the tests all work from the same stitches.
import { MOTIFS, YARNS } from "./motifs.mjs";

export const BODY = { w: 60, h: 84, neck: 5, hem: 8, band: 14, bands: 5 };
export const SLEEVE = { w: 16, h: 66, cuff: 7 };
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const rng = (seed) => { let a = hash(seed); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** Checks a design and says in words what is wrong, so a model can put it right. */
export function problems(d) {
  const out = [], yarn = (y, where) => { if (!YARNS[y]) out.push(`${where}: there is no yarn called "${y}"`); };
  if (!d || typeof d !== "object") return ["the design must be an object"];
  if (!d.name || String(d.name).length > 40) out.push("name: give it a name of at most 40 characters");
  if (!Array.isArray(d.bands) || d.bands.length !== BODY.bands) return [...out, `bands: exactly ${BODY.bands} are needed, top to bottom`];
  d.bands.forEach((b, i) => {
    if (!MOTIFS[b.motif]) out.push(`band ${i + 1}: there is no motif called "${b.motif}"`);
    yarn(b.ground, `band ${i + 1} ground`);
    if (!Array.isArray(b.yarns) || b.yarns.length !== 3) out.push(`band ${i + 1}: yarns must be three names`); else b.yarns.forEach((y) => yarn(y, `band ${i + 1}`));
    if (b.ground && b.yarns?.[0] === b.ground) out.push(`band ${i + 1}: the first yarn is the same as the ground, so nobody would see the ${b.motif}`);
    if (!b.story) out.push(`band ${i + 1}: story is missing`);
  });
  yarn(d.ribbing, "ribbing"); yarn(d.sleeves?.a, "sleeves a"); yarn(d.sleeves?.b, "sleeves b");
  if (!["stripes", "zigzag", "snow", "checks"].includes(d.sleeves?.pattern)) out.push("sleeves pattern: stripes, zigzag, snow or checks");
  return out;
}

const rgb = (y) => { const n = parseInt(YARNS[y].slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const far = (a, b) => { const [p, q] = [rgb(a), rgb(b)]; return Math.hypot(...p.map((v, i) => v - q[i])) / 441; };
const loud = (y) => { const c = rgb(y); return (Math.max(...c) - Math.min(...c)) / 255; };

/** How ugly it is, out of 100, and what is holding it back. This is counting, not opinion: the model has to earn it. */
export function ugliness(d) {
  const used = new Set([d.ribbing, d.sleeves.a, d.sleeves.b, ...d.bands.flatMap((b) => [b.ground, ...b.yarns])]), motifs = new Set(d.bands.map((b) => b.motif)), trims = new Set(d.trims || []);
  const clashOf = (g) => { let c = 0; for (let i = 1; i < g.length; i++) { const [p, q] = [g[i - 1], g[i]]; c += p === q ? 0 : 0.35 + 0.65 * ((loud(p) + loud(q)) / 2) * Math.min(1, far(p, q) * 1.6); } return c / (g.length - 1); };
  const grounds = d.bands.map((b) => b.ground), clash = clashOf(grounds);
  // the one change of ground that would hurt the eyes most
  let swap = null; grounds.forEach((g, i) => { for (const y of Object.keys(YARNS)) if (y !== g && y !== d.sleeves.a) { const c = clashOf(grounds.with(i, y)); if (!swap || c > swap.c) swap = { c, i, y }; } });
  const missing = ["lights", "pompoms", "bells", "tinsel"].filter((t) => !trims.has(t)), twice = grounds.indexOf(d.sleeves.a);
  const parts = [
    ["colour clash", 34, clash, `${grounds[swap.i]} is too polite in band ${swap.i + 1}, try ${swap.y}`],
    ["number of yarns", 18, Math.min(1, used.size / 11), "use more different yarns"],
    ["variety of motifs", 16, motifs.size / BODY.bands, "stop repeating motifs"],
    ["trimmings", 20, Math.min(1, trims.size / 4), `it has no ${missing.join(" or ")}`],
    ["sleeves that don't match", 12, d.bands.some((b) => b.ground === d.sleeves.a) ? 0.3 : 1, `the sleeves match band ${twice + 1}, give them a main yarn that no band uses`],
  ];
  return { score: Math.round(parts.reduce((s, [, w, v]) => s + w * v, 0)), parts: parts.map(([name, of, v]) => ({ name, got: Math.round(of * v), of })), advice: parts.filter(([, w, v]) => w * (1 - v) > 3).sort((a, b) => b[1] * (1 - b[2]) - a[1] * (1 - a[2])).map(([, , , a]) => a) };
}

/** Is there a stitch here? The front is shaped at the shoulders and scooped at the neck. */
export const inBody = (x, y) => { const c = Math.abs(x - (BODY.w - 1) / 2); if (y < 5 && c > BODY.w / 2 - 0.5 - (5 - y) * 2.2) return false; return !(y < 8 && c < 10.5 * Math.sqrt(1 - (y / 8) ** 2)); };
export const inSleeve = (x, y) => { const c = Math.abs(x - (SLEEVE.w - 1) / 2); return c <= SLEEVE.w / 2 - (y > 24 ? Math.min(3, Math.floor((y - 24) / 11)) : 0); };

const grid = (w, h, y) => Array.from({ length: h }, () => Array(w).fill(y));

/** A design and its loose ends become stitches. Each stitch is a yarn name, or null where there is a hole. */
export function knit(d, { holes = [], darns = [], quiet = 0 } = {}) {
  const { w, h, neck, hem, band } = BODY, body = grid(w, h, d.ribbing), marks = [];
  d.bands.forEach((b, i) => {
    const y0 = neck + 1 + i * band, m = MOTIFS[b.motif], step = m.w + 4, n = Math.floor((w + 4) / step), x0 = Math.floor((w - (n * step - 4)) / 2);
    for (let y = 0; y < band; y++) for (let x = 0; x < w; x++) body[y0 + y][x] = b.ground;
    for (let x = 0; x < w; x++) { if ((x + i) % 4 < 2) body[y0][x] = b.yarns[1]; if ((x + i) % 2) body[y0 + band - 1][x] = b.yarns[2]; }
    for (let k = 0; k < n; k++) m.rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === ".") return; const flip = k % 2 && !["floppy", "bell"].includes(b.motif) ? m.w - 1 - x : x; body[y0 + 1 + y][x0 + k * step + flip] = b.yarns["abc".indexOf(c)]; }));
    marks.push({ band: i, y: y0, h: band });
  });
  for (let y = h - hem + 1; y < h - 1; y++) for (let x = 0; x < w; x++) if (y === h - hem + 2) body[y][x] = d.bands[0].ground;
  const S = SLEEVE, sleeve = grid(S.w, S.h, d.sleeves.a), { a, b, pattern } = d.sleeves;
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
    let on = false;
    if (pattern === "stripes") on = y % 8 < 4; else if (pattern === "zigzag") on = (y + Math.abs((x % 8) - 4)) % 8 < 3; else if (pattern === "checks") on = ((x >> 2) + (y >> 2)) % 2 === 0; else on = (x % 5 === 2 && y % 6 === 2) || (x % 5 === 0 && y % 6 === 5);
    sleeve[y][x] = y >= S.h - S.cuff ? d.ribbing : on ? b : a;
  }
  // moth holes: one for each loose end, placed by its own id so that it stays put from day to day
  const spots = [], place = (id, r) => { const R = rng("hole" + id); for (let t = 0; t < 60; t++) { const x = 7 + Math.floor(R() * (w - 14)), y = neck + 8 + Math.floor(R() * (h - hem - neck - 18)); if (spots.every((s) => Math.hypot(s.x - x, s.y - y) > s.r + r + 3)) { const s = { x, y, r }; spots.push(s); return s; } } return null; };
  const blob = (s, id, f) => { const R = rng("edge" + id), wob = Array.from({ length: 8 }, () => 0.75 + R() * 0.5); for (let y = -s.r - 1; y <= s.r + 1; y++) for (let x = -s.r - 1; x <= s.r + 1; x++) { const k = wob[Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * 7.99)]; if (Math.hypot(x, y * 0.85) <= s.r * k && body[s.y + y]?.[s.x + x] !== undefined) f(s.y + y, s.x + x); } };
  const outHoles = [], outDarns = [];
  for (const q of holes.slice(0, 7)) { const s = place(q.id, Math.min(5, 2 + Math.floor((q.days || 0) / 21))); if (!s) continue; blob(s, q.id, (y, x) => { body[y][x] = null; }); outHoles.push({ ...q, ...s }); }
  for (const q of darns.slice(0, 5)) { const s = place(q.id, 4); if (!s) continue; const heart = ["01010", "11111", "11111", "01110", "00100"]; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) body[s.y + y][s.x + x] = (x + y) & 1 ? "Bubblegum" : "Snowdrift"; heart.forEach((r, y) => [...r].forEach((c, x) => { if (c === "1") body[s.y - 2 + y][s.x - 2 + x] = "Santa Red"; })); outDarns.push({ ...q, ...s }); }
  // nobody pushed: the hem comes undone, one row a day after the second quiet day
  const undone = Math.max(0, Math.min(18, quiet - 2)); for (let y = h - undone; y < h; y++) for (let x = 0; x < w; x++) body[y][x] = undefined;
  return { body: body.map((r) => r.map((v) => (v === undefined ? "gone" : v))), sleeve, holes: outHoles, darns: outDarns, undone, marks };
}

/** Bulky yarn: 12 stitches and 15 rows to 10 cm, so 60 stitches make a 50 cm front. Back and front are alike, sleeves are knitted round.
 *  A stitch takes about 4.5 cm of yarn, counting the strands carried behind it. */
export function shopping(k) {
  const n = {}; k.body.forEach((row, y) => row.forEach((v, x) => { if (v && v !== "gone" && inBody(x, y)) n[v] = (n[v] || 0) + 2; })); k.sleeve.forEach((row, y) => row.forEach((v, x) => { if (inSleeve(x, y)) n[v] = (n[v] || 0) + 4; }));
  return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([yarn, stitches]) => ({ yarn, hex: YARNS[yarn], stitches, metres: Math.max(1, Math.ceil(stitches * 0.045)) }));
}
