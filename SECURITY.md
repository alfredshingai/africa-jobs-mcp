# Security policy

## Reporting a vulnerability

Please **do not** open a public issue for a security problem. Use GitHub's private vulnerability reporting on this repository ("Security" tab → "Report a vulnerability"), or write to the maintainers through the contact listed on their GitHub profile. You will get an acknowledgement within a few days and a fix or an explanation within, usually, two weeks.

## What this project is

A read-only MCP server. It loads two JSON files from disk and answers questions about them. It has **no runtime dependencies**, no build step, no accounts, no database and no network access at query time: the only network access is the crawler (`scripts/crawl.mjs`), which reads public job boards.

## What would count

- The stdio or HTTP server executing something, reading a file outside its data directory, or crashing on a crafted JSON-RPC message.
- The crawler being made to request a host outside the platforms it supports, or to exceed the pacing it promises (see METHODOLOGY.md).
- A posting's text, which is written by employers and therefore untrusted input, being interpreted as instructions or markup when shown to a model or a person.
- Anything in `sources/companies.json` pointing to a board the named employer does not publish.

## What would not

- Postings that are wrong, stale or missing: data quality problems belong in a regular issue.
- A hosted instance being reachable without authentication: the server binds to `127.0.0.1` by default and anyone exposing it publicly is expected to put it behind a proxy with authentication.
- Rate limiting on a self-hosted HTTP instance: there is none; put it behind a proxy that has it.

## Privacy

The server never stores, logs or transmits anything about the person whose job search it helps. `match_jobs` takes a list of skills, not a CV; the tool descriptions and the server instructions tell agents not to send personal details. If you find a code path that persists query contents, please report it.

## Scope of fixes

Fixes land on `main` and are released in the next version. There is nothing to patch on a hosted service because there is no hosted service yet; self-hosters update by pulling `main`.
