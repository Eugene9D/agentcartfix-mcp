# agentcartfix-mcp - Official MCP Server & Chrome X-Ray for Shopify AI-Shopping Readiness

[![Official MCP Registry](https://img.shields.io/badge/MCP_Registry-com.agentcartfix%2Fagentcartfix-4875ff)](https://registry.modelcontextprotocol.io/v0.1/servers?search=agentcartfix)
[![agentcartfix-mcp MCP server](https://glama.ai/mcp/servers/Eugene9D/agentcartfix-mcp/badges/score.svg)](https://glama.ai/mcp/servers/Eugene9D/agentcartfix-mcp)
[![Live Endpoint](https://img.shields.io/badge/Streamable_HTTP-agentcartfix.com%2Fmcp-20c997)](https://agentcartfix.com/mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Zero-dependency MCP stdio bridge + open-source Chrome Extension X-Ray for **AgentCartFix** ([https://agentcartfix.com](https://agentcartfix.com)).

AgentCartFix catches the #1 cause of **Google Merchant Center price-mismatch suspensions** and **ChatGPT Shopping / Perplexity feed drops** on Shopify: Liquid templates rendering only `product.selected_or_first_available_variant` in JSON-LD while live `/products/*.js` variants carry different prices, stock states, or missing GTINs.

- **Interactive Browser Validator (GitHub Pages):** [https://eugene9d.github.io/agentcartfix-mcp/](https://eugene9d.github.io/agentcartfix-mcp/)
- **Free Merchant Center TSV + Shopify CSV Reconciler:** [https://agentcartfix.com/reconcile](https://agentcartfix.com/reconcile)
- **Self-Proving 2-Variant Agency Ticket Generator:** [https://agentcartfix.com/variant-ticket](https://agentcartfix.com/variant-ticket)
- **GitHub Action for Shopify Theme Repos:** [Eugene9D/shopify-schema-xray-action](https://github.com/Eugene9D/shopify-schema-xray-action)

## Quick Install (Claude Code, Cursor, Windsurf, OpenAI Agents)

### Option A: Zero-Install Streamable HTTP (Recommended)
Connect any modern MCP client straight to `https://agentcartfix.com/mcp`.

### Option B: Zero-Dependency `npx` Stdio Bridge (Direct from GitHub)

```bash
claude mcp add agentcartfix -- npx -y github:Eugene9D/agentcartfix-mcp
```

Or in `claude_desktop_config.json` / `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "agentcartfix": {
      "command": "npx",
      "args": ["-y", "github:Eugene9D/agentcartfix-mcp"]
    }
  }
}
```

## Live MCP Tools

| Tool | Cost | Description |
|------|------|-------------|
| `audit_store_agent_readiness` | **Free** | Passive AI-shopping readiness audit of any public Shopify/DTC domain (`0-100` score + top failing SKUs + Ed25519 receipt). |
| `validate_product_schema` | **Free** | Deterministic `schema.org/Product` JSON-LD & Google Merchant Center feed validator. |
| `plan_evidence` | **Free** | Generates a 15-minute Ed25519-signed spend-approval quote for autonomous procurement gates (`$0.40` USDC `x402` on Base/Solana or `$39` validated reversible Liquid repair bundle). |

## Google Sheets & Excel Formula (`=IMPORTDATA`)

Audit a list of agency client domains directly inside Google Sheets without an API key:

```excel
=IMPORTDATA("https://agentcartfix.com/v1/sheets/audit?domain=allbirds.com")
```

## Chrome Extension (Manifest V3)

Download `agentcartfix-chrome-xray-v1.0.0.zip` from [Releases](https://github.com/Eugene9D/agentcartfix-mcp/releases/latest) or load `./chrome-extension` unpacked in `chrome://extensions` to X-ray any Shopify product page in 1 click.


## Glama MCP Directory & Online Inspector

[![agentcartfix-mcp MCP server](https://glama.ai/mcp/servers/Eugene9D/agentcartfix-mcp/badges/score.svg)](https://glama.ai/mcp/servers/Eugene9D/agentcartfix-mcp)

Browse **AgentCartFix** on Glama ([MCP Server Listing](https://glama.ai/mcp/servers/Eugene9D/agentcartfix-mcp) | [Remote Connector Listing](https://glama.ai/mcp/connectors/com.agentcartfix/agentcartfix)) where you can:
- Inspect every tool schema, safety annotation, and live quality score before installing.
- Test the live server online in your browser using the [Glama MCP Inspector](https://glama.ai/mcp/inspector).

## License

MIT - Operated by Play Rockets LLC, San Francisco, CA (`support@agentcartfix.com`).


## New: 2026 Top-100 Shopify & DTC Public Agent-Readiness Leaderboard + Feed Agency Diagnostics
- **Top-100 Shopify & DTC Storefront Telemetry Index:** https://agentcartfix.com/leaderboard (`31.0%` missing 1:1 per-variant JSON-LD Offer parity; `8.0%` stripping `Product` JSON-LD on headless/regional redirect)
- **Shopify Feed & GMC Agency Portal ($149 Multi-Variant Discrepancy Diagnostic / $499 10-Store Portfolio):** https://agentcartfix.com/agency
- **240-Permutation GMC TSV x Shopify CSV Variant Reconciler:** https://agentcartfix.com/reconcile
