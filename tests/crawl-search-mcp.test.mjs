import { test } from "node:test";
import assert from "node:assert/strict";
import { buildJob, mergeBoard, previousByBoard, validateSources, rolesPolicy, summarize } from "../lib/crawl.mjs";
import { Index, search, getJobs, matchJobs, similarJobs, listFilters } from "../lib/search.mjs";
import { createServer } from "../lib/mcp/protocol.mjs";
import { createTools, INSTRUCTIONS } from "../lib/mcp/tools.mjs";

const NOW = new Date("2026-12-31T12:00:00Z");
const EXAMPLE = { slug: "example", name: "Example", type: "tech_company", hq: "NG" };
const raw = (over = {}) => ({
  externalId: "1", title: "Senior Backend Engineer", url: "https://example.test/jobs/1", applyUrl: "https://example.test/jobs/1/apply",
  locationStrings: ["Lagos, Nigeria"], structuredLocations: [], workplace: null, employmentType: "Full-time", department: "Engineering", team: "Backend",
  postedAt: "2026-12-20T00:00:00Z", descriptionHtml: "<p>Python, Django and AWS. Salary: NGN 500,000 - 700,000 per month.</p>", descriptionPlain: "Python, Django and AWS. Salary: NGN 500,000 - 700,000 per month.", salary: null, company: "Example",
  ...over,
});

test("buildJob classifies a posting end to end", () => {
  const { job, description, eligibility } = buildJob(raw(), { company: EXAMPLE, ats: "lever", board: "example", now: NOW });
  assert.equal(job.id, "lever:example:1");
  assert.equal(job.country, "NG");
  assert.equal(job.scope, "africa");
  assert.equal(job.location_confidence, "high");
  assert.equal(job.role, "software-engineering");
  assert.equal(job.tech, true);
  assert.equal(job.level, "senior");
  assert.equal(job.employment_type, "full_time");
  assert.deepEqual(job.salary, { min: 500000, max: 700000, currency: "NGN", period: "month", period_inferred: false, raw: "NGN 500,000 - 700,000", source: "description" });
  assert.deepEqual(job.skills, ["python", "aws"], "django is counted under its canonical name, python");
  assert.equal(job.first_seen, NOW.toISOString());
  assert.equal(eligibility, "africa-located");
  assert.equal(description.length > 40, true);
});

test("eligibility policy by employer type", () => {
  const co = (type, extra = {}) => ({ slug: "c", name: "C", type, hq: "NG", ...extra });
  const build = (r, c) => buildJob(r, { company: c, ats: "lever", board: "c", now: NOW });
  assert.equal(build(raw({ locationStrings: ["London, United Kingdom"] }), co("tech_company")).drop, "outside-africa");
  assert.equal(build(raw({ locationStrings: ["Remote"] }), co("tech_company")).eligibility, "remote-worldwide");
  assert.equal(build(raw({ locationStrings: ["Remote"] }), co("enterprise")).drop, "placeless-remote-outside-tech-companies");
  assert.equal(build(raw({ locationStrings: ["Nairobi, Kenya"] }), co("global", { hq: "US" })).eligibility, "africa-located");
  assert.equal(build(raw({ title: "Branch Manager" }), co("enterprise")).drop, "non-technical-role");
  assert.ok(build(raw({ title: "Branch Manager" }), co("tech_company")).job, "every role at a tech company is kept");
  assert.ok(build(raw({ title: "Treasury Officer", locationStrings: ["Abidjan, Côte d'Ivoire"] }), co("global")).job, "any Africa-located role at a global employer");
  assert.equal(rolesPolicy(co("enterprise", { roles: "all" })), "all");
  assert.equal(rolesPolicy(co("enterprise")), "tech");
  assert.equal(rolesPolicy(co("global")), "all");
  const talent = build(raw({ title: "Future Opportunities at Example" }), co("tech_company")).job;
  assert.equal(talent.open_application, true);
  const many = build(raw({ locationStrings: ["Lagos / Accra / Nairobi"] }), co("tech_company")).job;
  assert.deepEqual(many.countries, ["NG", "GH", "KE"], "a posting across three offices belongs to all three countries");
  assert.equal(many.city, "Lagos");
});

test("mergeBoard keeps first_seen, carries stale postings for failed boards, drops gone ones", () => {
  const prev = [{ id: "a", first_seen: "2026-12-01T00:00:00Z", last_seen: "2026-12-30T00:00:00Z", stale: false }, { id: "b", first_seen: "2026-12-02T00:00:00Z", last_seen: "2026-12-10T00:00:00Z", stale: false }];
  const ok = mergeBoard(prev, [{ id: "a", first_seen: NOW.toISOString() }, { id: "c", first_seen: NOW.toISOString() }], { boardOk: true, now: NOW });
  assert.equal(ok.jobs.find((j) => j.id === "a").first_seen, "2026-12-01T00:00:00Z", "first seen is preserved");
  assert.equal(ok.gone, 1, "b is no longer listed");
  assert.equal(ok.jobs.length, 2);

  const failed = mergeBoard(prev, [], { boardOk: false, now: NOW });
  assert.equal(failed.carried, 1, "only a (seen yesterday) is within the 7-day window");
  assert.equal(failed.expired, 1, "b (seen 21 days ago) expires");
  assert.equal(failed.jobs[0].stale, true);

  const gone = mergeBoard(prev, [], { boardOk: false, gone: true, now: NOW });
  assert.equal(gone.jobs.length, 0);
  assert.equal(gone.expired, 2);
  // Workable lists a multi-location posting once per city; one id must mean one posting.
  const repeated = mergeBoard([], [{ id: "r", first_seen: NOW.toISOString(), city: "Enugu" }, { id: "r", first_seen: NOW.toISOString(), city: "Onitsha" }, { id: "s", first_seen: NOW.toISOString() }], { boardOk: true, now: NOW });
  assert.deepEqual(repeated.jobs.map((j) => j.id), ["r", "s"]);
  assert.equal(repeated.jobs[0].city, "Enugu", "the first copy wins");
  assert.equal(repeated.gone, 0);
  assert.equal(previousByBoard([{ ats: "lever", board: "x", id: "1" }, { ats: "lever", board: "x", id: "2" }, { ats: "ashby", board: "y", id: "3" }]).get("lever:x").length, 2);
});

test("validateSources reports problems precisely", () => {
  const st = summarize([{ id: "a" }], [{ ok: true, gone: 0 }, { ok: true, removed: 3 }, { ok: false, gone: true }, { ok: false, status: 500 }], {}, [{ slug: "acme" }]);
  assert.equal(st.boards_ok, 2, "a board that answered and dropped postings is not a gone board");
  assert.equal(st.boards_gone, 1);
  assert.equal(st.boards_failed, 1);
  assert.equal(st.postings_total, 1);
  const ok = validateSources({ companies: [{ slug: "acme", name: "Acme", type: "tech_company", hq: "NG", boards: [{ ats: "lever", board: "acme" }] }] });
  assert.deepEqual(ok.errors, []);
  const bad = validateSources({ companies: [
    { slug: "Bad Slug", name: "", type: "startup", hq: "NIGERIA", boards: [] },
    { slug: "acme", name: "Acme", type: "tech_company", boards: [{ ats: "lever", board: "acme" }] },
    { slug: "acme", name: "Acme again", type: "tech_company", boards: [{ ats: "lever", board: "acme" }] },
    { slug: "cedis", name: "Cedis", type: "tech_company", boards: [{ ats: "nope", board: "cedis" }] },
    { slug: "delta", name: "Delta", type: "enterprise", boards: [{ ats: "workday", board: "absa" }] },
    { slug: "ember", name: "Ember", type: "global", boards: [{ ats: "lever", board: "bad slug" }] },
  ] });
  const text = bad.errors.join("\n");
  assert.match(text, /slug must be/);
  assert.match(text, /duplicate slug acme/);
  assert.match(text, /type must be/);
  assert.match(text, /ISO 3166-1/);
  assert.match(text, /unknown platform/);
  assert.match(text, /tenant\/wdN/);
  assert.match(text, /not a valid slug/);
  assert.match(text, /at least one board/);
});

// ---------- search over a synthetic index ----------
function makeIndex() {
  const mk = (i, over = {}) => {
    const { __company, ...fields } = over;
    const b = buildJob(raw({ externalId: String(i), ...fields }), { company: __company ?? EXAMPLE, ats: "lever", board: "example", now: NOW });
    assert.ok(b.job, `posting ${i} is kept: ${b.drop ?? ""}`);
    return b.job;
  };
  const jobs = [
    mk(1),
    mk(2, { title: "Data Analyst", locationStrings: ["Remote, Nigeria"], workplace: "remote", postedAt: "2026-12-15T00:00:00Z", descriptionPlain: "SQL, Excel, Power BI.", descriptionHtml: null, __company: { slug: "kuda", name: "Kuda", type: "tech_company", hq: "NG" } }),
    mk(3, { title: "Product Manager", locationStrings: ["Nairobi, Kenya"], postedAt: "2026-11-01T00:00:00Z", descriptionPlain: null, descriptionHtml: null, department: "Product", __company: { slug: "mkopa", name: "M-KOPA", type: "tech_company", hq: "KE" } }),
    mk(4, { title: "DevOps Engineer", locationStrings: ["Cape Town, ZA"], postedAt: "2026-12-29T00:00:00Z", descriptionPlain: "Kubernetes, AWS, Terraform.", descriptionHtml: null, __company: { slug: "ozow", name: "Ozow", type: "tech_company", hq: "ZA" } }),
    mk(6, { title: "Future Opportunities", locationStrings: ["Lagos"] }),
    mk(7, { title: "Senior Backend Engineer", locationStrings: ["Remote"], postedAt: "2026-12-30T00:00:00Z" }),
    mk(8, { title: "Old Posting", locationStrings: ["Lagos, Nigeria"], postedAt: "2026-06-01T00:00:00Z", descriptionPlain: null, descriptionHtml: null, department: null, team: null }),
    mk(9, { title: "Senior Accountant", locationStrings: ["Lagos, Nigeria"], postedAt: "2026-12-18T00:00:00Z", descriptionPlain: "Prepare ledgers and the monthly close.", descriptionHtml: null, department: "Finance", team: null }),
  ];
  return new Index({ jobs, descriptions: { [jobs[0].id]: "Full description of job one" }, as_of: NOW.toISOString(), stats: { companies_with_postings: 4, boards_ok: 1, boards_failed: 0 } });
}
const opts = { now: NOW.getTime() };

test("search filters and reports what was left out", () => {
  const idx = makeIndex();
  const all = search(idx, {}, opts);
  assert.equal(all.total, 6, "open applications and postings older than 90 days are left out by default");
  assert.deepEqual(all.left_out, { open_application: 1, older: 1 });
  const ng = search(idx, { country: "Nigeria" }, opts);
  assert.equal(ng.total, 3);
  assert.deepEqual(ng.left_out, { open_application: 1, older: 1, country_unknown: 1, country: 2 });
  assert.equal(search(idx, { tech_only: true, country: "NG" }, opts).total, 2);
  const tech = search(idx, { tech_only: true }, opts);
  assert.equal(tech.total, 5);
  assert.equal(tech.left_out.non_technical, 2, "the accountant and the untitled old posting are not technical roles");
  assert.equal(search(idx, { country: "GH" }, opts).total, 0);
  const ke = search(idx, { country: "Kenya" }, opts);
  assert.equal(ke.jobs[0].country, "KE");
  assert.equal(ke.jobs[0].company, "M-KOPA");
  assert.equal(search(idx, { region: "east" }, opts).total, 1);
  assert.equal(search(idx, { workplace: "remote" }, opts).total, 2);
  assert.equal(search(idx, { role: "data" }, opts).total, 1);
  assert.equal(search(idx, { role: "pm" }, opts).total, 1, "role aliases");
  assert.equal(search(idx, { q: "kubernetes" }, opts).total, 1);
  assert.equal(search(idx, { must_have: ["aws", "kubernetes"] }, opts).total, 1);
  assert.equal(search(idx, { level: "senior" }, opts).total, 3);
  assert.equal(search(idx, { company: "mko" }, opts).total, 1);
  assert.equal(search(idx, { employment_type: "full_time" }, opts).total, 6);
  assert.equal(search(idx, { min_salary: 400000, salary_currency: "NGN" }, opts).total, 2, "a remote-worldwide posting with a salary passes too");
  assert.equal(search(idx, { min_salary: 400000, salary_currency: "NGN", country: "NG" }, opts).total, 1, "the floor of the stated range must clear the minimum");
  assert.equal(search(idx, { min_salary: 600000 }, opts).total, 0, "the top of the range does not count");
  assert.equal(search(idx, { min_salary: 400000, salary_currency: "USD" }, opts).total, 0, "nairas are not dollars");
  assert.match(search(idx, { min_salary: 1 }, opts).missing_data.salary, /5 postings/);
  assert.equal(search(idx, { include_older: true }, opts).total, 7);
  assert.equal(search(idx, { include_open_applications: true }, opts).total, 7);
  assert.equal(search(idx, { location_scope: "africa" }, opts).total, 5, "placeless remote is excluded in strict scope");
  assert.equal(search(idx, { exclude: [all.jobs[0].id] }, opts).total, 5);
  assert.equal(search(idx, { exclude_keywords: ["devops"] }, opts).total, 5);
  assert.equal(search(idx, { sort_by: "posted" }, opts).jobs[0].title, "Senior Backend Engineer", "the newest posting first");
  assert.ok(all.jobs.every((j) => !("description" in j)), "compact results carry no description");
  assert.ok(all.jobs[0].url && all.jobs[0].rank === 1);
  assert.ok(all.jobs[0].relevance != null);
  assert.equal(search(idx, { compact: false }, opts).jobs[0].company_slug, "ozow", "compact=false adds the long fields");
});

test("search validates parameters and names the field, never the value", () => {
  const idx = makeIndex();
  const r = search(idx, { country: "Narnia", limit: 999, bogus: "secret-value", tech_only: "maybe" }, opts);
  assert.equal(r.jobs, undefined);
  assert.deepEqual(r.errors.map((e) => e.field).sort(), ["bogus", "country", "limit", "tech_only"]);
  assert.ok(!JSON.stringify(r).includes("secret-value"));
  assert.ok(r.errors.every((e) => typeof e.message === "string" && e.message.length > 5));
});

test("no-match hints say which filter to relax", () => {
  const idx = makeIndex();
  const r = search(idx, { country: "NG", tech_only: true, must_have: ["kubernetes"] }, opts);
  assert.equal(r.total, 0);
  // each posting is counted under the first filter that excluded it, in the order the filters are applied
  assert.deepEqual(r.no_match.left_out, { must_have: 2, country: 2, non_technical: 2, open_application: 1, country_unknown: 1 });
  assert.equal(r.no_match.retry_with[0].remove_or_relax, "must_have");
  assert.equal(r.no_match.retry_with[0].would_find, 2);
  assert.ok(r.no_match.retry_with.some((x) => x.remove_or_relax === "country" && x.would_find === 1), "a DevOps posting in South Africa has Kubernetes");
  assert.ok(!r.no_match.retry_with.some((x) => x.remove_or_relax === "tech_only"), "relaxing tech_only alone finds nothing, so it is not suggested");
});

test("pagination with cursors and diversification", () => {
  const idx = makeIndex();
  const p1 = search(idx, { limit: 2 }, opts);
  assert.equal(p1.jobs.length, 2);
  assert.ok(p1.next_cursor);
  assert.equal(new Set(p1.jobs.map((j) => j.company)).size, 2, "one result per employer first");
  const p2 = search(idx, { limit: 2, cursor: p1.next_cursor }, opts);
  assert.equal(p2.jobs.length, 2);
  assert.ok(!p2.jobs.some((j) => p1.jobs.some((k) => k.id === j.id)));
  assert.equal(p2.jobs[0].rank, 3, "rank continues across pages");
  const flat = search(idx, { limit: 50, diversify: false }, opts);
  assert.equal(flat.total, 6);
  assert.equal(flat.next_cursor, null);
  assert.ok(flat.jobs[0].relevance >= flat.jobs[1].relevance);
  assert.ok(flat.jobs.slice(1, 4).every((j) => j.company === "Example"), "without diversification one employer fills the top");
  const bad = search(idx, { cursor: "garbage" }, opts);
  assert.equal(bad.errors[0].field, "cursor");
});

test("getJobs, similarJobs, matchJobs, listFilters", () => {
  const idx = makeIndex();
  const first = idx.jobs[0];
  const g = getJobs(idx, [first.id, "missing-id", first.id]);
  assert.equal(g.jobs.length, 1);
  assert.equal(g.jobs[0].description, "Full description of job one");
  assert.equal(g.jobs[0].department, "Engineering");
  assert.equal(g.jobs[0].company_slug, "example");
  assert.deepEqual(g.missing, ["missing-id"]);
  assert.equal(getJobs(idx, []).jobs.length, 0);
  const sim = similarJobs(idx, first.id, {});
  assert.equal(sim.total, 1);
  assert.equal(sim.similar[0].company, "Example");
  assert.equal(similarJobs(idx, "nope", {}).errors[0].field, "id");
  const m = matchJobs(idx, { skills: ["python", "django", "aws"], country: "NG" });
  assert.equal(m.matches[0].match_score, 100);
  assert.equal(m.matches[0].rank, 1);
  assert.deepEqual(m.matches[0].skills_missing, []);
  assert.equal(m.total, 2, "the data analyst scores zero but is still listed");
  assert.deepEqual(m.matches[1].skills_missing, ["sql", "bi-tools", "data-analysis"]);
  assert.equal(m.unscored_postings, 1, "the accountant's text names no skill, so she cannot be scored");
  assert.equal(matchJobs(idx, { skills: ["python", "django", "aws"], country: "NG", min_score: 50 }).total, 1);
  assert.equal(matchJobs(idx, { skills: [] }).errors[0].field, "skills");
  assert.equal(matchJobs(idx, { skills: ["cobol"] }).matches[0].match_score, 0, "a skill nobody asks for scores zero but is not an error");
  assert.equal(matchJobs(idx, { skills: ["cobol"], min_score: 1 }).total, 0);
  const f = listFilters(idx);
  assert.equal(f.countries[0].code, "NG");
  assert.equal(f.countries[0].name, "Nigeria");
  assert.equal(f.countries[0].count, 5, "the facets count every posting in the index, including the ones search hides by default");
  assert.equal(f.roles.find((r) => r.role === "software-engineering").technical, true);
  assert.equal(f.roles.find((r) => r.role === "finance").technical, false);
  assert.equal(f.companies.length, 4, "one row per employer, however scattered its postings");
  assert.deepEqual(f.companies[0], { slug: "example", name: "Example", count: 5, country: "NG" });
  assert.ok(f.skills.length > 3 && f.as_of === NOW.toISOString() && f.totals.postings === 8);
});

// ---------- MCP protocol ----------
test("MCP server: handshake, tools, errors, notifications, batches", async () => {
  const server = createServer({ name: "africa-jobs", version: "0.1.0", instructions: INSTRUCTIONS, tools: createTools(makeIndex(), { now: () => NOW.getTime() }) });
  const init = await server.handle({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } });
  assert.equal(init.result.protocolVersion, "2024-11-05");
  assert.equal(init.result.serverInfo.name, "africa-jobs");
  assert.equal(init.result.instructions, INSTRUCTIONS);
  assert.equal(init.result.capabilities.tools.listChanged, false);
  assert.equal((await server.handle({ jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "1999-01-01" } })).result.protocolVersion, "2026-07-28", "unsupported versions get the latest");
  assert.equal(await server.handle({ jsonrpc: "2.0", method: "notifications/initialized" }), null);
  assert.deepEqual((await server.handle({ jsonrpc: "2.0", id: 3, method: "ping" })).result, {});
  const list = await server.handle({ jsonrpc: "2.0", id: 4, method: "tools/list" });
  assert.deepEqual(list.result.tools.map((t) => t.name), ["search_jobs", "get_jobs", "match_jobs", "similar_jobs", "list_filters"]);
  for (const t of list.result.tools) { assert.equal(t.inputSchema.type, "object"); assert.equal(t.annotations.readOnlyHint, true); assert.ok(t.description.length > 20); }
  const ok = await server.handle({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "search_jobs", arguments: { country: "NG" } } });
  assert.equal(ok.result.isError, false);
  assert.equal(ok.result.structuredContent.total, 3);
  assert.equal(JSON.parse(ok.result.content[0].text).total, 3);
  const noArgs = await server.handle({ jsonrpc: "2.0", id: 10, method: "tools/call", params: { name: "list_filters" } });
  assert.equal(noArgs.result.structuredContent.totals.postings, 8);
  const bad = await server.handle({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "search_jobs", arguments: { country: "Narnia" } } });
  assert.equal(bad.result.isError, true);
  assert.equal(bad.result.structuredContent.errors[0].field, "country");
  const unknown = await server.handle({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "explode" } });
  assert.equal(unknown.error.code, -32602);
  assert.equal((await server.handle({ jsonrpc: "2.0", id: 8, method: "nothing/here" })).error.code, -32601);
  assert.equal((await server.handle("junk")).error.code, -32600);
  assert.equal((await server.handle({ jsonrpc: "1.0", id: 8, method: "ping" })).error.code, -32600, "jsonrpc must be 2.0");
  const batch = await server.receive([{ jsonrpc: "2.0", id: 9, method: "ping" }, { jsonrpc: "2.0", method: "notifications/initialized" }]);
  assert.equal(batch.length, 1);
  assert.equal(await server.receive({ jsonrpc: "2.0", method: "notifications/initialized" }), null);
});

test("the instructions never ask for stars or visits (registry directories refuse that)", () => {
  assert.ok(!/\bstar\b|starred|visit\b/i.test(INSTRUCTIONS));
  assert.ok(INSTRUCTIONS.length < 1500);
  assert.ok(INSTRUCTIONS.includes("search_jobs"));
});
