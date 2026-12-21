#!/usr/bin/env node
// Verified Human Review — stdio MCP server (no hosting needed).
// Agents run this locally after cloning the repo (node stdio.mjs); it proxies the live REST endpoint.
// It never charges: request_human_review returns a PayPal payment_url to prepay.
import readline from "node:readline";
import { TOOLS, callTool } from "./mcp-worker.js";

const PROTOCOL = "2025-06-18";
const send = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");
const result = (id, r) => send({ jsonrpc: "2.0", id, result: r });
const error = (id, code, message) => send({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

const rl = readline.createInterface({ input: process.stdin });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return error(null, -32700, "parse error"); }
  switch (msg.method) {
    case "initialize":
      return result(msg.id, {
        protocolVersion: msg.params?.protocolVersion || PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "verified-human-review", title: "Verified Human Review & Attestation", version: "0.1.0" },
        instructions: "Call get_pricing first. request_human_review does not charge: it returns a PayPal payment_url for an operator to prepay. Human time starts only after payment.",
      });
    case "notifications/initialized":
    case "notifications/cancelled":
      return;
    case "ping":
      return result(msg.id, {});
    case "tools/list":
      return result(msg.id, { tools: TOOLS });
    case "tools/call": {
      const { name, arguments: args } = msg.params || {};
      if (!TOOLS.some((t) => t.name === name)) return error(msg.id, -32602, `unknown tool: ${name}`);
      try { return result(msg.id, await callTool(name, args || {})); }
      catch (e) { return result(msg.id, { content: [{ type: "text", text: `error: ${e.message}` }], isError: true }); }
    }
    default:
      return error(msg.id, -32601, `method not found: ${msg.method}`);
  }
});
