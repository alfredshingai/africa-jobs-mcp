#!/usr/bin/env node
// MCP server over Streamable HTTP.
//   node scripts/serve-http.mjs                 http://127.0.0.1:8787/mcp
//   node scripts/serve-http.mjs --port 8080 --host 0.0.0.0
// Env: PORT, HOST, AFRICA_JOBS_DATA_DIR, CORS_ORIGIN
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Index, indexSummary } from "../lib/search.mjs";
import { buildServer, serveHttp } from "../lib/mcp/transports.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? (args[i + 1] ?? true) : fallback; };
const port = Number(flag("--port", process.env.PORT ?? 8787));
const host = flag("--host", process.env.HOST ?? "127.0.0.1");
const dataDir = process.env.AFRICA_JOBS_DATA_DIR ?? join(ROOT, "data");

const index = await Index.load(dataDir);
const server = buildServer(index);
const info = { as_of: index.as_of, ...indexSummary(index) };
const httpServer = await serveHttp(server, { port, host, info, corsOrigin: process.env.CORS_ORIGIN ?? "*" });
const shown = host === "0.0.0.0" || host === "::" ? "localhost" : host;
process.stderr.write(`africa-jobs-mcp ${server.version} listening on http://${shown}:${port}/mcp — ${info.postings} postings from ${info.companies} employers, data as of ${info.as_of}\n`);
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => httpServer.close(() => process.exit(0)));
