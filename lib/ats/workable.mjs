// Workable public job board widget API (robots.txt: search=yes, ai-input=yes, ai-train=no). Workable counts
// requests across all its boards, so the client keeps 2.5 s between requests.
import { stripHtml } from "../html.mjs";

const api = (board) => `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(board)}?details=true`;

export default {
  name: "workable",
  async fetch(board, { http }) {
    const r = await http.json(api(board));
    if (r.status === 401 || r.status === 404) return { ok: false, status: r.status, gone: true, error: "board not found" };
    if (!r.ok || !Array.isArray(r.data?.jobs)) return { ok: false, status: r.status, error: r.error ?? `HTTP ${r.status}` };
    const postings = r.data.jobs.map((j) => {
      const locs = Array.isArray(j.locations) && j.locations.length ? j.locations : [j];
      return {
        externalId: String(j.id ?? j.shortcode),
        title: String(j.title ?? "").trim(),
        url: j.url,
        applyUrl: j.application_url ?? null,
        locationStrings: [[j.city, j.state].filter(Boolean).join(", "), j.country].filter(Boolean),
        structuredLocations: locs.map((l) => ({ countryCode: l.countryCode ?? null, country: l.country ?? null, city: l.city ?? null, region: l.region ?? l.state ?? null })),
        workplace: j.telecommuting ? "remote" : null,
        employmentType: j.employment_type ?? null,
        department: j.department ?? null,
        team: j.function ?? null,
        postedAt: j.published_on ?? j.created_at ?? null,
        descriptionHtml: j.description ?? null,
        descriptionPlain: j.description ? stripHtml(j.description) : null,
        salary: null,
        company: r.data.name ?? null,
      };
    });
    return { ok: true, postings, boardName: r.data.name ?? null, total: postings.length };
  },
};
