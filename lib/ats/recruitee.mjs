// Recruitee public offers API (served on the employer's own Recruitee subdomain). Carries ISO country codes,
// workplace flags and a company name.
import { stripHtml } from "../html.mjs";

const api = (board) => `https://${board}.recruitee.com/api/offers`;

export default {
  name: "recruitee",
  async fetch(board, { http }) {
    const r = await http.json(api(board));
    if (r.status === 404 || r.status === 410) return { ok: false, status: r.status, gone: true, error: "board not found" };
    if (!r.ok || !Array.isArray(r.data?.offers)) return { ok: false, status: r.status, error: r.error ?? `HTTP ${r.status}` };
    const postings = r.data.offers
      .filter((o) => !o.status || o.status === "published")
      .map((o) => ({
        externalId: String(o.id ?? o.guid),
        title: String(o.title ?? "").trim(),
        url: o.careers_url,
        applyUrl: o.careers_apply_url ?? null,
        locationStrings: [o.location ?? [o.city, o.state_name ?? o.state, o.country].filter(Boolean).join(", ")].filter(Boolean),
        structuredLocations: [{ countryCode: o.country_code ?? null, country: o.country ?? null, city: o.city ?? null, region: o.state_name ?? o.state ?? null }],
        workplace: o.remote ? "remote" : o.hybrid ? "hybrid" : o.on_site ? "onsite" : null,
        employmentType: o.employment_type_code ?? null,
        department: o.department ?? null,
        team: null,
        postedAt: o.published_at ? new Date(o.published_at.replace(" UTC", "Z").replace(" ", "T")).toISOString() : null,
        descriptionHtml: [o.description, o.requirements].filter(Boolean).join("\n") || null,
        descriptionPlain: [stripHtml(o.description), stripHtml(o.requirements)].filter(Boolean).join("\n\n") || null,
        salary: o.salary && (o.salary.min != null || o.salary.max != null)
          ? { min: o.salary.min ?? null, max: o.salary.max ?? null, currency: o.salary.currency ?? null, period: o.salary.period ?? null, raw: null }
          : null,
        company: o.company_name ?? null,
      }));
    return { ok: true, postings, boardName: postings[0]?.company ?? null, total: postings.length };
  },
};
