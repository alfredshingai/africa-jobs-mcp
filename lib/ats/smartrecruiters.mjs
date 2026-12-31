// SmartRecruiters through its public pages only. api.smartrecruiters.com's robots.txt turns every reader away
// but LinkedIn's, so the list is read from the careers page (server-rendered HTML grouped by location) and each
// posting's details from the posting page's schema.org microdata. Companies that opted out are listed as
// "Disallow: /Company/*" in www.smartrecruiters.com/robots.txt and are skipped.
import { microdata, textOf, decodeEntities } from "../html.mjs";

const LISTING = (company) => `https://careers.smartrecruiters.com/${company}/`;

function parseGroups(html) {
  const groups = [];
  const sectionRe = /<section\b[^>]*class="[^"]*\bopening--grouped\b[^"]*"[^>]*>([\s\S]*?)<\/section>/gi;
  let s;
  while ((s = sectionRe.exec(html))) {
    const body = s[1];
    const loc = /<h3\b[^>]*class="[^"]*\bopening-title\b[^"]*"[^>]*>([\s\S]*?)<\/h3>/i.exec(body);
    const jobs = [];
    const liRe = /<li\b[^>]*class="[^"]*\bopening-job\b[^"]*"[^>]*>([\s\S]*?)<\/li>/gi;
    let li;
    while ((li = liRe.exec(body))) {
      const href = /<a\b[^>]*\bhref="([^"]+)"/i.exec(li[1])?.[1];
      const title = /class="[^"]*\bjob-title\b[^"]*"[^>]*>([\s\S]*?)<\/h4>/i.exec(li[1])?.[1];
      if (!href || !title) continue;
      const desc = /class="[^"]*\bdetails-desc\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i.exec(li[1])?.[1];
      jobs.push({ url: decodeEntities(href), title: textOf(title), employmentType: desc ? textOf(desc) : null });
    }
    groups.push({ location: loc ? textOf(loc[1]) : null, jobs });
  }
  return groups;
}

const idFromUrl = (url) => /\/(\d{6,})(?:-|$)/.exec(String(url))?.[1] ?? String(url).split("/").pop();

async function optedOut(robots, company) {
  const r = await robots.forOrigin("https://www.smartrecruiters.com");
  const names = [...r.raw.matchAll(/^disallow:\s*\/([a-z0-9_.-]+)\/\*\s*$/gim)].map((m) => m[1].toLowerCase());
  return names.includes(String(company).toLowerCase());
}

export default {
  name: "smartrecruiters",
  async fetch(board, { http, robots, limits = {}, keep }) {
    if (await optedOut(robots, board)) return { ok: false, status: 0, error: "company opted out in robots.txt", optedOut: true };
    const listing = await http.request(LISTING(board), { headers: { accept: "text/html" } });
    if (listing.status === 404) return { ok: false, status: 404, gone: true, error: "company not found" };
    if (!listing.ok) return { ok: false, status: listing.status, error: listing.error ?? `HTTP ${listing.status}` };
    if (!/^careers\.smartrecruiters\.com$/i.test(new URL(listing.url).host)) {
      return { ok: false, status: listing.status, error: "listing redirects off-site", redirectedTo: listing.url };
    }
    let groups = parseGroups(listing.text);
    const notes = [];
    const pages = Number(/data-groups-pages="(\d+)"/.exec(listing.text)?.[1] ?? 1);
    const more = /data-more="([^"]+)"/.exec(listing.text)?.[1];
    const maxPages = limits.maxListPages ?? 15;
    let truncated = false;
    if (pages > 1 && more) {
      for (let p = 2; p <= Math.min(pages, maxPages); p++) {
        const frag = await http.request(`https://careers.smartrecruiters.com${decodeEntities(more)}${more.includes("?") ? "&" : "?"}page=${p}`, { headers: { accept: "text/html" } });
        const found = frag.ok ? parseGroups(frag.text) : [];
        if (!found.length) { truncated = true; notes.push(`listing page ${p} unreadable (HTTP ${frag.status})`); break; }
        groups = groups.concat(found);
      }
      if (pages > maxPages) truncated = true;
    }
    const all = groups.flatMap((g) => g.jobs.map((j) => ({ ...j, location: g.location })));
    // Titles come with the listing, so postings the caller would discard are skipped before their page is read.
    const flat = keep ? all.filter((j) => keep(j.title)) : all;
    const skipped = all.length - flat.length;
    if (skipped) notes.push(`${skipped} non-technical posting(s) skipped by title`);
    const cap = limits.maxPostingsPerBoard ?? 150;
    if (flat.length > cap) truncated = true;
    const postings = [];
    let unreadable = 0;
    for (const j of flat.slice(0, cap)) {
      const page = await http.request(j.url, { headers: { accept: "text/html" } });
      let d = {};
      if (page.ok) {
        const first = (p) => microdata(page.text, p)[0] ?? null;
        d = { description: first("description"), postedAt: first("datePosted"), city: first("addressLocality"), region: first("addressRegion"), country: first("addressCountry"), employmentType: first("employmentType") };
      } else unreadable++;
      const place = [d.city, d.region, d.country].filter(Boolean).join(", ");
      postings.push({
        externalId: idFromUrl(j.url),
        title: j.title,
        url: j.url,
        applyUrl: null,
        locationStrings: [place || j.location].filter(Boolean),
        structuredLocations: d.country || d.city || d.region ? [{ country: d.country ?? null, city: d.city ?? null, region: d.region ?? null }] : [],
        workplace: null,
        employmentType: d.employmentType ?? j.employmentType ?? null,
        department: null,
        team: null,
        postedAt: d.postedAt ?? null,
        descriptionHtml: null,
        descriptionPlain: d.description ?? null,
        salary: null,
        company: null,
        partial: !page.ok,
      });
    }
    if (unreadable) notes.push(`${unreadable} posting page(s) unreadable`);
    return { ok: true, postings, boardName: null, total: all.length, truncated, notes };
  },
};
