# Methodology

How the index is built, what it contains, and the choices made where a choice existed. Written for two audiences: employers whose postings are read here, and contributors who want to understand a line of code.

## Where the data comes from

**Only the public job-board pages that employers publish themselves** on hiring platforms (ATS). An entry in `sources/companies.json` says: *this employer publishes its openings on this platform, under this name*. The crawler reads those pages the way any visitor would.

What is **never** done:

- logging in, creating an account, or accepting terms;
- bypassing a CAPTCHA, an application firewall or any bot protection;
- reading a page the platform's robots.txt disallows;
- hammering a platform that asks to slow down.

What is **not** read, by choice: aggregators that re-post other companies' listings (their copies are staler and the opening is not necessarily still there), professional networks, anything behind a form.

## Platforms, robots.txt and pacing

| Platform | What is read | What robots.txt says | Minimum interval between requests |
|---|---|---|---|
| Greenhouse | `boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true` | everything allowed except `/embed/` | 1.25 s — unauthenticated bursts get HTTP 429 |
| Lever | `api.lever.co/v0/postings/{slug}?mode=json` | `Crawl-delay: 1` | 1 s |
| Ashby | `api.ashbyhq.com/posting-api/job-board/{slug}?includeCompensation=true` | no restriction | 0.5 s |
| Workable | `apply.workable.com/api/v1/widget/accounts/{slug}?details=true` | no restriction | **20 s** — the platform allows roughly one request every one to two minutes across all company pages and answers 429 beyond that |
| SmartRecruiters | the public listing `careers.smartrecruiters.com/{Company}/` (grouped HTML), then each posting page (schema.org microdata) | **the public API is disallowed by robots.txt**; the opt-out list in `www.smartrecruiters.com/robots.txt` (`Disallow: /{Company}/*`) is honoured | 1 s |
| Recruitee | `{slug}.recruitee.com/api/offers` | no restriction | 0.5 s |
| Workday | `{tenant}.wd{n}.myworkdayjobs.com/{site}/siteMap.xml`, then each posting page (JSON-LD `JobPosting`) | the site map and the posting pages are explicitly allowed | 2 s |

Common rules (`lib/http.mjs`): one request at a time per host; a descriptive User-Agent carrying the project's address; a 25 s timeout; on HTTP 429 **at least a minute is waited before retrying** (60 s × attempt number, or `Retry-After` if longer); on a 5xx, 5 s, then 10 s, then 20 s. After three failures the board is marked failed for this run. Network errors are reported, never thrown.

### Why curl for Workday

Workday's edge answers 429 to Node.js's TLS fingerprint (`fetch` and `https` alike) while serving an ordinary HTTP client from the same address. Since robots.txt allows the pages read, requests to `*.myworkdayjobs.com` go through the `curl` executable (no npm dependency) when it is installed. `WORKDAY_CLIENT=fetch` disables this; `WORKDAY_CLIENT=curl` requires it. No header ever claims to be a browser.

### Filtering on the title before opening pages

Workday and SmartRecruiters publish one page per posting. Their site map or listing already carries every title, so only the postings that will be kept are opened: for a bank or an NGO that means the technical titles only. Absa's site map lists 29 postings, 3 with a technical title; Old Mutual's 100, one. For the Gates Foundation, 5 technical titles were read and all 5 were located outside Africa. (A posting URL carries the location in front of the title — `…/job/Cape-Town/Financial-Adviser-…_R-15993359` — and the title is rebuilt from the last segment; a test pins this down.)

## What is kept: the eligibility policy

Each employer has a **type** (in `sources/companies.json`):

| Type | Meaning | What is kept |
|---|---|---|
| `tech_company` | startup, software company, IT services firm, fintech | **every** role (a fintech also hires lawyers and sales people) |
| `enterprise` | bank, telco, insurer, retailer | **technical** roles only |
| `ngo` | foundation, non-profit | **technical** roles only |
| `global` | company headquartered outside Africa that hires in Africa | **Africa-located** openings only |

And each posting gets a **location scope**, resolved by `lib/location.mjs`:

| scope | Meaning | Kept? |
|---|---|---|
| `africa` | an office or a remote arrangement in a named African country, city, region or state | always |
| `emea` | a region that includes Africa only partly ("EMEA", "Middle East & Africa") | yes, to be confirmed with the employer |
| `remote_worldwide` | remote work naming no place ("Remote", "Anywhere", "Worldwide") | only for a `tech_company` |
| `unresolved` | no place that can be resolved ("Various", "TBD", a town missing from the gazetteer) | only for a `tech_company` |
| `international` | only places outside Africa | no |

### Resolving locations

A gazetteer (`lib/geo/`) covers Africa's 56 countries and territories (names in English, French, Portuguese and Arabic), about 1,000 cities and 700 states / provinces / counties / governorates, plus ISO codes. Structured codes supplied by a platform (Workable, Recruitee) are trusted outright; a code found in free text is trusted with care. Known places outside Africa **veto** a shared city name: "Sofia, Bulgaria" never becomes a region of Madagascar. Workplace words ("Hybrid", "Remote") are read and removed from the string. A posting across several countries ("Nigeria / Ghana / Kenya") belongs to each of them.

## What is inferred from text

- **Role family** (`lib/roles.mjs`): 26 families, 13 of them technical (`tech: true`). The title decides first; department and team only help when the title names no role ("Coordinator", department "Data Engineering" → data). A "Business Relationship Manager" is a sales role, not software. "Analyst" on its own is data work only after finance, risk, logistics and marketing have had their chance, so a "Credit Risk Analyst" is not a technologist. Outside the industry "technical" names a subject, not information technology: an NGO's "Technical Advisor, Malaria" or "Safety & Security Manager", a retailer's "Process Engineer", are not technical roles. Talent-pool titles ("Future opportunities", "Talent pool", "Talent community", "Expression of interest") are flagged `open_application` and left out by default.
- **Duplicates**: a platform may list a posting several times (Workable repeats a multi-location posting once per city); copies are merged by id, so one id always means one posting.
- **Seniority**: from title words (intern, junior, mid, senior, staff, lead, manager, head, executive). A role with no seniority word is `mid`, which makes the `level: "mid"` filter mean "unspecified or mid".
- **Skills** (`lib/skills.mjs`): about 70 canonical categories recognised with letter boundaries ("R" and "Go" never match inside a word); Django counts as Python, PostgreSQL as SQL.
- **Salary** (`lib/salary.mjs`): the figure the platform publishes (Ashby), or the one the **posting text** states in a sentence about money. The figure and its currency must sit together ("NGN 500,000", "R25k", "3 million naira"), so "processing billions of Naira … ranked in 2024" states no pay, and a figure above a plausible ceiling (a target, a volume, a valuation) is discarded. "5 years of experience" is never read as an amount. Multi-currency (NGN, KES, ZAR, GHS, EGP, MAD, XOF, XAF, USD, GBP, EUR…). The period (month, year, hour…) is inferred **only** when the amount is unambiguous, and then flagged `period_inferred: true`. No currency conversion is ever done, so `min_salary` only compares amounts in the same currency.
- **Employment type**: normalised to `full_time`, `part_time`, `contract`, `internship`.

## Freshness and the daily cycle

The crawler runs once a day (GitHub Actions, 04:23 UTC) and the result is committed to `data/`. Each posting keeps `first_seen` and `last_seen`.

- A board that answers is the truth: postings it no longer lists disappear.
- A failed board (network, 5xx) keeps its previous postings, marked `stale: true`, for at most **7 days**.
- A board that is gone (HTTP 404) takes its postings with it.
- By default, search ignores postings older than 90 days (posting date or `first_seen`) and open applications.

## Known limits

- **Coverage**: the hard part is not reading a job board but knowing *where* each employer publishes. A blind search of board names finds the right one about 5% of the time; Workable cannot be guessed at all. The list grows through contributions.
- **Unsupported platforms**: BambooHR, Breezy, Zoho Recruit, Pinpoint, Freshteam, Kula, Oracle Taleo, Notion pages, forms. Each needs its own adapter.
- **Standard Bank**: its SmartRecruiters listing redirects off the platform; the company was removed until another source is found.
- **Salaries**: a minority of African postings publish a figure; coverage is visible in `index.salary_coverage`.
- **Ownership of the text**: a posting's text belongs to the employer who wrote it; it leaves the index when the posting leaves the employer's board.

## Checks

`npm test`: 51 offline tests — the adapters read recorded responses (`tests/fixtures/`), the HTTP client runs on a fake clock (no real waiting), and a fake transport verifies politeness (per-host interval, 429 backoff).
