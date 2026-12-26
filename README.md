# signal-feeds-mcp

Zero-dependency Node.js ESM [Model Context Protocol (MCP)](https://modelcontextprotocol.io) stdio server (and companion guide to the zero-install Remote Streamable HTTP MCP endpoint) connecting AI agents (Claude Desktop, Claude.ai, Cursor, Windsurf, VS Code, Gemini CLI, n8n, Zapier, Smithery) directly to [Signal Feeds Hub](https://signal-feeds-hub.randy-232.workers.dev) and the 8 zero-login `potent_armadillo_rf6` Apify Pay-Per-Event Actors.

> **Changed on December 26, 2026 (v1.4.0).** Four Actors were renamed, two were merged into them, and ten were retired. See [Renamed and retired Actors](#renamed-and-retired-actors) for the old and new names.

- **Two transport options**: zero-install Remote Streamable HTTP MCP (`https://signal-feeds-hub.randy-232.workers.dev/mcp`) OR local stdio via `npx -y github:randysalars/signal-feeds-mcp`
- **Zero runtime dependencies** (Node.js `>=18` built-ins only)
- **Dual stdio framing**: supports both newline-delimited JSON and `Content-Length` framed LSP/MCP stdio messages
- **Zero-config discovery**: `list_signal_actors`, `get_weekly_drops_status`, and `get_suite_sample` work out of the box across all 13 suites (`ecommerce`, `hiring`, `mobile`, `social`, `podcasts`, `gaming`, `funding`, `devtools`, `startups`, `govcon`, `packages`, `regulatory`, `clinical`) with no API keys
- **Rights-tier awareness (`TIER1_ONLY_MODE`)**: tags all 8 Actors and 13 suites as `tier1_open` (open-government and public-registry data: 6 suites, 1 Actor) or `tier3_restricted` (commercial and web sources: 7 suites, 7 Actors), defaults `TIER1_ONLY_MODE` to `false` for self-serve Apify CLI users, and cleanly handles Hub `403 rights_tier_restricted` responses
- **Strict allow-lists**: `run_apify_actor` permits only the 8 `potent_armadillo_rf6` Actor slugs (1–100 item cap) and never leaks tokens in logs or error messages. An old Actor name is refused with a message that gives the new name, or says the Actor was retired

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
| `list_signal_actors` | None (free) | Queries `GET /api/v1/catalog` with optional `suite` (`ecommerce`, `hiring`, `mobile`, `social`, `podcasts`, `gaming`, `funding`, `devtools`, `startups`, `govcon`, `packages`, `regulatory`, `clinical`) and `status` (`live`, `pending`) filters, preserving `rightsTier` metadata. Renamed Actors are shown under their current names and retired Actors are left out, even when the Hub catalog still lists old names. |
| `get_weekly_drops_status` | None (free) | Queries `GET /api/v1/drops` to report Cloudflare KV freshness, timestamps, record counts, and source Actors across all 13 suites. |
| `get_suite_sample` | None (free) | Queries `GET /api/v1/samples/{suite}?format={json\|csv}` for live KV preview records (up to 5 items) in JSON or CSV. Handles `403 rights_tier_restricted` with Tier-1 suite and Apify pointers. |
| `download_full_suite_drop` | `SIGNAL_FEEDS_API_KEY` | Queries `GET /api/v1/downloads/{suite}?format={json\|csv}` with `X-API-Key`. If unset, or if Hub returns `403 rights_tier_restricted`, returns setup instructions, Tier-1 suite options, and direct Actor links. |
| `run_apify_actor` | `APIFY_API_TOKEN` | Calls `POST https://api.apify.com/v2/acts/potent_armadillo_rf6~{actorSlug}/run-sync-get-dataset-items?clean=true&limit={limit}` for the 8 allow-listed Actors (`limit` 1..100, default 20). |

## MCP Resources

| URI | Upstream Path | MIME Type |
| --- | --- | --- |
| `signal-feeds://llms.txt` | `/llms.txt` | `text/markdown` |
| `signal-feeds://openapi.json` | `/openapi.json` | `application/json` |
| `signal-feeds://drops` | `/api/v1/drops` | `application/json` |

## Actor Catalog (8 Live Apify Actors)

All 8 Actors run under publisher `potent_armadillo_rf6` with zero-login public sources and Pay-Per-Event (PPE) pricing. Pass the Actor slug as `actorSlug` to `run_apify_actor`.

| Actor Slug | Suite | Rights Tier | PPE Pricing | Access Link |
| --- | --- | --- | --- | --- |
| `ecommerce-store-checker` | `ecommerce` | `tier3_restricted` | `$2.00/1K stores · $0.00005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/ecommerce-store-checker?fpr=wn3iw2) |
| `career-site-jobs-scraper` | `hiring` | `tier3_restricted` | `$2.00/1K jobs · $0.00005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/career-site-jobs-scraper?fpr=wn3iw2) |
| `app-store-intel-actor` | `mobile` | `tier3_restricted` | `$2.00/1K apps · $0.50/1K reviews · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/app-store-intel-actor?fpr=wn3iw2) |
| `google-play-intel-actor` | `mobile` | `tier3_restricted` | `$2.00/1K apps · $0.50/1K reviews · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/google-play-intel-actor?fpr=wn3iw2) |
| `bluesky-social-intel-actor` | `social` | `tier3_restricted` | `$0.50/1K posts · $1.00/1K profiles · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/bluesky-social-intel-actor?fpr=wn3iw2) |
| `apple-podcasts-intel-actor` | `podcasts` | `tier3_restricted` | `$2.00/1K shows · $0.50/1K episodes · $0.005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/apple-podcasts-intel-actor?fpr=wn3iw2) |
| `yc-companies-scraper` | `startups` | `tier3_restricted` | `$1.00/1K companies · $0.00005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/yc-companies-scraper?fpr=wn3iw2) |
| `federal-contracts-expiring-awards` | `govcon` | `tier1_open` | `$4.00/1K awards · $0.00005 start` | [Run on Apify Store](https://apify.com/potent_armadillo_rf6/federal-contracts-expiring-awards?fpr=wn3iw2) |

What the four reworked Actors do:

- **`ecommerce-store-checker`** (Shopify & WooCommerce Store Checker: Apps, Tech Stack & Emails): give it store domains in `stores`; get one row per store with the platform, apps and tracking pixels (`installedApps`), public business emails and phones, social links and catalog size. `onlyPlatform` keeps only one platform, for example `"Shopify"` or `"WooCommerce"`.
- **`career-site-jobs-scraper`** (Career Site Jobs Scraper: Greenhouse, Lever, Ashby & Workday): open jobs from company career sites on Greenhouse, Lever, Ashby, Workday and SmartRecruiters. `companies` takes company names, board URLs, Workday career site URLs and `smartrecruiters:CompanyName`.
- **`yc-companies-scraper`** (Y Combinator Companies Scraper): the YC company directory by `dataset` (`hiring`, `all`, `top`, `nonprofit`), batch, industry, region and team size.
- **`federal-contracts-expiring-awards`** (Federal Contract Awards & Expiring Contracts): USAspending awards in `mode: "awards"`, or contracts whose end date is near in `mode: "expiring"`.

## Renamed and Retired Actors

Changed on December 26, 2026. `run_apify_actor` refuses every old name below and tells you what to use instead.

| Old name | Now |
| --- | --- |
| `ats-jobs-intel-actor` | `career-site-jobs-scraper` |
| `workday-smartrecruiters-ats-actor` | merged into `career-site-jobs-scraper` (Workday URLs and `smartrecruiters:Name` go in `companies`) |
| `shopify-store-intel-actor` | `ecommerce-store-checker` |
| `woocommerce-store-intel-actor` | merged into `ecommerce-store-checker` (output field `installedPlugins` is now `installedApps`) |
| `usaspending-contracts-intel-actor` | `federal-contracts-expiring-awards` |
| `yc-companies-intel-actor` | `yc-companies-scraper` |

The input fields of the reworked Actors changed. Check the Actor's page on Apify Store before you reuse an old input.

Retired, with no replacement: `hacker-news-intel-actor`, `github-repo-intel-actor`, `sec-form-d-intel-actor`, `sec-8k-filings-intel-actor`, `steam-games-intel-actor`, `package-registry-intel-actor`, `clinicaltrials-intel-actor`, `federal-register-intel-actor`, `openfda-recalls-intel-actor` and `wp-plugins-intel-actor`.

The suites `gaming`, `funding`, `devtools`, `packages`, `regulatory` and `clinical` no longer have an Actor behind them in this server. The suite tools still pass those suite names to Signal Feeds Hub, which decides what it serves for them.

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
