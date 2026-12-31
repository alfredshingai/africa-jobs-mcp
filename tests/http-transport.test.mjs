import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { Index } from "../lib/search.mjs";
import { createHttpHandler, buildServer } from "../lib/mcp/transports.mjs";
import { createTools } from "../lib/mcp/tools.mjs";

async function start(handler) {
  const server = createServer(handler);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  const post = (body, headers = {}) => fetch(`http://127.0.0.1:${port}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
  return { post, base: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(r)) };
}

const idx = new Index({ jobs: [], as_of: "2026-12-31T00:00:00Z", stats: { boards_ok: 0, boards_failed: 0 } });

test("Streamable HTTP transport", async () => {
  const s = await start(createHttpHandler(buildServer(idx), { info: { as_of: idx.as_of } }));
  try {
    const init = await s.post({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } });
    assert.equal(init.status, 200);
    assert.equal(init.headers.get("mcp-session-id")?.length > 10, true, "a session id is issued on initialize");
    assert.equal(init.headers.get("access-control-allow-origin"), "*");
    assert.equal(init.headers.get("access-control-expose-headers"), "mcp-session-id", "a browser client can read the session id");
    assert.equal(init.headers.get("cache-control"), "no-store");
    assert.equal((await (await s.post("{not json")).json()).error.code, -32700);
    assert.equal((await init.json()).result.serverInfo.name, "africa-jobs");
    const call = await s.post({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "list_filters", arguments: {} } });
    assert.equal((await call.json()).result.structuredContent.as_of, idx.as_of);
    const sse = await s.post({ jsonrpc: "2.0", id: 3, method: "ping" }, { accept: "text/event-stream" });
    assert.equal(sse.headers.get("content-type"), "text/event-stream");
    assert.match(await sse.text(), /^event: message\ndata: \{"jsonrpc":"2\.0","id":3,"result":\{\}\}\n\n$/);
    assert.equal((await s.post({ jsonrpc: "2.0", method: "notifications/initialized" })).status, 202, "notifications are acknowledged without a body");
    const batch = await s.post([{ jsonrpc: "2.0", id: 4, method: "ping" }, { jsonrpc: "2.0", id: 5, method: "ping" }]);
    assert.equal((await batch.json()).length, 2);
    const get = await fetch(`${s.base}/mcp`);
    assert.equal(get.status, 405, "no server-initiated streams");
    assert.equal(get.headers.get("allow"), "POST, DELETE, OPTIONS");
    assert.equal((await fetch(`${s.base}/mcp`, { method: "DELETE" })).status, 200);
    const pre = await fetch(`${s.base}/mcp`, { method: "OPTIONS" });
    assert.equal(pre.status, 204);
    assert.match(pre.headers.get("access-control-allow-methods"), /POST/);
    const root = await (await fetch(`${s.base}/`)).json();
    assert.equal(root.endpoint, "/mcp");
    assert.equal(root.tools.length, 5);
    assert.equal((await (await fetch(`${s.base}/health`)).json()).ok, true);
    assert.equal((await fetch(`${s.base}/elsewhere`)).status, 404);
  } finally {
    await s.close();
  }
});

test("createTools wires every tool to the index", async () => {
  const tools = createTools(idx);
  assert.deepEqual(tools.map((t) => t.name), ["search_jobs", "get_jobs", "match_jobs", "similar_jobs", "list_filters"]);
  assert.equal((await tools[0].handler({})).total, 0);
  assert.equal((await tools[1].handler({ ids: [] })).errors[0].field, "ids");
  assert.equal((await tools[1].handler({ ids: "a,b" })).missing.length, 2, "a comma-separated string is accepted for convenience");
  assert.equal((await tools[2].handler({ skills: ["python"] })).matches.length, 0);
  assert.equal((await tools[3].handler({ id: "x" })).errors[0].field, "id");
  assert.equal((await tools[4].handler({})).totals.postings, 0);
});
