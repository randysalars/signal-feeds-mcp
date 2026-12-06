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
  ALLOWED_ACTOR_SLUGS,
  ALLOWED_SUITES,
  executeTool,
  LIVE_ACTOR_SLUGS,
  PENDING_ACTOR_SLUGS,
  readResourceByUri,
  RESOURCES,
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

function makeMockActors() {
  return ALLOWED_ACTOR_SLUGS.map((slug) => {
    const isLive = LIVE_ACTOR_SLUGS.includes(slug);
    const suiteMap = {
      "shopify-store-intel-actor": ["ecommerce"],
      "woocommerce-store-intel-actor": ["ecommerce"],
      "ats-jobs-intel-actor": ["hiring"],
      "workday-smartrecruiters-ats-actor": ["hiring"],
      "hacker-news-intel-actor": ["hiring", "social"],
      "app-store-intel-actor": ["mobile"],
      "google-play-intel-actor": ["mobile"],
      "bluesky-social-intel-actor": ["social"],
      "apple-podcasts-intel-actor": ["podcasts"],
      "steam-games-intel-actor": ["gaming"],
      "sec-form-d-intel-actor": ["funding"],
      "github-repo-intel-actor": ["devtools"],
      "yc-companies-intel-actor": ["startups"],
      "usaspending-contracts-intel-actor": ["govcon"],
      "package-registry-intel-actor": ["packages"],
    };
    const suites = suiteMap[slug];
    return {
      id: slug,
      name: `Mock ${slug}`,
      suite: suites[0],
      suites,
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

async function startMockServer() {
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
            actorsPublic: 5,
            actorsPending: 10,
          },
          suites: ALLOWED_SUITES.map((id) => ({ id })),
          actors: filtered,
          feedPlans: [],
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
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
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

  // Allow-list constants cover all 11 suites and 15 Actors (5 live, 10 pending)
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
  ]);
  assert.equal(LIVE_ACTOR_SLUGS.length, 5);
  assert.equal(PENDING_ACTOR_SLUGS.length, 10);
  assert.equal(ALLOWED_ACTOR_SLUGS.length, 15);
  assert.equal(ALLOWED_ACTOR_SLUGS.includes("sec-form-d-intel-actor"), true);
  assert.equal(ALLOWED_ACTOR_SLUGS.includes("github-repo-intel-actor"), true);
  assert.equal(ALLOWED_ACTOR_SLUGS.includes("yc-companies-intel-actor"), true);
  assert.equal(ALLOWED_ACTOR_SLUGS.includes("usaspending-contracts-intel-actor"), true);
  assert.equal(ALLOWED_ACTOR_SLUGS.includes("package-registry-intel-actor"), true);

  // 1. list_signal_actors
  const allActorsRes = await executeTool("list_signal_actors", {}, unauthClient);
  assert.equal(allActorsRes.isError, undefined);
  const allCatalog = JSON.parse(allActorsRes.content[0].text);
  assert.equal(allCatalog.actors.length, 15);
  const liveActors = allCatalog.actors.filter((a) => a.status === "live");
  const pendingActors = allCatalog.actors.filter((a) => a.status === "pending");
  assert.equal(liveActors.length, 5);
  assert.equal(pendingActors.length, 10);
  for (const a of liveActors) {
    assert.ok(a.storeUrl.endsWith("?fpr=wn3iw2"));
  }
  for (const a of pendingActors) {
    assert.equal(a.storeUrl, null);
    assert.equal(a.templatesUrl, "https://github.com/randysalars/apify-n8n-templates");
  }

  const fundingRes = await executeTool("list_signal_actors", { suite: "funding" }, unauthClient);
  const fundingCatalog = JSON.parse(fundingRes.content[0].text);
  assert.equal(fundingCatalog.actors.length, 1);
  assert.equal(fundingCatalog.actors[0].slug, "sec-form-d-intel-actor");

  const devtoolsRes = await executeTool("list_signal_actors", { suite: "devtools" }, unauthClient);
  const devtoolsCatalog = JSON.parse(devtoolsRes.content[0].text);
  assert.equal(devtoolsCatalog.actors.length, 1);
  assert.equal(devtoolsCatalog.actors[0].slug, "github-repo-intel-actor");

  for (const [suite, expectedSlug] of [
    ["startups", "yc-companies-intel-actor"],
    ["govcon", "usaspending-contracts-intel-actor"],
    ["packages", "package-registry-intel-actor"],
  ]) {
    const suiteRes = await executeTool("list_signal_actors", { suite }, unauthClient);
    const suiteCatalog = JSON.parse(suiteRes.content[0].text);
    assert.equal(suiteCatalog.actors.length, 1);
    assert.equal(suiteCatalog.actors[0].slug, expectedSlug);
  }

  const filteredRes = await executeTool("list_signal_actors", { suite: "hiring", status: "pending" }, unauthClient);
  const filteredCatalog = JSON.parse(filteredRes.content[0].text);
  assert.equal(filteredCatalog.actors.length, 1);
  assert.equal(filteredCatalog.actors[0].slug, "hacker-news-intel-actor");

  const invalidSuiteRes = await executeTool("list_signal_actors", { suite: "crypto" }, unauthClient);
  assert.equal(invalidSuiteRes.isError, true);

  // 2. get_weekly_drops_status
  const dropsRes = await executeTool("get_weekly_drops_status", {}, unauthClient);
  assert.equal(dropsRes.isError, undefined);
  const dropsData = JSON.parse(dropsRes.content[0].text);
  assert.equal(Object.keys(dropsData.drops).length, 11);
  assert.equal(dropsData.drops.ecommerce.mode, "live_kv");
  assert.equal(dropsData.drops.funding.mode, "live_kv");
  assert.equal(dropsData.drops.devtools.mode, "live_kv");
  assert.equal(dropsData.drops.startups.mode, "live_kv");
  assert.equal(dropsData.drops.govcon.mode, "live_kv");
  assert.equal(dropsData.drops.packages.mode, "live_kv");

  // 3. get_suite_sample (JSON and CSV across suites including funding, devtools, startups, govcon & packages)
  const sampleJsonRes = await executeTool("get_suite_sample", { suite: "ecommerce" }, unauthClient);
  assert.equal(sampleJsonRes.isError, undefined);
  assert.equal(JSON.parse(sampleJsonRes.content[0].text).suite, "ecommerce");

  for (const suite of ["funding", "devtools", "startups", "govcon", "packages"]) {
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

  const badLimitRes = await executeTool("run_apify_actor", { actorSlug: "shopify-store-intel-actor", limit: 101 }, unauthClient);
  assert.equal(badLimitRes.isError, true);

  const badInputRes = await executeTool("run_apify_actor", { actorSlug: "shopify-store-intel-actor", input: ["not-object"] }, unauthClient);
  assert.equal(badInputRes.isError, true);

  const noTokenLiveRes = await executeTool("run_apify_actor", { actorSlug: "shopify-store-intel-actor" }, unauthClient);
  assert.equal(noTokenLiveRes.isError, true);
  assert.match(noTokenLiveRes.content[0].text, /https:\/\/apify\.com\/potent_armadillo_rf6\/shopify-store-intel-actor\?fpr=wn3iw2/);

  for (const pendingSlug of [
    "steam-games-intel-actor",
    "sec-form-d-intel-actor",
    "github-repo-intel-actor",
    "yc-companies-intel-actor",
    "usaspending-contracts-intel-actor",
    "package-registry-intel-actor",
  ]) {
    const noTokenPendingRes = await executeTool("run_apify_actor", { actorSlug: pendingSlug }, unauthClient);
    assert.equal(noTokenPendingRes.isError, true);
    assert.match(noTokenPendingRes.content[0].text, /Pending Apify Store Listing/);
    assert.match(noTokenPendingRes.content[0].text, /https:\/\/github\.com\/randysalars\/apify-n8n-templates/);
    assert.equal(noTokenPendingRes.content[0].text.includes("fpr=wn3iw2"), false);
  }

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
    { actorSlug: "ats-jobs-intel-actor", input: { companies: ["vercel"] }, limit: 15 },
    authClient
  );
  assert.equal(runLive.isError, undefined);
  const runPayload = JSON.parse(runLive.content[0].text);
  assert.equal(runPayload.actor, "potent_armadillo_rf6/ats-jobs-intel-actor");
  assert.equal(runPayload.limit, 15);
  assert.equal(runPayload.items[0].actorRunSlug, "potent_armadillo_rf6~ats-jobs-intel-actor");
  assert.equal(runPayload.items[0].clean, "true");
  assert.deepEqual(runPayload.items[0].receivedInput, { companies: ["vercel"] });

  for (const newSlug of [
    "sec-form-d-intel-actor",
    "github-repo-intel-actor",
    "yc-companies-intel-actor",
    "usaspending-contracts-intel-actor",
    "package-registry-intel-actor",
  ]) {
    const runNew = await executeTool(
      "run_apify_actor",
      { actorSlug: newSlug, input: { maxItems: 5 }, limit: 5 },
      authClient
    );
    assert.equal(runNew.isError, undefined);
    const newPayload = JSON.parse(runNew.content[0].text);
    assert.equal(newPayload.actor, `potent_armadillo_rf6/${newSlug}`);
    assert.equal(newPayload.items[0].actorRunSlug, `potent_armadillo_rf6~${newSlug}`);
  }

  // Resources
  assert.equal(RESOURCES.length, 3);
  const llmsRes = await readResourceByUri("signal-feeds://llms.txt", authClient);
  assert.equal(llmsRes.contents[0].mimeType, "text/plain");
  assert.match(llmsRes.contents[0].text, /Signal Feeds Hub/);

  const openApiRes = await readResourceByUri("signal-feeds://openapi.json", authClient);
  assert.equal(openApiRes.contents[0].mimeType, "application/json");
  assert.equal(JSON.parse(openApiRes.contents[0].text).openapi, "3.1.0");

  const dropsResource = await readResourceByUri("signal-feeds://drops", authClient);
  assert.equal(JSON.parse(dropsResource.contents[0].text).ok, true);

  assert.equal(await readResourceByUri("signal-feeds://unknown", authClient), null);
});

test("protocol frame parser and JSON-RPC error codes comply with MCP spec", async (t) => {
  const mock = await startMockServer();
  t.after(() => mock.close());

  const client = createSignalFeedsClient({ hubUrl: mock.baseUrl, apifyBaseUrl: mock.baseUrl });
  const handler = createMcpHandler({ client, version: "1.2.0" });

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
  assert.equal(versionRun.stdout.toString("utf8"), "signal-feeds-mcp 1.2.0\n");
  assert.equal(versionRun.stderr, "");

  const helpRun = await runCli(["--help"]);
  assert.equal(helpRun.code, 0);
  const helpText = helpRun.stdout.toString("utf8");
  assert.match(helpText, /signal-feeds-mcp v1\.2\.0/);
  assert.match(helpText, /15 Actors/);
  assert.match(helpText, /11 suites/);
  assert.match(helpText, /https:\/\/signal-feeds-hub\.randy-232\.workers\.dev\/mcp/);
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
  assert.equal(lines[0].result.serverInfo.version, "1.2.0");
  assert.deepEqual(lines[1].result, {});
  assert.equal(lines[2].result.tools.length, TOOL_DEFINITIONS.length);

  const liveList = JSON.parse(lines[3].result.content[0].text);
  assert.equal(liveList.actors.length, 5);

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
