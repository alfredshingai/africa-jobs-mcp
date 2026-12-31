import { test } from "node:test";
import assert from "node:assert/strict";
import { stripHtml, microdata, jsonLd, decodeEntities, htmlTitle } from "../lib/html.mjs";
import { parseRobots, isAllowed } from "../lib/robots.mjs";
import { createClient } from "../lib/http.mjs";

test("stripHtml decodes entities and keeps line structure", () => {
  assert.equal(stripHtml("<p>We &amp; they</p><ul><li>Python</li><li>SQL&nbsp;&amp; AWS</li></ul>"), "We & they\n• Python\n• SQL & AWS");
  assert.equal(decodeEntities("&#8358;450k &ndash; Caf&eacute;"), "₦450k – Café");
  assert.equal(htmlTitle("<title>Jobs at Moniepoint</title>"), "Jobs at Moniepoint");
});

test("microdata reads balanced element content and content attributes", () => {
  const html = `<meta itemprop="datePosted" content="2026-09-30T18:30:53.582Z"><div class="job-sections"><div itemprop="description"><section><div><p>Inner</p></div><p>Second</p></section></div><span itemprop="employmentType">Full-time</span></div>`;
  assert.deepEqual(microdata(html, "datePosted"), ["2026-09-30T18:30:53.582Z"]);
  assert.equal(microdata(html, "description")[0], "Inner\nSecond", "reads past nested closing tags");
  assert.deepEqual(microdata(html, "employmentType"), ["Full-time"]);
  assert.deepEqual(microdata(html, "nothing"), []);
});

test("jsonLd returns parsed blocks", () => {
  const html = `<script type="application/ld+json">{"@type":"JobPosting","title":"A","description":"<p>x</p>"}</script><script type="application/ld+json">{broken</script>`;
  const items = jsonLd(html);
  assert.equal(items.length, 1);
  assert.equal(items[0]["@type"], "JobPosting");
});

test("robots.txt longest-match rules", () => {
  const groups = parseRobots("User-agent: *\nDisallow: /embed/\nDisallow: /private\nAllow: /private/public\nCrawl-delay: 1\n\nUser-agent: LinkedInBot\nAllow: /\nDisallow: /none\n");
  assert.equal(isAllowed(groups, "/v1/boards/x/jobs").allowed, true);
  assert.equal(isAllowed(groups, "/embed/widget").allowed, false);
  assert.equal(isAllowed(groups, "/private/secret").allowed, false);
  assert.equal(isAllowed(groups, "/private/public/list").allowed, true, "longer Allow wins");
  assert.equal(isAllowed(groups, "/none", "linkedinbot/1.0").allowed, false, "specific agent group applies");
  assert.equal(isAllowed(groups, "/none", "linkedinbot/1.0").allowed, false);
  assert.equal(isAllowed([], "/anything").allowed, true);
});

function fakeClock() {
  let t = 1_000_000;
  const sleeps = [];
  const sleep = (ms) => { sleeps.push(ms); t += ms; return Promise.resolve(); };
  return { now: () => t, sleep, sleeps, t: () => t };
}

test("client keeps a minimum interval per host and retries 429 with a long backoff", async () => {
  const clock = fakeClock();
  const calls = [];
  let throttled = true;
  const fetchImpl = async (url) => {
    calls.push([url, clock.now()]);
    if (url.includes("lever") && throttled) { throttled = false; return new Response("slow down", { status: 429 }); }
    return new Response("ok", { status: 200 });
  };
  const client = createClient({ fetchImpl, now: clock.now, sleepImpl: clock.sleep, minIntervalMs: { "api.lever.co": 1000 }, hostPatterns: [], defaultIntervalMs: 100, curlMode: "fetch" });
  const r1 = await client.request("https://api.lever.co/a");
  const r2 = await client.request("https://api.lever.co/b");
  const r3 = await client.request("https://other.example/x");
  assert.equal(r1.status, 200, "429 is retried");
  assert.equal(calls.filter(([u]) => u.includes("lever")).length, 3);
  assert.equal(client.stats.throttled, 1);
  assert.ok(clock.sleeps.some((ms) => ms >= 60_000), "a 429 waits a minute or more before retrying");
  const leverCalls = calls.filter(([u]) => u.includes("lever")).map(([, at]) => at);
  for (let i = 1; i < leverCalls.length; i++) assert.ok(leverCalls[i] - leverCalls[i - 1] >= 1000, "host interval respected between requests");
  assert.equal(r2.status, 200);
  assert.equal(r3.status, 200);
  assert.equal(client.intervalFor("api.lever.co"), 1000);
});

test("the shipped intervals follow what each platform showed in practice", () => {
  const { intervalFor } = createClient({ curlMode: "fetch" });
  assert.equal(intervalFor("x.wd3.myworkdayjobs.com"), 2000);
  assert.equal(intervalFor("boards-api.greenhouse.io"), 1250);
  assert.equal(intervalFor("apply.workable.com"), 20000, "Workable allows about one request every one to two minutes");
  assert.equal(intervalFor("api.lever.co"), 1000, "Lever's robots.txt: Crawl-delay: 1");
  assert.equal(intervalFor("unknown.example"), 500);
});

test("network errors are returned, not thrown, after retries", async () => {
  let n = 0;
  const clock = fakeClock();
  const client = createClient({ fetchImpl: async () => { n++; throw new Error("boom"); }, retries: 2, curlMode: "fetch", hostPatterns: [], defaultIntervalMs: 0, now: clock.now, sleepImpl: clock.sleep });
  const r = await client.request("https://down.example/");
  assert.equal(r.ok, false);
  assert.equal(r.status, 0);
  assert.match(r.error, /boom/);
  assert.equal(n, 3);
  const j = await client.json("https://down.example/");
  assert.equal(j.data, null);
});
