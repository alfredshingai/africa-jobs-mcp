// Reads every board in the source list, turns raw postings into index entries, applies the eligibility policy,
// and merges with the previous index so postings keep their first-seen date and survive a board that fails.
import { fetchBoard, boardKey, mapWorkplace, mapEmploymentType } from "./ats/index.mjs";
import { parseLocations, eligibility } from "./location.mjs";
import { classifyRole, isOpenApplication, FAMILIES } from "./roles.mjs";
import { parseSalary, salaryFromText } from "./salary.mjs";
import { extractSkills } from "./skills.mjs";
import { AFRICA_CODES } from "./geo/gazetteer.mjs";

export const STALE_DAYS = 7;
export const DESCRIPTION_MAX = 8000;
export const TYPES = ["tech_company", "enterprise", "ngo", "global"];

/** Which postings of a company are kept: every role at a tech company or at a global employer's African
 *  offices (the location already restricts those), only technical roles at enterprises and NGOs. */
export function rolesPolicy(company) {
  if (company.roles === "all" || company.roles === "tech") return company.roles;
  return company.type === "tech_company" || company.type === "global" ? "all" : "tech";
}

export function validateSources(doc) {
  const errors = [];
  const companies = Array.isArray(doc?.companies) ? doc.companies : [];
  const slugs = new Set();
  for (const c of companies) {
    const where = `company "${c?.name ?? c?.slug ?? "?"}"`;
    if (!c?.slug || !/^[a-z0-9][a-z0-9-]{1,79}$/.test(c.slug)) errors.push(`${where}: slug must be lowercase letters, digits and hyphens`);
    else if (slugs.has(c.slug)) errors.push(`${where}: duplicate slug ${c.slug}`);
    else slugs.add(c.slug);
    if (!c?.name) errors.push(`${where}: name is required`);
    if (!TYPES.includes(c?.type)) errors.push(`${where}: type must be one of ${TYPES.join(", ")}`);
    if (c?.hq != null && !/^[A-Z]{2}$/.test(c.hq)) errors.push(`${where}: hq must be an ISO 3166-1 alpha-2 code such as NG`);
    if (!Array.isArray(c?.boards) || !c.boards.length) errors.push(`${where}: at least one board is required`);
    for (const b of c?.boards ?? []) {
      const ats = b?.ats;
      if (!["greenhouse", "lever", "ashby", "workable", "smartrecruiters", "recruitee", "workday"].includes(ats)) errors.push(`${where}: unknown platform "${ats}"`);
      if (ats === "workday" && !/^[a-z0-9-]+\/wd\d\/[a-z0-9_-]+$/i.test(b?.board ?? "")) errors.push(`${where}: Workday boards are written tenant/wdN/SiteName`);
      else if (ats !== "workday" && !/^[a-z0-9][a-z0-9_.-]{0,79}$/i.test(b?.board ?? "")) errors.push(`${where}: board "${b?.board}" is not a valid slug`);
    }
  }
  return { companies, errors };
}

/** Turns one raw posting into an index entry, or explains why it is left out. */
export function buildJob(raw, { company, ats, board, now = new Date() }) {
  const drop = (reason, detail) => ({ drop: reason, detail });
  const parsed = parseLocations(raw.locationStrings, { hq: company.hq ?? null, structured: raw.structuredLocations });
  const elig = eligibility(parsed, { type: company.type });
  if (!elig.eligible) return drop(elig.reason);
  const role = classifyRole(raw.title, { department: raw.department, team: raw.team });
  if (rolesPolicy(company) === "tech" && !role.tech) return drop("non-technical-role");
  const openApplication = isOpenApplication(raw.title, { department: raw.department, team: raw.team });
  const description = (raw.descriptionPlain ?? "").trim();
  const salary = raw.salary && (raw.salary.min != null || raw.salary.max != null || raw.salary.currency || raw.salary.raw)
    ? parseSalary({ min: raw.salary.min ?? null, max: raw.salary.max ?? null, currency: raw.salary.currency ?? null, period: raw.salary.period ?? null, raw: raw.salary.raw ?? null, text: raw.salary.raw ?? null }, { country: parsed.country ?? company.hq ?? null })
    : salaryFromText(description.slice(0, 20000), { country: parsed.country ?? company.hq ?? null });
  const nowIso = now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  const id = `${boardKey(ats, board)}:${String(raw.externalId).replace(/[^a-z0-9._-]+/gi, "_")}`;
  return {
    job: {
      id,
      title: raw.title,
      company: company.name,
      company_slug: company.slug,
      company_type: company.type,
      hq: company.hq ?? null,
      ats,
      board,
      url: raw.url,
      apply_url: raw.applyUrl ?? raw.url,
      country: parsed.country,
      countries: parsed.countries,
      region: parsed.region,
      city: parsed.locations[0]?.city ?? null,
      division: parsed.locations[0]?.division ?? null,
      locations: parsed.locations.map((l) => ({ country: l.country, region: l.region, city: l.city, division: l.division, raw: l.raw })),
      scope: parsed.scope,
      workplace: mapWorkplace(raw.workplace) ?? parsed.workplace,
      remote_scope: parsed.remote_scope,
      location_confidence: parsed.confidence,
      role: role.family,
      role_label: FAMILIES[role.family]?.label ?? role.family,
      tech: role.tech,
      level: role.level,
      employment_type: mapEmploymentType(raw.employmentType),
      salary,
      skills: extractSkills(`${raw.title} ${raw.department ?? ""} ${raw.team ?? ""} ${description.slice(0, 6000)}`),
      department: raw.department ?? null,
      team: raw.team ?? null,
      posted_at: raw.postedAt ?? null,
      first_seen: nowIso,
      last_seen: nowIso,
      stale: false,
      open_application: openApplication,
      partial: Boolean(raw.partial),
    },
    description: description ? description.slice(0, DESCRIPTION_MAX) : null,
    eligibility: elig.reason,
  };
}

/**
 * Combines a board's fresh entries with its previous ones.
 * A board that answered is the truth: postings it no longer lists are gone. A board that failed keeps its
 * previous postings (marked stale) for STALE_DAYS; a board that is gone (404) takes its postings with it.
 */
export function mergeBoard(previous, fresh, { boardOk, gone = false, now = new Date() }) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const prevById = new Map((previous ?? []).map((j) => [j.id, j]));
  if (!boardOk) {
    if (gone) return { jobs: [], carried: 0, expired: prevById.size };
    const carried = [];
    let expired = 0;
    for (const j of prevById.values()) {
      const ageDays = (nowMs - new Date(j.last_seen).getTime()) / 86_400_000;
      if (ageDays > STALE_DAYS) { expired++; continue; }
      carried.push({ ...j, stale: true });
    }
    return { jobs: carried, carried: carried.length, expired };
  }
  // A platform may list a posting more than once (Workable repeats a multi-location posting per city);
  // the first copy is kept so an id always means one posting.
  const freshById = new Map();
  for (const j of fresh ?? []) if (j && !freshById.has(j.id)) freshById.set(j.id, j);
  const jobs = [...freshById.values()].map((j) => {
    const prev = prevById.get(j.id);
    return prev ? { ...j, first_seen: prev.first_seen ?? j.first_seen, stale: false } : j;
  });
  return { jobs, carried: 0, expired: 0, gone: prevById.size ? [...prevById.keys()].filter((id) => !freshById.has(id)).length : 0 };
}

/** Groups the previous index by board key so each board can be merged on its own. */
export function previousByBoard(previousJobs) {
  const map = new Map();
  for (const j of previousJobs ?? []) {
    const key = boardKey(j.ats, j.board);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(j);
  }
  return map;
}

async function pool(items, worker, concurrency) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) { const i = next++; results[i] = await worker(items[i], i); }
  }));
  return results;
}

/**
 * @param {{sources: {companies: any[]}, previous?: {jobs?: any[]} , now?: Date, concurrency?: number, only?: string[], limits?: object, log?: Function, robots: object}} opts
 */
export async function crawl({ companies, previous = {}, now = new Date(), concurrency = 3, only = [], limits = {}, log = () => {}, robots, http }) {
  const startedAt = Date.now();
  const prev = previousByBoard(previous.jobs ?? []);
  const tasks = [];
  for (const company of companies) {
    if (only.length && !only.includes(company.slug)) continue;
    for (const b of company.boards) tasks.push({ company, ats: b.ats, board: b.board });
  }
  const asOf = now.toISOString();
  const boardReports = [];
  const jobs = [];
  const descriptions = {};
  const dropped = {};
  const noteDrop = (reason) => { dropped[reason] = (dropped[reason] ?? 0) + 1; };

  await pool(tasks, async ({ company, ats, board }) => {
    const key = boardKey(ats, board);
    const policy = rolesPolicy(company);
    // Adapters that must open a page per posting ask this first, so a bank's teller roles are never fetched.
    const keep = (title) => (policy === "all" ? true : classifyRole(title).tech);
    const result = await fetchBoard(ats, board, { http, robots, limits, keep });
    const report = { company: company.slug, name: company.name, ats, board, key };
    if (!result.ok) {
      Object.assign(report, { ok: false, status: result.status, error: result.error, gone: Boolean(result.gone), redirectedTo: result.redirectedTo ?? null, optedOut: Boolean(result.optedOut) });
      const merged = mergeBoard(prev.get(key) ?? [], [], { boardOk: false, gone: Boolean(result.gone), now });
      jobs.push(...merged.jobs);
      Object.assign(report, { carried: merged.carried, expired: merged.expired });
      log(`  ! ${key}: ${result.error}${merged.carried ? ` (kept ${merged.carried} stale postings)` : ""}`);
      boardReports.push(report);
      return;
    }
    const fresh = [];
    let descriptionsAdded = 0;
    for (const raw of result.postings) {
      const built = buildJob(raw, { company, ats, board, now });
      if (built.drop) { noteDrop(built.drop); continue; }
      fresh.push({ ...built.job, eligibility: built.eligibility });
      if (built.description) { descriptions[built.job.id] = built.description; descriptionsAdded++; }
    }
    const merged = mergeBoard(prev.get(key) ?? [], fresh, { boardOk: true, now });
    // keep descriptions of postings carried over as stale from the previous run
    for (const j of merged.jobs) if (j.stale && previous.descriptions?.[j.id] != null) descriptions[j.id] = previous.descriptions[j.id];
    jobs.push(...merged.jobs);
    Object.assign(report, { ok: true, total: result.total ?? result.postings.length, kept: merged.jobs.length, new: fresh.filter((j) => !prev.get(key)?.some((p) => p.id === j.id)).length, removed: merged.gone, truncated: Boolean(result.truncated), notes: result.notes ?? [], boardName: result.boardName ?? null });
    log(`  ✓ ${key}: ${merged.jobs.length} kept of ${result.postings.length} read${result.truncated ? " (truncated)" : ""}`);
    boardReports.push(report);
  }, concurrency);

  // Postings from companies that were removed from the source list, or boards dropped from it, leave the index.
  // (Not counted during a partial crawl, where every other board is "missing" by definition.)
  const liveKeys = new Set(tasks.map((t) => boardKey(t.ats, t.board)));
  if (!only.length) {
    for (const [key, list] of prev) {
      if (liveKeys.has(key)) continue;
      for (const j of list) if (j.stale) noteDrop("board-removed-from-sources");
    }
  }
  const companies_ = [...new Set(jobs.map((j) => j.company_slug))].sort();
  const stats = summarize(jobs, boardReports, dropped, companies);
  return { asOf, jobs, descriptions, boards: boardReports.sort((a, b) => a.key.localeCompare(b.key)), stats, companiesWithJobs: companies_, durationMs: Date.now() - startedAt };
}

export function summarize(jobs, boards, dropped, companies) {
  const count = (fn) => {
    const m = {};
    for (const j of jobs) { const k = fn(j); if (k) m[k] = (m[k] ?? 0) + 1; }
    return Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]));
  };
  const okBoards = boards.filter((b) => b.ok);
  return {
    companies_in_sources: companies.length,
    companies_with_postings: new Set(jobs.map((j) => j.company_slug)).size,
    boards_total: boards.length,
    boards_ok: okBoards.length,
    boards_failed: boards.filter((b) => !b.ok && !b.gone).length,
    boards_gone: boards.filter((b) => !b.ok && b.gone).length,
    postings_total: jobs.length,
    postings_africa_located: jobs.filter((j) => j.scope === "africa").length,
    postings_remote_worldwide: jobs.filter((j) => j.scope === "remote_worldwide").length,
    postings_stale: jobs.filter((j) => j.stale).length,
    postings_tech_roles: jobs.filter((j) => j.tech).length,
    postings_with_salary: jobs.filter((j) => j.salary).length,
    with_description: jobs.filter((j) => !j.partial).length,
    by_country: count((j) => j.country),
    by_role: count((j) => j.role),
    by_platform: count((j) => j.ats),
    by_company_type: count((j) => j.company_type),
    dropped,
  };
}

/** Everything the index keeps about a posting, sorted for stable output. */
export function sortJobs(jobs) {
  return [...jobs].sort((a, b) => a.id.localeCompare(b.id));
}
