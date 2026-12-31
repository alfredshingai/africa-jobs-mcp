// Builds lookup structures from the raw gazetteer lists. Everything is matched after norm(): lower-case,
// diacritics stripped, punctuation simplified. Arabic names are kept as they are.
import { COUNTRIES, REGIONS, PARTIAL_REGIONS, PLACELESS, UNRESOLVED, NON_AFRICA_PLACES, NON_AFRICA_CITIES } from "./countries.mjs";
import { CITIES, AMBIGUOUS_CITIES } from "./cities.mjs";
import { DIVISIONS } from "./divisions.mjs";

export function norm(s) {
  return String(s ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2019\u02bc`\u00b4]/g, "'")
    .replace(/[\u2013\u2014_\--]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export { AFRICA_CODES, TEXT_SAFE_CODES } from "./countries.mjs";

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));
const countryByCode = (code) => BY_CODE.get(String(code ?? "").toUpperCase()) ?? null;

// name -> ISO code
const COUNTRY_NAMES = new Map();
for (const c of COUNTRIES) for (const n of c.names) COUNTRY_NAMES.set(norm(n), c.code);

// name -> region code
const REGION_NAMES = new Map();
for (const r of REGIONS) for (const n of r.names) REGION_NAMES.set(norm(n), r.region);

// name -> Set of ISO codes
const CITY_NAMES = new Map();
const DISPLAY = new Map(); // normalised -> first spelling seen, for output
const addMulti = (map, name, code) => {
  const k = norm(name);
  if (!k) return;
  if (!map.has(k)) map.set(k, new Set());
  map.get(k).add(code);
  if (!DISPLAY.has(k)) DISPLAY.set(k, String(name).split("=")[0]);
};
for (const entry of CITIES) {
  const [names, code] = entry.split("|");
  for (const n of names.split("=")) addMulti(CITY_NAMES, n, code);
}
for (const [name, codes] of Object.entries(AMBIGUOUS_CITIES)) for (const code of codes) addMulti(CITY_NAMES, name, code);

const DIVISION_NAMES = new Map();
for (const line of DIVISIONS) {
  const parts = line.split("|");
  const code = parts[0];
  for (const n of parts.slice(1)) addMulti(DIVISION_NAMES, n, code);
}

// Longest-first alternation with letter/number boundaries (works for Arabic too).
const pattern = (names) => {
  const sorted = [...names].sort((a, b) => b.length - a.length);
  return new RegExp(`(?<![\\p{L}\\p{N}])(${sorted.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\p{L}\\p{N}])`, "gu");
};

export const GAZETTEER = {
  countries: COUNTRIES,
  byCode: BY_CODE,
  countryByCode,
  reCountry: pattern(COUNTRY_NAMES.keys()),
  reRegion: pattern(REGION_NAMES.keys()),
  rePartial: pattern(PARTIAL_REGIONS.map(norm)),
  rePlaceless: pattern(PLACELESS.map(norm)),
  reUnresolved: pattern(UNRESOLVED.map(norm)),
  reNonAfricaPlace: pattern(NON_AFRICA_PLACES.map(norm)),
  reNonAfricaCity: pattern(NON_AFRICA_CITIES.map(norm)),
  reCity: pattern(CITY_NAMES.keys()),
  reDivision: pattern(DIVISION_NAMES.keys()),
  countryNames: COUNTRY_NAMES,
  regionNames: REGION_NAMES,
  cityNames: CITY_NAMES,
  divisionNames: DIVISION_NAMES,
  display: DISPLAY,
};

/** Resolve a country from an ISO code, English/French/Portuguese/Arabic name. Returns the code or null. */
export function countryOf(value) {
  if (!value) return null;
  const v = String(value).trim();
  if (/^[A-Za-z]{2}$/.test(v)) return countryByCode(v)?.code ?? null;
  return COUNTRY_NAMES.get(norm(v)) ?? null;
}

/** Resolve a region keyword ("west", "west africa", "East African") to one of the five region codes. */
export function regionOf(value) {
  if (!value) return null;
  const k = norm(value).replace(/\s*(region|africa|african)$/g, "").trim();
  if (["north", "west", "central", "east", "south", "northern", "western", "eastern", "southern"].includes(k)) {
    return { northern: "north", western: "west", eastern: "east", southern: "south" }[k] ?? k;
  }
  return REGION_NAMES.get(norm(value)) ?? REGION_NAMES.get(`${k} africa`) ?? null;
}

export function countryName(code) {
  return countryByCode(code)?.name ?? null;
}

export function regionOfCountry(code) {
  return countryByCode(code)?.region ?? null;
}

export function countriesInRegion(region) {
  return COUNTRIES.filter((c) => c.region === region).map((c) => c.code);
}
