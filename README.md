# signal-feeds-mcp

Zero-dependency Node.js ESM [Model Context Protocol (MCP)](https://modelcontextprotocol.io) stdio server (and companion guide to the zero-install Remote Streamable HTTP MCP endpoint) connecting AI agents (Claude Desktop, Claude.ai, Cursor, Windsurf, VS Code, Gemini CLI, n8n, Zapier, Smithery) directly to [Signal Feeds Hub](https://signal-feeds-hub.randy-232.workers.dev) and the 20 zero-login `potent_armadillo_rf6` Apify Pay-Per-Event Actors across 13 intelligence suites.

- **Two transport options**: zero-install Remote Streamable HTTP MCP (`https://signal-feeds-hub.randy-232.workers.dev/mcp`) OR local stdio via `npx -y github:randysalars/signal-feeds-mcp`
- **Zero runtime dependencies** (Node.js `>=18` built-ins only)
- **Dual stdio framing**: supports both newline-delimited JSON and `Content-Length` framed LSP/MCP stdio messages
- **Zero-config discovery**: `list_signal_actors`, `get_weekly_drops_status`, and `get_suite_sample` work out of the box across all 13 suites (`ecommerce`, `hiring`, `mobile`, `social`, `podcasts`, `gaming`, `funding`, `devtools`, `startups`, `govcon`, `packages`, `regulatory`, `clinical`) with no API keys
- **Rights-tier awareness (`TIER1_ONLY_MODE`)**: tags all 20 Actors and 13 suites as `tier1_open` (10 open-government / public-registry Actors across 6 Tier-1 suites) or `tier3_restricted` (10 commercial/web Actors), defaults `TIER1_ONLY_MODE` to `false` for self-serve Apify CLI users, and cleanly handles Hub `403 rights_tier_restricted` responses
- **Strict allow-lists**: `run_apify_actor` permits only the 20 `potent_armadillo_rf6` Actor slugs (1–100 item cap) and never leaks tokens in logs or error messages

## Option 1: Zero-Install Remote Streamable HTTP MCP

For remote-capable MCP clients (**Claude.ai**, **Cursor Remote**, **n8n**, **Zapier**, **Smithery**, and custom HTTP clients), connect directly with zero local installation:

- **Endpoint URL**: `https://signal-feeds-hub.randy-232.workers.dev/mcp`
- **Transport**: Streamable HTTP (`POST` JSON-RPC 2.0 with CORS)
- **Public tools**: `list_signal_actors`, `get_weekly_drops_status`, `get_suite_sample`, plus resources (`signal-feeds://llms.txt`, `signal-feeds://openapi.json`, `signal-feeds://drops`)
- **Subscriber tool**: `download_full_suite_drop` (pass `Authorization: Bearer <key>` or `X-API-Key: <key>`)

```json
{
  "mcpServers": {
    "signal-feeds-remote": {
      "url": "https://signal-feeds-hub.randy-232.workers.dev/mcp"
    }
  }
}
```

> Need `run_apify_actor` (running Actors directly with your `APIFY_API_TOKEN`) or a local stdio process? Use **Option 2** below.

## Option 2: Local Stdio Quick Start (`npx`)

Run directly via GitHub with `npx`:

```bash
npx -y github:randysalars/signal-feeds-mcp --version
```

Or run locally:

```bash
node bin/signal-feeds-mcp.mjs --help
```

## Client Configuration

### Claude Desktop (`claude_desktop_config.json`)

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "signal-feeds": {
      "command": "npx",
      "args": ["-y", "github:randysalars/signal-feeds-mcp"],
      "env": {
        "SIGNAL_FEEDS_API_KEY": "",
        "APIFY_API_TOKEN": ""
      }
    }
  }
}
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "signal-feeds": {
      "command": "npx",
      "args": ["-y", "github:randysalars/signal-feeds-mcp"],
      "env": {
        "SIGNAL_FEEDS_API_KEY": "",
        "APIFY_API_TOKEN": ""
      }
    }
  }
}
```

### VS Code (`.vscode/mcp.json`)

```json
{
  "servers": {
    "signal-feeds": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "github:randysalars/signal-feeds-mcp"],
      "env": {
        "SIGNAL_FEEDS_API_KEY": "${input:signal_feeds_api_key}",
        "APIFY_API_TOKEN": "${input:apify_api_token}"
      }
    }
  },
  "inputs": [
    {
      "id": "signal_feeds_api_key",
      "type": "promptString",
      "description": "Optional Signal Feeds Hub API key (leave empty for free tools)",
      "password": true
    },
    {
      "id": "apify_api_token",
      "type": "promptString",
      "description": "Optional Apify API token for run_apify_actor (leave empty for free tools)",
      "password": true
    }
  ]
}
```

### Windsurf (`~/.codeium/windsurf/mcp_config.json`)

```json
{
  "mcpServers": {
    "signal-feeds": {
      "command": "npx",
      "args": ["-y", "github:randysalars/signal-feeds-mcp"],
      "env": {
        "SIGNAL_FEEDS_API_KEY": "",
        "APIFY_API_TOKEN": ""
      }
    }
  }
}
```

### Gemini CLI (`~/.gemini/settings.json`)

```json
{
  "mcpServers": {
    "signal-feeds": {
      "command": "npx",
      "args": ["-y", "github:randysalars/signal-feeds-mcp"],
      "env": {
        "SIGNAL_FEEDS_API_KEY": "",
        "APIFY_API_TOKEN": ""
      }
    }
  }
}
```

> Leave `SIGNAL_FEEDS_API_KEY` and `APIFY_API_TOKEN` empty (or omit `env`) if you only want the free, zero-config discovery and live sample tools.

## Environment Variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `SIGNAL_FEEDS_HUB_URL` | No | `https://signal-feeds-hub.randy-232.workers.dev` | Signal Feeds Hub base URL |
| `SIGNAL_FEEDS_API_KEY` | For `download_full_suite_drop` | Unset | Hub API key sent via `X-API-Key` header |
| `APIFY_API_TOKEN` | For `run_apify_actor` | Unset | Apify personal API token sent via `Authorization: Bearer` |
| `TIER1_ONLY_MODE` | No | `false` | Set `"true"` to restrict `list_signal_actors` and Hub drop downloads to `tier1_open` Actors/suites |

## MCP Tools

| Tool | Auth Required | Description |
| --- | --- | --- |
| `list_signal_actors` | None (free) | Queries `GET /api/v1/catalog` with optional `suite` (`ecommerce`, `hiring`, `mobile`, `social`, `podcasts`, `gaming`, `funding`, `devtools`, `startups`, `govcon`, `packages`, `regulatory`, `clinical`) and `status` (`live`, `pending`) filters, preserving `rightsTier` metadata. |
| `get_weekly_drops_status` | None (free) | Queries `GET /api/v1/drops` to report Cloudflare KV freshness, timestamps, record counts, and source Actors across all 13 suites. |
| `get_suite_sample` | None (free) | Queries `GET /api/v1/samples/{suite}?format={json\|csv}` for live KV preview records (up to 5 items) in JSON or CSV. Handles `403 rights_tier_restricted` with Tier-1 suite and Apify pointers. |
| `download_full_suite_drop` | `SIGNAL_FEEDS_API_KEY` | Queries `GET /api/v1/downloads/{suite}?format={json\|csv}` with `X-API-Key`. If unset, or if Hub returns `403 rights_tier_restricted`, returns setup instructions, Tier-1 suite options, and direct Actor links. |
| `run_apify_actor` | `APIFY_API_TOKEN` | Calls `POST https://api.apify.com/v2/acts/potent_armadillo_rf6~{actorSlug}/run-sync-get-dataset-items?clean=true&limit={limit}` for the 20 allow-listed Actors (`limit` 1..100, default 20). |

## MCP Resources

| URI | Upstream Path | MIME Type |
| --- | --- | --- |
| `signal-feeds://llms.txt` | `/llms.txt` | `text/markdown` |
| `signal-feeds://openapi.json` | `/openapi.json` | `application/json` |
| `signal-feeds://drops` | `/api/v1/drops` | `application/json` |

## Actor Catalog (15 Live Apify Actors / 5 Pending Store Listing)

All 20 Actors run under publisher `potent_armadillo_rf6` with zero-login public sources and Pay-Per-Event (PPE) pricing: 10 `tier1_open` (open-government & public registries) and 10 `tier3_restricted` (commercial/web sources).

| Actor Slug | Suite(s) | Rights Tier | Status | PPE Pricing | Access Link |
| --- | --- | --- | --- | --- | --- |
| `shopify-store-intel-actor` | `ecommerce` | `tier3_restricted` | **Live** | `$5.00/1K stores · $2.00/1K deep scan · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/shopify-store-intel-actor?fpr=wn3iw2) |
| `ats-jobs-intel-actor` | `hiring` | `tier3_restricted` | **Live** | `$1.00/1K jobs · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/ats-jobs-intel-actor?fpr=wn3iw2) |
| `app-store-intel-actor` | `mobile` | `tier3_restricted` | **Live** | `$2.00/1K apps · $0.50/1K reviews · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/app-store-intel-actor?fpr=wn3iw2) |
| `workday-smartrecruiters-ats-actor` | `hiring` | `tier3_restricted` | **Live** | `$1.50/1K jobs · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/workday-smartrecruiters-ats-actor?fpr=wn3iw2) |
| `google-play-intel-actor` | `mobile` | `tier3_restricted` | **Live** | `$2.00/1K apps · $0.50/1K reviews · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/google-play-intel-actor?fpr=wn3iw2) |
| `woocommerce-store-intel-actor` | `ecommerce` | `tier3_restricted` | **Live** | `$5.00/1K stores · $2.00/1K deep scan · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/woocommerce-store-intel-actor?fpr=wn3iw2) |
| `bluesky-social-intel-actor` | `social` | `tier3_restricted` | **Live** | `$0.50/1K posts · $1.00/1K profiles · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/bluesky-social-intel-actor?fpr=wn3iw2) |
| `hacker-news-intel-actor` | `hiring`, `social` | `tier1_open` | **Live** | `$0.50/1K items · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/hacker-news-intel-actor?fpr=wn3iw2) |
| `apple-podcasts-intel-actor` | `podcasts` | `tier3_restricted` | **Live** | `$2.00/1K shows · $0.50/1K episodes · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/apple-podcasts-intel-actor?fpr=wn3iw2) |
| `steam-games-intel-actor` | `gaming` | `tier3_restricted` | **Live** | `$1.00/1K games + live player counts · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/steam-games-intel-actor?fpr=wn3iw2) |
| `sec-form-d-intel-actor` | `funding` | `tier1_open` | **Live** | `$5.00/1K filings · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/sec-form-d-intel-actor?fpr=wn3iw2) |
| `sec-8k-filings-intel-actor` | `funding` | `tier1_open` | Pending Store Listing | `$5.00/1K filings · $0.005 start` | [Workflow Templates](https://github.com/randysalars/apify-n8n-templates) |
| `github-repo-intel-actor` | `devtools` | `tier1_open` | **Live** | `$2.00/1K repos · $1.00/1K maintainers · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/github-repo-intel-actor?fpr=wn3iw2) |
| `yc-companies-intel-actor` | `startups` | `tier3_restricted` | **Live** | `$2.00/1K companies · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/yc-companies-intel-actor?fpr=wn3iw2) |
| `usaspending-contracts-intel-actor` | `govcon` | `tier1_open` | **Live** | `$5.00/1K awards · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/usaspending-contracts-intel-actor?fpr=wn3iw2) |
| `package-registry-intel-actor` | `packages` | `tier1_open` | **Live** | `$2.00/1K packages · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/package-registry-intel-actor?fpr=wn3iw2) |
| `wp-plugins-intel-actor` | `packages` | `tier1_open` | Pending Store Listing | `$2.00/1K plugins · $0.005 start` | [Workflow Templates](https://github.com/randysalars/apify-n8n-templates) |
| `federal-register-intel-actor` | `regulatory` | `tier1_open` | Pending Store Listing | `$5.00/1K documents · $0.005 start` | [Workflow Templates](https://github.com/randysalars/apify-n8n-templates) |
| `openfda-recalls-intel-actor` | `regulatory` | `tier1_open` | Pending Store Listing | `$5.00/1K recalls · $0.005 start` | [Workflow Templates](https://github.com/randysalars/apify-n8n-templates) |
| `clinicaltrials-intel-actor` | `clinical` | `tier1_open` | Pending Store Listing | `$5.00/1K studies · $0.005 start` | [Workflow Templates](https://github.com/randysalars/apify-n8n-templates) |

## Links

- **Signal Feeds Hub**: https://signal-feeds-hub.randy-232.workers.dev
- **Remote Streamable HTTP MCP**: https://signal-feeds-hub.randy-232.workers.dev/mcp
- **Agent Distribution & Monetization Guide**: [docs/agent-distribution-and-monetization-guide.md](./docs/agent-distribution-and-monetization-guide.md)
- **n8n & Actor Workflow Templates**: https://github.com/randysalars/apify-n8n-templates

## Development & Verification

```bash
npm run check
npm test
node bin/signal-feeds-mcp.mjs --version
node bin/signal-feeds-mcp.mjs --help
```

## License

[MIT](./LICENSE) — Copyright (c) 2026 Randy Salars
