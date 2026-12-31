// Workday career sites through what their robots.txt sanctions: the site map, which lists every live posting,
// and the posting pages, which carry schema.org JobPosting JSON-LD served with the HTML. Workday's internal
// search API is not used (it refuses plain requests from many hosts).
import { jsonLd, stripHtml } from "../html.mjs";
import { parseBoardRef } from "./common.mjs";

const locsIn = (xml) => [...String(xml).matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));

function salaryOf(base) {
  if (!base) return null;
  const b = Array.isArray(base) ? base[0] : base;
  const money = b.value && typeof b.value === "object" ? b.value : {};
  const amount = money.value ?? b.value ?? null;
  if (amount == null && b.minValue == null) return null;
  return { min: b.minValue ?? amount ?? null, max: b.maxValue ?? null, currency: money.currency ?? null, period: String(b.unitText ?? "").toLowerCase() || null, raw: null };
}

export default {
  name: "workday",
  async fetch(board, { http, limits = {}, keep }) {
    const { tenant, env, site } = parseBoardRef("workday", board);
    const origin = `https://${tenant}.${env}.myworkdayjobs.com`;
    const map = await http.request(`${origin}/${site}/siteMap.xml`, { headers: { accept: "application/xml, text/xml, */*;q=0.5" } });
    if (map.status === 404) return { ok: false, status: 404, gone: true, error: "career site not found" };
    if (!map.ok) return { ok: false, status: map.status, error: map.error ?? `HTTP ${map.status}` };
    let urls = locsIn(map.text);
    if (/<sitemapindex/i.test(map.text)) {
      const nested = [];
      for (const child of urls.slice(0, 5)) {
        const r = await http.request(child, { headers: { accept: "application/xml, text/xml" } });
        if (r.ok) nested.push(...locsIn(r.text));
      }
      urls = nested;
    }
    const jobUrls = [...new Set(urls.filter((u) => /\/job\//i.test(u)))];
    // The site map spells out every title, so postings the caller would discard (non-technical roles at an
    // enterprise, say) are skipped before their page is read.
    // A posting URL is /{site}/job/{Location}/{Title}_{requisition id}, or /{site}/job/{Title}_{id} without a
    // location, with words joined by hyphens ("--" is a dash inside the title): the title is the last segment.
    const titleOf = (u) => {
      try {
        const last = (u.split("/job/")[1] ?? "").split("/").pop() ?? "";
        return decodeURIComponent(last.replace(/_[^_]*$/, "")).replace(/-{2,}/g, " \u2013 ").replace(/-/g, " ").replace(/\s+/g, " ").trim();
      } catch { return ""; }
    };
    const locationOf = (u) => { const parts = (u.split("/job/")[1] ?? "").split("/"); return parts.length > 1 ? parts[0].replace(/-/g, " ").trim() : ""; };
    const wanted = keep ? jobUrls.filter((u) => keep(titleOf(u))) : jobUrls;
    const skipped = jobUrls.length - wanted.length;
    const cap = limits.maxPostingsPerBoard ?? 300;
    const truncated = wanted.length > cap;
    const postings = [];
    let unreadable = 0;
    for (const link of wanted.slice(0, cap)) {
      const page = await http.request(link, { headers: { accept: "text/html" } });
      const ld = page.ok ? jsonLd(page.text).find((x) => x?.["@type"] === "JobPosting") : null;
      if (!ld) { unreadable++; continue; }
      const places = [].concat(ld.jobLocation ?? []).map((l) => l?.address ?? l).filter(Boolean);
      const text = typeof ld.description === "string" ? (/<[a-z][\s\S]*>/i.test(ld.description) ? stripHtml(ld.description) : ld.description) : null;
      const fromUrl = locationOf(link);
      postings.push({
        externalId: String(ld.identifier?.value ?? page.url.split("/").pop()),
        title: String(ld.title ?? "").trim(),
        url: page.url || link,
        applyUrl: null,
        // the site map's location segment is a fallback when the page's structured data names no address
        locationStrings: places.map((a) => [a.addressLocality, a.addressRegion, a.addressCountry].filter(Boolean).join(", ")).filter(Boolean).concat(places.length ? [] : fromUrl ? [fromUrl] : []),
        structuredLocations: places.map((a) => ({ country: a.addressCountry ?? null, region: a.addressRegion ?? null, city: a.addressLocality ?? null })),
        workplace: null,
        employmentType: ld.employmentType ?? null,
        department: null,
        team: null,
        postedAt: ld.datePosted ?? null,
        descriptionHtml: null,
        descriptionPlain: text,
        salary: salaryOf(ld.baseSalary),
        company: ld.hiringOrganization?.name ?? null,
        partial: false,
      });
    }
    const notes = [];
    if (unreadable) notes.push(`${unreadable} posting page(s) unreadable`);
    if (skipped) notes.push(`${skipped} non-technical posting(s) skipped by title`);
    return { ok: true, postings, boardName: null, total: jobUrls.length, truncated, notes };
  },
};
