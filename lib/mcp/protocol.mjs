// A dependency-free Model Context Protocol server: JSON-RPC 2.0 dispatch with the `initialize` handshake,
// `tools/list` and `tools/call`. Bad input is a JSON-RPC error that names the offending field and never its
// value, never a crash. Works over stdio and Streamable HTTP (see transports.mjs).

export const SUPPORTED_VERSIONS = ["2024-11-05", "2025-03-26", "2025-06-18", "2025-11-25", "2026-07-28"];
export const LATEST_VERSION = SUPPORTED_VERSIONS[SUPPORTED_VERSIONS.length - 1];

const PROTOCOL_ERROR = -32600, METHOD_NOT_FOUND = -32601, INVALID_PARAMS = -32602, INTERNAL = -32603;

export function createServer({ name, version, instructions = "", tools = [] }) {
  const list = tools.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: t.inputSchema,
    annotations: { readOnlyHint: true, openWorldHint: false, idempotentHint: true, ...(t.annotations ?? {}) },
  }));
  const byName = new Map(tools.map((t) => [t.name, t]));

  /** Handles one JSON-RPC message. Returns a response object, or null for notifications. */
  async function handle(msg) {
    if (!msg || typeof msg !== "object" || Array.isArray(msg)) return error(null, PROTOCOL_ERROR, "Invalid Request");
    if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return error(msg.id ?? null, PROTOCOL_ERROR, "Invalid Request");
    const isNotification = msg.id === undefined || msg.id === null;
    const params = msg.params && typeof msg.params === "object" ? msg.params : {};
    try {
      switch (msg.method) {
        case "initialize": {
          const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : null;
          return result(msg.id, {
            protocolVersion: requested && SUPPORTED_VERSIONS.includes(requested) ? requested : LATEST_VERSION,
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name, version },
            instructions,
          });
        }
        case "ping": return result(msg.id, {});
        case "tools/list": return result(msg.id, { tools: list });
        case "tools/call": {
          const name = typeof params.name === "string" ? params.name : "";
          const tool = byName.get(name);
          if (!tool) return error(msg.id, INVALID_PARAMS, `Unknown tool: ${name || "(none)"}`);
          const out = await tool.handler(params.arguments ?? {});
          if (out?.errors?.length) {
            // Invalid arguments are reported in-band so the agent can correct them.
            return result(msg.id, { content: [{ type: "text", text: JSON.stringify({ errors: out.errors }) }], structuredContent: { errors: out.errors }, isError: true });
          }
          const text = JSON.stringify(out);
          return result(msg.id, { content: [{ type: "text", text }], structuredContent: out, isError: false });
        }
        case "notifications/initialized":
        case "notifications/cancelled":
        case "notifications/roots/list_changed":
          return null;
        default:
          if (isNotification) return null;
          return error(msg.id, METHOD_NOT_FOUND, `Method not found: ${msg.method}`);
      }
    } catch (e) {
      if (isNotification) return null;
      return error(msg.id, INTERNAL, "Internal error");
    }
  }

  /** Handles a single message or a batch. Returns the response object(s), or null when nothing should be sent. */
  async function receive(raw) {
    if (Array.isArray(raw)) {
      const responses = (await Promise.all(raw.map(handle))).filter(Boolean);
      return responses.length ? responses : null;
    }
    return handle(raw);
  }

  return { name, version, tools: list, handle, receive };
}

const result = (id, value) => ({ jsonrpc: "2.0", id, result: value });
const error = (id, code, message) => ({ jsonrpc: "2.0", id: id === undefined ? null : id, error: { code, message } });
