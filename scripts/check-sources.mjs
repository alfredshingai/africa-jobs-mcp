#!/usr/bin/env node
// Validates sources/companies.json without touching the network: schema, slugs, platform names, board formats,
// duplicate boards, and companies that share a board.
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { validateSources } from "../lib/crawl.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const doc = JSON.parse(await readFile(join(ROOT, "sources", "companies.json"), "utf8"));
const { companies, errors } = validateSources(doc);
const warnings = [];
const boards = new Map();
for (const c of companies) for (const b of c.boards) {
  const key = `${b.ats}:${String(b.board).toLowerCase()}`;
  if (boards.has(key) && boards.get(key) !== c.slug) warnings.push(`board ${key} is listed under both "${boards.get(key)}" and "${c.slug}"`);
  boards.set(key, c.slug);
}
const sorted = [...companies].every((c, i, a) => i === 0 || a[i - 1].slug.localeCompare(c.slug) < 0);
if (!sorted) warnings.push("companies are not sorted by slug (nice to have)");
if (errors.length) { console.error(`✗ ${errors.length} problem(s):`); for (const e of errors) console.error("  " + e); }
for (const w of warnings) console.error("  warning: " + w);
if (!errors.length) console.log(`✓ ${companies.length} companies, ${boards.size} boards (${companies.filter((c) => c.type === "tech_company").length} tech companies, ${companies.filter((c) => c.type === "enterprise").length} enterprises, ${companies.filter((c) => c.type === "ngo").length} NGOs, ${companies.filter((c) => c.type === "global").length} global)`);
process.exit(errors.length ? 1 : 0);
