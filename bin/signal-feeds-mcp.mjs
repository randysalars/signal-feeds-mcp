#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { createSignalFeedsClient, DEFAULT_HUB_URL, redactSecrets } from "../src/client.mjs";
import { startStdioServer } from "../src/protocol.mjs";

function loadPackageVersion() {
  try {
    const pkgPath = new URL("../package.json", import.meta.url);
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
    return typeof pkg.version === "string" ? pkg.version : "1.3.0";
  } catch {
    return "1.3.0";
  }
}

function printHelp(version) {
  const helpText = [
    `signal-feeds-mcp v${version}`,
    "",
    "Zero-dependency Node.js ESM Model Context Protocol (MCP) stdio server",
    "for Signal Feeds Hub and potent_armadillo_rf6 Apify Pay-Per-Event Actors.",
    "",
    "USAGE:",
    "  signal-feeds-mcp            Start MCP JSON-RPC 2.0 stdio server",
    "  signal-feeds-mcp --version  Print version and exit",
    "  signal-feeds-mcp --help     Print this help message and exit",
    "",
    "ENVIRONMENT VARIABLES:",
    `  SIGNAL_FEEDS_HUB_URL   Hub base URL (default: ${DEFAULT_HUB_URL})`,
    "  SIGNAL_FEEDS_API_KEY   Optional Hub API key for download_full_suite_drop",
    "  APIFY_API_TOKEN        Optional Apify API token for run_apify_actor",
    '  TIER1_ONLY_MODE        Optional Tier-1 open-data filter ("true" or "false", default: "false")',
    "",
    "MCP TOOLS:",
    "  list_signal_actors       List 20 Actors (10 live, 10 pending) & PPE pricing (free)",
    "  get_weekly_drops_status  Check Cloudflare KV freshness & counts across 13 suites (free)",
    "  get_suite_sample         Fetch live KV preview records in JSON/CSV (free)",
    "  download_full_suite_drop Download full suite drop (requires SIGNAL_FEEDS_API_KEY)",
    "  run_apify_actor          Run allow-listed Actor synchronously (requires APIFY_API_TOKEN)",
    "",
    "MCP RESOURCES:",
    "  signal-feeds://llms.txt",
    "  signal-feeds://openapi.json",
    "  signal-feeds://drops",
    "",
    "LINKS:",
    `  Hub:        ${DEFAULT_HUB_URL}`,
    `  Remote MCP: ${DEFAULT_HUB_URL}/mcp`,
    "  Templates:  https://github.com/randysalars/apify-n8n-templates",
  ].join("\n");

  process.stdout.write(`${helpText}\n`);
}

async function main() {
  const version = loadPackageVersion();
  const args = process.argv.slice(2);

  if (args.includes("--version") || args.includes("-v")) {
    process.stdout.write(`signal-feeds-mcp ${version}\n`);
    return;
  }

  if (args.includes("--help") || args.includes("-h")) {
    printHelp(version);
    return;
  }

  if (args.length > 0) {
    process.stderr.write(`Unknown argument(s): ${args.join(" ")}\nRun with --help for usage.\n`);
    process.exitCode = 2;
    return;
  }

  let client;
  try {
    client = createSignalFeedsClient({ env: process.env });
  } catch (err) {
    process.stderr.write(`[signal-feeds-mcp] Configuration error: ${redactSecrets(err)}\n`);
    process.exitCode = 1;
    return;
  }

  const { done } = startStdioServer({
    client,
    version,
  });

  await done;
}

main().catch((err) => {
  process.stderr.write(`[signal-feeds-mcp] Fatal error: ${redactSecrets(err)}\n`);
  process.exit(1);
});
