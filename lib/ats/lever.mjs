// Lever postings API. robots.txt: Allow: / with Crawl-delay: 1. Response: array of postings.
// Lever publishes pay only when the employer chose to (salaryRange / salaryCurrency / salaryPeriod).
import { stripHtml } from "../html.mjs";

const api = (board) => `https://api.lever.co/v0/postings/${encodeURIComponent(board)}?mode=json`;

function salaryOf(p) {
  const range = p.salaryRange;
  if (!range && !p.salaryCurrency) return null;
  if (range && typeof range === "object") {
    return { min: range.min ?? null, max: range.max ?? null, currency: p.salaryCurrency ?? null, period: p.salaryPeriod ?? range.interval ?? null, raw: null };
  }
  return { min: null, max: null, currency: p.salaryCurrency ?? null, period: p.salaryPeriod ?? null, raw: typeof range === "string" ? range : null };
}

export default {
  name: "lever",
  async fetch(board, { http }) {
    const r = await http.json(api(board));
    if (r.status === 404) return { ok: false, status: 404, gone: true, error: "board not found" };
    if (!r.ok || !Array.isArray(r.data)) return { ok: false, status: r.status, error: r.error ?? `HTTP ${r.status}` };
    const postings = r.data.map((p) => {
      const lists = p.lists ?? [];
      return {
        externalId: String(p.id),
        title: String(p.text ?? "").trim(),
        url: p.hostedUrl,
        applyUrl: p.applyUrl ?? null,
        locationStrings: [p.categories?.location, ...(p.categories?.allLocations ?? [])].filter(Boolean),
        structuredLocations: [],
        workplace: p.workplaceType ?? null,
        employmentType: p.categories?.commitment ?? null,
        department: p.categories?.department ?? null,
        team: p.categories?.team ?? null,
        postedAt: Number.isFinite(p.createdAt) ? new Date(p.createdAt).toISOString() : null,
        descriptionHtml: [p.description, p.additional, ...lists.map((l) => `<h3>${l.text ?? ""}</h3>${l.content ?? ""}`)].filter(Boolean).join("\n") || null,
        descriptionPlain: [p.descriptionPlain, p.additionalPlain, ...lists.map((l) => [l.text, stripHtml(l.content)].filter(Boolean).join("\n"))].filter(Boolean).join("\n\n") || null,
        salary: salaryOf(p),
        company: null,
      };
    });
    return { ok: true, postings, boardName: null, total: postings.length };
  },
};
