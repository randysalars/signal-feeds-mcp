# Agent Distribution and Monetization Guide

This guide covers agent distribution (Playbook 12) and self-serve monetization (Playbook 13) for `signal-feeds-mcp` and its companion Remote Streamable HTTP MCP endpoint on Signal Feeds Hub (`https://signal-feeds-hub.randy-232.workers.dev/mcp`).

## 1. Zero-Config Agent Onboarding vs. Remote HTTP MCP

`signal-feeds-mcp` supports two zero-friction entry points so AI agents and workflow builders can verify live data before configuring credentials.

| Transport | Setup | Best For | Auth / Env Vars |
| :--- | :--- | :--- | :--- |
| **Remote Streamable HTTP MCP** | Point client URL to `https://signal-feeds-hub.randy-232.workers.dev/mcp` (`POST` JSON-RPC 2.0 + `OPTIONS` CORS) | Claude.ai, Cursor Remote, n8n, Zapier, Smithery, and hosted HTTP agents | None for discovery/samples; `Authorization: Bearer <key>`, `X-API-Key`, or `X-RapidAPI-Proxy-Secret` for `download_full_suite_drop` |
| **Local Stdio MCP (`npx`)** | `npx -y github:randysalars/signal-feeds-mcp` (dual NDJSON and `Content-Length` framing) | Claude Desktop, Cursor, VS Code, Windsurf, Gemini CLI, and local pipelines | None for discovery/samples; `SIGNAL_FEEDS_API_KEY` for full drops, `APIFY_API_TOKEN` for `run_apify_actor` |

### Free Zero-Config Tool Loop

Both transports expose three zero-config discovery and proof tools that require no API key or Apify token:

1. `list_signal_actors`: Queries `GET /api/v1/catalog` with optional `suite` and `status` (`live`, `pending`) filters and preserves `rightsTier` metadata across the 8 `potent_armadillo_rf6` Actors and 13 Hub suites. Actors renamed on December 26, 2026 are shown under their current names even when the Hub catalog still lists the old names, and retired Actors are left out.
2. `get_weekly_drops_status`: Queries `GET /api/v1/drops` (or reads `signal-feeds://drops`) to inspect live Cloudflare KV freshness, timestamps, record counts, and source Actors.
3. `get_suite_sample`: Queries `GET /api/v1/samples/{suite}?format=json|csv` to return up to 5 live Cloudflare KV preview records in JSON or CSV.

Agents can also read `signal-feeds://llms.txt` (`/llms.txt`) and `signal-feeds://openapi.json` (`/openapi.json`) for machine-readable schema and endpoint discovery.

## 2. Rights Tiers and Boundary Enforcement

Every Actor and suite in `src/tools.mjs` carries one of the three defined `RIGHTS_TIERS` values (`tier1_open`, `tier2_licensed`, `tier3_restricted`):

- `tier1_open` (1 Actor, 6 Tier-1 Hub suites): Open-government and public-registry data across `funding`, `devtools`, `govcon`, `packages`, `regulatory`, and `clinical`. Only `govcon` still has an Actor (`federal-contracts-expiring-awards`). The Actors behind the other five suites were retired on December 26, 2026.
- `tier2_licensed`: Reserved tier constant in `RIGHTS_TIERS` for licensed feeds.
- `tier3_restricted` (7 Actors): Commercial and web-sourced suites (`ecommerce`, `hiring`, `mobile`, `social`, `podcasts`, `gaming`, `startups`). The `gaming` suite no longer has an Actor.

### `TIER1_ONLY_MODE` Behavior

- **Signal Feeds Hub (`TIER1_ONLY_MODE=true`):** Restricts Hub catalog plans and hosted dataset endpoints to `tier1_open`. Calling `get_suite_sample` or `download_full_suite_drop` on a restricted suite returns HTTP `403` with `error: "rights_tier_restricted"`. On remote `POST /mcp`, restricted `get_suite_sample` or `download_full_suite_drop` calls return HTTP `200` with `result.isError: true`.
- **Local `signal-feeds-mcp` (`TIER1_ONLY_MODE`, default `"false"`):** Defaults to `"false"` in `src/client.mjs` so self-serve Apify CLI and local stdio users see all 8 Actors (`list_signal_actors`) and can execute any allow-listed Actor via `run_apify_actor`. Setting `TIER1_ONLY_MODE="true"` filters `list_signal_actors` (`actors`, `suites`, `feedPlans`) to `tier1_open` and blocks non-`tier1_open` calls to `download_full_suite_drop` locally before sending a Hub request.
- **Automatic Recovery Guidance:** When `get_suite_sample` or `download_full_suite_drop` encounters `403 rights_tier_restricted` (or local `TIER1_ONLY_MODE="true"` restriction), `src/tools.mjs` returns `isError: true` with the 6 Tier-1 suite names and direct pointers to run the underlying Actor via `run_apify_actor` or Apify Store (or a note that the suite's Actors were retired).

## 3. Monetization Playbook: Sample Proof to `$49/mo` Subscription or Apify PPE

### Path A: Hub Weekly Subscription (`$49/mo` `open-gov-registry-weekly`)

Use this path when an agent or buyer wants weekly aggregated JSON/CSV drops and MCP `download_full_suite_drop` access across all 6 `tier1_open` suites (`funding`, `devtools`, `govcon`, `packages`, `regulatory`, `clinical`):

1. **Prove value with zero-config tools:** Run `get_weekly_drops_status` to confirm KV freshness and `get_suite_sample` (for example `suite: "govcon"` or `suite: "funding"`) to inspect real schema fields and sample records.
2. **US-only Stripe Tax checkout:** Direct US buyers to `https://signal-feeds-hub.randy-232.workers.dev` to subscribe to `open-gov-registry-weekly` (`$49/mo`). Stripe Checkout on Signal Feeds Hub is scoped to US billing addresses under Stripe Tax policy.
3. **Encrypted single-use API key claim:** After Stripe Checkout completes, the buyer lands on `/welcome` with their Checkout Session ID (`cs_...`). The Hub encrypts the provisioned key with AES-256-GCM bound to the `cs_...` session ID and serves a single-use claim via `POST /api/v1/subscriber/claim-key`. Once claimed, the temporary KV claim record is deleted so it cannot be replayed.
4. **Activate full drops:** The subscriber sets `SIGNAL_FEEDS_API_KEY` in their local stdio MCP config (`claude_desktop_config.json`, `.cursor/mcp.json`, `.vscode/mcp.json`, Windsurf, or Gemini CLI) or passes `X-API-Key` / `Authorization: Bearer <key>` to `https://signal-feeds-hub.randy-232.workers.dev/mcp` to call `download_full_suite_drop`.

### Path B: Self-Serve Apify Pay-Per-Event (`run_apify_actor`)

Use this path for non-US buyers, on-demand runs outside weekly Hub drops, or `tier3_restricted` suites (`ecommerce`, `hiring`, `mobile`, `social`, `podcasts`, `gaming`, `startups`):

1. **Require local stdio MCP + `APIFY_API_TOKEN`:** Remote `/mcp` does not execute Apify runs on your behalf. Run `signal-feeds-mcp` locally via `npx -y github:randysalars/signal-feeds-mcp` with `APIFY_API_TOKEN` configured.
2. **Enforce strict Actor allow-list and cap:** `run_apify_actor` accepts only the 8 allow-listed `potent_armadillo_rf6` Actor slugs (all live on Apify Store with `?fpr=wn3iw2`). An old name of a renamed Actor returns an error that gives the new name, and a retired Actor returns an error that says so. It enforces an integer `limit` from `1` to `100` (default `20`).
3. **Synchronous Pay-Per-Event execution:** Calls `POST https://api.apify.com/v2/acts/potent_armadillo_rf6~{actorSlug}/run-sync-get-dataset-items?clean=true&limit={limit}` with `Authorization: Bearer` and returns `{ actor, limit, itemCount, items }`. Usage is billed directly by Apify under each Actor's PPE pricing (`$0.005 start` plus per-1K-item event rates shown by `list_signal_actors`).

## 4. Kill-Switch and Reliability Expectations

Integrations and automated agent loops should handle both local client bounds and Hub emergency controls cleanly:

- **Hub `TIER1_HALT`:** Pauses Hub ingestion (`POST /api/v1/admin/ingest/:suite`), trial signups (`POST /api/v1/trials`), and funnel event writes (`POST /api/v1/funnel/event`) with HTTP `503` while keeping health checks, previews, and paid subscriber downloads online.
- **Hub `TIER2_EMERGENCY` (`STOP_SWITCH`):** Immediate emergency halt. Protected Hub REST routes return HTTP `503`. On remote `POST /mcp`, the Hub returns HTTP `200` with `result.isError: true` on paused tools (`get_weekly_drops_status`, `get_suite_sample`, `download_full_suite_drop`) and returns JSON-RPC error code `-32000` when reading `signal-feeds://drops`, while `list_signal_actors` remains available.
- **Remote `/mcp` rate limits:** Public unauthenticated requests to `/mcp` are rate-limited at `60 req/min` per client IP and return HTTP `429` with JSON-RPC error `-32000` and `Retry-After` headers when exceeded.
- **Local `signal-feeds-mcp` client guards (`src/client.mjs` and `src/protocol.mjs`):** Enforces a `30_000` ms (`DEFAULT_TIMEOUT_MS`) request timeout, a `5 * 1024 * 1024` byte (`DEFAULT_MAX_RESPONSE_BYTES`) HTTP body cap, a `10 * 1024 * 1024` byte (`MAX_FRAME_BYTES`) stdio frame cap, and `redactSecrets` scrubbing on errors so `SIGNAL_FEEDS_API_KEY`, `APIFY_API_TOKEN`, `Bearer` tokens, and `X-API-Key` values are never exposed in stderr logs or tool error text.
