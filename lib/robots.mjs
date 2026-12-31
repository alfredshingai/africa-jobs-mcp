// A small robots.txt reader: "may this client fetch this URL?". Only the `User-agent: *` group is honoured,
// with longest-match Allow/Disallow rules, as the protocol defines. Failures to fetch robots.txt are treated as
// "unknown" and reported, never as permission.

export function parseRobots(text) {
  const lines = String(text ?? "").split(/\r?\n/).map((l) => l.replace(/#.*$/, "").trim());
  const groups = [];
  let current = null;
  for (const line of lines) {
    if (!line) continue;
    const m = /^([a-zA-Z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const field = m[1].toLowerCase();
    const value = m[2].trim();
    if (field === "user-agent") {
      if (current && current.rules.length) { current = null; }
      if (!current) { current = { agents: [], rules: [], crawlDelay: null, sitemaps: [] }; groups.push(current); }
      current.agents.push(value.toLowerCase());
    } else {
      if (!current) continue;
      if (field === "allow") current.rules.push({ allow: true, path: value });
      else if (field === "disallow") current.rules.push({ allow: false, path: value });
      else if (field === "crawl-delay") current.crawlDelay = Number(value) || null;
      else if (field === "sitemap") current.sitemaps.push(value);
    }
  }
  return groups;
}

/** Picks the group that applies to our agent: the most specific `User-agent` that is a prefix of ours, else `*`. */
export function applicableGroup(groups, userAgent) {
  const ua = String(userAgent ?? "").toLowerCase();
  const specific = groups.filter((g) => g.agents.some((a) => a !== "*" && a && ua.startsWith(a)));
  if (specific.length) return specific.sort((a, b) => Math.max(...b.agents.map((x) => x.length)) - Math.max(...a.agents.map((x) => x.length)))[0];
  return groups.find((g) => g.agents.includes("*")) ?? null;
}

function matches(path, rule) {
  if (!rule) return 0;
  if (rule === "/") return path.startsWith("/") ? 1 : 0;
  // robots.txt supports * and $ wildcards; a plain prefix is the common case.
  if (/[*$]/.test(rule)) {
    const re = new RegExp("^" + rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$$/, "$") );
    return re.test(path) ? rule.length : 0;
  }
  return path.startsWith(rule) ? rule.length : 0;
}

/**
 * @returns {{allowed: boolean, matched?: string, crawlDelay?: number|null}}
 */
export function isAllowed(groups, urlPath, userAgent) {
  const g = applicableGroup(groups, userAgent);
  if (!g) return { allowed: true, crawlDelay: null };
  let best = null;
  for (const r of g.rules) {
    const len = matches(urlPath, r.path);
    if (len > 0 && (!best || len > best.len || (len === best.len && r.allow))) best = { len, allow: r.allow, path: r.path };
  }
  return { allowed: best ? best.allow : true, matched: best?.path, crawlDelay: g.crawlDelay };
}

/** Reads and caches robots.txt per origin through the shared client. */
export function createRobots(client) {
  const cache = new Map();
  async function forOrigin(origin) {
    if (cache.has(origin)) return cache.get(origin);
    const entry = { groups: [], status: null, raw: "" };
    cache.set(origin, entry);
    try {
      const r = await client.request(`${origin}/robots.txt`, { headers: { accept: "text/plain" }, retry: false, timeoutMs: 15000 });
      entry.status = r.status;
      entry.raw = r.text;
      if (r.ok && !/<!doctype|<html/i.test(r.text.slice(0, 200))) entry.groups = parseRobots(r.text);
    } catch (e) {
      entry.error = String(e?.message ?? e);
    }
    return entry;
  }
  return {
    forOrigin,
    async check(url, userAgent) {
      const u = new URL(url);
      const robots = await forOrigin(u.origin);
      return { ...isAllowed(robots.groups, u.pathname + u.search, userAgent), robotsStatus: robots.status };
    },
  };
}
