import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ADAPTERS, fetchBoard, validateBoardRef, mapWorkplace, mapEmploymentType, boardKey } from "../lib/ats/index.mjs";

const fixture = async (name) => readFile(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const json = async (name) => JSON.parse(await fixture(name));

/** A client that answers from fixtures by URL pattern; anything else is a 404. */
function fakeClient(routes) {
  const seen = [];
  const match = (url) => routes.find(([re]) => re.test(url));
  return {
    seen,
    async request(url, opts = {}) {
      seen.push(url);
      const r = match(url);
      if (!r) return { ok: false, status: 404, text: "", url, headers: new Headers() };
      const value = typeof r[1] === "function" ? await r[1](url, opts) : r[1];
      return { ok: true, status: 200, text: typeof value === "string" ? value : JSON.stringify(value), url, headers: new Headers() };
    },
    async json(url, opts) { const r = await this.request(url, opts); return { ...r, data: r.ok ? JSON.parse(r.text) : null }; },
  };
}
const robots = { async forOrigin() { return { groups: [], status: 200, raw: "" }; }, async check() { return { allowed: true }; } };

test("board references are validated", () => {
  assert.equal(validateBoardRef("greenhouse", "moniepoint"), null);
  assert.equal(validateBoardRef("workday", "absa/wd3/absacareersite"), null);
  assert.match(validateBoardRef("workday", "absa") ?? "", /tenant\/wdN\/SiteName/);
  assert.match(validateBoardRef("lever", "bad slug with spaces") ?? "", /slug/);
  assert.equal(boardKey("workday", "absa/wd3/site"), "workday:absa_wd3_site");
  assert.equal(mapWorkplace("Remote"), "remote");
  assert.equal(mapWorkplace("Hybrid"), "hybrid");
  assert.equal(mapWorkplace("OnSite"), "onsite");
  assert.equal(mapWorkplace(null), null);
  assert.equal(mapEmploymentType("FullTime"), "full_time");
  assert.equal(mapEmploymentType("fulltime_permanent"), "full_time");
  assert.equal(mapEmploymentType("internship_permanent"), "internship");
  assert.equal(mapEmploymentType("contract"), "contract");
});

test("greenhouse: wrapped list, company name, first_published, offices", async () => {
  const data = await json("greenhouse.json");
  // the fixture keeps the API's shape but not the (long) descriptions; put one back for the first posting
  data.jobs[0].content = "<p>Build the merchant relationships that keep businesses in Benin City growing.</p><ul><li>Python</li></ul>";
  const http = fakeClient([[/boards-api\.greenhouse\.io/, data]]);
  const r = await ADAPTERS.greenhouse.fetch("moniepoint", { http, robots });
  assert.equal(r.ok, true);
  assert.equal(r.boardName, "Moniepoint");
  assert.equal(r.postings.length, 2);
  assert.equal(r.total, data.meta.total, "the board's own total, which can exceed the postings read");
  const p = r.postings[0];
  assert.ok(p.externalId);
  assert.ok(p.url.includes("greenhouse.io"));
  assert.equal(p.company, "Moniepoint");
  assert.equal(p.postedAt, "2022-10-10T09:02:05-04:00");
  assert.deepEqual(p.locationStrings, ["Edo, Nigeria"]);
  assert.equal(p.descriptionPlain, "Build the merchant relationships that keep businesses in Benin City growing.\n• Python");
  assert.equal(r.postings[1].descriptionPlain, null, "a posting without a description is null, not an empty string");
  const missing = await ADAPTERS.greenhouse.fetch("nope", { http: fakeClient([]), robots });
  assert.equal(missing.ok, false);
  assert.equal(missing.gone, true);
});

test("lever: array, categories, workplace, lists in description", async () => {
  const data = await json("lever.json");
  const r = await ADAPTERS.lever.fetch("mamamoney", { http: fakeClient([[/api\.lever\.co/, data]]), robots });
  assert.equal(r.postings.length, 2);
  const p = r.postings.find((x) => /Brand/.test(x.title));
  assert.equal(p.workplace, "onsite");
  assert.equal(p.employmentType, "Full-time");
  assert.ok(p.descriptionPlain.includes("Mama"));
  assert.ok(p.url.startsWith("https://jobs.lever.co/"));
});

test("ashby: structured postal address, hybrid workplace, compensation tiers", async () => {
  const data = await json("ashby.json");
  const jobs = data.jobs.map((j, i) => (i === 0 ? { ...j, workplaceType: "Hybrid", compensation: { compensationTiers: [{ salaryMin: 50000, salaryMax: 70000, salaryCurrency: "USD", duration: "Annual" }], compensationTierSummary: "$50K – $70K" } } : j));
  const r = await ADAPTERS.ashby.fetch("m-kopa", { http: fakeClient([[/api\.ashbyhq\.com/, { jobs }]]), robots });
  assert.equal(r.postings.length, 2);
  const p = r.postings[0];
  assert.equal(p.workplace, "hybrid");
  assert.deepEqual(p.structuredLocations[0], { country: "Kenya", region: "Nairobi Province", city: "Nairobi" });
  assert.deepEqual(p.salary, { min: 50000, max: 70000, currency: "USD", period: "annual", raw: "$50K – $70K" });
});

test("workable: ISO country codes, company name, telecommuting", async () => {
  const data = await json("workable.json");
  const r = await ADAPTERS.workable.fetch("kuda", { http: fakeClient([[/apply\.workable\.com/, data]]), robots });
  assert.equal(r.boardName, "Kuda Technologies Ltd");
  assert.equal(r.postings[0].structuredLocations[0].countryCode, "NG");
  assert.equal(r.postings[0].company, "Kuda Technologies Ltd");
  assert.ok(r.postings[0].postedAt.startsWith("2026-"));
});

test("recruitee: country codes, workplace flags, employment codes, company name", async () => {
  const data = await json("recruitee.json");
  const r = await ADAPTERS.recruitee.fetch("sahl", { http: fakeClient([[/\.recruitee\.com\/api\/offers/, data]]), robots });
  assert.equal(r.boardName, "Sahl");
  assert.equal(r.postings[0].structuredLocations[0].countryCode, "EG");
  assert.ok(["onsite", "hybrid"].includes(r.postings[0].workplace));
  assert.equal(r.postings[0].employmentType, "fulltime_permanent");
});

test("smartrecruiters: listing groups, keep-filter by title, posting microdata, opt-out list", async () => {
  const listing = await fixture("smartrecruiters-listing.html");
  const posting = await fixture("smartrecruiters-posting.html");
  assert.doesNotMatch(posting, /AIza[A-Za-z0-9_-]{30,}/, "captured fixture has no embedded Google API key");
  const http = fakeClient([
    [/careers\.smartrecruiters\.com\/renda\/?$/, listing],
    [/jobs\.smartrecruiters\.com\/renda\//, posting],
  ]);
  const r = await ADAPTERS.smartrecruiters.fetch("renda", { http, robots });
  assert.equal(r.ok, true);
  assert.equal(r.total, 9);
  assert.equal(r.postings.length, 9, "every listing title has a posting page in the fixture");
  const p = r.postings.find((x) => /People Operations/.test(x.title));
  assert.ok(p, "listing titles are parsed");
  assert.ok(p.descriptionPlain.length > 500, "posting page description is read in full");
  assert.match(p.descriptionPlain, /Renda Africa[\s\S]*\n/, "paragraph breaks survive");
  assert.ok(p.postedAt?.startsWith("20"), "datePosted is read");
  assert.equal(p.structuredLocations[0].country, "Nigeria");
  assert.ok(p.employmentType);
  const tech = await ADAPTERS.smartrecruiters.fetch("renda", { http, robots, keep: (t) => /engineer/i.test(t) });
  assert.equal(tech.postings.length, 0, "non-technical postings are not even fetched");
  assert.equal(tech.total, 9, "the listing total still counts them");
  assert.equal(tech.notes[0], "9 non-technical posting(s) skipped by title");
  const opted = await ADAPTERS.smartrecruiters.fetch("renda", { http, robots: { async forOrigin() { return { groups: [], status: 200, raw: "User-agent: *\nDisallow: /Renda/*\n" }; } } });
  assert.equal(opted.ok, false);
  assert.equal(opted.optedOut, true);
});

test("workday: sitemap URLs, JSON-LD posting, title pre-filter", async () => {
  const sitemap = await fixture("workday-sitemap.xml");
  const job = await fixture("workday-job.html");
  const http = fakeClient([
    [/siteMap\.xml$/, sitemap],
    [/myworkdayjobs\.com\/.*\/job\//, job],
  ]);
  const r = await ADAPTERS.workday.fetch("absa/wd3/absacareersite", { http, robots });
  assert.equal(r.ok, true);
  assert.equal(r.total, 2);
  assert.equal(r.postings.length, 2);
  const p = r.postings[0];
  assert.match(p.title, /Financial Adviser/);
  assert.equal(p.externalId, "R-15993359");
  assert.equal(p.postedAt, "2026-12-31");
  assert.equal(p.structuredLocations[0].country, "South Africa");
  assert.ok(p.descriptionPlain.length > 5000);
  assert.equal(p.employmentType, "FULL_TIME");
  const onlyTech = await ADAPTERS.workday.fetch("absa/wd3/absacareersite", { http, robots, keep: (t) => /engineer/i.test(t) });
  assert.equal(onlyTech.postings.length, 0, "the title in the site map decides before a page is opened");
  assert.match(onlyTech.notes[0], /2 non-technical/);
  // The title is read from the last URL segment, not the location in front of it.
  const seen = [];
  const analysts = await ADAPTERS.workday.fetch("absa/wd3/absacareersite", { http: fakeClient([[/siteMap\.xml$/, (u) => { seen.push(u); return sitemap; }], [/myworkdayjobs\.com\/.*\/job\//, (u) => { seen.push(u); return job; }]]), robots, keep: (t) => /analyst/i.test(t) });
  assert.equal(analysts.postings.length, 1, "Channel Analyst is kept, Financial Adviser is not even fetched");
  assert.deepEqual(seen.filter((u) => /\/job\//.test(u)).map((u) => u.split("/").pop()), ["Channel-Analyst---Investor-Services_R-15993319"], "only the analyst's page was requested");
  const advisers = await ADAPTERS.workday.fetch("absa/wd3/absacareersite", { http, robots, keep: (t) => t === "Financial Adviser AIFA \u2013 Relationship Banking \u2013 FAIS" });
  assert.equal(advisers.postings.length, 1, "titles are rebuilt from the hyphenated URL, with '--' read as a dash");
  const badRef = await fetchBoard("workday", "not-a-ref", { http, robots });
  assert.equal(badRef.ok, false);
  assert.match(badRef.error, /tenant\/wdN/, "a malformed board reference is reported, not thrown, through fetchBoard");
});

test("unknown platforms fail cleanly", async () => {
  const r = await fetchBoard("unknownats", "x", { http: fakeClient([]), robots });
  assert.equal(r.ok, false);
  assert.match(r.error, /no adapter/);
});
