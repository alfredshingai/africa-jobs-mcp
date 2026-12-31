// Reads pay from what a posting states: structured fields some platforms provide, or a sentence in the text.
// Nothing is estimated: when a posting states no pay, the result is null. A period is only inferred when the
// figure makes it unambiguous, and `period_inferred` says so.

const CURRENCIES = {
  NGN: ["ngn", "naira", "₦"],
  KES: ["kes", "ksh", "kenyan shilling"],
  TZS: ["tzs", "tsh"],
  UGX: ["ugx", "ush"],
  RWF: ["rwf", "frw"],
  ZAR: ["zar", "rand"],
  GHS: ["ghs", "gh₵", "gh¢", "ghc", "cedi"],
  EGP: ["egp", "le", "e£", "egyptian pound"],
  MAD: ["mad", "dh", "dhs", "dirham"],
  TND: ["tnd", "dt", "tunisian dinar"],
  DZD: ["dzd", "da", "دج"],
  XOF: ["xof", "cfa"],
  XAF: ["xaf", "fcfa"],
  ZMW: ["zmw", "zk", "kwacha"],
  MWK: ["mwk"],
  AOA: ["aoa", "kwanza"],
  MZN: ["mzn"],
  NAD: ["nad"],
  BWP: ["bwp", "pula"],
  SZL: ["szl", "lilangeni"],
  LSL: ["lsl"],
  MUR: ["mur"],
  SCR: ["scr"],
  ETB: ["etb"],
  SDG: ["sdg"],
  LYD: ["lyd"],
  ZWG: ["zwg", "zwl"],
  USD: ["usd", "us$", "$", "dollars", "dollar"],
  EUR: ["eur", "€", "euros", "euro"],
  GBP: ["gbp", "£", "pounds sterling"],
  AED: ["aed"],
  SAR: ["sar"],
  INR: ["inr", "₹"],
};
const AFRICAN = new Set(Object.keys(CURRENCIES).filter((c) => !["USD", "EUR", "GBP", "AED", "SAR", "INR"].includes(c)));
const CODE_RE = /^[A-Z]{3}$/;

// Single-letter or short prefixes only count right before a figure, and only for the country that uses them.
const PREFIX = [
  [/₦\s?/, "NGN"], [/gh[₵¢]\s?/i, "GHS"], [/e£\s?/i, "EGP"], [/us\$\s?/i, "USD"], [/\$\s?/, "USD"], [/€\s?/, "EUR"], [/£\s?/, "GBP"],
  [/\b(ngn|kes|ksh|zar|ghs|egp|mad|tnd|dzd|xof|xaf|cfa|zmw|zk|ugx|tsh|tzs|rwf|usd|eur|gbp|naira|rand|cedi|dirham)\s?/i, null],
  [/\bn\s?(?=\d)/i, "NG", "NGN"], [/\br\s?(?=\d)/i, "ZA", "ZAR"], [/\bk\s?(?=\d)/i, "KE", "KES"], [/\ble\s?(?=\d)/i, "EG", "EGP"],
  [/\bdh\s?(?=\d)/i, "MA", "MAD"], [/\bdt\s?(?=\d)/i, "TN", "TND"], [/\bda\s?(?=\d)/i, "DZ", "DZD"], [/\bzk\s?(?=\d)/i, "ZM", "ZMW"],
];
const BY_NAME = new Map();
for (const [code, names] of Object.entries(CURRENCIES)) for (const n of names) if (!BY_NAME.has(n)) BY_NAME.set(n.toLowerCase(), code);

const PERIODS = [
  ["hour", /\b(?:per|\/|a|an)\s*hour\b|\bhourly\b|\b\/hr\b|\bper hr\b/i],
  ["day", /\b(?:per|\/|a)\s*day\b|\bdaily\b/i],
  ["week", /\b(?:per|\/|a)\s*week\b|\bweekly\b/i],
  ["year", /\b(?:per|\/|a)\s*year\b|\byearly\b|\bannually\b|\bannual(?:ly)?\b|\b\/yr\b|\bper annum\b|\bp\.?a\.?\b|\byr\b|\bper year\b/i],
  ["month", /\b(?:per|\/|a)\s*month\b|\bmonthly\b|\b\/mo\b|\bper mo\b|\bp\.?m\.?\b|\bper month\b/i],
];
const PERIOD_ALIASES = { annual: "year", annually: "year", per_year: "year", yearly: "year", per_month: "month", monthly: "month", per_hour: "hour", hourly: "hour", per_week: "week", weekly: "week", per_day: "day", daily: "day" };

const NUM = "(\\d{1,3}(?:[,\u202f\\s]\\d{3})+|\\d+(?:\\.\\d+)?)\\s*([kmb])?(?![a-z0-9])";
// what may follow a figure: a multiplier word and the currency named after it ("250 million naira")
const AFTER = "(?:\\s*(?:millions?|billions?|mn|bn))?(?:\\s*(?:naira|rand|cedis?|ksh|shillings?|dollars?|pounds?|euros?|dirham|ngn|kes|zar|ghs|egp|usd|eur|gbp|xof|cfa))?";
// A range may repeat the currency sign before the second figure: "$60k – $80k", "R25k-R40k".
const PREFIXED = `(?:[^\\d\\s]{1,4}\\s*)?`;
const RANGE_RE = new RegExp(`${PREFIXED}${NUM}\\s*(?:–|-|—|~|to|à)\\s*${PREFIXED}${NUM}${AFTER}`, "gi");
const SINGLE_RE = new RegExp(`${PREFIXED}${NUM}${AFTER}`, "gi");
const PER_YEAR = { month: 12, year: 1, week: 52, day: 260, hour: 2080 };
// No posting states a salary of a hundred million a month in any currency; such a figure is a target, a
// valuation or a volume that happens to share a sentence with a currency.
const MAX_PER_YEAR = 1.2e9;

const num = (v) => (v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const toNumber = (intPart, suffix) => {
  const n = Number(String(intPart).replace(/[,\u202f\s]/g, ""));
  if (!suffix) return n;
  const s = suffix.toLowerCase();
  return s === "k" ? n * 1e3 : s === "m" ? n * 1e6 : n * 1e9;
};
// "250 million naira": a multiplier word written out scales every figure in the match.
const writtenMult = (raw) => (/\b(billions?|bn)\b/i.test(raw) ? 1e9 : /\b(millions?|mn)\b/i.test(raw) ? 1e6 : 1);

/** Finds a currency code in a string. Single-letter prefixes need the matching country in ctx.country. */
export function currencyIn(text, ctx = {}) {
  const s = String(text ?? "");
  for (const [re, needsCountry, code] of PREFIX) {
    const m = re.exec(s);
    if (!m) continue;
    const token = m[0].trim().toLowerCase();
    if (needsCountry && ctx.country && ctx.country !== needsCountry) continue;
    if (code) return code;
    const found = BY_NAME.get(token) ?? BY_NAME.get(token.replace(/\s$/, ""));
    if (found) {
      if (found === "XOF" && ctx.country && ["CM", "GA", "CG", "CD", "TD", "CF", "GQ"].includes(ctx.country)) return "XAF";
      return found;
    }
  }
  return null;
}

function periodIn(text) {
  for (const [p, re] of PERIODS) if (re.test(text)) return p;
  return null;
}

function inferPeriod(min, code) {
  if (min == null || !code) return { period: null, inferred: false };
  if (AFRICAN.has(code)) {
    if (min >= 1_500_000) return { period: "year", inferred: true };
    if (code === "ZAR" && min >= 150_000) return { period: "year", inferred: true };
    return { period: "month", inferred: true };
  }
  if (["USD", "EUR", "GBP"].includes(code)) return { period: min >= 20_000 ? "year" : "hour", inferred: true };
  return { period: null, inferred: false };
}

/**
 * @param {{min?: number|null, max?: number|null, currency?: string|null, period?: string|null, raw?: string|null, text?: string|null}} input
 * @param {{country?: string|null}} ctx
 * @returns {{min: number, max: number|null, currency: string, period: string|null, period_inferred: boolean, raw: string, source: "posted"|"description"}|null}
 */
export function parseSalary({ min = null, max = null, currency = null, period = null, raw = null, text = null } = {}, ctx = {}) {
  let lo = num(min), hi = num(max), cur = currency ? String(currency).trim().toUpperCase() : null, per = period ? String(period).trim().toLowerCase() : null;
  let src = "posted", rawText = raw ? String(raw) : null;

  if ((lo == null || !cur) && text) {
    const t = String(text);
    // The figure and its currency must sit together ("NGN 500,000", "R25k", "250 million naira"): a sentence
    // such as "processing billions of Naira ... ranked in 2024" states no pay.
    const found = [
      ...[...t.matchAll(RANGE_RE)].map((m) => ({ lo: toNumber(m[1], m[2]) * writtenMult(m[0]), hi: toNumber(m[3], m[4]) * writtenMult(m[0]), raw: m[0].trim() })),
      ...[...t.matchAll(SINGLE_RE)].map((m) => ({ lo: toNumber(m[1], m[2]) * writtenMult(m[0]), hi: null, raw: m[0].trim() })),
    ];
    const pick = cur ? found[0] : found.find((f) => currencyIn(f.raw, ctx));
    if (pick) { lo = pick.lo; hi = pick.hi; rawText = pick.raw; }
    cur ??= pick ? currencyIn(pick.raw, ctx) : null;
    per ??= periodIn(t);
    src = "description";
  }
  if (lo == null && hi == null) return null;
  if (!cur) return null;
  if (!CODE_RE.test(cur)) cur = BY_NAME.get(cur.toLowerCase()) ?? null;
  if (!cur) return null;
  if (lo != null && hi != null && hi < lo) [lo, hi] = [hi, lo];
  if (lo == null) lo = hi;
  per = PERIOD_ALIASES[per] ?? per ?? null;
  if (lo * PER_YEAR[per ?? "month"] > MAX_PER_YEAR) return null;
  let inferred = false;
  if (!per) { const r = inferPeriod(lo, cur); per = r.period; inferred = r.inferred; }
  rawText ??= `${cur} ${lo}${hi != null ? `–${hi}` : ""}${per ? ` / ${per}` : ""}`;
  return { min: lo, max: hi ?? null, currency: cur, period: per, period_inferred: inferred, raw: rawText, source: src };
}

/** Compares a job's salary with a minimum the caller states, only when currency and period are comparable. */
export function meetsMinimum(salary, minSalary, { currency, period = "month" } = {}) {
  if (!salary || !salary.currency || salary.min == null) return null; // unknown
  if (salary.currency !== String(currency).toUpperCase()) return null;
  if (!salary.period) return null;
  const months = { month: 1, year: 12, week: 52 / 12, day: 260 / 12, hour: 2080 / 12 };
  const convert = (v, from, to) => (from === to ? v : (v * months[from]) / months[to]);
  const floor = convert(salary.min, salary.period, period);
  return floor >= minSalary;
}

/**
 * Reads pay from a job description: only sentences that mention money are looked at, so "5 years experience"
 * is never mistaken for a figure. Returns null when the description states no pay.
 */
export function salaryFromText(description, ctx = {}) {
  const sentences = String(description ?? "")
    .replace(/<[^>]+>/g, " ")
    .split(/(?<=[.!?:;])\s+|\n+/);
  const money = /(₦|gh[₵¢]|e£|\$|€|£|\b(ngn|kes|ksh|zar|egp|ghs|xof|cfa|fcfa|usd|eur|gbp|naira|rand|cedis?|dirham|salary|salaries|remuneration|compensation|remunerated|pays?|earning|earn|income|ctc|gross|per month|monthly|per annum|annually|annual|p\.a\.|ksh)\b)/i;
  const candidates = sentences.filter((x) => money.test(x) && /\d/.test(x));
  for (const sentence of candidates) {
    const parsed = parseSalary({ text: sentence }, ctx);
    if (parsed) return parsed;
  }
  return null;
}
