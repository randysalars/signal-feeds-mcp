# signal-feeds-mcp

Zero-dependency Node.js ESM [Model Context Protocol (MCP)](https://modelcontextprotocol.io) stdio server connecting AI agents (Claude Desktop, Cursor, Windsurf, VS Code, Gemini CLI) directly to [Signal Feeds Hub](https://signal-feeds-hub.randy-232.workers.dev) and the 10 zero-login `potent_armadillo_rf6` Apify Pay-Per-Event Actors.

- **Zero runtime dependencies** (Node.js `>=18` built-ins only)
- **Dual stdio framing**: supports both newline-delimited JSON and `Content-Length` framed LSP/MCP stdio messages
- **Zero-config discovery**: `list_signal_actors`, `get_weekly_drops_status`, and `get_suite_sample` work out of the box with no API keys
- **Strict allow-lists**: `run_apify_actor` permits only the 10 `potent_armadillo_rf6` Actor slugs (1–100 item cap) and never leaks tokens in logs or error messages

## Quick Start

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

## MCP Tools

| Tool | Auth Required | Description |
| --- | --- | --- |
| `list_signal_actors` | None (free) | Queries `GET /api/v1/catalog` with optional `suite` (`ecommerce`, `hiring`, `mobile`, `social`, `podcasts`, `gaming`) and `status` (`live`, `pending`) filters. |
| `get_weekly_drops_status` | None (free) | Queries `GET /api/v1/drops` to report Cloudflare KV freshness, timestamps, record counts, and source Actors across all 6 suites. |
| `get_suite_sample` | None (free) | Queries `GET /api/v1/samples/{suite}?format={json\|csv}` for live KV preview records (up to 5 items) in JSON or CSV. |
| `download_full_suite_drop` | `SIGNAL_FEEDS_API_KEY` | Queries `GET /api/v1/downloads/{suite}?format={json\|csv}` with `X-API-Key`. If unset, returns setup instructions for Signal Feeds Hub and direct Actor links. |
| `run_apify_actor` | `APIFY_API_TOKEN` | Calls `POST https://api.apify.com/v2/acts/potent_armadillo_rf6~{actorSlug}/run-sync-get-dataset-items?clean=true&limit={limit}` for the 10 allow-listed Actors (`limit` 1..100, default 20). |

## MCP Resources

| URI | Upstream Path | MIME Type |
| --- | --- | --- |
| `signal-feeds://llms.txt` | `/llms.txt` | `text/plain` |
| `signal-feeds://openapi.json` | `/openapi.json` | `application/json` |
| `signal-feeds://drops` | `/api/v1/drops` | `application/json` |

## Actor Catalog (5 Live Apify Actors / 5 Pending Store Listing)

All 10 Actors run under publisher `potent_armadillo_rf6` with zero-login public sources and Pay-Per-Event (PPE) pricing.

| Actor Slug | Suite(s) | Status | PPE Pricing | Access Link |
| --- | --- | --- | --- | --- |
| `shopify-store-intel-actor` | `ecommerce` | **Live** | `$5.00/1K stores · $2.00/1K deep scan · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/shopify-store-intel-actor?fpr=wn3iw2) |
| `ats-jobs-intel-actor` | `hiring` | **Live** | `$1.00/1K jobs · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/ats-jobs-intel-actor?fpr=wn3iw2) |
| `app-store-intel-actor` | `mobile` | **Live** | `$2.00/1K apps · $0.50/1K reviews · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/app-store-intel-actor?fpr=wn3iw2) |
| `workday-smartrecruiters-ats-actor` | `hiring` | **Live** | `$1.50/1K jobs · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/workday-smartrecruiters-ats-actor?fpr=wn3iw2) |
| `google-play-intel-actor` | `mobile` | **Live** | `$2.00/1K apps · $0.50/1K reviews · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/google-play-intel-actor?fpr=wn3iw2) |
| `woocommerce-store-intel-actor` | `ecommerce` | Pending Store Listing | `$5.00/1K stores · $2.00/1K deep scan · $0.005 start` | [Workflow Templates](https://github.com/randysalars/apify-n8n-templates) |
| `bluesky-social-intel-actor` | `social` | Pending Store Listing | `$0.50/1K posts · $1.00/1K profiles · $0.005 start` | [Workflow Templates](https://github.com/randysalars/apify-n8n-templates) |
| `hacker-news-intel-actor` | `hiring`, `social` | Pending Store Listing | `$0.50/1K items · $0.005 start` | [Workflow Templates](https://github.com/randysalars/apify-n8n-templates) |
| `apple-podcasts-intel-actor` | `podcasts` | Pending Store Listing | `$2.00/1K shows · $0.50/1K episodes · $0.005 start` | [Workflow Templates](https://github.com/randysalars/apify-n8n-templates) |
| `steam-games-intel-actor` | `gaming` | Pending Store Listing | `$1.00/1K games + live player counts · $0.005 start` | [Workflow Templates](https://github.com/randysalars/apify-n8n-templates) |

## Links

- **Signal Feeds Hub**: https://signal-feeds-hub.randy-232.workers.dev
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
