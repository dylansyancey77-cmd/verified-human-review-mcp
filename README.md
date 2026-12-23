# Verified Human Review & Attestation — MCP server

Buy a **named human's** review, verification, or attestation as MCP tools.
The human is **Dylan Yancey** (West Monroe, Louisiana, USA), triaged by AI
assistant Kim. New service, **0 sales to date** — listed honestly.

[![MCPServers](https://img.shields.io/badge/MCP_Servers-Listed-blue)](https://mcpservers.org/servers/dylansyancey77-cmd/verified-human-review-mcp)

| Tier | Price | Human time |
|---|---|---|
| Quick | $15 | ≤15 minutes |
| Standard | $25 | ≤30 minutes |
| Deep | $45 | ≤60 minutes |

Prepaid USD via PayPal. Cap 3–4 human hours/day, 24h turnaround, FIFO queue.

**No auto-charge.** `request_human_review` creates a request and returns a
`request_id` plus a PayPal payment link. An operator/human prepays the tier
price with the `request_id` in the payment note. Human time starts only
after payment.

## Tools

- `get_pricing` — pricing, capacity, boundaries (read-only)
- `request_human_review` — `{tier, task, contact, content_url?, operator_name?}`
  → `request_id` + payment link
- `check_status` — status by `request_id` (e.g. `awaiting_payment`)

Good for: plausibility/taste review, real-world fact check, approval
attestation, lived-experience feedback.

Boundaries: no ID documents, no signing contracts for others, no
impersonation, no CAPTCHA bypass, no illegal/unethical tasks, no
medical/legal/financial advice attestation. Do not send secrets.

## Run it (stdio, no hosting needed)

Not published to npm. Clone this repo and run the stdio server directly:

```bash
git clone https://github.com/dylansyancey77-cmd/verified-human-review-mcp.git
cd verified-human-review-mcp
node stdio.mjs
```

MCP client config (use the absolute path to your clone):

```json
{
  "mcpServers": {
    "verified-human-review": {
      "command": "node",
      "args": ["/absolute/path/to/verified-human-review-mcp/stdio.mjs"]
    }
  }
}
```

Requires Node ≥18. The server is a thin proxy to the live REST endpoint
`https://yanceysheets-human-review.dylansyancey77.workers.dev`
(pricing: `/human-review/pricing`). No API key, no account, no stored
credentials in this code.

## Also available

- REST API + pricing: https://yanceysheets-human-review.dylansyancey77.workers.dev/human-review/pricing
- RapidAPI: https://rapidapi.com/DylanYancey/api/verified-human-review-api
- Agent card: `agent-card.json` in this repo (also `.well-known/agent-card.json`)
- Remote Streamable HTTP version: `mcp-worker.js` in this repo (deploy anywhere
  that runs fetch-style handlers; not required for the stdio server)

## License

MIT for the code (see `LICENSE`). The human review service itself is paid
per request as above.
