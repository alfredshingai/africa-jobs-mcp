// One-off: builds small fixtures from the raw captures saved during the Phase 0 feasibility probe.
// Run from the repo root: node tests/fixtures/_make.mjs <phase0-raw-dir>
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { http } from "../../lib/http.mjs";

const RAW = process.argv[2];
const OUT = "tests/fixtures";
const rd = async (p) => JSON.parse(await readFile(join(RAW, p), "utf8"));
const trimJob = (j, n = 1500) => { const o = { ...j }; for (const k of ["content", "descriptionHtml", "descriptionPlain", "description", "descriptionBody", "descriptionBodyPlain", "additional", "additionalPlain", "requirements", "sharing_description"]) if (typeof o[k] === "string" && o[k].length > n) o[k] = o[k].slice(0, n) + "…"; if (Array.isArray(o.lists)) o.lists = o.lists.map((l) => ({ ...l, content: String(l.content ?? "").slice(0, n) })); return o; };
const pick = (arr, pred = () => false, n) => { const first = arr.find(pred) ?? arr[0]; return [first, ...arr.filter((x) => x !== first)].slice(0, n).map((j) => trimJob(j)); };

if (RAW) {
  const gh = await rd("greenhouse/moniepoint.json");
  await writeFile(join(OUT, "greenhouse.json"), JSON.stringify({ jobs: pick(gh.jobs, (j) => /Nigeria/.test(j.location?.name ?? ""), 2), meta: { total: gh.jobs.length } }));
  const lv = await rd("lever/mamamoney.json");
  await writeFile(join(OUT, "lever.json"), JSON.stringify(pick(lv, (j) => /Cape Town/.test(j.categories?.location ?? ""), 2)));
  const as = await rd("ashby/m-kopa.json");
  await writeFile(join(OUT, "ashby.json"), JSON.stringify({ jobs: pick(as.jobs, (j) => /Nairobi/.test(j.location ?? ""), 2) }));
  const wa = await rd("workable/kuda.json");
  await writeFile(join(OUT, "workable.json"), JSON.stringify({ name: wa.name, description: "", jobs: pick(wa.jobs, undefined, 2) }));
  const rc = await rd("recruitee/sahl.json");
  await writeFile(join(OUT, "recruitee.json"), JSON.stringify({ offers: pick(rc.offers, undefined, 2) }));
  const sitemap = await readFile(join(RAW, "workday-absa-sitemap.xml"), "utf8");
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).slice(0, 2);
  await writeFile(join(OUT, "workday-sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${u}</loc></url>`).join("")}</urlset>`);
  await writeFile(join(OUT, "workday-job.html"), await readFile(join(RAW, "workday-absa-job.html"), "utf8"));
}
// SmartRecruiters pages are captured live (one listing, one posting).
const ua = { headers: { accept: "text/html" } };
const listing = await http.request("https://careers.smartrecruiters.com/renda/", ua);
const posting = await http.request("https://jobs.smartrecruiters.com/renda/744000037989045-people-operations-specialist", ua);
const strip = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/gi, "").replace(/AIza[A-Za-z0-9_-]{30,}/g, "[REDACTED]").replace(/\s{2,}/g, " ");
await writeFile(join(OUT, "smartrecruiters-listing.html"), strip(listing.text));
await writeFile(join(OUT, "smartrecruiters-posting.html"), strip(posting.text));
console.log("fixtures written:", RAW ? "greenhouse, lever, ashby, workable, recruitee, workday + " : "", "smartrecruiters (listing", listing.status, listing.text.length, "B; posting", posting.status, posting.text.length, "B)");
