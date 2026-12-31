#!/usr/bin/env node
// MCP server over stdio. Add to an MCP client:
//   { "mcpServers": { "africa-jobs": { "command": "node", "args": ["/path/to/africa-jobs-mcp/scripts/mcp-stdio.mjs"] } } }
// or, without cloning: { "command": "npx", "args": ["-y", "github:alfredshingai/africa-jobs-mcp"] }
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Index, indexSummary } from "../lib/search.mjs";
import { buildServer, runStdio } from "../lib/mcp/transports.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = process.env.AFRICA_JOBS_DATA_DIR ?? join(ROOT, "data");

let index;
try {
  index = await Index.load(dataDir);
} catch (e) {
  process.stderr.write(`africa-jobs-mcp: ${e.message}\n`);
  process.exit(1);
}
const server = buildServer(index);
runStdio(server, { log: (m) => process.stderr.write(`${m}\n`) });
process.stderr.write(`africa-jobs-mcp: index as of ${index.as_of}, ${index.jobs.length} postings, ${indexSummary(index).companies} employers\n`);
