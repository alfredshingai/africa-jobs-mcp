// Resolves the location strings a posting carries into structured places and an eligibility scope.
//
// scope is one of:
//   africa           an office or remote arrangement in a named African country, city, division or region
//   emea             a region that includes Africa only partly (EMEA, Middle East & Africa): needs confirming
//   remote_worldwide remote work naming no place ("Remote", "Anywhere", "Worldwide"): needs confirming
//   international    names only places outside Africa
//   unresolved       names nothing we can resolve ("Various", "TBD", a misspelt town)
import { GAZETTEER as G, norm, regionOfCountry, countryName, AFRICA_CODES } from "./geo/gazetteer.mjs";

const WORKPLACE = [
  [/\b(hybrid|hybrid remote|partially remote|part-?time remote|mix of remote|2 days? (a|per) week|flexible remote)\b/, "hybrid"],
  [/\b(remote|remoto|work from home|wfh|telecommut\w*|distributed|home-?based|work from anywhere|fully remote|100% remote|anywhere)\b/, "remote"],
  [/\b(on-?site|in-?office|office-?based|in person|on-?premises|field-?based|campus)\b/, "onsite"],
];
const SPLIT = /[;,/|•()+]|\band\b|\bor\b|&/;
const LEADING = /^(across|based in|located in|location|anywhere in|in|region of|province of|state of|county of|governorate of|department of|area of|the)\s+/;
const TEXT_CODES = new Set(["ng", "ke", "za", "gh", "eg", "tn", "dz", "sn", "ci", "cm", "ug", "rw", "tz", "et", "zm", "zw", "bw", "na", "mz", "ao", "cd", "cg"]);

function findAll(re, s) {
  const out = [];
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(s))) {
    out.push({ text: m[1], index: m.index });
    if (m.index === re.lastIndex) re.lastIndex++;
    if (out.length > 12) break;
  }
  return out;
}
const any = (re, s) => findAll(re, s).length > 0;
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Resolves one normalised place phrase. */
function resolveSegment(seg, hq) {
  const r = { country: null, region: null, city: null, division: null, kind: "unresolved", ambiguous: false };
  if (!seg) return r;
  if (any(G.reUnresolved, seg)) return r;

  const countries = findAll(G.reCountry, seg);
  const regions = findAll(G.reRegion, seg);
  const partial = any(G.rePartial, seg);
  const placeless = any(G.rePlaceless, seg);
  const nonAfricaPlace = any(G.reNonAfricaPlace, seg);
  const nonAfricaCity = any(G.reNonAfricaCity, seg);
  const nonAfrica = nonAfricaPlace || nonAfricaCity;
  const cities = findAll(G.reCity, seg).map((m) => ({ ...m, codes: G.cityNames.get(m.text) }));
  const divisions = findAll(G.reDivision, seg).map((m) => ({ ...m, codes: G.divisionNames.get(m.text) }));

  const pick = (cands) => {
    const set = new Set(cands.flatMap((c) => [...c.codes]));
    if (!set.size) return null;
    if (set.size === 1) return [...set][0];
    if (hq && set.has(hq)) return hq;
    return [...set][0]; // ambiguous: keep an African country so the posting stays in, flag it below
  };

  if (countries.length) {
    r.country = G.countryNames.get(countries[0].text);
    r.kind = "country";
  } else if (/^[a-z]{2}$/.test(seg) && TEXT_CODES.has(seg)) {
    r.country = seg.toUpperCase();
    r.kind = "code";
  } else if (regions.length) {
    r.region = G.regionNames.get(regions[0].text);
    r.kind = "region";
  } else if (cities.length || divisions.length) {
    // "Sofia" is a city in Bulgaria and a region in Madagascar: when a segment is both, do not guess.
    if (nonAfricaCity && !nonAfricaPlace) { r.kind = "unresolved"; return r; }
    const fromCity = cities.length ? pick(cities) : null;
    const fromDiv = divisions.length ? pick(divisions) : null;
    const multi = [cities, divisions].some((list) => list.some((c) => c.codes.size > 1));
    r.country = fromCity ?? fromDiv;
    r.ambiguous = multi && r.country !== hq;
    r.kind = cities.length ? "city" : "division";
  } else if (partial) r.kind = "partial";
  else if (placeless) r.kind = "placeless";
  else if (nonAfrica) r.kind = "non-africa";
  r.nonAfricaPlace = nonAfricaPlace;

  if (r.country) {
    r.region = regionOfCountry(r.country);
    r.city = cities.find((c) => c.codes.has(r.country))?.text ?? null;
    r.division = divisions.find((d) => d.codes.has(r.country) && d.text !== r.city)?.text ?? null;
  }
  return r;
}

function stripWorkplace(s) {
  let workplace = null;
  for (const [re, kind] of WORKPLACE) {
    if (!workplace && re.test(s)) workplace = kind;
    s = s.replace(new RegExp(re.source, "g"), " ");
  }
  return { s: s.replace(/\s+/g, " ").trim(), workplace };
}

/**
 * @param {string[]} rawLocations  location strings exactly as the board shows them
 * @param {{hq?: string|null, structured?: Array<{countryCode?: string|null, country?: string|null, city?: string|null, region?: string|null, remote?: boolean, hybrid?: boolean}>}} opts
 *   `structured` carries fields the adapter got as data rather than text (ISO codes, separate city fields).
 */
export function parseLocations(rawLocations = [], { hq = null, structured = [] } = {}) {
  const locations = [];
  const notes = [];
  const kinds = new Set();
  let workplace = null;

  const push = (loc) => {
    if (loc.country || loc.region) locations.push(loc);
  };
  const mk = (country, extra) => ({
    country,
    country_name: country ? countryName(country) : null,
    region: country ? regionOfCountry(country) : extra?.regionOnly ?? null,
    city: extra?.city ?? null,
    division: extra?.division ?? null,
    raw: extra?.raw ?? "",
    confidence: extra?.confidence ?? "medium",
  });

  // 1. Structured places from the adapter take precedence over free text.
  for (const s of structured ?? []) {
    if (s.remote) workplace ??= "remote";
    else if (s.hybrid) workplace ??= "hybrid";
    let code = null;
    if (s.countryCode && /^[A-Za-z]{2}$/.test(s.countryCode)) {
      const up = s.countryCode.toUpperCase();
      if (AFRICA_CODES.includes(up)) code = up;
      else { kinds.add("non-africa"); continue; }
    } else if (s.country) {
      const c = G.countryNames.get(norm(s.country));
      if (c) code = c;
      else if (any(G.reNonAfricaPlace, norm(s.country)) || any(G.reNonAfricaCity, norm(s.country))) { kinds.add("non-africa"); continue; }
    }
    if (!code && s.city) code = resolveSegment(norm(s.city), hq).country;
    if (!code && s.region) code = resolveSegment(norm(s.region), hq).country;
    if (!code) { if (s.city || s.region) kinds.add("unresolved"); continue; }
    kinds.add("country");
    push(mk(code, { city: s.city ?? null, division: s.region ?? null, raw: [s.city, s.region, s.country ?? s.countryCode].filter(Boolean).join(", "), confidence: "high" }));
  }

  // 2. Free text.
  for (const raw of rawLocations ?? []) {
    const original = String(raw ?? "").trim();
    if (!original) continue;
    const normalised = norm(original);
    const { s, workplace: wp } = stripWorkplace(normalised);
    workplace ??= wp;
    const segments = s.split(SPLIT).map((t) => t.replace(LEADING, "").replace(/^[\s.:,•-]+|[\s.:,•-]+$/g, "")).filter(Boolean).slice(0, 5);
    if (!segments.length) {
      // the whole string was a workplace word: "Remote" says placeless remote, "Hybrid" says nothing
      if (any(G.rePlaceless, normalised)) kinds.add("placeless");
      else if (wp) kinds.add("unresolved");
      continue;
    }
    const found = [];
    let vetoed = false; // a country or region outside Africa was named ("Sofia, Bulgaria")
    for (const seg of segments) {
      const r = resolveSegment(seg, hq);
      if (r.kind === "unresolved" || r.kind === "placeless" || r.kind === "partial" || r.kind === "non-africa") {
        kinds.add(r.kind);
        if (r.kind === "unresolved") notes.push(`unresolved: "${original}"`);
        if (r.nonAfricaPlace) vetoed = true;
        continue;
      }
      kinds.add(r.kind);
      found.push(r);
    }
    // An explicitly named country wins ("Lagos, Nigeria", "Africa; China; Egypt"); otherwise the first place
    // a multi-part string names is the primary one ("Lagos / London" is in Lagos).
    let primary = found.find((r) => r.kind === "country" || r.kind === "code") ?? found[0];
    if (vetoed && primary && primary.kind !== "country" && primary.kind !== "code" && primary.kind !== "region") primary = null;
    if (primary) {
      const explicit = found.some((r) => r.kind === "country" || r.kind === "code");
      const shown = (k) => (k ? G.display.get(k) ?? cap(k) : null);
      // One entry per country or region the string names, the primary first, so "Nigeria / Ghana / Kenya"
      // is found by each of the three country filters.
      const seen = new Set();
      for (const r of [primary, ...found]) {
        const key = r.country ?? `region:${r.region}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const sibling = found.find((x) => x !== r && x.country === r.country && (x.city || x.division));
        push(mk(r.country, {
          regionOnly: r.region,
          city: shown(r.city ?? sibling?.city),
          division: shown(r.division ?? sibling?.division),
          raw: original,
          confidence: explicit ? "high" : r.kind === "region" ? "medium" : r.ambiguous ? "low" : "medium",
        }));
      }
    }
  }

  // 3. Job-level result.
  const african = locations.filter((l) => l.country || ["africa", "north", "west", "central", "east", "south"].includes(l.region));
  const country = african.find((l) => l.country)?.country ?? null;
  const region = african.find((l) => l.region)?.region ?? (country ? regionOfCountry(country) : null);
  let scope;
  if (african.length) scope = "africa";
  else if (kinds.has("partial")) scope = "emea";
  else if (kinds.has("placeless")) scope = "remote_worldwide";
  else if (kinds.has("non-africa")) scope = "international";
  else scope = "unresolved";

  let remoteScope = null;
  if (workplace === "remote" || kinds.has("placeless")) {
    workplace ??= "remote";
    remoteScope = country ? "country" : african.length ? "africa" : scope === "emea" ? "emea" : scope === "remote_worldwide" ? "worldwide" : null;
  }
  const confidences = african.map((l) => l.confidence);
  return {
    locations,
    country,
    countries: [...new Set(african.map((l) => l.country).filter(Boolean))],
    region: region === "africa" ? null : region,
    scope,
    workplace,
    remote_scope: remoteScope,
    confidence: african.length ? (confidences.every((c) => c === "high") ? "high" : confidences.some((c) => c === "low") ? "low" : "medium") : "low",
    notes,
  };
}

/** Whether a posting belongs in the index, given its scope and the employer's type. */
export function eligibility(parsed, { type = "tech_company" } = {}) {
  switch (parsed.scope) {
    case "africa": return { eligible: true, reason: "africa-located" };
    case "emea": return { eligible: true, reason: "emea-needs-confirming" };
    case "remote_worldwide": return type === "tech_company" ? { eligible: true, reason: "remote-worldwide" } : { eligible: false, reason: "placeless-remote-outside-tech-companies" };
    case "unresolved": return type === "tech_company" ? { eligible: true, reason: "unresolved-location" } : { eligible: false, reason: "unresolved-location-outside-tech-companies" };
    default: return { eligible: false, reason: "outside-africa" };
  }
}
