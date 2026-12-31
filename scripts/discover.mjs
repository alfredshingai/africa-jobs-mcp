#!/usr/bin/env node
// Finds where a company publishes its jobs: opens the website and likely careers pages and reports the hiring
// platforms they link to, then verifies each board by reading it. For adding a company to sources/companies.json.
//   node scripts/discover.mjs https://example.com ["Company Name"] [--hq NG] [--type tech_company]
import { http } from "../lib/http.mjs";
import { createRobots } from "../lib/robots.mjs";
import { fetchBoard, mapEmploymentType } from "../lib/ats/index.mjs";
import { parseLocations } from "../lib/location.mjs";

const args = process.argv.slice(2);
const url = args.find((a) => /^https?:\/\//.test(a));
const flag = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? (args[i + 1] ?? true) : fallback; };
const hq = flag("--hq", null);
const type = flag("--type", "tech_company");
const name = args.find((a, i) => i > 0 && !/^https?:\/\//.test(a) && !a.startsWith("--") && args[i - 1]?.startsWith("--") === false);
if (!url) { console.error("usage: node scripts/discover.mjs <website-url> [company name] [--hq NG] [--type tech_company|enterprise|ngo|global]"); process.exit(2); }

const PATTERNS = [
  ["greenhouse", /boards\.greenhouse\.io\/([a-z0-9_-]+)|job-boards\.eu\.greenhouse\.io\/([a-z0-9_-]+)|boards-api\.greenhouse\.io\/v1\/boards\/([a-z0-9_-]+)/gi],
  ["lever", /jobs\.lever\.co\/([a-z0-9_-]+)/gi],
  ["ashby", /jobs\.ashbyhq\.com\/([a-z0-9_-]+)/gi],
  ["workable", /apply\.workable\.com\/([a-z0-9_-]+)(?:\/j\/|[/"'?#]|$)/gi],
  ["smartrecruiters", /(?:careers|jobs|www)\.smartrecruiters\.com\/([A-Za-z0-9_.-]+)/gi],
  ["recruitee", /([a-z0-9-]+)\.recruitee\.com/gi],
  ["workday", /([a-z0-9-]+)\.(wd\d)\.myworkdayjobs\.com\/([A-Za-z0-9_-]+)/gi],
  ["personio", /([a-z0-9-]+)\.jobs\.personio\.(?:com|net)/gi],
];
const UNSUPPORTED = [["successfactors", /successfactors\.com|sapsf\.com|\/sfcareer/i], ["taleo", /taleo\.net/i], ["icims", /icims\.com/i], ["teamtailor", /teamtailor\.com/i], ["pinpoint", /pinpointhq\.com/i], ["eightfold", /eightfold\.ai/i], ["linkedin-only", /linkedin\.com\/jobs/i]];

const robots = createRobots(http);
const origin = new URL(url).origin;
const candidates = new Set([url, `${origin}/careers`, `${origin}/careers/`, `${origin}/jobs`, `${origin}/en/careers`, `${origin}/about/careers`, `${origin}/company/careers`, `${origin}/work-with-us`, `${origin}/join-us`]);
const found = new Map();
const seen = new Set();
const unsupported = new Set();
let pages = 0;
for (const target of candidates) {
  if (seen.has(target)) continue;
  seen.add(target);
  const check = await robots.check(target, "africa-jobs-mcp");
  if (!check.allowed) { console.log(`  · ${target}: robots.txt disallows (${check.matched})`); continue; }
  const r = await http.request(target, { headers: { accept: "text/html" } });
  if (!r.ok) { console.log(`  · ${target}: HTTP ${r.status}`); continue; }
  pages++;
  if (new URL(r.url).host !== new URL(target).host) console.log(`  · ${target} -> ${r.url} (off-site)`);
  const html = r.text;
  for (const [ats, re] of PATTERNS) for (const m of html.matchAll(re)) {
    const board = ats === "workday" ? `${m[1]}/${m[2]}/${m[3]}` : (m[1] ?? m[2] ?? m[3]).replace(/[/"'?#].*$/, "");
    if (!board || /^(api|v1|widget|embed|apply|j|o|jobs)$/i.test(board)) continue;
    if (!found.has(board)) found.set(board, ats);
  }
  for (const [label, re] of UNSUPPORTED) if (re.test(html)) unsupported.add(label);
  // follow same-site links that look like careers pages
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const text = m[2].replace(/<[^>]+>/g, " ").toLowerCase();
    let href = m[1];
    try { href = new URL(href, r.url).href; } catch { continue; }
    if (new URL(href).origin === origin && /career|jobs|join|work-with|hiring|vacanc|recruit|opportunit|carri|emploi|trabalhe|وظائف|عمل/i.test(text + " " + href) && !seen.has(href) && seen.size < 12) candidates.add(href);
  }
}
console.log(`Read ${pages} page(s) of ${origin}; ${found.size} board(s) linked${unsupported.size ? `; uses unsupported: ${[...unsupported].join(", ")}` : ""}`);
let entry = null;
for (const [board, ats] of found) {
  const result = await fetchBoard(ats, board, { http, robots, limits: { maxPostingsPerBoard: 40 }, keep: () => true });
  if (!result.ok) { console.log(`  ✗ ${ats}:${board} — ${result.error}`); continue; }
  const africa = result.postings.filter((p) => parseLocations(p.locationStrings, { hq, structured: p.structuredLocations }).scope === "africa").length;
  console.log(`  ✓ ${ats}:${board} — ${result.postings.length} postings, ${africa} in Africa${result.boardName ? `, board name "${result.boardName}"` : ""}`);
  if (!entry && africa > 0) entry = { board, ats };
  for (const p of result.postings.slice(0, 3)) console.log(`      · ${p.title.slice(0, 60)} — ${p.locationStrings.join("; ").slice(0, 50)} — ${mapEmploymentType(p.employmentType) ?? p.employmentType ?? ""}`);
}
if (entry) {
  const slug = (name ?? new URL(url).hostname.replace(/^www\./, "")).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  console.log(`\nSuggested entry for sources/companies.json:\n` + JSON.stringify({ slug, name: name ?? new URL(url).hostname.replace(/^www\./, ""), website: origin, hq, type, boards: [{ ats: entry.ats, board: entry.board }] }, null, 2));
} else console.log("\nNo Africa-located postings found on the boards linked from this site.");
process.exit(0);
