// Polite HTTP client: one request at a time per host, a minimum interval per host, backoff on 429/5xx,
// a descriptive User-Agent and a timeout. The intervals come from what each platform's robots.txt and
// behaviour showed in practice (see METHODOLOGY.md).

export const USER_AGENT = "africa-jobs-mcp/0.1 (+https://github.com/alfredshingai/africa-jobs-mcp; open-source African jobs index; contact via GitHub issues)";

export const MIN_INTERVAL_MS = {
  "boards-api.greenhouse.io": 1250, // unauthenticated bursts are rate-limited (HTTP 429)
  "boards.greenhouse.io": 1250,
  "job-boards.greenhouse.io": 1250,
  "job-boards.eu.greenhouse.io": 1250,
  "api.lever.co": 1000, // robots.txt: Crawl-delay: 1
  "jobs.lever.co": 1000,
  "apply.workable.com": 20000, // allows roughly one request every 1-2 minutes across all boards, and 429s harder than that
  "api.ashbyhq.com": 500,
  "jobs.ashbyhq.com": 500,
  "careers.smartrecruiters.com": 1000,
  "jobs.smartrecruiters.com": 1000,
  "www.smartrecruiters.com": 1000,
};
// Workday answers 429 to bursts from the same address, so every *.myworkdayjobs.com host gets a longer gap.
export const HOST_PATTERNS = [[/(^|\.)myworkdayjobs\.com$/, 2000]];
// Workday's edge also refuses Node's own TLS fingerprint with 429 while serving ordinary HTTP clients from the
// same address. Its robots.txt allows the site maps and posting pages we read, so requests to those hosts go
// through curl (a standard client, no npm dependency) when it is installed. Set WORKDAY_CLIENT=fetch to never
// do this, or WORKDAY_CLIENT=curl to require it. Nothing spoofs a browser.
export const CURL_HOSTS = [/(^|\.)myworkdayjobs\.com$/];

const hostOf = (url) => {
  try { return new URL(url).host.toLowerCase(); } catch { return null; }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A fetch-compatible wrapper around the curl binary. */
export async function curlFetch(url, init = {}) {
  const { execFile } = await import("node:child_process");
  const headers = init.headers ?? {};
  const args = ["-sS", "-L", "--max-time", "25", "--compressed", "-A", headers["user-agent"] ?? USER_AGENT, "-H", `accept: ${headers.accept ?? "*/*"}`, "-w", "\n__STATUS__%{http_code}__URL__%{url_effective}"];
  for (const [k, v] of Object.entries(headers)) if (!/^(user-agent|accept)$/i.test(k)) args.push("-H", `${k}: ${v}`);
  args.push(url);
  const out = await new Promise((resolve, reject) => execFile("curl", args, { maxBuffer: 32 * 1024 * 1024, windowsHide: true }, (err, stdout) => (err ? reject(err) : resolve(stdout))));
  const m = /__STATUS__(\d+)__URL__(.*)$/.exec(out);
  if (!m) throw new Error("curl: unexpected output");
  const text = out.slice(0, m.index);
  const status = Number(m[1]);
  return new Response(text, { status, headers: { "content-type": "text/plain" } });
}

async function detectCurl() {
  const { execFile } = await import("node:child_process");
  return new Promise((resolve) => execFile("curl", ["--version"], { windowsHide: true }, (err) => resolve(!err)));
}

/**
 * @param {{fetchImpl?: typeof fetch, minIntervalMs?: Record<string, number>, defaultIntervalMs?: number, now?: () => number, retries?: number, userAgent?: string}} opts
 */
export function createClient({ fetchImpl = globalThis.fetch, minIntervalMs = MIN_INTERVAL_MS, hostPatterns = HOST_PATTERNS, curlHosts = CURL_HOSTS, defaultIntervalMs = 500, now = Date.now, retries = 3, userAgent = USER_AGENT, curlMode = process.env.WORKDAY_CLIENT ?? "auto", sleepImpl = sleep } = {}) {
  const hosts = new Map(); // host -> { last: number, chain: Promise }
  const stats = { requests: 0, retries: 0, throttled: 0, viaCurl: 0 };
  let curlReady = curlMode === "auto" ? null : curlMode === "curl";
  const intervalFor = (host) => minIntervalMs[host] ?? hostPatterns.filter(([re]) => re.test(host)).map(([, ms]) => ms).sort((a, b) => b - a)[0] ?? defaultIntervalMs;
  const clientFor = async (url) => {
    const host = hostOf(url);
    if (!host || !curlHosts.some((re) => re.test(host))) return fetchImpl;
    if (curlReady === null) curlReady = await detectCurl();
    if (curlReady) { stats.viaCurl++; return curlFetch; }
    return fetchImpl;
  };

  const turn = (host) => {
    const h = hosts.get(host) ?? { last: 0, chain: Promise.resolve() };
    hosts.set(host, h);
    const run = async () => {
      const wait = h.last + intervalFor(host) - now();
      if (wait > 0) await sleepImpl(wait);
      h.last = now();
    };
    h.chain = h.chain.then(run, run);
    return h.chain;
  };

  /**
   * @returns {Promise<{ok: boolean, status: number, text: string, url: string, headers: Headers, error?: string}>}
   */
  async function request(url, { method = "GET", headers = {}, body = null, timeoutMs = 25000, retry = true } = {}) {
    const host = hostOf(url);
    let attempt = 0;
    for (;;) {
      if (host) await turn(host);
      stats.requests++;
      try {
        const doFetch = await clientFor(url);
        const res = await doFetch(url, {
          method,
          headers: { "user-agent": userAgent, accept: headers.accept ?? "application/json, text/html;q=0.9, */*;q=0.5", ...headers },
          body,
          redirect: "follow",
          signal: AbortSignal.timeout(timeoutMs),
        });
        const text = await res.text();
        const throttled = res.status === 429 || res.status >= 500;
        if (throttled && retry && attempt < retries) {
          attempt++;
          stats.retries++;
          if (res.status === 429) stats.throttled++;
          const retryAfter = Number(res.headers.get("retry-after"));
          // A 429 names a quota, not a burst: wait a minute or more rather than retrying within seconds.
          const backoff = res.status === 429
            ? (Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 60_000 * attempt)
            : Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 5000 * 2 ** (attempt - 1);
          await sleepImpl(Math.min(backoff, 180_000));
          continue;
        }
        return { ok: res.ok, status: res.status, text, url: res.url || url, headers: res.headers };
      } catch (e) {
        if (retry && attempt < retries) {
          attempt++;
          stats.retries++;
          await sleepImpl(2000 * attempt);
          continue;
        }
        return { ok: false, status: 0, text: "", url, headers: new Headers(), error: String(e?.message ?? e) };
      }
    }
  }

  async function json(url, opts = {}) {
    const r = await request(url, { ...opts, headers: { accept: "application/json", ...(opts.headers ?? {}) } });
    let data = null;
    try { data = JSON.parse(r.text); } catch { /* not JSON */ }
    return { ...r, data };
  }

  return { request, json, stats, minIntervalMs, intervalFor };
}

export const http = createClient();
