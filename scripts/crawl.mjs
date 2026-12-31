#!/usr/bin/env node
// Rebuilds data/ from every board in sources/companies.json.
//   node scripts/crawl.mjs                 full crawl, writes data/
//   node scripts/crawl.mjs --dry-run       crawl, print the summary, write nothing
//   node scripts/crawl.mjs --only slug,slug [--dry-run]
//                                            with --dry-run: read just those boards and report
//                                            without: refresh those boards inside the existing index
//   node scripts/crawl.mjs --concurrency 3 --max-postings 150
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { crawl, validateSources, sortJobs, summarize, STALE_DAYS } from "../lib/crawl.mjs";
import { boardKey } from "../lib/ats/index.mjs";
import { http } from "../lib/http.mjs";
import { createRobots } from "../lib/robots.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "data");

const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? (args[i + 1] ?? true) : fallback; };
const dryRun = args.includes("--dry-run");
const only = String(flag("--only", "")).split(",").map((s) => s.trim()).filter(Boolean);
const concurrency = Number(flag("--concurrency", 3));
const maxPostings = Number(flag("--max-postings", 0)) || undefined;
const limits = maxPostings ? { maxPostingsPerBoard: maxPostings } : {};

const readJson = async (path, fallback = null) => { try { return JSON.parse(await readFile(path, "utf8")); } catch { return fallback; } };
const log = (s) => process.stderr.write(s + "\n");

const sourceDoc = await readJson(join(ROOT, "sources", "companies.json"));
if (!sourceDoc) { log("sources/companies.json is missing or invalid JSON"); process.exit(2); }
const { companies, errors } = validateSources(sourceDoc);
if (errors.length) { log("sources/companies.json has problems:\n  " + errors.join("\n  ")); process.exit(2); }

const previous = { jobs: (await readJson(join(DATA, "jobs.json")))?.jobs ?? [], descriptions: (await readJson(join(DATA, "descriptions.json")))?.descriptions ?? {} };
const now = new Date();
log(`Crawling ${companies.length} companies (${companies.reduce((n, c) => n + c.boards.length, 0)} boards), concurrency ${concurrency}${only.length ? `, only ${only.join(", ")}` : ""} ...`);
const result = await crawl({ companies, previous, now, concurrency, only, limits, log, robots: createRobots(http), http });

const s = result.stats;
log("");
log(`Done in ${Math.round(result.durationMs / 1000)}s — ${result.stats.postings_total} postings kept, ${result.stats.postings_africa_located} in Africa, ${result.stats.companies_with_postings} companies`);
log(`Boards: ${s.boards_ok} ok, ${s.boards_failed} failed, ${s.boards_gone} gone. HTTP requests: ${http.stats.requests}, retries ${http.stats.retries}.`);
if (Object.keys(s.dropped).length) log("Left out: " + Object.entries(s.dropped).map(([k, v]) => `${k}=${v}`).join(", "));
log("By country: " + Object.entries(s.by_country).map(([k, v]) => `${k}:${v}`).join(" "));
if (dryRun) { log("(dry run: nothing written)"); process.exit(0); }

// --only without --dry-run refreshes those boards inside the existing index: every other board keeps its
// postings and report as they were. This is how a newly added employer is read without touching 60 boards.
let { jobs: allJobs, descriptions: allDescriptions, boards: allBoards, stats: s2 } = result;
if (only.length) {
  const prevIndex = await readJson(join(DATA, "jobs.json"));
  const prevDesc = await readJson(join(DATA, "descriptions.json"));
  const crawled = new Set(result.boards.map((b) => b.key));
  const untouched = previous.jobs.filter((j) => !crawled.has(boardKey(j.ats, j.board)));
  const untouchedBoards = (prevIndex?.boards ?? []).filter((b) => !crawled.has(b.key))
    .map(({ key, ok, status, error, total, kept, truncated, carried_stale, removed, notes }) => ({ company: key, name: key, key, ok, status, error, total, kept, truncated, carried: carried_stale, removed, notes }));
  allJobs = [...untouched, ...result.jobs];
  allDescriptions = { ...(prevDesc?.descriptions ?? {}), ...result.descriptions };
  allBoards = [...untouchedBoards, ...result.boards].sort((a, b) => a.key.localeCompare(b.key));
  s2 = summarize(allJobs, allBoards, result.stats.dropped, companies);
  log(`Refreshed ${crawled.size} board(s); ${untouched.length} postings of the other boards kept as they were.`);
}

await mkdir(DATA, { recursive: true });
const jobs = sortJobs(allJobs);
const index = {
  schema: 1,
  as_of: result.asOf,
  stale_policy: `a board that fails keeps its previous postings for up to ${STALE_DAYS} days (marked stale)`,
  stats: s2,
  companies: companies.map((c) => ({ slug: c.slug, name: c.name, website: c.website ?? null, hq: c.hq ?? null, type: c.type, boards: c.boards.map((b) => `${b.ats}:${b.board}`) })),
  boards: allBoards.map(({ key, ok, status, error, total, kept, truncated, carried, removed, notes }) => ({ key, ok, status, error: error ?? null, total: total ?? null, kept: kept ?? 0, truncated: Boolean(truncated), carried_stale: carried ?? 0, removed: removed ?? 0, notes: notes ?? [] })),
  jobs,
};
await writeFile(join(DATA, "jobs.json"), JSON.stringify(index) + "\n");
await writeFile(join(DATA, "descriptions.json"), JSON.stringify({ schema: 1, as_of: result.asOf, descriptions: allDescriptions }) + "\n");
await writeFile(join(DATA, "llms.txt"), llmsTxt(index));
log(`Wrote data/jobs.json (${(JSON.stringify(index).length / 1024).toFixed(0)} KB), data/descriptions.json (${(JSON.stringify(allDescriptions).length / 1024).toFixed(0)} KB), data/llms.txt`);

function llmsTxt({ as_of, stats, jobs }) {
  const countries = Object.entries(stats.by_country).slice(0, 12).map(([c, n]) => `${c}: ${n}`).join(", ");
  const roles = Object.entries(stats.by_role).slice(0, 10).map(([r, n]) => `${r}: ${n}`).join(", ");
  return [
    "# Africa Jobs MCP",
    "",
    `> An open index of tech jobs across Africa, built for AI agents. Data as of ${as_of}.`,
    "",
    `${stats.postings_total} open postings from ${stats.companies_with_postings} employers (${stats.postings_africa_located} located in Africa, ${stats.postings_tech_roles} in technical roles).`,
    `By country: ${countries}.`,
    `By role: ${roles}.`,
    "",
    "## How to use it",
    "- MCP server: tools `search_jobs`, `get_jobs`, `match_jobs`, `similar_jobs`, `list_filters` (stdio and Streamable HTTP).",
    "- Raw data: data/jobs.json (index) and data/descriptions.json (posting text).",
    "- Every posting links back to the employer's own page; apply there. Nothing here is an offer of employment.",
    "",
    "## Where it comes from",
    "Only the public job boards employers publish on (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee, Workday), read politely under each platform's robots.txt. See sources/companies.json and METHODOLOGY.md.",
    "",
  ].join("\n");
}
