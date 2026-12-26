// A small stand-in for the GitHub connector: the same shapes, made-up people.
import { createServer } from "node:http";
const D = 864e5, ago = (d) => new Date(Date.now() - d * D).toISOString(), ev = (type, repo, d, payload = {}) => ({ id: String(Math.random()), type, repo: { name: repo }, created_at: ago(d), payload });
export const world = { quiet: 0, mended: false };
export const mock = createServer((q, r) => { const u = new URL(q.url, "http://x"), say = (b, c = 200) => { r.writeHead(c, { "content-type": "application/json" }); r.end(JSON.stringify(b)); }, who = u.pathname.split("/")[2];
  if (who === "nobody") return say({ message: "Not Found" }, 404);
  if (/^\/users\/[^/]+$/.test(u.pathname)) return say({ login: who, name: "Robin Knits", public_repos: 21, created_at: ago(3000) });
  if (u.pathname.endsWith("/events/public")) return say([...Array(14)].map((_, i) => ev("PushEvent", "robin/night-bus", world.quiet + i / 3)).concat([ev("PullRequestEvent", "robin/night-bus", 2 + world.quiet, { action: "merged" }), ev("ReleaseEvent", "robin/teapot", 3 + world.quiet, { action: "published" }), ev("PullRequestReviewEvent", "sheep/baa", 4), ev("IssuesEvent", "sheep/baa", 5, { action: "opened" }), ev("CreateEvent", "robin/socks", 6, { ref_type: "repository" }), ev("ForkEvent", "wool/loom", 7), ev("WatchEvent", "wool/loom", 8)]));
  if (u.pathname === "/search/issues") { const pr = u.searchParams.get("q").includes("is:pr"); const it = (n, t, d) => ({ title: t, html_url: `https://github.com/sheep/baa/${pr ? "pull" : "issues"}/${n}`, repository_url: "https://api.github.com/repos/sheep/baa", updated_at: ago(d) }); return say({ items: pr ? [it(12, "Teach the gate to close", 96), ...(world.mended ? [] : [it(31, "Fix off-by-one in lamb counter", 41)]), it(40, "Still talking about this one", 2)] : [it(7, "Clock is an hour out in winter", 58)] }); }
  if (u.pathname.endsWith("/repos")) return say([{ full_name: "robin/night-bus", default_branch: "main" }]);
  if (u.pathname.endsWith("/actions/runs")) return say({ workflow_runs: [{ conclusion: "failure", name: "tests", html_url: "https://github.com/robin/night-bus/actions/runs/1", updated_at: ago(1) }] });
  say({}, 404); });
if (process.argv[1]?.endsWith("mock-github.mjs")) mock.listen(8099);
