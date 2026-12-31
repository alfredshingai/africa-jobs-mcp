# Contributing

Thank you. The most valuable thing you can add is **one employer**: an African company that publishes its jobs on a supported platform. Everything else follows from that.

## Add an employer (two lines)

1. Find where the company publishes its jobs. If you do not know, let the tool find it:

   ```bash
   node scripts/discover.mjs https://the-company.com "Company Name" --hq NG --type tech_company
   ```

   It opens the website and likely careers pages, reports the hiring platforms they link to, and verifies each board by reading it once. Supported platforms: Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee, Workday.

2. Add the entry to [`sources/companies.json`](sources/companies.json), keeping the list sorted by `slug`:

   ```json
   { "slug": "example", "name": "Example", "website": "https://example.com", "hq": "NG", "type": "tech_company",
     "boards": [ { "ats": "greenhouse", "board": "example" } ] }
   ```

   - `type`: `tech_company` (every role is indexed), `enterprise` (bank, telco, insurer, retailer — technical roles only), `ngo` (technical roles only), `global` (headquartered outside Africa — Africa-located openings only).
   - `hq`: ISO 3166-1 alpha-2 code of the headquarters country.
   - `roles`: optional, `"all"` or `"tech"`, to override what the type implies.
   - Workday boards are written `tenant/wdN/SiteName`, e.g. `absa/wd3/absacareersite`. SmartRecruiters boards are the company name as it appears in the URL, e.g. `Afreximbank`.

3. Check and open a pull request:

   ```bash
   npm run check-sources   # validates the file without touching the network
   npm run crawl -- --dry-run --only example   # read just that board once and report
   npm run crawl -- --only example             # read it and add its postings to data/ (other boards untouched)
   ```

   The last command is how a new employer's postings get into `data/jobs.json` without re-reading every other board.

One company per pull request, please. Add a company only when its careers page publicly lists that board. If a company asks not to be indexed, open an issue titled "Remove <company>" instead.

## Fix a classification

Wrong country, wrong role family, a salary read wrongly, a talent-pool entry not recognised — these live in `lib/location.mjs`, `lib/roles.mjs`, `lib/salary.mjs` and the gazetteer in `lib/geo/`. Open an issue with the **title and location string exactly as the board shows them**; a pull request with a test case in `tests/` is even better.

## Add a hiring platform

Read [METHODOLOGY.md](METHODOLOGY.md) first. Rules that are not negotiable:

- the page must be public and allowed by the platform's robots.txt;
- no login, no CAPTCHA bypass, no header that pretends to be a browser;
- read the smallest number of pages that gives the data; when a platform publishes one page per posting, filter on titles from the listing first so roles that would be discarded are never fetched;
- set an interval in `lib/http.mjs` that reflects what the platform showed in practice, and honour 429s with a long backoff.

Then: an adapter in `lib/ats/`, a recorded response in `tests/fixtures/`, a test in `tests/adapters.test.mjs`, and the platform name in `validateSources` and the README.

## Develop

```bash
git clone https://github.com/alfredshingai/africa-jobs-mcp
cd africa-jobs-mcp
npm test                 # 51 offline tests, a few seconds
npm run crawl -- --dry-run --only moniepoint
```

Node.js 20 or later; no dependencies to install; no build step. Code style: ES modules, comments explain *why*, lines may be long, no formatter configuration. Keep the runtime free of npm dependencies — that is a feature, not an accident.

## Reporting a problem with the data

Open an issue with the posting's `id` (from `search_jobs`) or its URL, what the employer's page says, and what the tool returned. The index is rebuilt daily; a fix to a source or a rule lands on the next rebuild.

## Conduct

Be kind and specific. [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) applies to every interaction in this repository.
