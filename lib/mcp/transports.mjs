// Two transports for the same server: stdio (local, newline-delimited JSON-RPC) and Streamable HTTP (remote).
import { createServer } from "./protocol.mjs";
import { createTools, SERVER_NAME, SERVER_VERSION, INSTRUCTIONS } from "./tools.mjs";
import { indexSummary } from "../search.mjs";

export function buildServer(index, opts) {
  return createServer({ name: SERVER_NAME, version: SERVER_VERSION, instructions: INSTRUCTIONS, tools: createTools(index, opts) });
}

/** stdio: one JSON-RPC message per line on stdin, one response per line on stdout, logs on stderr. */
export function runStdio(server, { input = process.stdin, output = process.stdout, log = () => {} } = {}) {
  let buffer = "";
  const write = (obj) => output.write(JSON.stringify(obj) + "\n");
  input.setEncoding("utf8");
  input.on("data", async (chunk) => {
    buffer += chunk;
    let nl;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch { write({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }); continue; }
      const res = await server.receive(msg);
      if (res) write(res);
    }
  });
  input.on("end", () => process.exit(0));
  log(`${server.name} ${server.version} ready on stdio`);
}

const json = (res, status, body, extraHeaders = {}) => {
  const text = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(text), ...extraHeaders });
  res.end(text);
};

/**
 * Streamable HTTP (stateless): POST /mcp carries JSON-RPC; a request is answered with JSON when the client
 * accepts it, otherwise with a single SSE event. GET /mcp is refused (no server-initiated streams).
 */
export function createHttpHandler(server, { info = {}, corsOrigin = "*" } = {}) {
  const headers = () => ({
    "access-control-allow-origin": corsOrigin,
    "access-control-expose-headers": "mcp-session-id",
    "access-control-allow-headers": "content-type, accept, mcp-session-id, last-event-id, authorization",
    "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
    "cache-control": "no-store",
  });
  return async function handler(req, res) {
    const path = new URL(req.url, "http://localhost").pathname.replace(/\/+$/, "") || "/";
    const cors = headers();
    if (req.method === "OPTIONS") { res.writeHead(204, cors); res.end(); return; }
    if (path === "/" && req.method === "GET") {
      return json(res, 200, { name: server.name, version: server.version, transport: "streamable-http", endpoint: "/mcp", tools: server.tools.map((t) => t.name), instructions: INSTRUCTIONS, index: info, links: { repository: process.env.REPO_URL ?? "https://github.com/alfredshingai/africa-jobs-mcp", methodology: "https://github.com/alfredshingai/africa-jobs-mcp/blob/main/METHODOLOGY.md" } }, cors);
    }
    if (path === "/health" && req.method === "GET") return json(res, 200, { ok: true, ...info }, cors);
    if (path !== "/mcp") return json(res, 404, { error: "not found", endpoint: "/mcp" }, cors);
    if (req.method === "GET") { res.writeHead(405, { ...cors, allow: "POST, DELETE, OPTIONS" }); res.end(); return; }
    if (req.method === "DELETE") { res.writeHead(200, cors); res.end(); return; }
    if (req.method !== "POST") { res.writeHead(405, { ...cors, allow: "POST, DELETE, OPTIONS" }); res.end(); return; }

    let body = "";
    for await (const chunk of req) { body += chunk; if (body.length > 2_000_000) { json(res, 413, { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Request too large" } }, cors); return; } }
    let msg;
    try { msg = JSON.parse(body); } catch { json(res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, cors); return; }
    const responses = await server.receive(msg);
    if (!responses) { res.writeHead(202, cors); res.end(); return; }
    const list = Array.isArray(responses) ? responses : [responses];
    const isInit = list.some((r) => r.result?.protocolVersion);
    const extra = isInit ? { "mcp-session-id": sessionId() } : {};
    const accept = String(req.headers.accept ?? "");
    if (accept.includes("text/event-stream") && !accept.includes("application/json")) {
      const payload = list.map((r) => `event: message\ndata: ${JSON.stringify(r)}\n\n`).join("");
      res.writeHead(200, { ...cors, ...extra, "content-type": "text/event-stream" });
      res.end(payload);
      return;
    }
    json(res, 200, Array.isArray(responses) ? responses : responses, { ...cors, ...extra });
  };
}

function sessionId() {
  return typeof globalThis.crypto?.randomUUID === "function" ? globalThis.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** Starts an HTTP server. Resolves with the server once listening. */
export function serveHttp(server, { port = 8787, host = "127.0.0.1", info = {} } = {}) {
  return new Promise((resolve, reject) => {
    import("node:http").then(({ createServer }) => {
      const httpServer = createServer(createHttpHandler(server, { info }));
      httpServer.on("error", reject);
      httpServer.listen(port, host, () => resolve(httpServer));
    });
  });
}
