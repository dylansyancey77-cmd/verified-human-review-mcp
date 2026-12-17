// Verified Human Review — MCP server (Streamable HTTP, JSON-RPC 2.0, no dependencies)
// Deploy as its own Cloudflare Worker, or mount handleMcp() at /mcp in the existing Worker.
// It only proxies the live REST endpoint; it never charges anyone. Payment stays
// prepaid PayPal via the payment_url returned by request_human_review.
const BASE = "https://yanceysheets-human-review.dylansyancey77.workers.dev";
const PROTOCOL = "2025-06-18";

export const TOOLS = [
  {
    name: "get_pricing",
    title: "Get human review pricing",
    description:
      "Pricing, capacity, and boundaries for Verified Human Review by Dylan Yancey (YanceySheets): " +
      "Quick $15 (<=15 human-minutes), Standard $25 (<=30), Deep $45 (<=60), prepaid USD via PayPal. " +
      "Cap 3-4 human hours/day, 24h turnaround. New service, 0 sales to date.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  {
    name: "request_human_review",
    title: "Request a verified human review",
    description:
      "Submit a task for a named human (Dylan Yancey, West Monroe, Louisiana, USA; triaged by AI assistant Kim) " +
      "to review/verify/attest. Returns a request_id and a PayPal payment_url: NO charge happens in this tool — " +
      "a human/operator must prepay the tier price via that link with request_id in the payment note before any " +
      "human time is spent. Boundaries: no ID documents, no signing for others, no impersonation, no CAPTCHA " +
      "bypass, no illegal/unethical tasks, no medical/legal/financial advice attestation. Do not include secrets.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["tier", "task", "contact"],
      properties: {
        tier: { type: "string", enum: ["quick", "standard", "deep"],
          description: "quick=$15/15min, standard=$25/30min, deep=$45/60min" },
        task: { type: "string", maxLength: 4000,
          description: "What the human should review, verify, or attest." },
        contact: { type: "string",
          description: "Email or callback URL where the result should be delivered." },
        content_url: { type: "string", format: "uri",
          description: "Optional public URL of content to review." },
        operator_name: { type: "string", description: "Optional operator/agent name." },
      },
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
  {
    name: "check_status",
    title: "Check human review request status",
    description: "Status of a previously submitted request (e.g. awaiting_payment) by request_id.",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["request_id"],
      properties: { request_id: { type: "string", pattern: "^hr_[A-Za-z0-9]+$" } },
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
];

export async function callTool(name, args = {}, fetchFn = fetch) {
  let res;
  if (name === "get_pricing") {
    res = await fetchFn(`${BASE}/human-review/pricing`);
  } else if (name === "request_human_review") {
    res = await fetchFn(`${BASE}/human-review/request`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(args),
    });
    // 402 is the expected success shape here: request stored, payment instructions returned.
  } else if (name === "check_status") {
    if (!/^hr_[A-Za-z0-9]+$/.test(args.request_id || "")) throw new Error("invalid request_id");
    res = await fetchFn(`${BASE}/human-review/request/${encodeURIComponent(args.request_id)}`);
  } else {
    throw new Error(`unknown tool: ${name}`);
  }
  const data = await res.json().catch(() => ({ error: "non_json_response", status: res.status }));
  const ok = res.ok || (name === "request_human_review" && res.status === 402);
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
    isError: !ok,
  };
}

const rpcError = (id, code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
const rpcResult = (id, result) => ({ jsonrpc: "2.0", id, result });

export async function handleMcp(req, fetchFn = fetch) {
  if (req.method === "GET")
    return new Response(JSON.stringify({
      name: "verified-human-review", transport: "streamable-http",
      endpoint: "/mcp", tools: TOOLS.map(t => t.name), upstream: BASE,
      note: "POST JSON-RPC 2.0 MCP messages here. Payment is prepaid PayPal; no auto-charge.",
    }), { headers: { "content-type": "application/json" } });
  if (req.method !== "POST") return new Response("method_not_allowed", { status: 405 });

  let msg;
  try { msg = await req.json(); } catch {
    return Response.json(rpcError(null, -32700, "parse error"), { status: 400 });
  }
  const reply = (body, status = 200) => Response.json(body, { status });

  switch (msg.method) {
    case "initialize":
      return reply(rpcResult(msg.id, {
        protocolVersion: msg.params?.protocolVersion || PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "verified-human-review", title: "Verified Human Review & Attestation", version: "0.1.0" },
        instructions:
          "Buy a named human's review/attestation. Call get_pricing first. request_human_review does not charge: " +
          "it returns a PayPal payment_url for an operator to prepay. Human time starts only after payment.",
      }));
    case "notifications/initialized":
    case "notifications/cancelled":
      return new Response(null, { status: 202 });
    case "ping":
      return reply(rpcResult(msg.id, {}));
    case "tools/list":
      return reply(rpcResult(msg.id, { tools: TOOLS }));
    case "tools/call": {
      const { name, arguments: args } = msg.params || {};
      if (!TOOLS.some(t => t.name === name))
        return reply(rpcError(msg.id, -32602, `unknown tool: ${name}`));
      try {
        return reply(rpcResult(msg.id, await callTool(name, args || {}, fetchFn)));
      } catch (e) {
        return reply(rpcResult(msg.id, {
          content: [{ type: "text", text: `error: ${e.message}` }], isError: true,
        }));
      }
    }
    default:
      return reply(rpcError(msg.id, -32601, `method not found: ${msg.method}`));
  }
}

export default {
  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === "/mcp" || u.pathname === "/") return handleMcp(req);
    return new Response(JSON.stringify({ error: "not_found", mcp: "/mcp" }),
      { status: 404, headers: { "content-type": "application/json" } });
  },
};
