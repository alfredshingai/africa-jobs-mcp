// Greenhouse job board API. robots.txt allows everything except /embed/. Unauthenticated calls are rate-limited,
// so the client keeps 1.25 s between requests. Response: { jobs: [...], meta: { total } }.
import { stripHtml } from "../html.mjs";

const api = (board) => `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs?content=true`;

export default {
  name: "greenhouse",
  async fetch(board, { http }) {
    const r = await http.json(api(board));
    if (r.status === 404) return { ok: false, status: 404, gone: true, error: "board not found" };
    if (!r.ok || !r.data) return { ok: false, status: r.status, error: r.error ?? `HTTP ${r.status}` };
    const jobs = Array.isArray(r.data) ? r.data : Array.isArray(r.data.jobs) ? r.data.jobs : [];
    const postings = jobs.map((j) => ({
      externalId: String(j.id),
      title: String(j.title ?? "").trim(),
      url: j.absolute_url,
      applyUrl: j.absolute_url ?? null,
      locationStrings: [j.location?.name, ...(j.offices ?? []).map((o) => o?.name)].filter(Boolean),
      structuredLocations: [],
      workplace: null,
      employmentType: null,
      department: j.departments?.[0]?.name ?? null,
      team: null,
      postedAt: j.first_published ?? null,
      descriptionHtml: j.content ?? null,
      descriptionPlain: j.content ? stripHtml(j.content) : null,
      salary: null,
      company: j.company_name ?? null,
    }));
    return { ok: true, postings, boardName: jobs[0]?.company_name ?? null, total: r.data.meta?.total ?? jobs.length };
  },
};
