// What the knitter knows about you: public GitHub activity, read through the Sprites GitHub connector.
// There is no token in this program. On a Sprite the gateway adds it; the connector only needs to read.
const DAY = 864e5;
export const validUser = (u) => /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(u || "");

export class GitHub {
  constructor(base, fetcher = fetch) { this.base = base.replace(/\/$/, ""); this.fetch = fetcher; }
  async get(path) {
    const r = await this.fetch(this.base + path, { headers: { accept: "application/vnd.github+json", "user-agent": "purl-request" }, signal: AbortSignal.timeout(15000) });
    if (r.status === 404) throw Object.assign(new Error("GitHub has nobody by that name."), { code: 404 });
    if (!r.ok) throw Object.assign(new Error(`GitHub answered ${r.status}.`), { code: r.status });
    return r.json();
  }

  /** The last weeks as at most 24 stories: what happened, where, how often. */
  async activity(user, now = Date.now()) {
    const who = await this.get(`/users/${user}`), events = await this.get(`/users/${user}/events/public?per_page=100`), S = new Map();
    const kind = (e) => { const p = e.payload || {}; switch (e.type) {
      case "PushEvent": return ["pushed", "pushed to"];
      case "PullRequestEvent": return p.action === "opened" ? ["opened_pr", "opened a pull request on"] : p.action === "merged" || p.pull_request?.merged ? ["merged", "merged a pull request on"] : p.action === "closed" ? ["closed_pr", "closed a pull request on"] : null;
      case "PullRequestReviewEvent": case "PullRequestReviewCommentEvent": return ["reviewed", "reviewed a pull request on"];
      case "IssuesEvent": return p.action === "opened" ? ["opened_issue", "opened an issue on"] : p.action === "closed" ? ["closed_issue", "closed an issue on"] : null;
      case "IssueCommentEvent": case "CommitCommentEvent": return ["commented", "commented on"];
      case "ReleaseEvent": return ["released", "released"];
      case "CreateEvent": return p.ref_type === "repository" ? ["new_repo", "started"] : p.ref_type === "tag" ? ["tagged", "tagged a version of"] : null;
      case "ForkEvent": return ["forked", "forked"]; case "WatchEvent": return ["starred", "starred"]; case "DeleteEvent": return ["deleted", "deleted a branch of"]; default: return null; } };
    for (const e of events) { const k = kind(e); if (!k) continue; const id = `${k[0]}:${e.repo.name}`, s = S.get(id) || { id, kind: k[0], repo: e.repo.name, says: k[1], count: 0, last: e.created_at, first: e.created_at }; s.count += 1; s.first = e.created_at; S.set(id, s); }
    const stories = [...S.values()].slice(0, 24).map((s) => ({ ...s, text: `${s.says} ${s.repo}${s.count > 1 ? `, ${s.count} times` : ""}`, days_ago: Math.floor((now - Date.parse(s.last)) / DAY) }));
    const push = events.find((e) => ["PushEvent", "PullRequestEvent", "ReleaseEvent"].includes(e.type));
    return { user: who.login, name: who.name || who.login, joined: who.created_at?.slice(0, 4), repos: who.public_repos, stories, quiet_days: push ? Math.floor((now - Date.parse(push.created_at)) / DAY) : 30 };
  }

  /** Loose ends: open pull requests and own issues nobody has touched for two weeks, and own projects whose last checks failed. */
  async looseEnds(user, now = Date.now()) {
    const out = [], old = (i) => Math.floor((now - Date.parse(i.updated_at)) / DAY), take = (r, what) => { for (const i of r.items || []) if (old(i) >= 14) out.push({ id: `${what}:${i.html_url}`, what, title: i.title, url: i.html_url, repo: i.repository_url.split("/").slice(-2).join("/"), days: old(i) }); };
    const q = (s) => `/search/issues?per_page=20&sort=updated&order=asc&q=${encodeURIComponent(s)}`, tries = await Promise.allSettled([this.get(q(`author:${user} is:pr is:open archived:false`)), this.get(q(`user:${user} is:issue is:open archived:false`)), this.get(`/users/${user}/repos?sort=pushed&per_page=5&type=owner`)]);
    if (tries[0].value) take(tries[0].value, "pull request"); if (tries[1].value) take(tries[1].value, "issue");
    await Promise.allSettled((tries[2].value || []).filter((r) => !r.archived && !r.fork).slice(0, 4).map(async (r) => { const run = (await this.get(`/repos/${r.full_name}/actions/runs?per_page=1&branch=${encodeURIComponent(r.default_branch)}`)).workflow_runs?.[0]; if (run?.conclusion === "failure") out.push({ id: `checks:${r.full_name}`, what: "failing checks", title: run.name, url: run.html_url, repo: r.full_name, days: Math.floor((now - Date.parse(run.updated_at)) / DAY) }); }));
    return { complete: tries.every((t) => t.status === "fulfilled"), ends: out.sort((a, b) => b.days - a.days).slice(0, 12) };
  }
}
