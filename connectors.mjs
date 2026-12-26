// The Sprite knows which outside services it may call. This asks it, by host name, for the gateway address of each one.
// It never asks for a key: the gateway adds that on its side. It runs beside the shop, so a slow answer never keeps the shop closed.
import { execFile } from "node:child_process";

/** Resolves to { state, base }: state is the Sprite's own word (connected, restricted, available, none) or "unknown". */
export const find = (host, run = execFile) => new Promise((ok) => {
  const child = run("sprite-env", ["connectors", "find", host], { timeout: 15000, maxBuffer: 1 << 20 }, (err, out) => {
    try { const r = JSON.parse(out), base = r.match === "connected" ? r.connector?.gateway_base_url : ""; ok({ state: String(r.match || "unknown"), base: base || "" }); } catch { ok({ state: "unknown", base: "" }); }
  });
  child?.stdin?.end?.();
});

/** Keeps looking up one connector until it is there; `use` gets its address. Looks again at most once a minute. */
export function watch(host, use, look = find) {
  const w = { state: "unknown", at: 0, asking: null };
  w.check = () => { if (w.state === "connected" || Date.now() - w.at < 6e4) return w.asking || Promise.resolve(); w.at = Date.now(); w.asking = look(host).then((r) => { w.state = r.state; if (r.base) use(r.base); else if (r.state === "connected") w.state = "unknown"; w.asking = null; }); return w.asking; };
  return w;
}
