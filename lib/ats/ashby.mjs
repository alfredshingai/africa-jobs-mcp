// Ashby job board API (documented public API; carries structured postal addresses and, when the employer
// publishes it, compensation tiers).
import { mapWorkplace } from "./common.mjs";

const api = (board) => `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}?includeCompensation=true`;

function salaryOf(comp) {
  const tiers = Array.isArray(comp?.compensationTiers) ? comp.compensationTiers : [];
  const tier = tiers.find((t) => t?.salaryMin != null || t?.salaryMax != null) ?? null;
  if (tier) {
    return {
      min: tier.salaryMin ?? null,
      max: tier.salaryMax ?? null,
      currency: tier.salaryCurrency ?? null,
      period: String(tier.duration ?? "").toLowerCase() || null,
      raw: comp.compensationTierSummary ?? null,
    };
  }
  const summary = comp?.scrapeableCompensationSalarySummary ?? comp?.compensationTierSummary ?? null;
  return summary ? { min: null, max: null, currency: null, period: null, raw: String(summary) } : null;
}

export default {
  name: "ashby",
  async fetch(board, { http }) {
    const r = await http.json(api(board));
    if (r.status === 404) return { ok: false, status: 404, gone: true, error: "board not found" };
    if (!r.ok || !Array.isArray(r.data?.jobs)) return { ok: false, status: r.status, error: r.error ?? `HTTP ${r.status}` };
    const jobs = r.data.jobs.filter((j) => j?.isListed !== false);
    const postings = jobs.map((j) => {
      const pa = j.address?.postalAddress ?? null;
      return {
        externalId: String(j.id),
        title: String(j.title ?? "").trim(),
        url: j.jobUrl,
        applyUrl: j.applyUrl ?? null,
        locationStrings: [j.location, ...(Array.isArray(j.secondaryLocations) ? j.secondaryLocations.map((l) => (typeof l === "string" ? l : l?.location)) : [])].filter(Boolean),
        structuredLocations: pa ? [{ country: pa.addressCountry ?? null, region: pa.addressRegion ?? null, city: pa.addressLocality ?? null }] : [],
        workplace: mapWorkplace(j.workplaceType) ?? (j.isRemote ? "remote" : null),
        employmentType: j.employmentType ?? null,
        department: j.department ?? null,
        team: j.team ?? null,
        postedAt: j.publishedAt ?? null,
        descriptionHtml: j.descriptionHtml ?? null,
        descriptionPlain: j.descriptionPlain ?? null,
        salary: salaryOf(j.compensation),
        company: null,
      };
    });
    return { ok: true, postings, boardName: null, total: postings.length };
  },
};
