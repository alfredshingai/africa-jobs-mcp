# africa-jobs-mcp

**An MCP server that lets an AI agent find tech jobs in Africa.** Free, open source, zero dependencies.

**Live site: <https://africa-jobs-mcp.pages.dev/>** — what it is, how to connect your agent, and a live search over the index.

[![Screenshot of the Africa Jobs MCP live site](site/assets/site-screenshot.png)](https://africa-jobs-mcp.pages.dev/)

It is a daily index of the job boards African employers publish themselves — fintechs in Lagos and Nairobi, banks in Cairo and Johannesburg, startups in Accra, Dakar and Kigali — rebuilt from Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee and Workday boards, and exposed as five tools any MCP client can call: Claude Desktop, Cursor, Zed, Continue, or an agent you wrote.

```
You:   Find senior backend roles in Lagos or Nairobi that mention Python, hybrid or remote.
Agent: search_jobs({ role: "software-engineering", level: "senior", country: "NG,KE",
                     workplace: "remote,hybrid", must_have: ["python"] })
       → 12 postings, one per employer first, each with the employer's own link.
```

- **Current index:** see [`data/llms.txt`](data/llms.txt) — it is rewritten on every rebuild with the counts by country and role.
- **Honest scope:** this is *tech-industry jobs in Africa*, not "every job in Africa". See [What is indexed](#what-is-indexed-and-what-is-not) and [METHODOLOGY.md](METHODOLOGY.md).
- **Privacy:** nothing about the person is stored or sent anywhere. The server has no accounts, no telemetry, and no network access at query time.

## Quick start

Requires Node.js 20 or later. No `npm install` needed: there are no dependencies.

### In an MCP client (stdio)

```json
{
  "mcpServers": {
    "africa-jobs": { "command": "npx", "args": ["-y", "github:alfredshingai/africa-jobs-mcp"] }
  }
}
```

Or from a clone:

```json
{ "mcpServers": { "africa-jobs": { "command": "node", "args": ["/path/to/africa-jobs-mcp/scripts/mcp-stdio.mjs"] } } }
```

### Over HTTP (Streamable HTTP)

```bash
git clone https://github.com/alfredshingai/africa-jobs-mcp
cd africa-jobs-mcp
node scripts/serve-http.mjs --port 8787
# POST http://127.0.0.1:8787/mcp   (JSON-RPC 2.0; answers JSON or a single SSE event)
# GET  http://127.0.0.1:8787/       (server info)      GET /health
```

The server binds to `127.0.0.1` by default. To expose it publicly, put it behind a reverse proxy with authentication and pass `--host 0.0.0.0`; see [SECURITY.md](SECURITY.md).

### Host it yourself

A `Dockerfile` (with the committed index baked in, `curl` for the Workday crawler) plus ready-made configs for [Fly.io](fly.toml) and [Render](render.yaml):

```bash
# Fly.io — region johannesburg, scales to zero, free-tier machine
fly launch --no-deploy && fly deploy        # endpoint: https://<app>.fly.dev/mcp

# Render — New → Blueprint → render.yaml    # endpoint: https://<service>.onrender.com/mcp

# anywhere with Docker
docker build -t africa-jobs-mcp . && docker run -p 8787:8787 africa-jobs-mcp
```

The Cloudflare Pages project deploys from GitHub Actions on changes to the site or index, and after each successful daily crawl. Add a Cloudflare API token with **Account → Cloudflare Pages → Edit** permission as the repository Actions secret `CLOUDFLARE_API_TOKEN`; the account ID is configured as the repository variable `CLOUDFLARE_ACCOUNT_ID`. Deployments are skipped with a warning until the token is configured.

A hosted endpoint's data is only as fresh as the image: redeploy after the daily crawl, or mount a fresh `jobs.json` / `descriptions.json` at `/app/data` (`AFRICA_JOBS_DATA_DIR`). Add the URL to `server.json` (`remotes`) and the landing page once it is live. There is no authentication built in — the server is read-only and holds no user data, but put a rate limit in front of it.

### Use the data without MCP

`data/jobs.json` (one record per posting) and `data/descriptions.json` (posting text) are plain JSON committed to this repository every day. Take them. Licence: [CC BY-SA 4.0](LICENSE-DATA).

## The tools

| Tool | What it does |
|---|---|
| `search_jobs` | Filter by country, region, city, workplace, role family, seniority, employment type, company, skills (`must_have`, `nice_to_have`), minimum salary, posting age. Compact results, ranked, spread across employers, cursor pagination. When nothing matches it names the filter to relax. |
| `get_jobs` | Full record and text of up to 25 postings by id. |
| `match_jobs` | Ranks postings against a list of skills the person offers — skills only, never a CV. |
| `similar_jobs` | Postings in the same role as one posting, in the same country or remote. |
| `list_filters` | What the index contains and what the filters accept: countries, cities, roles, companies, skills, each with counts. Call it first to discover valid values. |

Every result carries `url` — the employer's own page. Nothing is applied to on the person's behalf; confirm details there before applying.

### Things an agent should know

- Default window is 90 days. `posted_within_days`, `include_older` to change.
- `location_scope`: `"default"` also returns remote-worldwide roles at African tech companies (they need confirming with the employer); `"africa"` keeps only postings located in Africa; `"all"` adds EMEA-region roles.
- "Talent pool" and "future opportunities" entries are left out unless `include_open_applications: true`.
- Only a minority of African postings state a salary; `min_salary` can only ever match those, and `missing_data` says how many cannot.
- Salaries are never converted between currencies. Periods are only inferred when the figure is unambiguous, and then flagged `period_inferred`.
- `index.data_age_days` tells you how old the snapshot is.

## What is indexed and what is not

**In:** every role at African tech companies (software firms, fintechs, startups, IT services), technical roles at banks, telcos, insurers and NGOs operating in Africa, and Africa-located roles at global companies that hire here.

**Out:** anything behind a login, a CAPTCHA or a paywall; aggregators that re-post other companies' listings; anything robots.txt disallows. No account is ever created and no protection is ever bypassed — see [METHODOLOGY.md](METHODOLOGY.md) for what each platform's robots.txt says and how the crawler is rate-limited.

The bottleneck is knowing *where* each employer publishes its jobs. 64 employers are listed today; the list grows one pull request at a time — adding one is two lines.

## Add your company in two lines

Open [`sources/companies.json`](sources/companies.json) and add:

```json
{ "slug": "example", "name": "Example", "website": "https://example.com", "hq": "NG", "type": "tech_company",
  "boards": [ { "ats": "greenhouse", "board": "example" } ] }
```

Not sure which board your company uses? `node scripts/discover.mjs https://your-company.com` finds and verifies it. Then `npm run check-sources`, and open a pull request. Details in [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

```bash
npm test              # 51 offline tests (adapters run against recorded fixtures)
npm run check-sources # validate sources/companies.json without touching the network
npm run crawl         # rebuild data/ from every board (polite: takes several minutes)
npm run crawl -- --dry-run --only moniepoint
```

Layout:

```
lib/ats/          one adapter per hiring platform
lib/geo/          gazetteer: 56 countries, ~1,000 cities, ~700 states/provinces in EN/FR/PT/AR
lib/location.mjs  location strings → country, region, city, workplace, scope
lib/roles.mjs     title → role family, seniority; talent-pool detection
lib/salary.mjs    multi-currency salary parsing (NGN, KES, ZAR, GHS, EGP, MAD, XOF, XAF, USD, GBP, EUR…)
lib/skills.mjs    ~70 skill categories extracted from the posting text
lib/http.mjs      polite client: one request at a time per host, per-host intervals, 429/5xx backoff
lib/crawl.mjs     crawl, eligibility policy, merge with the previous index (first_seen / last_seen / stale)
lib/search.mjs    filtering, ranking, pagination, no-match hints
lib/mcp/          JSON-RPC 2.0 server, tool definitions, stdio and Streamable HTTP transports
scripts/          crawl, stdio server, HTTP server, sources check, board discovery
sources/          companies.json — the list of employers (the project's main asset)
data/             the committed snapshot the server reads
tests/            node:test suites; adapters run against recorded responses in tests/fixtures/
```

Everything is plain ES modules on the Node standard library. No framework, no build step, no runtime dependency.

## Roadmap

- **Now (v0.1):** local stdio server and self-hosted HTTP; 64 employers; daily rebuild in GitHub Actions.
- **Next:** a hosted endpoint so no install is needed; more employers and countries; more hiring platforms (BambooHR, Pinpoint, Freshteam); a `subscribe` tool for alerts.
- **Later:** application assistance — only ever with the person's explicit confirmation per application, and only on boards that permit it.

Help is most wanted on the employer list: one pull request per company, any African country, any platform already supported. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

Code: [MIT](LICENSE). Data: [CC BY-SA 4.0](LICENSE-DATA). Posting text remains the property of the employer that wrote it; employers can ask to be removed at any time.

[Contributor Covenant](CODE_OF_CONDUCT.md) · [Security policy](SECURITY.md) · [Methodology](METHODOLOGY.md) · [En français](README.fr.md)
