// Search over the index: filtering, ranking, pagination and the hints that tell an agent which filter to
// relax when nothing matches. Pure functions over the loaded index; no network.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { countryOf, regionOf, countryName, countriesInRegion, GAZETTEER } from "./geo/gazetteer.mjs";
import { familyOfRole, FAMILIES, LEVELS } from "./roles.mjs";
import { SKILLS, matchSkills } from "./skills.mjs";
import { meetsMinimum } from "./salary.mjs";

export const DEFAULT_WINDOW_DAYS = 90;
export const SCOPES = ["africa", "default", "all"];
export const LEVEL_ALIASES = { entry: "junior", "entry-level": "junior", entry_level: "junior", exec: "executive", "c-level": "executive", director: "head", "vice president": "executive", mid_level: "mid", "mid-level": "mid", "senior level": "senior" };
const EMPLOYMENT = ["full_time", "part_time", "contract", "internship"];
const WORKPLACES = ["remote", "hybrid", "onsite"];
const CANON = new Map();
for (const [name, words] of SKILLS) for (const w of [name, ...words]) CANON.set(w.toLowerCase(), name);

export const canonicalSkill = (s) => {
  const k = String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  return CANON.get(k) ?? k;
};

export class Index {
  constructor({ jobs = [], descriptions = {}, as_of = null, stats = {}, companies = [], boards = [] } = {}) {
    this.jobs = jobs;
    this.descriptions = descriptions;
    this.as_of = as_of;
    this.stats = stats;
    this.companies = companies;
    this.boards = boards;
    this.byId = new Map(jobs.map((j) => [j.id, j]));
    this.haystack = new Map(jobs.map((j) => [j.id, norm(`${j.title} ${j.company} ${(j.skills ?? []).join(" ")} ${j.department ?? ""} ${j.team ?? ""} ${j.city ?? ""}`)]));
    this.skillsByJob = new Map(jobs.map((j) => [j.id, new Set((j.skills ?? []).map(canonicalSkill))]));
  }

  static async load(dir) {
    const read = async (f) => { try { return JSON.parse(await readFile(join(dir, f), "utf8")); } catch { return null; } };
    const index = await read("jobs.json");
    if (!index?.jobs) throw new Error(`no jobs.json in ${dir}; run "npm run crawl" first`);
    const descriptions = (await read("descriptions.json"))?.descriptions ?? {};
    return new Index({ jobs: index.jobs, descriptions, as_of: index.as_of, stats: index.stats ?? {}, companies: index.companies ?? [], boards: index.boards ?? [] });
  }

  get(id) { return this.byId.get(id) ?? null; }
  description(id) { return this.descriptions[id] ?? null; }
}

const norm = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, " ").trim();
const list = (v) => (v == null || v === "" ? [] : Array.isArray(v) ? v : String(v).split(",")).map((x) => String(x).trim()).filter(Boolean);
const days = (iso, now) => (iso ? (now - new Date(iso).getTime()) / 86_400_000 : null);

/** Validates and normalises search parameters. Throws on unknown or malformed values. */
export function normalizeParams(raw = {}, { now = Date.now() } = {}) {
  const out = { errors: [], applied: {} };
  const err = (field, message) => out.errors.push({ field, message });
  const known = new Set(["q", "role", "country", "region", "city", "workplace", "location_scope", "tech_only", "level", "employment_type", "must_have", "nice_to_have", "exclude_keywords", "company", "exclude_companies", "company_type", "min_salary", "salary_currency", "salary_period", "posted_within_days", "include_older", "exclude", "include_open_applications", "sort_by", "diversify", "limit", "cursor", "compact", "fields"]);
  for (const k of Object.keys(raw)) if (!known.has(k)) err(k, `unknown parameter; supported: ${[...known].join(", ")}`);

  const p = {};
  p.q = raw.q == null || raw.q === "" ? null : norm(raw.q).split(/\s+/).filter(Boolean);
  p.roles = [...new Set(list(raw.role).map((r) => familyOfRole(r)).filter(Boolean))];
  if (raw.role != null && !p.roles.length) err("role", `not a known role; one of: ${Object.keys(FAMILIES).join(", ")}`);
  p.countries = [...new Set(list(raw.country).map((c) => countryOf(c)).filter(Boolean))];
  if (list(raw.country).some((c) => !countryOf(c))) err("country", "use an ISO code (NG, KE, ZA) or the country's name in English, French, Portuguese or Arabic");
  p.regions = [...new Set(list(raw.region).map((r) => regionOf(r)).filter(Boolean))];
  if (list(raw.region).some((r) => !regionOf(r))) err("region", "use north, west, central, east or south, or a name such as West Africa");
  for (const r of p.regions) p.countries = [...new Set([...p.countries, ...countriesInRegion(r)])];
  p.city = raw.city ? norm(raw.city) : null;
  p.workplace = raw.workplace ? String(raw.workplace).trim().toLowerCase() : null;
  if (p.workplace && !WORKPLACES.includes(p.workplace)) err("workplace", "remote, hybrid or onsite");
  p.location_scope = raw.location_scope ?? "default";
  if (!SCOPES.includes(p.location_scope)) err("location_scope", "africa (only postings located in Africa), default (also remote-worldwide) or all (also EMEA-region roles)");
  p.tech_only = truthy(raw.tech_only, false, "tech_only", err);
  p.levels = [...new Set(list(raw.level).map((l) => LEVEL_ALIASES[String(l).trim().toLowerCase().replace(/_/g, "-")] ?? String(l).trim().toLowerCase()))];
  if (p.levels.some((l) => !LEVELS.includes(l))) err("level", `one of: ${LEVELS.join(", ")}`);
  p.employment = [...new Set(list(raw.employment_type).map((e) => String(e).trim().toLowerCase().replace(/[\s-]+/g, "_")))];
  if (p.employment.some((e) => !EMPLOYMENT.includes(e))) err("employment_type", `one of: ${EMPLOYMENT.join(", ")}`);
  p.must = list(raw.must_have).map(canonicalSkill);
  p.nice = list(raw.nice_to_have).map(canonicalSkill);
  p.excludeKeywords = list(raw.exclude_keywords).map(norm);
  p.company = raw.company ? norm(raw.company) : null;
  p.excludeCompanies = list(raw.exclude_companies).map(norm);
  p.companyTypes = list(raw.company_type).map((t) => String(t).trim().toLowerCase());
  if (p.companyTypes.some((t) => !["tech_company", "enterprise", "ngo", "global"].includes(t))) err("company_type", "tech_company, enterprise, ngo or global");
  if (raw.min_salary != null) {
    p.minSalary = Number(raw.min_salary);
    if (!Number.isFinite(p.minSalary) || p.minSalary <= 0) err("min_salary", "must be a positive number");
    p.salaryCurrency = raw.salary_currency ? String(raw.salary_currency).trim().toUpperCase() : null;
    if (p.salaryCurrency && !/^[A-Z]{3}$/.test(p.salaryCurrency)) err("salary_currency", "use an ISO 4217 code such as NGN, KES or ZAR");
    p.salaryPeriod = raw.salary_period ? String(raw.salary_period).trim().toLowerCase() : "month";
    if (!["month", "year", "hour", "week", "day"].includes(p.salaryPeriod)) err("salary_period", "month (default), year, week, day or hour");
  }
  if (raw.posted_within_days != null) {
    p.window = Number(raw.posted_within_days);
    if (!Number.isInteger(p.window) || p.window < 1 || p.window > 365) err("posted_within_days", "an integer from 1 to 365");
  } else p.window = DEFAULT_WINDOW_DAYS;
  p.includeOlder = truthy(raw.include_older, false, "include_older", err);
  p.exclude = new Set(list(raw.exclude));
  p.includeOpenApplications = truthy(raw.include_open_applications, false, "include_open_applications", err);
  p.sortBy = raw.sort_by ?? "relevance";
  if (!["relevance", "posted", "salary"].includes(p.sortBy)) err("sort_by", "relevance, posted or salary");
  p.diversify = truthy(raw.diversify, true, "diversify", err);
  p.limit = raw.limit != null ? Number(raw.limit) : 20;
  if (!Number.isInteger(p.limit) || p.limit < 1 || p.limit > 50) err("limit", "an integer from 1 to 50");
  p.compact = truthy(raw.compact, true, "compact", err);
  p.fields = list(raw.fields);
  p.cursor = raw.cursor ? String(raw.cursor) : null;
  p.now = now;

  out.applied = {
    ...(p.q ? { q: p.q.join(" ") } : {}), ...(p.roles.length ? { role: p.roles } : {}), ...(p.countries.length ? { country: p.countries } : {}), ...(p.regions.length ? { region: p.regions } : {}),
    ...(p.city ? { city: p.city } : {}), ...(p.workplace ? { workplace: p.workplace } : {}), ...(p.tech_only ? { tech_only: true } : {}), ...(p.levels.length ? { level: p.levels } : {}),
    ...(p.employment.length ? { employment_type: p.employment } : {}), ...(p.must.length ? { must_have: p.must } : {}), ...(p.minSalary != null ? { min_salary: `${p.minSalary} ${p.salaryCurrency ?? "(any currency)"}/${p.salaryPeriod}` } : {}),
    ...(p.company ? { company: p.company } : {}), ...(p.excludeCompanies.length ? { exclude_companies: p.excludeCompanies } : {}), ...(p.companyTypes.length ? { company_type: p.companyTypes } : {}),
    posted_within_days: p.window, location_scope: p.location_scope,
  };
  return { params: p, errors: out.errors, applied: out.applied };
}

function truthy(v, fallback, field, err) {
  if (v == null || v === "") return fallback;
  if (typeof v === "boolean") return v;
  if (v === "true" || v === 1) return true;
  if (v === "false" || v === 0) return false;
  err(field, "must be true or false");
  return fallback;
}

/** The pure predicate for one job. Returns null when the job passes, otherwise the reason it was left out. */
export function whyLeftOut(j, p) {
  if (p.exclude.has(j.id)) return "excluded";
  if (j.open_application && !p.includeOpenApplications) return "open_application";
  if (p.locationScope(j, p) === false) return "outside_scope";
  if (p.tech_only && !j.tech) return "non_technical";
  if (p.countries.length && !j.country) return "country_unknown";
  if (p.countries.length && j.country && !p.countries.includes(j.country) && !(j.countries ?? []).some((c) => p.countries.includes(c))) return "country";
  if (p.city && !norm([j.city, j.division, ...(j.locations ?? []).map((l) => l.city)].filter(Boolean).join(" ")).includes(p.city) && !(j.locations ?? []).some((l) => norm(l.raw).includes(p.city))) return "city";
  if (p.workplace && j.workplace !== p.workplace && !(p.workplace === "remote" && j.scope === "remote_worldwide")) return "workplace";
  if (p.levels.length && (!j.level || !p.levels.includes(j.level))) return "level";
  if (p.employment.length && (!j.employment_type || !p.employment.includes(j.employment_type))) return "employment_type";
  if (p.roles.length && !p.roles.includes(j.role)) return "role";
  if (p.companyTypes.length && !p.companyTypes.includes(j.company_type)) return "company_type";
  if (p.company && !norm(`${j.company} ${j.company_slug}`).includes(p.company)) return "company";
  if (p.excludeCompanies.some((c) => norm(`${j.company} ${j.company_slug}`).includes(c))) return "excluded_company";
  if (p.excludeKeywords.some((k) => norm(`${j.title} ${j.company}`).includes(k))) return "excluded_keyword";
  const skills = p.skillsOf(j.id);
  if (p.must.some((s) => !skills.has(s))) return "must_have";
  if (p.minSalary != null && meetsMinimum(j.salary, p.minSalary, { currency: p.salaryCurrency ?? j.salary?.currency, period: p.salaryPeriod }) !== true) return "salary";
  if (!p.includeOlder) {
    const age = days(j.posted_at, p.now) ?? days(j.first_seen, p.now);
    if (age != null && age > p.window) return "older";
  }
  if (p.q && !p.q.every((t) => p.haystackOf(j.id).includes(t))) return "keywords";
  return null;
}

const scopeFor = (j, p) => {
  if (j.scope === "africa" || j.scope === "unresolved") return true;
  if (j.scope === "remote_worldwide") return p.location_scope !== "africa";
  if (j.scope === "emea") return p.location_scope === "all";
  return false;
};

export function search(index, rawParams = {}, { now = Date.now() } = {}) {
  const { params: p, errors, applied } = normalizeParams(rawParams, { now });
  if (errors.length) return { errors };
  Object.assign(p, { locationScope: scopeFor, skillsOf: (id) => index.skillsByJob.get(id), haystackOf: (id) => index.haystack.get(id) ?? "" });

  const left = {};
  const hits = [];
  for (const j of index.jobs) {
    const why = whyLeftOut(j, p);
    if (why) { left[why] = (left[why] ?? 0) + 1; continue; }
    hits.push(score(j, p));
  }
  const order = p.sortBy === "posted" ? (a, b) => (b.j.posted_at ?? b.j.first_seen ?? "").localeCompare(a.j.posted_at ?? a.j.first_seen ?? "")
    : p.sortBy === "salary" ? (a, b) => (b.j.salary?.min ?? -1) - (a.j.salary?.min ?? -1) || b.score - a.score
    : (a, b) => b.score - a.score || (b.j.posted_at ?? b.j.first_seen ?? "").localeCompare(a.j.posted_at ?? a.j.first_seen ?? "");
  hits.sort(order);
  const ranked = p.diversify && hits.length > 1 ? diversify(hits) : hits;

  let offset = 0;
  if (p.cursor) {
    try { const c = JSON.parse(Buffer.from(p.cursor, "base64url").toString("utf8")); offset = Number(c.offset) || 0; } catch { return { errors: [{ field: "cursor", message: "not a cursor returned by this tool" }] }; }
  }
  const page = ranked.slice(offset, offset + p.limit);
  const nextCursor = offset + p.limit < ranked.length ? Buffer.from(JSON.stringify({ offset: offset + p.limit })).toString("base64url") : null;

  const result = {
    jobs: page.map(({ j, score: s }, i) => present(j, { compact: p.compact, fields: p.fields, rank: offset + i + 1, score: p.sortBy === "relevance" ? Math.round(s * 10) / 10 : undefined })),
    total: ranked.length,
    next_cursor: nextCursor,
    as_of: index.as_of,
    index: indexSummary(index, p.now),
    left_out: Object.fromEntries(Object.entries(left).filter(([, v]) => v > 0)),
    applied_filters: applied,
  };
  if (!ranked.length) result.no_match = noMatch(index, p, left);
  if (p.minSalary != null) {
    const unknown = index.jobs.filter((j) => !j.salary || !j.salary.currency || (p.salaryCurrency && j.salary.currency !== p.salaryCurrency)).length;
    result.missing_data = { salary: `${unknown} postings in the index state no comparable salary and can never satisfy min_salary` };
  }
  return result;
}

function score(j, p) {
  let s = 0;
  const title = norm(j.title);
  for (const t of p.q ?? []) if (title.includes(t)) s += 3;
  const skills = p.skillsOf(j.id);
  for (const n of p.nice) if (skills.has(n)) s += 2;
  if (j.location_confidence === "high") s += 0.5;
  const age = days(j.posted_at, p.now) ?? days(j.first_seen, p.now);
  if (age != null && age <= 14) s += 1;
  if (j.scope === "unresolved") s -= 0.5;
  if (j.partial) s -= 0.25;
  return { j, score: s };
}

/** Round-robin across employers so one company's many openings do not fill the first page. */
function diversify(hits) {
  const byCompany = new Map();
  for (const h of hits) { const k = h.j.company_slug; if (!byCompany.has(k)) byCompany.set(k, []); byCompany.get(k).push(h); }
  const queues = [...byCompany.values()];
  const out = [];
  while (out.length < hits.length) for (const q of queues) { const h = q.shift(); if (h) out.push(h); }
  return out;
}

const COMPACT = ["id", "title", "company", "country", "city", "workplace", "remote_scope", "scope", "role", "level", "employment_type", "salary", "posted_at", "url", "tech", "skills", "open_application"];
const FULL = [...COMPACT, "company_slug", "company_type", "hq", "ats", "board", "apply_url", "region", "division", "locations", "location_confidence", "department", "team", "first_seen", "last_seen", "stale", "partial"];

export function present(j, { compact = true, fields = [], rank, score } = {}) {
  const keys = fields.length ? fields : compact ? COMPACT : FULL;
  const o = {};
  for (const k of keys) {
    if (!(k in j)) continue;
    let v = j[k];
    if (k === "skills" && Array.isArray(v)) v = v.slice(0, compact ? 8 : 30);
    if ((k === "posted_at" || k === "first_seen" || k === "last_seen") && typeof v === "string") v = compact && k === "posted_at" ? v.slice(0, 10) : v;
    o[k] = v;
  }
  o.url = j.url;
  if (rank) o.rank = rank;
  if (score != null) o.relevance = score;
  return o;
}

export function indexSummary(index, now = Date.now()) {
  const age = index.as_of ? Math.max(0, Math.floor((now - new Date(index.as_of).getTime()) / 86_400_000)) : null;
  return { postings: index.jobs.length, companies: index.stats.companies_with_postings ?? new Set(index.jobs.map((j) => j.company_slug)).size, boards_ok: index.stats.boards_ok ?? null, boards_failed: index.stats.boards_failed ?? null, data_age_days: age, salary_coverage: index.jobs.length ? Math.round((index.jobs.filter((j) => j.salary).length / index.jobs.length) * 100) : 0 };
}

/** When nothing matches, relaxes one filter at a time and reports which relaxation would find postings. */
function noMatch(index, p, left) {
  const relaxations = [];
  const tries = [];
  if (p.countries.length) tries.push(["country", { ...p, countries: [] }]);
  if (p.roles.length) tries.push(["role", { ...p, roles: [] }]);
  if (p.tech_only) tries.push(["tech_only", { ...p, tech_only: false }]);
  if (p.workplace) tries.push(["workplace", { ...p, workplace: null }]);
  if (p.must.length) tries.push(["must_have", { ...p, must: [] }]);
  if (p.levels.length) tries.push(["level", { ...p, levels: [] }]);
  if (p.q) tries.push(["q", { ...p, q: null }]);
  if (!p.includeOlder && left.older) tries.push(["window", { ...p, includeOlder: true }]);
  if (!p.includeOpenApplications && left.open_application) tries.push(["open_applications", { ...p, includeOpenApplications: true }]);
  if (p.location_scope !== "all" && left.outside_scope) tries.push(["location_scope", { ...p, location_scope: "all" }]);
  if (p.minSalary != null) tries.push(["min_salary", { ...p, minSalary: null }]);
  for (const [name, q] of tries) {
    const count = index.jobs.filter((j) => !whyLeftOut(j, q)).length;
    if (count > 0) relaxations.push({ remove_or_relax: name, would_find: count });
  }
  relaxations.sort((a, b) => b.would_find - a.would_find);
  const out = { left_out: left, retry_with: relaxations.slice(0, 5) };
  if (left.country_unknown) out.note = `${left.country_unknown} postings could not be assigned a country and were excluded by the country filter; try location_scope "default" without country, or search by city.`;
  return out;
}

export function getJobs(index, ids, { compact = false, fields = [], descriptions = true } = {}) {
  const list_ = [...new Set(list(ids))].slice(0, 25);
  const jobs = [];
  const missing = [];
  for (const id of list_) {
    const j = index.get(id);
    if (!j) { missing.push(id); continue; }
    const o = present(j, { compact, fields });
    if (descriptions && !fields.length) o.description = index.description(id) ?? null;
    jobs.push(o);
  }
  return { jobs, missing, as_of: index.as_of, note: "Confirm the details on the employer's page before applying; postings can change after the index was built." };
}

export function similarJobs(index, id, { limit = 10, ...filters } = {}, opts = {}) {
  const j = index.get(id);
  if (!j) return { errors: [{ field: "id", message: "unknown job id" }] };
  const pool = index.jobs.filter((o) => o.id !== id && o.role === j.role && !o.open_application && (o.country === j.country || o.scope !== "africa" || j.scope !== "africa"));
  const { params: p, errors } = normalizeParams({ ...filters, exclude: [id], limit, include_older: true }, opts);
  if (errors.length) return { errors };
  Object.assign(p, { locationScope: scopeFor, skillsOf: (x) => index.skillsByJob.get(x), haystackOf: (x) => index.haystack.get(x) ?? "" });
  const hits = pool.filter((o) => !whyLeftOut(o, p)).map((o) => score(o, p)).sort((a, b) => b.score - a.score || (b.j.posted_at ?? "").localeCompare(a.j.posted_at ?? ""));
  return { job: { id: j.id, title: j.title, company: j.company, role: j.role }, similar: diversify(hits).slice(0, p.limit).map(({ j: o }) => present(o, { compact: true })), total: hits.length };
}

/** Ranks postings by how many of the skills they name the person offers. The CV stays with the agent. */
export function matchJobs(index, raw = {}, opts = {}) {
  const offered = list(raw.skills).map(canonicalSkill);
  if (!offered.length) return { errors: [{ field: "skills", message: "skills is required: the person's skills as a list" }] };
  const { exclude, limit, skills: _skills, min_score, ...filters } = raw;
  const { params: p, errors, applied } = normalizeParams({ ...filters, limit: limit ?? 15, exclude }, opts);
  if (errors.length) return { errors };
  Object.assign(p, { locationScope: scopeFor, skillsOf: (x) => index.skillsByJob.get(x), haystackOf: (x) => index.haystack.get(x) ?? "" });
  const offer = new Set(offered);
  const rows = [];
  let unscored = 0;
  for (const j of index.jobs) {
    if (whyLeftOut(j, p)) continue;
    const wanted = [...(index.skillsByJob.get(j.id) ?? [])];
    if (!wanted.length) { unscored++; continue; }
    const matched = wanted.filter((w) => offer.has(w));
    rows.push({ j, score: Math.round((matched.length / wanted.length) * 100), matched, missing: wanted.filter((w) => !offer.has(w)), wanted });
  }
  rows.sort((a, b) => b.score - a.score || (b.j.posted_at ?? "").localeCompare(a.j.posted_at ?? ""));
  const minScore = Number(raw.min_score ?? 0);
  const shown = rows.filter((r) => r.score >= minScore).slice(0, p.limit);
  return {
    matches: shown.map(({ j, score, matched, missing, wanted }, i) => ({ ...present(j, { compact: true }), rank: i + 1, match_score: score, skills_matched: matched, skills_missing: missing, skills_wanted: wanted.slice(0, 15) })),
    total: rows.filter((r) => r.score >= minScore).length,
    skills_considered: offered,
    unscored_postings: unscored,
    applied_filters: applied,
    as_of: index.as_of,
    note: "Scores come from skills named in the posting's text; read the posting before deciding. Nothing about the person was stored or sent anywhere.",
  };
}

export function listFilters(index) {
  const count = (fn) => { const m = new Map(); for (const j of index.jobs) { const v = fn(j); if (v == null) continue; for (const k of Array.isArray(v) ? v : [v]) m.set(k, (m.get(k) ?? 0) + 1); } return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  const named = (entries, fn) => entries.map(([k, n]) => ({ ...(fn ? fn(k) : { value: k }), count: n }));
  // One row per employer; its country is where most of its postings sit (null when none is located).
  const byCompany = new Map();
  for (const j of index.jobs) {
    const c = byCompany.get(j.company_slug) ?? { slug: j.company_slug, name: j.company, count: 0, countries: new Map() };
    c.count++;
    if (j.country) c.countries.set(j.country, (c.countries.get(j.country) ?? 0) + 1);
    byCompany.set(j.company_slug, c);
  }
  const companies = [...byCompany.values()].sort((a, b) => b.count - a.count).slice(0, 150)
    .map(({ slug, name, count, countries }) => ({ slug, name, count, country: [...countries.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null }));
  return {
    as_of: index.as_of,
    totals: indexSummary(index),
    countries: named(count((j) => j.country), (c) => ({ code: c, name: countryName(c), region: GAZETTEER.countryByCode(c)?.region ?? null })),
    regions: count((j) => j.region).map(([region, n]) => ({ region, count: n })),
    cities: count((j) => j.city ? `${j.city}|${j.country ?? ""}` : null).slice(0, 60).map(([k, n]) => { const [city, country] = k.split("|"); return { city, country: country || null, count: n }; }),
    roles: count((j) => j.role).map(([role, n]) => ({ role, label: FAMILIES[role]?.label ?? role, technical: Boolean(FAMILIES[role]?.tech), count: n })),
    levels: count((j) => j.level).map(([level, n]) => ({ level, count: n })),
    employment_types: named(count((j) => j.employment_type)),
    workplaces: named(count((j) => j.workplace)),
    scopes: named(count((j) => j.scope)),
    company_types: named(count((j) => j.company_type)),
    platforms: named(count((j) => j.ats)),
    salary_currencies: named(count((j) => j.salary?.currency)),
    skills: count((j) => j.skills).slice(0, 80).map(([skill, n]) => ({ skill, count: n })),
    companies,
  };
}

export { matchSkills };
