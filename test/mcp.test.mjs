import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

import {
  createSignalFeedsClient,
  redactSecrets,
  SignalFeedsHttpError,
} from "../src/client.mjs";
import {
  ACTOR_METADATA,
  ALLOWED_ACTOR_SLUGS,
  ALLOWED_SUITES,
  currentActorSlug,
  executeTool,
  getSuiteRightsTier,
  LIVE_ACTOR_SLUGS,
  normalizeCatalogPayload,
  PENDING_ACTOR_SLUGS,
  readResourceByUri,
  RENAMED_ACTOR_SLUGS,
  RESOURCES,
  RETIRED_ACTOR_SLUGS,
  SUITES,
  TOOL_DEFINITIONS,
} from "../src/tools.mjs";
import {
  createMcpHandler,
  createStdioFrameParser,
  encodeStdioFrame,
  JSON_RPC_ERRORS,
} from "../src/protocol.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, "../bin/signal-feeds-mcp.mjs");

const HUB_SECRET = "test-hub-secret-123";
const APIFY_SECRET = "test-apify-token-456";

// The mock Hub deliberately serves the catalog as it was before the
// December 26, 2026 renames (20 old Actor names, 15 live and 5 pending).
// The tests check that the MCP server reports current names anyway.
const LEGACY_HUB_ACTORS = [
  ["shopify-store-intel-actor", ["ecommerce"], "tier3_restricted", true],
  ["ats-jobs-intel-actor", ["hiring"], "tier3_restricted", true],
  ["app-store-intel-actor", ["mobile"], "tier3_restricted", true],
  ["workday-smartrecruiters-ats-actor", ["hiring"], "tier3_restricted", true],
  ["google-play-intel-actor", ["mobile"], "tier3_restricted", true],
  ["woocommerce-store-intel-actor", ["ecommerce"], "tier3_restricted", true],
  ["bluesky-social-intel-actor", ["social"], "tier3_restricted", true],
  ["hacker-news-intel-actor", ["hiring", "social"], "tier1_open", true],
  ["apple-podcasts-intel-actor", ["podcasts"], "tier3_restricted", true],
  ["steam-games-intel-actor", ["gaming"], "tier3_restricted", true],
  ["sec-form-d-intel-actor", ["funding"], "tier1_open", true],
  ["github-repo-intel-actor", ["devtools"], "tier1_open", true],
  ["yc-companies-intel-actor", ["startups"], "tier3_restricted", true],
  ["usaspending-contracts-intel-actor", ["govcon"], "tier1_open", true],
  ["package-registry-intel-actor", ["packages"], "tier1_open", true],
  ["sec-8k-filings-intel-actor", ["funding"], "tier1_open", false],
  ["wp-plugins-intel-actor", ["packages"], "tier1_open", false],
  ["federal-register-intel-actor", ["regulatory"], "tier1_open", false],
  ["openfda-recalls-intel-actor", ["regulatory"], "tier1_open", false],
  ["clinicaltrials-intel-actor", ["clinical"], "tier1_open", false],
];

const CURRENT_ACTOR_SLUGS = [
  "ecommerce-store-checker",
  "career-site-jobs-scraper",
  "app-store-intel-actor",
  "google-play-intel-actor",
  "bluesky-social-intel-actor",
  "apple-podcasts-intel-actor",
  "yc-companies-scraper",
  "federal-contracts-expiring-awards",
];

function makeMockActors() {
  return LEGACY_HUB_ACTORS.map(([slug, suites, rightsTier, isLive]) => {
    return {
      id: slug,
      name: `Old Hub name for ${slug}`,
      suite: suites[0],
      suites,
      rightsTier,
      status: isLive ? "live" : "pending",
      statusBadge: isLive ? "Live on Apify Store" : "Pending Store Listing",
      apifySlug: `potent_armadillo_rf6/${slug}`,
      apifyRunSlug: `potent_armadillo_rf6~${slug}`,
      storeUrl: isLive
        ? `https://apify.com/potent_armadillo_rf6/${slug}?fpr=wn3iw2`
        : null,
      templatesUrl: "https://github.com/randysalars/apify-n8n-templates",
      pricingSummary: "$1.00/1K items · $0.005 start",
      pricingEvents: [{ event: "actor-start", unitUsd: 0.005, label: "$0.005 / run" }],
    };
  });
}

async function startMockServer({ hubTier1Only = false } = {}) {
  const recordedRequests = [];
  const actors = makeMockActors();

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    let body = "";
    for await (const chunk of req) {
      body += chunk;
    }
    recordedRequests.push({
      method: req.method,
      pathname: url.pathname,
      search: url.search,
      headers: req.headers,
      body,
    });

    if (url.pathname === "/api/v1/catalog") {
      const suite = url.searchParams.get("suite");
      const status = url.searchParams.get("status");
      const filtered = actors.filter((a) => {
        if (suite && !a.suites.includes(suite)) return false;
        if (status && a.status !== status) return false;
        return true;
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          ok: true,
          filters: { suite, status },
          summary: {
            actorsTotal: actors.length,
            actorsPublic: 15,
            actorsPending: 5,
          },
          suites: ALLOWED_SUITES.map((id) => ({ id, rightsTier: getSuiteRightsTier(id) })),
          actors: filtered,
          feedPlans: [
            { id: "ecomm-store-leads", rightsTier: "tier3_restricted" },
            { id: "open-gov-registry-weekly", rightsTier: "tier1_open" },
          ],
        })
      );
      return;
    }

    if (url.pathname === "/api/v1/drops") {
      const drops = Object.fromEntries(
        ALLOWED_SUITES.map((suite) => [
          suite,
          {
            suite,
            mode: "live_kv",
            updatedAt: "2026-12-06T07:00:00.000Z",
            totalCount: 250,
            previewCount: 5,
            sourceActors: [`potent_armadillo_rf6/${actors.find((a) => a.suites.includes(suite)).id}`],
          },
        ])
      );
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, drops }));
      return;
    }

    if (url.pathname.startsWith("/api/v1/samples/")) {
      const suite = url.pathname.slice("/api/v1/samples/".length);
      const format = url.searchParams.get("format") || "json";
      if (!ALLOWED_SUITES.includes(suite)) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "suite_not_found" }));
        return;
      }
      if (hubTier1Only && getSuiteRightsTier(suite) !== "tier1_open") {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            error: "rights_tier_restricted",
            message: "This suite sample is restricted under TIER1_ONLY_MODE.",
          })
        );
        return;
      }
      if (format === "csv") {
        res.writeHead(200, { "Content-Type": "text/csv; charset=utf-8" });
        res.end(`suite,title\n${suite},"Sample — Café ☕"\n`);
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          ok: true,
          suite,
          format: "json",
          sourceMode: "live_kv",
          count: 1,
          items: [{ suite, label: "Sample — Café ☕" }],
        })
      );
      return;
    }

    if (url.pathname === "/api/v1/downloads/leak-test") {
      const leaked = req.headers["x-api-key"] || "";
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ message: `Failed with key ${leaked} and Bearer secret-xyz` }));
      return;
    }

    if (url.pathname.startsWith("/api/v1/downloads/")) {
      const suite = url.pathname.slice("/api/v1/downloads/".length);
      const format = url.searchParams.get("format") || "json";
      if (req.headers["x-api-key"] !== HUB_SECRET) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "unauthorized", message: "Invalid X-API-Key" }));
        return;
      }
      if (hubTier1Only && getSuiteRightsTier(suite) !== "tier1_open") {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            error: "rights_tier_restricted",
            message: "This suite download is restricted under TIER1_ONLY_MODE.",
          })
        );
        return;
      }
      if (format === "csv") {
        res.writeHead(200, { "Content-Type": "text/csv; charset=utf-8" });
        res.end(`suite,record\n${suite},full-1\n${suite},full-2\n`);
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          ok: true,
          suite,
          format: "json",
          count: 2,
          items: [{ id: 1 }, { id: 2 }],
        })
      );
      return;
    }

    if (url.pathname === "/llms.txt") {
      res.writeHead(200, { "Content-Type": "text/markdown; charset=utf-8" });
      res.end("# Signal Feeds Hub\nLive weekly intelligence drops.\n");
      return;
    }

    if (url.pathname === "/openapi.json") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ openapi: "3.1.0", info: { title: "Signal Feeds Hub" } }));
      return;
    }

    if (url.pathname === "/slow") {
      setTimeout(() => {
        if (!res.destroyed) {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true }));
        }
      }, 300);
      return;
    }

    if (url.pathname === "/huge") {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("x".repeat(4096));
      return;
    }

    if (url.pathname.startsWith("/v2/acts/") && url.pathname.endsWith("/run-sync-get-dataset-items")) {
      if (req.headers.authorization !== `Bearer ${APIFY_SECRET}`) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: { message: "Unauthorized Apify token" } }));
        return;
      }
      const actorRunSlug = url.pathname.slice("/v2/acts/".length, -"/run-sync-get-dataset-items".length);
      const limit = Number(url.searchParams.get("limit") || "20");
      const clean = url.searchParams.get("clean");
      const parsedBody = body ? JSON.parse(body) : {};
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify([
          {
            actorRunSlug,
            clean,
            limit,
            receivedInput: parsedBody,
          },
        ])
      );
      return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "not_found" }));
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  return {
    baseUrl,
    recordedRequests,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function runCli(args, env = {}, stdinChunks = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [BIN_PATH, ...args], {
      env: { ...process.env, ...env },
      stdio: ["pipe", "pipe", "pipe"],
    });

    const stdoutChunks = [];
    const stderrChunks = [];
    child.stdout.on("data", (chunk) => stdoutChunks.push(chunk));
    child.stderr.on("data", (chunk) => stderrChunks.push(chunk));
    child.on("error", reject);
    child.on("close", (code, signal) => {
      resolve({
        code,
        signal,
        stdout: Buffer.concat(stdoutChunks),
        stderr: Buffer.concat(stderrChunks).toString("utf8"),
      });
    });

    for (const chunk of stdinChunks) {
      child.stdin.write(chunk);
    }
    child.stdin.end();
  });
}

function decodeContentLengthFrames(buffer) {
  const frames = [];
  let offset = 0;
  while (offset < buffer.length) {
    const headerEnd = buffer.indexOf("\r\n\r\n", offset);
    assert.notEqual(headerEnd, -1, "Expected Content-Length header terminator");
    const header = buffer.subarray(offset, headerEnd).toString("ascii");
    const match = /content-length:\s*(\d+)/i.exec(header);
    assert.ok(match, `Expected Content-Length header in: ${header}`);
    const length = Number(match[1]);
    const bodyStart = headerEnd + 4;
    const body = buffer.subarray(bodyStart, bodyStart + length).toString("utf8");
    frames.push(JSON.parse(body));
    offset = bodyStart + length;
  }
  return frames;
}

test("client validates URLs, enforces timeout, size cap, and redacts secrets", async (t) => {
  const mock = await startMockServer();
  t.after(() => mock.close());

  assert.throws(() => createSignalFeedsClient({ hubUrl: "ftp://bad.example" }), /http:\/\/ or https:\/\//);
  assert.throws(() => createSignalFeedsClient({ hubUrl: "not-a-url" }), /valid http:\/\/ or https:\/\//);

  const timeoutClient = createSignalFeedsClient({
    hubUrl: mock.baseUrl,
    timeoutMs: 40,
  });
  await assert.rejects(
    () => timeoutClient.fetchHubResource("/slow"),
    (err) => err instanceof SignalFeedsHttpError && err.code === "TIMEOUT"
  );

  const cappedClient = createSignalFeedsClient({
    hubUrl: mock.baseUrl,
    maxResponseBytes: 256,
  });
  await assert.rejects(
    () => cappedClient.fetchHubResource("/huge"),
    (err) => err instanceof SignalFeedsHttpError && err.code === "RESPONSE_TOO_LARGE"
  );

  const leakClient = createSignalFeedsClient({
    hubUrl: mock.baseUrl,
    apiKey: HUB_SECRET,
    apifyToken: APIFY_SECRET,
  });
  await assert.rejects(
    () => leakClient.downloadSuite("leak-test", "json"),
    (err) => {
      assert.equal(err instanceof SignalFeedsHttpError, true);
      assert.equal(err.message.includes(HUB_SECRET), false);
      assert.equal(err.message.includes("secret-xyz"), false);
      assert.equal(err.message.includes("[REDACTED]"), true);
      return true;
    }
  );

  assert.equal(
    redactSecrets(`Authorization: Bearer ${APIFY_SECRET} X-API-Key=${HUB_SECRET}`, [HUB_SECRET, APIFY_SECRET]),
    "Authorization: Bearer [REDACTED] X-API-Key=[REDACTED]"
  );
});

test("tools implement all 5 MCP tools, allow-lists, and truthful no-token guidance", async (t) => {
  const mock = await startMockServer();
  t.after(() => mock.close());

  const unauthClient = createSignalFeedsClient({
    hubUrl: mock.baseUrl,
    apifyBaseUrl: mock.baseUrl,
  });

  // Allow-list constants: 13 Hub suites and the 8 Actors that exist after the
  // December 26, 2026 renames (all live; 1 tier1_open, 7 tier3_restricted)
  assert.deepEqual(ALLOWED_SUITES, [
    "ecommerce",
    "hiring",
    "mobile",
    "social",
    "podcasts",
    "gaming",
    "funding",
    "devtools",
    "startups",
    "govcon",
    "packages",
    "regulatory",
    "clinical",
  ]);
  assert.equal(SUITES.length, 13);
  assert.deepEqual([...LIVE_ACTOR_SLUGS], CURRENT_ACTOR_SLUGS);
  assert.equal(PENDING_ACTOR_SLUGS.length, 0);
  assert.deepEqual([...ALLOWED_ACTOR_SLUGS], CURRENT_ACTOR_SLUGS);
  assert.deepEqual(Object.keys(ACTOR_METADATA), CURRENT_ACTOR_SLUGS);

  // No old or retired name is left anywhere in the allow-list or suite defaults
  const oldSlugs = [...Object.keys(RENAMED_ACTOR_SLUGS), ...RETIRED_ACTOR_SLUGS];
  assert.equal(Object.keys(RENAMED_ACTOR_SLUGS).length, 6);
  assert.equal(RETIRED_ACTOR_SLUGS.length, 10);
  assert.deepEqual([...oldSlugs].sort(), LEGACY_HUB_ACTORS.map(([slug]) => slug).filter((slug) => !CURRENT_ACTOR_SLUGS.includes(slug)).sort());
  for (const oldSlug of oldSlugs) {
    assert.equal(ALLOWED_ACTOR_SLUGS.includes(oldSlug), false, oldSlug);
    assert.equal(ACTOR_METADATA[oldSlug], undefined, oldSlug);
  }
  for (const newSlug of Object.values(RENAMED_ACTOR_SLUGS)) {
    assert.equal(ALLOWED_ACTOR_SLUGS.includes(newSlug), true, newSlug);
  }
  for (const suite of SUITES) {
    assert.ok(
      suite.defaultActor === null || ALLOWED_ACTOR_SLUGS.includes(suite.defaultActor),
      `suite ${suite.id} points at ${suite.defaultActor}`
    );
  }
  assert.deepEqual(
    SUITES.filter((s) => s.defaultActor === null).map((s) => s.id),
    ["gaming", "funding", "devtools", "packages", "regulatory", "clinical"]
  );
  assert.equal(currentActorSlug("ats-jobs-intel-actor"), "career-site-jobs-scraper");
  assert.equal(currentActorSlug("workday-smartrecruiters-ats-actor"), "career-site-jobs-scraper");
  assert.equal(currentActorSlug("woocommerce-store-intel-actor"), "ecommerce-store-checker");
  assert.equal(currentActorSlug("steam-games-intel-actor"), null);
  assert.equal(currentActorSlug("app-store-intel-actor"), "app-store-intel-actor");

  for (const meta of Object.values(ACTOR_METADATA)) {
    assert.equal(meta.status, "live");
    assert.equal(meta.storeUrl, `https://apify.com/potent_armadillo_rf6/${meta.slug}?fpr=wn3iw2`);
  }
  assert.equal(ACTOR_METADATA["career-site-jobs-scraper"].name, "Career Site Jobs Scraper: Greenhouse, Lever, Ashby & Workday");
  assert.equal(ACTOR_METADATA["ecommerce-store-checker"].name, "Shopify & WooCommerce Store Checker: Apps, Tech Stack & Emails");
  assert.equal(ACTOR_METADATA["career-site-jobs-scraper"].pricingSummary, "$2.00/1K jobs · $0.00005 start");
  assert.equal(ACTOR_METADATA["ecommerce-store-checker"].pricingSummary, "$2.00/1K stores · $0.00005 start");
  assert.equal(ACTOR_METADATA["federal-contracts-expiring-awards"].pricingSummary, "$4.00/1K awards · $0.00005 start");
  assert.equal(ACTOR_METADATA["yc-companies-scraper"].pricingSummary, "$1.00/1K companies · $0.00005 start");

  const tier1ActorsMeta = Object.values(ACTOR_METADATA).filter((a) => a.rightsTier === "tier1_open");
  const tier3ActorsMeta = Object.values(ACTOR_METADATA).filter((a) => a.rightsTier === "tier3_restricted");
  assert.deepEqual(tier1ActorsMeta.map((a) => a.slug), ["federal-contracts-expiring-awards"]);
  assert.equal(tier3ActorsMeta.length, 7);

  // The run_apify_actor schema offers only current names
  const runToolDef = TOOL_DEFINITIONS.find((tool) => tool.name === "run_apify_actor");
  assert.deepEqual(runToolDef.inputSchema.properties.actorSlug.enum, CURRENT_ACTOR_SLUGS);
  for (const tool of TOOL_DEFINITIONS) {
    for (const oldSlug of oldSlugs) {
      assert.equal(JSON.stringify(tool).includes(oldSlug), false, `${tool.name} mentions ${oldSlug}`);
    }
  }

  // 1. list_signal_actors: the Hub still serves 20 old names; the tool reports the 8 current Actors
  assert.equal(unauthClient.isTier1OnlyMode(), false);
  const allActorsRes = await executeTool("list_signal_actors", {}, unauthClient);
  assert.equal(allActorsRes.isError, undefined);
  const allCatalog = JSON.parse(allActorsRes.content[0].text);
  assert.deepEqual(allCatalog.actors.map((a) => a.slug), CURRENT_ACTOR_SLUGS);
  assert.equal(allCatalog.suites.length, 13);
  assert.deepEqual(
    { total: allCatalog.summary.actorsTotal, live: allCatalog.summary.actorsPublic, pending: allCatalog.summary.actorsPending },
    { total: 8, live: 8, pending: 0 }
  );
  for (const oldSlug of oldSlugs) {
    assert.equal(allActorsRes.content[0].text.includes(oldSlug), false, `catalog output mentions ${oldSlug}`);
  }
  for (const a of allCatalog.actors) {
    assert.equal(a.status, "live");
    assert.equal(a.storeUrl, `https://apify.com/potent_armadillo_rf6/${a.slug}?fpr=wn3iw2`);
    assert.equal(a.apifySlug, `potent_armadillo_rf6/${a.slug}`);
    assert.equal(a.apifyRunSlug, `potent_armadillo_rf6~${a.slug}`);
    assert.ok(a.rightsTier === "tier1_open" || a.rightsTier === "tier3_restricted");
  }
  assert.equal(allCatalog.suites.every((s) => s.rightsTier === "tier1_open" || s.rightsTier === "tier3_restricted"), true);
  // A renamed Actor takes its name and price from local metadata, not from the stale Hub row
  const jobsRow = allCatalog.actors.find((a) => a.slug === "career-site-jobs-scraper");
  assert.equal(jobsRow.name, "Career Site Jobs Scraper: Greenhouse, Lever, Ashby & Workday");
  assert.equal(jobsRow.pricingSummary, "$2.00/1K jobs · $0.00005 start");
  assert.deepEqual(jobsRow.pricingEvents, []);
  // An Actor that was not renamed keeps what the Hub says about it
  const bskyRow = allCatalog.actors.find((a) => a.slug === "bluesky-social-intel-actor");
  assert.equal(bskyRow.name, "Old Hub name for bluesky-social-intel-actor");
  assert.equal(bskyRow.pricingEvents.length, 1);

  // normalizeCatalogPayload backfills rightsTier, maps old names and drops retired Actors
  const backfilled = normalizeCatalogPayload({
    suites: [
      { id: "regulatory", defaultActor: "federal-register-intel-actor" },
      { id: "ecommerce", defaultActor: "shopify-store-intel-actor" },
    ],
    actors: [
      { id: "federal-register-intel-actor" },
      { id: "shopify-store-intel-actor" },
      { id: "woocommerce-store-intel-actor" },
      { id: "federal-contracts-expiring-awards" },
    ],
  });
  assert.deepEqual(backfilled.actors.map((a) => a.slug), ["ecommerce-store-checker", "federal-contracts-expiring-awards"]);
  assert.equal(backfilled.actors[0].rightsTier, "tier3_restricted");
  assert.equal(backfilled.actors[1].rightsTier, "tier1_open");
  assert.equal(backfilled.suites[0].rightsTier, "tier1_open");
  assert.equal(backfilled.suites[0].defaultActor, null);
  assert.equal(backfilled.suites[1].rightsTier, "tier3_restricted");
  assert.equal(backfilled.suites[1].defaultActor, "ecommerce-store-checker");
  assert.deepEqual(backfilled.summary, { actorsTotal: 2, actorsPublic: 2, actorsPending: 0 });
  // A catalog that already uses current names keeps the Hub's own summary
  const freshSummary = { actorsTotal: 8, actorsPublic: 8, actorsPending: 0, suitesTotal: 8 };
  assert.deepEqual(
    normalizeCatalogPayload({ summary: freshSummary, actors: [{ id: "yc-companies-scraper" }] }).summary,
    freshSummary
  );

  // Suites whose Actors were all retired list no Actors
  for (const suite of ["funding", "regulatory", "packages", "devtools", "clinical", "gaming"]) {
    const suiteRes = await executeTool("list_signal_actors", { suite }, unauthClient);
    assert.deepEqual(JSON.parse(suiteRes.content[0].text).actors, [], suite);
  }

  // Merged Actors are reported once
  for (const [suite, expectedSlugs] of [
    ["ecommerce", ["ecommerce-store-checker"]],
    ["hiring", ["career-site-jobs-scraper"]],
    ["mobile", ["app-store-intel-actor", "google-play-intel-actor"]],
    ["startups", ["yc-companies-scraper"]],
    ["govcon", ["federal-contracts-expiring-awards"]],
  ]) {
    const suiteRes = await executeTool("list_signal_actors", { suite }, unauthClient);
    const suiteCatalog = JSON.parse(suiteRes.content[0].text);
    assert.deepEqual(suiteCatalog.actors.map((a) => a.slug), expectedSlugs);
  }

  const filteredRes = await executeTool("list_signal_actors", { suite: "social", status: "live" }, unauthClient);
  const filteredCatalog = JSON.parse(filteredRes.content[0].text);
  assert.deepEqual(filteredCatalog.actors.map((a) => a.slug), ["bluesky-social-intel-actor"]);

  const filteredPendingRes = await executeTool("list_signal_actors", { suite: "funding", status: "pending" }, unauthClient);
  assert.deepEqual(JSON.parse(filteredPendingRes.content[0].text).actors, []);

  const invalidSuiteRes = await executeTool("list_signal_actors", { suite: "crypto" }, unauthClient);
  assert.equal(invalidSuiteRes.isError, true);

  // 2. get_weekly_drops_status
  const dropsRes = await executeTool("get_weekly_drops_status", {}, unauthClient);
  assert.equal(dropsRes.isError, undefined);
  const dropsData = JSON.parse(dropsRes.content[0].text);
  assert.equal(Object.keys(dropsData.drops).length, 13);
  assert.equal(dropsData.drops.ecommerce.mode, "live_kv");
  assert.equal(dropsData.drops.funding.mode, "live_kv");
  assert.equal(dropsData.drops.devtools.mode, "live_kv");
  assert.equal(dropsData.drops.startups.mode, "live_kv");
  assert.equal(dropsData.drops.govcon.mode, "live_kv");
  assert.equal(dropsData.drops.packages.mode, "live_kv");
  assert.equal(dropsData.drops.regulatory.mode, "live_kv");
  assert.equal(dropsData.drops.clinical.mode, "live_kv");

  // 3. get_suite_sample (JSON and CSV across suites including Wave 4/5 suites)
  const sampleJsonRes = await executeTool("get_suite_sample", { suite: "ecommerce" }, unauthClient);
  assert.equal(sampleJsonRes.isError, undefined);
  assert.equal(JSON.parse(sampleJsonRes.content[0].text).suite, "ecommerce");

  for (const suite of ["funding", "devtools", "startups", "govcon", "packages", "regulatory", "clinical"]) {
    const suiteSampleRes = await executeTool("get_suite_sample", { suite }, unauthClient);
    assert.equal(suiteSampleRes.isError, undefined);
    assert.equal(JSON.parse(suiteSampleRes.content[0].text).suite, suite);
  }

  const sampleCsvRes = await executeTool("get_suite_sample", { suite: "gaming", format: "csv" }, unauthClient);
  assert.equal(sampleCsvRes.isError, undefined);
  assert.match(sampleCsvRes.content[0].text, /^suite,title\ngaming,/);

  // 4. download_full_suite_drop without key
  const noKeyDownload = await executeTool("download_full_suite_drop", { suite: "mobile" }, unauthClient);
  assert.equal(noKeyDownload.isError, true);
  assert.match(noKeyDownload.content[0].text, /SIGNAL_FEEDS_API_KEY/);
  assert.match(noKeyDownload.content[0].text, /\?fpr=wn3iw2/);

  // 5. run_apify_actor allow-list & bounds & no-token behavior
  for (const badSlug of ["apify/web-scraper", "other_user~actor", "../etc/passwd", "nonexistent-actor"]) {
    const blockedRes = await executeTool("run_apify_actor", { actorSlug: badSlug }, unauthClient);
    assert.equal(blockedRes.isError, true);
    assert.match(blockedRes.content[0].text, /Disallowed or unknown 'actorSlug'/);
  }

  const badLimitRes = await executeTool("run_apify_actor", { actorSlug: "ecommerce-store-checker", limit: 101 }, unauthClient);
  assert.equal(badLimitRes.isError, true);
  const badInputRes = await executeTool("run_apify_actor", { actorSlug: "ecommerce-store-checker", input: ["not-object"] }, unauthClient);
  assert.equal(badInputRes.isError, true);

  for (const liveSlug of CURRENT_ACTOR_SLUGS) {
    const noTokenLiveRes = await executeTool("run_apify_actor", { actorSlug: liveSlug }, unauthClient);
    assert.equal(noTokenLiveRes.isError, true);
    assert.match(noTokenLiveRes.content[0].text, /APIFY_API_TOKEN is not set/);
    assert.match(
      noTokenLiveRes.content[0].text,
      new RegExp(`https:\\/\\/apify\\.com\\/potent_armadillo_rf6\\/${liveSlug}\\?fpr=wn3iw2`)
    );
    assert.ok(noTokenLiveRes.content[0].text.includes(`Pricing: ${ACTOR_METADATA[liveSlug].pricingSummary}`));
  }

  // A suite with no Actor left says so instead of pointing at a retired Actor
  const retiredSuiteDownload = await executeTool("download_full_suite_drop", { suite: "gaming" }, unauthClient);
  assert.equal(retiredSuiteDownload.isError, true);
  assert.match(retiredSuiteDownload.content[0].text, /No Apify Actor is available for suite 'gaming'/);
  assert.equal(retiredSuiteDownload.content[0].text.includes("steam-games-intel-actor"), false);

  // Authenticated download + actor execution
  const authClient = createSignalFeedsClient({
    hubUrl: mock.baseUrl,
    apifyBaseUrl: mock.baseUrl,
    apiKey: HUB_SECRET,
    apifyToken: APIFY_SECRET,
  });

  const authDownload = await executeTool("download_full_suite_drop", { suite: "hiring", format: "csv" }, authClient);
  assert.equal(authDownload.isError, undefined);
  assert.match(authDownload.content[0].text, /hiring,full-1/);

  const runLive = await executeTool(
    "run_apify_actor",
    { actorSlug: "career-site-jobs-scraper", input: { companies: ["vercel"] }, limit: 15 },
    authClient
  );
  assert.equal(runLive.isError, undefined);
  const runPayload = JSON.parse(runLive.content[0].text);
  assert.equal(runPayload.actor, "potent_armadillo_rf6/career-site-jobs-scraper");
  assert.equal(runPayload.limit, 15);
  assert.equal(runPayload.items[0].actorRunSlug, "potent_armadillo_rf6~career-site-jobs-scraper");
  assert.equal(runPayload.items[0].clean, "true");
  assert.deepEqual(runPayload.items[0].receivedInput, { companies: ["vercel"] });

  for (const currentSlug of CURRENT_ACTOR_SLUGS) {
    const runCurrent = await executeTool(
      "run_apify_actor",
      { actorSlug: currentSlug, input: { maxItems: 5 }, limit: 5 },
      authClient
    );
    assert.equal(runCurrent.isError, undefined);
    const currentPayload = JSON.parse(runCurrent.content[0].text);
    assert.equal(currentPayload.actor, `potent_armadillo_rf6/${currentSlug}`);
    assert.equal(currentPayload.items[0].actorRunSlug, `potent_armadillo_rf6~${currentSlug}`);
  }

  // Old names never reach Apify, even with a token: a renamed Actor gives the
  // new name, a retired Actor says it is gone.
  const apifyCallsBefore = mock.recordedRequests.filter((r) => r.pathname.startsWith("/v2/acts/")).length;
  for (const [oldSlug, newSlug] of Object.entries(RENAMED_ACTOR_SLUGS)) {
    const renamedRes = await executeTool("run_apify_actor", { actorSlug: oldSlug, input: {} }, authClient);
    assert.equal(renamedRes.isError, true);
    assert.ok(renamedRes.content[0].text.includes(`it is '${newSlug}'`), renamedRes.content[0].text);
    assert.match(renamedRes.content[0].text, /December 26, 2026/);
  }
  for (const retiredSlug of RETIRED_ACTOR_SLUGS) {
    const retiredRes = await executeTool("run_apify_actor", { actorSlug: retiredSlug, input: {} }, authClient);
    assert.equal(retiredRes.isError, true);
    assert.match(retiredRes.content[0].text, /was retired on December 26, 2026/);
  }
  const apifyCallsAfter = mock.recordedRequests.filter((r) => r.pathname.startsWith("/v2/acts/")).length;
  assert.equal(apifyCallsAfter, apifyCallsBefore);

  // Resources
  assert.equal(RESOURCES.length, 3);
  const llmsRes = await readResourceByUri("signal-feeds://llms.txt", authClient);
  assert.equal(llmsRes.contents[0].mimeType, "text/markdown");
  assert.match(llmsRes.contents[0].text, /Signal Feeds Hub/);

  const openApiRes = await readResourceByUri("signal-feeds://openapi.json", authClient);
  assert.equal(openApiRes.contents[0].mimeType, "application/json");
  assert.equal(JSON.parse(openApiRes.contents[0].text).openapi, "3.1.0");

  const dropsResource = await readResourceByUri("signal-feeds://drops", authClient);
  assert.equal(JSON.parse(dropsResource.contents[0].text).ok, true);

  assert.equal(await readResourceByUri("signal-feeds://unknown", authClient), null);
});

test("TIER1_ONLY_MODE=true filters catalog and handles 403 rights_tier_restricted cleanly", async (t) => {
  const mock = await startMockServer({ hubTier1Only: true });
  t.after(() => mock.close());

  // 1. Local TIER1_ONLY_MODE=true filtering
  const tier1Client = createSignalFeedsClient({
    hubUrl: mock.baseUrl,
    apifyBaseUrl: mock.baseUrl,
    apiKey: HUB_SECRET,
    env: { TIER1_ONLY_MODE: "true" },
  });
  assert.equal(tier1Client.isTier1OnlyMode(), true);

  const tier1ListRes = await executeTool("list_signal_actors", {}, tier1Client);
  assert.equal(tier1ListRes.isError, undefined);
  const tier1Catalog = JSON.parse(tier1ListRes.content[0].text);
  assert.deepEqual(tier1Catalog.actors.map((a) => a.slug), ["federal-contracts-expiring-awards"]);
  assert.equal(tier1Catalog.actors.every((a) => a.rightsTier === "tier1_open"), true);
  assert.equal(tier1Catalog.summary.actorsTotal, 1);
  assert.equal(tier1Catalog.summary.actorsPublic, 1);
  assert.equal(tier1Catalog.summary.actorsPending, 0);
  assert.deepEqual(
    tier1Catalog.feedPlans.map((p) => p.id),
    ["open-gov-registry-weekly"]
  );
  // Tier-1 suites only: no Tier-3 suite has a Tier-1 Actor any more
  assert.equal(tier1Catalog.suites.some((s) => s.id === "hiring"), false);
  assert.equal(tier1Catalog.suites.some((s) => s.id === "social"), false);
  assert.equal(tier1Catalog.suites.some((s) => s.id === "ecommerce"), false);
  assert.equal(tier1Catalog.suites.some((s) => s.id === "regulatory"), true);
  assert.equal(tier1Catalog.suites.some((s) => s.id === "clinical"), true);

  const localTier3Download = await executeTool(
    "download_full_suite_drop",
    { suite: "ecommerce" },
    tier1Client
  );
  assert.equal(localTier3Download.isError, true);
  assert.match(localTier3Download.content[0].text, /rights_tier_restricted/);
  assert.match(localTier3Download.content[0].text, /regulatory, clinical/);
  assert.match(localTier3Download.content[0].text, /\?fpr=wn3iw2/);

  // 2. Default TIER1_ONLY_MODE=false client hitting Hub that returns 403 rights_tier_restricted
  const defaultClient = createSignalFeedsClient({
    hubUrl: mock.baseUrl,
    apifyBaseUrl: mock.baseUrl,
    apiKey: HUB_SECRET,
  });
  assert.equal(defaultClient.isTier1OnlyMode(), false);

  const restrictedSample = await executeTool(
    "get_suite_sample",
    { suite: "ecommerce" },
    defaultClient
  );
  assert.equal(restrictedSample.isError, true);
  assert.match(restrictedSample.content[0].text, /rights_tier_restricted/);
  assert.match(restrictedSample.content[0].text, /funding, devtools, govcon, packages, regulatory, clinical/);
  assert.match(restrictedSample.content[0].text, /https:\/\/apify\.com\/potent_armadillo_rf6\/ecommerce-store-checker\?fpr=wn3iw2/);

  const restrictedDownload = await executeTool(
    "download_full_suite_drop",
    { suite: "mobile" },
    defaultClient
  );
  assert.equal(restrictedDownload.isError, true);
  assert.match(restrictedDownload.content[0].text, /rights_tier_restricted/);
  assert.match(restrictedDownload.content[0].text, /funding, devtools, govcon, packages, regulatory, clinical/);
  assert.match(restrictedDownload.content[0].text, /https:\/\/apify\.com\/potent_armadillo_rf6\/app-store-intel-actor\?fpr=wn3iw2/);

  // Tier-1 suite sample and download succeed against the same Hub
  const tier1Sample = await executeTool("get_suite_sample", { suite: "regulatory" }, defaultClient);
  assert.equal(tier1Sample.isError, undefined);
  assert.equal(JSON.parse(tier1Sample.content[0].text).suite, "regulatory");

  const tier1Download = await executeTool("download_full_suite_drop", { suite: "clinical" }, defaultClient);
  assert.equal(tier1Download.isError, undefined);
  assert.equal(JSON.parse(tier1Download.content[0].text).suite, "clinical");
});

test("protocol frame parser and JSON-RPC error codes comply with MCP spec", async (t) => {
  const mock = await startMockServer();
  t.after(() => mock.close());

  const client = createSignalFeedsClient({ hubUrl: mock.baseUrl, apifyBaseUrl: mock.baseUrl });
  const handler = createMcpHandler({ client, version: "1.4.0" });

  // Framing parser: split Content-Length with multi-byte UTF-8 + NDJSON
  const frames = [];
  const framingErrors = [];
  const parser = createStdioFrameParser(
    (frame) => frames.push(frame),
    (err) => framingErrors.push(err)
  );

  const utf8Msg = encodeStdioFrame({ jsonrpc: "2.0", id: 1, method: "ping", params: { note: "Café ☕" } }, "content-length");
  const splitPoint = Math.floor(utf8Msg.length / 2);
  parser.push(utf8Msg.subarray(0, splitPoint));
  parser.push(utf8Msg.subarray(splitPoint));
  parser.push(Buffer.from('{"jsonrpc":"2.0","id":2,"method":"ping"}\n', "utf8"));
  parser.end();

  assert.equal(framingErrors.length, 0);
  assert.equal(frames.length, 2);
  assert.equal(frames[0].framing, "content-length");
  assert.equal(JSON.parse(frames[0].payload).params.note, "Café ☕");
  assert.equal(frames[1].framing, "ndjson");

  // JSON-RPC spec checks
  const parseErr = await handler.handleRawPayload("{broken");
  assert.equal(parseErr.error.code, JSON_RPC_ERRORS.PARSE_ERROR);

  const invalidReq = await handler.handleRawPayload(JSON.stringify({ id: 1, method: "ping" }));
  assert.equal(invalidReq.error.code, JSON_RPC_ERRORS.INVALID_REQUEST);

  const notif = await handler.handleRawPayload(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }));
  assert.equal(notif, null);

  const unknownMethod = await handler.handleRawPayload(JSON.stringify({ jsonrpc: "2.0", id: 3, method: "nope/test" }));
  assert.equal(unknownMethod.error.code, JSON_RPC_ERRORS.METHOD_NOT_FOUND);

  const unknownTool = await handler.handleRawPayload(
    JSON.stringify({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "evil_tool" } })
  );
  assert.equal(unknownTool.error.code, JSON_RPC_ERRORS.INVALID_PARAMS);

  const unknownResource = await handler.handleRawPayload(
    JSON.stringify({ jsonrpc: "2.0", id: 5, method: "resources/read", params: { uri: "signal-feeds://missing" } })
  );
  assert.equal(unknownResource.error.code, JSON_RPC_ERRORS.RESOURCE_NOT_FOUND);
});

test("CLI flags (--version, --help, invalid arg) behave cleanly", async () => {
  const versionRun = await runCli(["--version"]);
  assert.equal(versionRun.code, 0);
  assert.equal(versionRun.stdout.toString("utf8"), "signal-feeds-mcp 1.4.0\n");
  assert.equal(versionRun.stderr, "");

  const helpRun = await runCli(["--help"]);
  assert.equal(helpRun.code, 0);
  const helpText = helpRun.stdout.toString("utf8");
  assert.match(helpText, /signal-feeds-mcp v1\.4\.0/);
  assert.match(helpText, /8 live Actors/);
  assert.equal(/20 Actors|15 live|5 pending/.test(helpText), false);
  assert.match(helpText, /TIER1_ONLY_MODE/);
  assert.match(helpText, /https:\/\/feeds\.salars\.net\/mcp/);
  assert.match(helpText, /SIGNAL_FEEDS_HUB_URL/);
  assert.match(helpText, /list_signal_actors/);
  assert.equal(helpRun.stderr, "");

  const badArgRun = await runCli(["--bogus"]);
  assert.equal(badArgRun.code, 2);
  assert.equal(badArgRun.stdout.length, 0);
  assert.match(badArgRun.stderr, /Unknown argument/);
});

test("spawned stdio server handles full newline-delimited JSON MCP session", async (t) => {
  const mock = await startMockServer();
  t.after(() => mock.close());

  const requests = [
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "test", version: "1.0" } } },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "ping" },
    { jsonrpc: "2.0", id: 3, method: "tools/list" },
    { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "list_signal_actors", arguments: { status: "live" } } },
    { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "get_weekly_drops_status", arguments: {} } },
    { jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "get_suite_sample", arguments: { suite: "podcasts", format: "json" } } },
    { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "download_full_suite_drop", arguments: { suite: "ecommerce", format: "json" } } },
    { jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "run_apify_actor", arguments: { actorSlug: "google-play-intel-actor", input: { appIds: ["com.example"] }, limit: 10 } } },
    { jsonrpc: "2.0", id: 9, method: "resources/list" },
    { jsonrpc: "2.0", id: 10, method: "resources/read", params: { uri: "signal-feeds://llms.txt" } },
  ];

  const result = await runCli(
    [],
    {
      SIGNAL_FEEDS_HUB_URL: mock.baseUrl,
      APIFY_API_BASE_URL: mock.baseUrl,
      SIGNAL_FEEDS_API_KEY: HUB_SECRET,
      APIFY_API_TOKEN: APIFY_SECRET,
    },
    requests.map((r) => `${JSON.stringify(r)}\n`)
  );

  assert.equal(result.code, 0, `stderr was: ${result.stderr}`);
  assert.equal(result.stderr, "");

  const lines = result.stdout
    .toString("utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));

  // Notification (no id) must produce no response => 10 responses for 11 messages.
  assert.equal(lines.length, 10);
  assert.equal(lines[0].id, 1);
  assert.equal(lines[0].result.protocolVersion, "2024-11-05");
  assert.equal(lines[0].result.serverInfo.name, "signal-feeds-mcp");
  assert.equal(lines[0].result.serverInfo.version, "1.4.0");
  assert.deepEqual(lines[1].result, {});
  assert.equal(lines[2].result.tools.length, TOOL_DEFINITIONS.length);

  const liveList = JSON.parse(lines[3].result.content[0].text);
  assert.deepEqual(liveList.actors.map((a) => a.slug), CURRENT_ACTOR_SLUGS);

  const dropsStatus = JSON.parse(lines[4].result.content[0].text);
  assert.equal(dropsStatus.ok, true);

  const sample = JSON.parse(lines[5].result.content[0].text);
  assert.equal(sample.suite, "podcasts");

  const download = JSON.parse(lines[6].result.content[0].text);
  assert.equal(download.suite, "ecommerce");
  assert.equal(download.count, 2);

  const actorRun = JSON.parse(lines[7].result.content[0].text);
  assert.equal(actorRun.actor, "potent_armadillo_rf6/google-play-intel-actor");
  assert.equal(actorRun.items[0].limit, 10);

  assert.equal(lines[8].result.resources.length, 3);
  assert.match(lines[9].result.contents[0].text, /Signal Feeds Hub/);
});

test("spawned stdio server handles Content-Length framed LSP/MCP session", async (t) => {
  const mock = await startMockServer();
  t.after(() => mock.close());

  const frames = [
    encodeStdioFrame(
      { jsonrpc: "2.0", id: 101, method: "initialize", params: { protocolVersion: "2025-03-26" } },
      "content-length"
    ),
    encodeStdioFrame(
      { jsonrpc: "2.0", id: 102, method: "tools/call", params: { name: "get_suite_sample", arguments: { suite: "social" } } },
      "content-length"
    ),
  ];

  const result = await runCli(
    [],
    {
      SIGNAL_FEEDS_HUB_URL: mock.baseUrl,
    },
    frames
  );

  assert.equal(result.code, 0, `stderr was: ${result.stderr}`);
  assert.equal(result.stderr, "");

  const decoded = decodeContentLengthFrames(result.stdout);
  assert.equal(decoded.length, 2);
  assert.equal(decoded[0].id, 101);
  assert.equal(decoded[0].result.protocolVersion, "2025-03-26");
  assert.equal(decoded[1].id, 102);
  const samplePayload = JSON.parse(decoded[1].result.content[0].text);
  assert.equal(samplePayload.suite, "social");
  assert.equal(samplePayload.items[0].label, "Sample — Café ☕");
});
