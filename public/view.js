// Draws the catalogue portrait: laser backdrop, hanger, every single stitch, and the trimmings that move.
import { BODY, SLEEVE, inBody, inSleeve, rng } from "/sweater.mjs";
import { YARNS } from "/motifs.mjs";

export const W = 860, H = 800;
const CW = 7.5, CH = 6, BX = (W - BODY.w * CW) / 2, BY = 148, TILT = 0.17;
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), k = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))); return `rgb(${k(n >> 16)},${k((n >> 8) & 255)},${k(n & 255)})`; };
const TONES = Object.fromEntries(Object.entries(YARNS).map(([n, h]) => [n, [shade(h, 0.16), shade(h, -0.1), shade(h, -0.42)]]));

function stitch(g, x, y, yarn) {
  const [a, b, dark] = TONES[yarn]; g.lineCap = "round";
  g.fillStyle = dark; g.fillRect(x, y, CW + 0.4, CH + 1.2);
  g.lineWidth = CW * 0.44; g.strokeStyle = a; g.beginPath(); g.moveTo(x + CW * 0.2, y + 0.4); g.lineTo(x + CW * 0.44, y + CH * 1.02); g.stroke();
  g.strokeStyle = b; g.beginPath(); g.moveTo(x + CW * 0.8, y + 0.4); g.lineTo(x + CW * 0.56, y + CH * 1.02); g.stroke();
}

function backdrop(g, seed) {
  const R = rng("studio" + seed), sky = g.createLinearGradient(0, 0, W, H); sky.addColorStop(0, "#2a1a6e"); sky.addColorStop(0.5, "#5a2d9c"); sky.addColorStop(1, "#0f2c6b"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { const x = R() * W, y = R() * H, r = 40 + R() * 130, c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, `rgba(${R() < 0.5 ? "150,110,255" : "60,170,230"},${0.05 + R() * 0.09})`); c.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2); }
  // the lasers no school photographer could resist
  g.globalCompositeOperation = "lighter"; for (let i = 0; i < 15; i++) { const pink = i % 3, x = -200 + R() * (W + 300), y = R() * H, a = -0.72 + (R() < 0.75 ? 0 : 1.35) + (R() - 0.5) * 0.12, l = 220 + R() * 480; for (const [w, o] of [[9, 0.1], [4, 0.28], [1.4, 0.95]]) { g.strokeStyle = pink === 0 ? `rgba(255,60,190,${o})` : pink === 1 ? `rgba(60,235,255,${o})` : `rgba(140,255,120,${o})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
  g.globalCompositeOperation = "source-over"; const v = g.createRadialGradient(W / 2, H * 0.46, 180, W / 2, H * 0.5, 620); v.addColorStop(0, "rgba(255,255,255,.12)"); v.addColorStop(0.45, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(5,0,30,.72)"); g.fillStyle = v; g.fillRect(0, 0, W, H);
}

const sleeveAt = (g, side, f) => { g.save(); g.translate(side < 0 ? BX : BX + BODY.w * CW, BY + 8); g.rotate(-side * TILT); g.translate(side < 0 ? 34 - SLEEVE.w * CW : -34, 0); f(g); g.restore(); };

/** The parts that never move, drawn once. */
export function paint(k, d, seed, scale = 2) {
  const c = document.createElement("canvas"); c.width = W * scale; c.height = H * scale; const g = c.getContext("2d"); g.scale(scale, scale); backdrop(g, seed);
  // hanger
  g.strokeStyle = "#e9e4d4"; g.lineWidth = 5; g.lineCap = "round"; g.beginPath(); g.moveTo(W / 2, 92); g.lineTo(W / 2, 70); g.arc(W / 2 + 13, 56, 14, Math.PI * 0.75, Math.PI * 1.95); g.stroke();
  g.strokeStyle = "#b9793c"; g.lineWidth = 15; g.beginPath(); g.moveTo(BX + 40, BY + 16); g.quadraticCurveTo(W / 2, 66, BX + BODY.w * CW - 40, BY + 16); g.stroke(); g.strokeStyle = "rgba(255,230,180,.45)"; g.lineWidth = 3; g.beginPath(); g.moveTo(BX + 60, BY + 6); g.quadraticCurveTo(W / 2, 64, BX + BODY.w * CW - 60, BY + 6); g.stroke();
  const wool = document.createElement("canvas"); wool.width = c.width; wool.height = c.height; const w = wool.getContext("2d"); w.scale(scale, scale);
  for (const side of [-1, 1]) sleeveAt(w, side, (q) => { k.sleeve.forEach((row, y) => row.forEach((v, x) => { if (inSleeve(x, y)) stitch(q, x * CW, y * CH, v); })); const s = q.createLinearGradient(0, 0, SLEEVE.w * CW, 0); s.addColorStop(0, "rgba(0,0,0,.34)"); s.addColorStop(0.45, "rgba(255,255,255,.06)"); s.addColorStop(1, "rgba(0,0,0,.34)"); q.globalCompositeOperation = "source-atop"; q.fillStyle = s; q.fillRect(-4, -4, SLEEVE.w * CW + 8, SLEEVE.h * CH + 8); });
  // the inside of the back shows through the neck and the holes
  w.globalCompositeOperation = "source-over"; const back = document.createElement("canvas"); back.width = c.width; back.height = c.height; const b = back.getContext("2d"); b.scale(scale, scale); b.shadowColor = "rgba(0,0,20,.55)"; b.shadowBlur = 0;
  k.body.forEach((row, y) => row.forEach((v, x) => { if (v === "gone") return; if (inBody(x, y)) { if (v) stitch(b, BX + x * CW, BY + y * CH, v); else { b.fillStyle = "#1a0f24"; b.fillRect(BX + x * CW, BY + y * CH, CW + 0.5, CH + 0.8); } } else if (y < 9 && y > 1 && Math.abs(x - 29.5) < 11) { b.fillStyle = TONES[d.ribbing][2]; b.fillRect(BX + x * CW, BY + y * CH, CW + 0.5, CH + 0.8); } }));
  b.globalCompositeOperation = "source-atop"; const sh = b.createLinearGradient(BX, 0, BX + BODY.w * CW, 0); sh.addColorStop(0, "rgba(0,0,0,.36)"); sh.addColorStop(0.16, "rgba(0,0,0,.05)"); sh.addColorStop(0.42, "rgba(255,255,255,.08)"); sh.addColorStop(0.85, "rgba(0,0,0,.06)"); sh.addColorStop(1, "rgba(0,0,0,.38)"); b.fillStyle = sh; b.fillRect(0, 0, W, H);
  for (const [x0, y0, x1, y1] of [[BX + 40, BY + 120, BX + 120, BY + 440], [BX + 330, BY + 90, BX + 280, BY + 440]]) { b.strokeStyle = "rgba(0,0,0,.07)"; b.lineWidth = 26; b.beginPath(); b.moveTo(x0, y0); b.quadraticCurveTo((x0 + x1) / 2 + 20, (y0 + y1) / 2, x1, y1); b.stroke(); }
  b.globalCompositeOperation = "source-over"; g.shadowColor = "rgba(5,0,30,.6)"; g.shadowBlur = 34 * scale; g.shadowOffsetY = 16 * scale; g.drawImage(wool, 0, 0, W, H); g.shadowBlur = 18 * scale; g.drawImage(back, 0, 0, W, H); g.shadowColor = "transparent"; g.shadowBlur = 0; g.shadowOffsetY = 0;
  // collar: ribs along the scoop
  const [ra, , rd] = TONES[d.ribbing]; for (let i = 0; i <= 44; i++) { const t = Math.PI * (i / 44), cx = W / 2 - Math.cos(t) * 10.6 * CW, cy = BY + 1 + Math.sin(t) * 8.2 * CH, nx = -Math.cos(t), ny = Math.sin(t) * 1.1; g.lineCap = "round"; g.strokeStyle = i % 2 ? rd : ra; g.lineWidth = 5.6; g.beginPath(); g.moveTo(cx - nx * 2, cy - ny * 2); g.lineTo(cx + nx * 9, cy + ny * 9); g.stroke(); }
  // loose loops round each hole, and tacking round each patch
  for (const h of k.holes) { const R = rng("fray" + h.id), x = BX + (h.x + 0.5) * CW, y = BY + (h.y + 0.5) * CH; for (let i = 0; i < 13; i++) { const a = R() * Math.PI * 2, r = h.r * CW * (0.75 + R() * 0.3), yarn = k.body[h.y + Math.round(Math.sin(a) * (h.r + 2))]?.[h.x + Math.round(Math.cos(a) * (h.r + 2))]; if (!yarn || yarn === "gone") continue; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.85; g.strokeStyle = TONES[yarn][i % 2]; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py); g.bezierCurveTo(px - Math.cos(a) * 9, py + 3, px - Math.cos(a) * 6 + R() * 8 - 4, py + 10, px + R() * 6 - 3, py + 5 + R() * 9); g.stroke(); } }
  for (const h of k.darns) { const x = BX + (h.x - 4) * CW, y = BY + (h.y - 4) * CH; g.setLineDash([5, 4]); g.strokeStyle = "#2b1d10"; g.lineWidth = 2; g.strokeRect(x - 1, y - 1, 9 * CW + 2, 9 * CH + 2); g.setLineDash([]); }
  return c;
}

export const holeAt = (k, x, y) => [...k.holes, ...k.darns.map((d) => ({ ...d, darned: true }))].find((h) => Math.hypot((x - (BX + (h.x + 0.5) * CW)) / CW, (y - (BY + (h.y + 0.5) * CH)) / CH) < Math.max(4, (h.r || 4) + 1.5));

/** The parts that move: bulbs, bells, tinsel, pompoms, the unravelling hem and the moths. */
export function animate(g, k, d, t, still = false) {
  const trims = new Set(d.trims), bottom = BY + (BODY.h - k.undone) * CH, wide = BODY.w * CW, tt = still ? 0 : t;
  if (trims.has("tinsel")) for (const row of [2, 4]) { const y0 = BY + (BODY.neck + 1 + row * BODY.band) * CH, R = rng("tinsel" + row); if (y0 > bottom - 8) continue; for (let i = 0; i < 230; i++) { const x = BX + R() * wide, a = R() * Math.PI * 2, l = 5 + R() * 8, gl = Math.sin(tt / 260 + i * 1.7); g.strokeStyle = gl > 0.75 ? "#fff" : i % 3 ? "#cfd6e4" : "#f3cf5b"; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + Math.cos(a) * l, y0 + Math.sin(a) * l * 0.8); g.stroke(); } }
  if (trims.has("lights")) for (const row of [1, 3]) { const y0 = BY + (BODY.neck + 1 + row * BODY.band) * CH - 1; if (y0 > bottom - 12) continue; g.strokeStyle = "#0d3b1e"; g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i <= 40; i++) { const x = BX + 4 + (i / 40) * (wide - 8), y = y0 + Math.abs(Math.sin((i / 40) * Math.PI * 5)) * 11; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    for (let i = 0; i < 15; i++) { const u = (i + 0.5) / 15, x = BX + 4 + u * (wide - 8), y = y0 + Math.abs(Math.sin(u * Math.PI * 5)) * 11 + 7, col = ["#ff2a2a", "#ffe12a", "#2aff5a", "#3aa8ff", "#ff4ad8"][(i + row) % 5], on = still || Math.floor(tt / 420 + i + row) % 3 !== 0; if (on) { const gl = g.createRadialGradient(x, y, 0, x, y, 20); gl.addColorStop(0, col + "cc"); gl.addColorStop(1, col + "00"); g.fillStyle = gl; g.fillRect(x - 20, y - 20, 40, 40); } g.fillStyle = on ? col : shade(col, -0.55); g.beginPath(); g.ellipse(x, y, 4.6, 7, 0, 0, 7); g.fill(); g.fillStyle = on ? "rgba(255,255,255,.85)" : "rgba(255,255,255,.25)"; g.beginPath(); g.ellipse(x - 1.4, y - 2, 1.3, 2.3, 0, 0, 7); g.fill(); g.fillStyle = "#333"; g.fillRect(x - 2.4, y - 9.6, 4.8, 3.6); } }
  if (trims.has("bells")) for (let i = 0; i < 5; i++) { const a = Math.PI * (0.14 + i * 0.18), x = W / 2 - Math.cos(a) * 12.4 * CW, y = BY + 6 + Math.sin(a) * 10.6 * CH, s = Math.sin(tt / 300 + i) * 0.16; g.save(); g.translate(x, y); g.rotate(s); const m = g.createRadialGradient(-3, 1, 1, 0, 4, 10); m.addColorStop(0, "#fffbe0"); m.addColorStop(0.4, "#f2c230"); m.addColorStop(1, "#8a5a00"); g.fillStyle = m; g.beginPath(); g.arc(0, 5, 8, 0, 7); g.fill(); g.strokeStyle = "#5b3a00"; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-5, 7); g.lineTo(5, 7); g.stroke(); g.fillStyle = "#5b3a00"; g.beginPath(); g.arc(0, 9.5, 1.7, 0, 7); g.fill(); g.restore(); }
  if (trims.has("pompoms")) for (let i = 0; i < 9; i++) { const x = BX + 14 + (i / 8) * (wide - 28), y = bottom + 5 + Math.sin(tt / 420 + i * 0.8) * 1.6, col = Object.values(YARNS)[[0, 4, 1, 5, 6, 7, 4, 8, 0][i]], R = rng("pom" + i); for (let q = 0; q < 70; q++) { const a = R() * 6.283, r = 12 * Math.sqrt(R()), li = (Math.sin(a) * r) / 12; g.strokeStyle = shade(col, li > 0.1 ? -0.3 * li : -li * 0.4); g.lineWidth = 2.2; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6); g.lineTo(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3)); g.stroke(); } }
  if (k.undone) { const col = d.ribbing, ex = W - 96, ey = H - 52; g.strokeStyle = TONES[col][0]; g.lineWidth = 3.2; g.lineCap = "round"; g.beginPath(); g.moveTo(BX + wide - 4, bottom - 2); for (let i = 0; i <= 60; i++) { const u = i / 60, x = BX + wide - 4 + (ex - BX - wide + 4) * u + Math.sin(u * 40 + tt / 700) * 6 * (1 - u * 0.4), y = bottom + (ey - bottom) * u ** 1.6 + Math.cos(u * 40) * 5; g.lineTo(x, y); } g.stroke(); const r = 15 + k.undone; for (let q = 0; q < 26; q++) { const a = q * 0.62; g.strokeStyle = TONES[col][q % 3]; g.lineWidth = 3; g.beginPath(); g.ellipse(ex, ey, r, r * Math.abs(Math.cos(a)) + 1, a * 1.7, 0, 7); g.stroke(); } }
  k.holes.slice(0, 4).forEach((h, i) => { const x0 = BX + h.x * CW, y0 = BY + h.y * CH, x = x0 + Math.sin(tt / 900 + i * 2) * 30 + Math.sin(tt / 230 + i) * 5, y = y0 - 20 + Math.cos(tt / 700 + i * 3) * 18, f = still ? 0.8 : Math.abs(Math.sin(tt / 60 + i)); g.save(); g.translate(x, y); g.rotate(Math.sin(tt / 500 + i) * 0.4); g.fillStyle = "#e8d6b0"; g.strokeStyle = "#7a6137"; g.lineWidth = 0.9; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 15 * f, -11, s * 13 * f, 2); g.quadraticCurveTo(s * 8 * f, 8, 0, 3); g.fill(); g.stroke(); } g.fillStyle = "#6a5230"; g.beginPath(); g.ellipse(0, 1, 1.9, 5.5, 0, 0, 7); g.fill(); g.restore(); });
}
