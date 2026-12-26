import { isTier1OnlyMode, redactSecrets } from "./client.mjs";

export { isTier1OnlyMode };

export const APIFY_PUBLISHER = "potent_armadillo_rf6";
export const APIFY_AFFILIATE_PARAM = "fpr=wn3iw2";
export const N8N_TEMPLATES_URL = "https://github.com/randysalars/apify-n8n-templates";
export const DEFAULT_HUB_PUBLIC_URL = "https://signal-feeds-hub.randy-232.workers.dev";

export const RIGHTS_TIERS = Object.freeze(["tier1_open", "tier2_licensed", "tier3_restricted"]);

export const ALLOWED_SUITES = Object.freeze([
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

export const SUITES = Object.freeze([
  {
    id: "ecommerce",
    label: "E-Commerce",
    rightsTier: "tier3_restricted",
    description: "Shopify and WooCommerce store contacts, tech stack, pixels, and sitemap catalog sizes.",
    defaultActor: "ecommerce-store-checker",
  },
  {
    id: "hiring",
    label: "Hiring & ATS",
    rightsTier: "tier3_restricted",
    description: "Normalized job postings and salary bands across Greenhouse, Lever, Ashby, Workday, and SmartRecruiters.",
    defaultActor: "career-site-jobs-scraper",
  },
  {
    id: "mobile",
    label: "Mobile Apps",
    rightsTier: "tier3_restricted",
    description: "Apple App Store and Google Play metadata, top charts, keyword rankings, and filtered 1-to-5 star reviews.",
    defaultActor: "app-store-intel-actor",
  },
  {
    id: "social",
    label: "Social",
    rightsTier: "tier3_restricted",
    description: "Bluesky AT Protocol profiles, posts, and threads.",
    defaultActor: "bluesky-social-intel-actor",
  },
  {
    id: "podcasts",
    label: "Podcasts",
    rightsTier: "tier3_restricted",
    description: "Apple Podcasts show metadata, top charts, RSS host emails (itunes:email), and structured episodes.",
    defaultActor: "apple-podcasts-intel-actor",
  },
  {
    id: "gaming",
    label: "Gaming",
    rightsTier: "tier3_restricted",
    description: "Steam game metadata, regional pricing, discounts, featured storefront charts, and live concurrent player counts.",
    defaultActor: null,
  },
  {
    id: "funding",
    label: "SEC Funding & 8-K",
    rightsTier: "tier1_open",
    description: "Official SEC EDGAR Form D & D/A startup funding filings and Form 8-K material events, M&A, and C-suite changes.",
    defaultActor: null,
  },
  {
    id: "devtools",
    label: "GitHub & DevTools",
    rightsTier: "tier1_open",
    description: "Rising GitHub repositories, star velocity (starsPerDay), latest releases, and deduplicated maintainer/organization lead profiles.",
    defaultActor: null,
  },
  {
    id: "startups",
    label: "YC Startups",
    rightsTier: "tier3_restricted",
    description: "Y Combinator company directory, batch, stage, hiring status, team size, locations, and founder/product tags.",
    defaultActor: "yc-companies-scraper",
  },
  {
    id: "govcon",
    label: "GovCon",
    rightsTier: "tier1_open",
    description: "USASpending federal contract awards, recipient UEI identifiers, NAICS/PSC codes, awarding agencies, and obligation amounts.",
    defaultActor: "federal-contracts-expiring-awards",
  },
  {
    id: "packages",
    label: "npm, PyPI & WP Plugins",
    rightsTier: "tier1_open",
    description: "npm, PyPI, and WordPress.org plugin adoption metrics, downloads/installs, ratings, and maintainer/author contacts.",
    defaultActor: null,
  },
  {
    id: "regulatory",
    label: "Regulatory & Recalls",
    rightsTier: "tier1_open",
    description: "Federal Register rules, notices, and comment deadlines plus openFDA drug, device, and food recall enforcement actions.",
    defaultActor: null,
  },
  {
    id: "clinical",
    label: "Clinical Trials",
    rightsTier: "tier1_open",
    description: "ClinicalTrials.gov recruiting Phase 1-3 trials, sponsor and CRO central contacts, conditions, enrollment targets, and locations.",
    defaultActor: null,
  },
]);

export const SUITE_METADATA = Object.freeze(
  Object.fromEntries(SUITES.map((suite) => [suite.id, suite]))
);

export function getSuiteRightsTier(suiteId) {
  return SUITE_METADATA[suiteId]?.rightsTier ?? null;
}

export const ALLOWED_STATUSES = Object.freeze(["live", "pending"]);
export const ALLOWED_FORMATS = Object.freeze(["json", "csv"]);

export const LIVE_ACTOR_SLUGS = Object.freeze([
  "ecommerce-store-checker",
  "career-site-jobs-scraper",
  "app-store-intel-actor",
  "google-play-intel-actor",
  "bluesky-social-intel-actor",
  "apple-podcasts-intel-actor",
  "yc-companies-scraper",
  "federal-contracts-expiring-awards",
]);

// No Actor is waiting for a Store listing. The list is kept so the "pending"
// status filter and older callers keep working.
export const PENDING_ACTOR_SLUGS = Object.freeze([]);

export const ALLOWED_ACTOR_SLUGS = Object.freeze([
  ...LIVE_ACTOR_SLUGS,
  ...PENDING_ACTOR_SLUGS,
]);

export const ACTOR_CATALOG_CHANGE_DATE = "December 26, 2026";

// Old Actor name -> current name. The Workday/SmartRecruiters and WooCommerce
// Actors were merged into the Actor they point to.
export const RENAMED_ACTOR_SLUGS = Object.freeze({
  "ats-jobs-intel-actor": "career-site-jobs-scraper",
  "workday-smartrecruiters-ats-actor": "career-site-jobs-scraper",
  "shopify-store-intel-actor": "ecommerce-store-checker",
  "woocommerce-store-intel-actor": "ecommerce-store-checker",
  "usaspending-contracts-intel-actor": "federal-contracts-expiring-awards",
  "yc-companies-intel-actor": "yc-companies-scraper",
});

// Actors that were unpublished and have no replacement.
export const RETIRED_ACTOR_SLUGS = Object.freeze([
  "hacker-news-intel-actor",
  "github-repo-intel-actor",
  "sec-form-d-intel-actor",
  "sec-8k-filings-intel-actor",
  "steam-games-intel-actor",
  "package-registry-intel-actor",
  "clinicaltrials-intel-actor",
  "federal-register-intel-actor",
  "openfda-recalls-intel-actor",
  "wp-plugins-intel-actor",
]);

export const ACTOR_METADATA = Object.freeze({
  "ecommerce-store-checker": {
    slug: "ecommerce-store-checker",
    name: "Shopify & WooCommerce Store Checker: Apps, Tech Stack & Emails",
    suite: "ecommerce",
    suites: ["ecommerce"],
    rightsTier: "tier3_restricted",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/ecommerce-store-checker?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$2.00/1K stores · $0.00005 start",
  },
  "career-site-jobs-scraper": {
    slug: "career-site-jobs-scraper",
    name: "Career Site Jobs Scraper: Greenhouse, Lever, Ashby & Workday",
    suite: "hiring",
    suites: ["hiring"],
    rightsTier: "tier3_restricted",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/career-site-jobs-scraper?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$2.00/1K jobs · $0.00005 start",
  },
  "app-store-intel-actor": {
    slug: "app-store-intel-actor",
    name: "Apple App Store Apps, Reviews & Charts",
    suite: "mobile",
    suites: ["mobile"],
    rightsTier: "tier3_restricted",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/app-store-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$2.00/1K apps · $0.50/1K reviews · $0.005 start",
  },
  "google-play-intel-actor": {
    slug: "google-play-intel-actor",
    name: "Google Play Store Apps, Search & Reviews",
    suite: "mobile",
    suites: ["mobile"],
    rightsTier: "tier3_restricted",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/google-play-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$2.00/1K apps · $0.50/1K reviews · $0.005 start",
  },
  "bluesky-social-intel-actor": {
    slug: "bluesky-social-intel-actor",
    name: "Bluesky Profiles, Feeds & Threads",
    suite: "social",
    suites: ["social"],
    rightsTier: "tier3_restricted",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/bluesky-social-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$0.50/1K posts · $1.00/1K profiles · $0.005 start",
  },
  "apple-podcasts-intel-actor": {
    slug: "apple-podcasts-intel-actor",
    name: "Apple Podcasts Shows & RSS Episodes",
    suite: "podcasts",
    suites: ["podcasts"],
    rightsTier: "tier3_restricted",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/apple-podcasts-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$2.00/1K shows · $0.50/1K episodes · $0.005 start",
  },
  "yc-companies-scraper": {
    slug: "yc-companies-scraper",
    name: "Y Combinator Companies Scraper: YC Directory, Batches & Hiring",
    suite: "startups",
    suites: ["startups"],
    rightsTier: "tier3_restricted",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/yc-companies-scraper?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$1.00/1K companies · $0.00005 start",
  },
  "federal-contracts-expiring-awards": {
    slug: "federal-contracts-expiring-awards",
    name: "Federal Contract Awards & Expiring Contracts (USAspending)",
    suite: "govcon",
    suites: ["govcon"],
    rightsTier: "tier1_open",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/federal-contracts-expiring-awards?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$4.00/1K awards · $0.00005 start",
  },
});

export const RESOURCES = Object.freeze([
  {
    uri: "signal-feeds://llms.txt",
    name: "Signal Feeds Hub llms.txt",
    description: "LLM-readable overview of Signal Feeds Hub, suites, endpoints, and Apify Actors.",
    mimeType: "text/markdown",
    hubPath: "/llms.txt",
  },
  {
    uri: "signal-feeds://openapi.json",
    name: "Signal Feeds Hub OpenAPI Spec",
    description: "OpenAPI 3.1 specification for all Signal Feeds Hub HTTP endpoints.",
    mimeType: "application/json",
    hubPath: "/openapi.json",
  },
  {
    uri: "signal-feeds://drops",
    name: "Signal Feeds Live Drops Status",
    description: "Current Cloudflare KV freshness, timestamps, and record counts for the Signal Feeds suites.",
    mimeType: "application/json",
    hubPath: "/api/v1/drops",
  },
]);

const SUITE_LIST_TEXT = ALLOWED_SUITES.join(", ");

export const TOOL_DEFINITIONS = Object.freeze([
  {
    name: "list_signal_actors",
    description:
      "List the 8 zero-login potent_armadillo_rf6 Apify Pay-Per-Event Actors (all live on Apify Store) with PPE pricing, rightsTier metadata, and links. Actors renamed on December 26, 2026 are shown under their current names; retired Actors are left out. Free, zero-config.",
    inputSchema: {
      type: "object",
      properties: {
        suite: {
          type: "string",
          enum: [...ALLOWED_SUITES],
          description: `Optional suite filter (${SUITE_LIST_TEXT}).`,
        },
        status: {
          type: "string",
          enum: [...ALLOWED_STATUSES],
          description: "Optional listing status filter (live or pending).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_weekly_drops_status",
    description:
      "Inspect live Cloudflare KV freshness, timestamps, record counts, and source Actors across the Signal Feeds suites. Free, zero-config.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "get_suite_sample",
    description:
      "Fetch live Cloudflare KV preview records (up to 5 items) for any Signal Feeds suite in JSON or CSV format without an API key. Free, zero-config.",
    inputSchema: {
      type: "object",
      properties: {
        suite: {
          type: "string",
          enum: [...ALLOWED_SUITES],
          description: `Target suite (${SUITE_LIST_TEXT}).`,
        },
        format: {
          type: "string",
          enum: [...ALLOWED_FORMATS],
          default: "json",
          description: "Response format: json (default) or csv.",
        },
      },
      required: ["suite"],
      additionalProperties: false,
    },
  },
  {
    name: "download_full_suite_drop",
    description:
      "Download the full weekly Signal Feeds dataset for a suite in JSON or CSV format. Requires SIGNAL_FEEDS_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        suite: {
          type: "string",
          enum: [...ALLOWED_SUITES],
          description: `Target suite (${SUITE_LIST_TEXT}).`,
        },
        format: {
          type: "string",
          enum: [...ALLOWED_FORMATS],
          default: "json",
          description: "Response format: json (default) or csv.",
        },
      },
      required: ["suite"],
      additionalProperties: false,
    },
  },
  {
    name: "run_apify_actor",
    description:
      "Run one of the 8 allow-listed potent_armadillo_rf6 zero-login Apify Pay-Per-Event Actors synchronously and return up to 100 clean dataset items. Requires APIFY_API_TOKEN.",
    inputSchema: {
      type: "object",
      properties: {
        actorSlug: {
          type: "string",
          enum: [...ALLOWED_ACTOR_SLUGS],
          description: "Allow-listed potent_armadillo_rf6 Actor slug (no publisher prefix).",
        },
        input: {
          type: "object",
          description: "JSON input object passed to the Apify Actor.",
          additionalProperties: true,
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 100,
          default: 20,
          description: "Maximum dataset items to return (1..100, default 20).",
        },
      },
      required: ["actorSlug"],
      additionalProperties: false,
    },
  },
]);

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function textResult(text, isError = false) {
  return isError
    ? { content: [{ type: "text", text }], isError: true }
    : { content: [{ type: "text", text }] };
}

function jsonResult(payload, isError = false) {
  return textResult(JSON.stringify(payload, null, 2), isError);
}

function rejectUnknownKeys(args, allowedKeys) {
  const unknown = Object.keys(args).filter((k) => !allowedKeys.includes(k));
  if (unknown.length > 0) {
    return `Unexpected argument(s): ${unknown.join(", ")}. Allowed arguments: ${allowedKeys.length > 0 ? allowedKeys.join(", ") : "(none)"}.`;
  }
  return null;
}

/**
 * Current name of an Actor: the new name for a renamed or merged Actor,
 * null for a retired Actor, otherwise the name as given.
 * @param {string} slug
 * @returns {string | null}
 */
export function currentActorSlug(slug) {
  if (RETIRED_ACTOR_SLUGS.includes(slug)) {
    return null;
  }
  return RENAMED_ACTOR_SLUGS[slug] ?? slug;
}

export function normalizeCatalogPayload(rawCatalog, options = {}) {
  const tier1Only = Boolean(options.tier1Only);
  const suiteFilter = options.suite ?? rawCatalog?.filters?.suite ?? null;
  const statusFilter = options.status ?? rawCatalog?.filters?.status ?? null;

  // The Hub catalog can still list Actors under names that no longer exist.
  // Renamed Actors are reported under their current name with local metadata,
  // merged Actors are reported once, and retired Actors are left out.
  const rawActors = Array.isArray(rawCatalog?.actors) ? rawCatalog.actors : [];
  const seenSlugs = new Set();
  let catalogWasStale = false;
  const normalizedActors = [];
  for (const actor of rawActors) {
    const rawSlug = actor.id ?? actor.slug ?? "";
    if (RETIRED_ACTOR_SLUGS.includes(rawSlug)) {
      catalogWasStale = true;
      continue;
    }
    const renamedTo = RENAMED_ACTOR_SLUGS[rawSlug] ?? null;
    const slug = renamedTo ?? rawSlug;
    if (renamedTo) {
      catalogWasStale = true;
    }
    if (seenSlugs.has(slug)) {
      continue;
    }
    seenSlugs.add(slug);

    const meta = ACTOR_METADATA[slug];
    // For a renamed Actor the Hub's name, links and prices describe the old
    // Actor, so only local metadata is used.
    const upstream = renamedTo ? {} : actor;
    const status = upstream.status ?? meta?.status ?? "pending";
    const storeUrl =
      status === "live"
        ? (upstream.storeUrl ?? meta?.storeUrl ?? `https://apify.com/${APIFY_PUBLISHER}/${slug}?${APIFY_AFFILIATE_PARAM}`)
        : null;

    normalizedActors.push({
      slug,
      name: upstream.name ?? meta?.name ?? slug,
      suite: upstream.suite ?? meta?.suite ?? null,
      suites: Array.isArray(upstream.suites) ? upstream.suites : (meta?.suites ?? []),
      rightsTier: upstream.rightsTier ?? meta?.rightsTier ?? null,
      status,
      statusBadge: upstream.statusBadge ?? (status === "live" ? "Live on Apify Store" : "Pending Store Listing"),
      apifySlug: upstream.apifySlug ?? `${APIFY_PUBLISHER}/${slug}`,
      apifyRunSlug: upstream.apifyRunSlug ?? `${APIFY_PUBLISHER}~${slug}`,
      storeUrl,
      templatesUrl: upstream.templatesUrl ?? meta?.templatesUrl ?? N8N_TEMPLATES_URL,
      pricingSummary: upstream.pricingSummary ?? meta?.pricingSummary ?? null,
      pricingEvents: Array.isArray(upstream.pricingEvents) ? upstream.pricingEvents : [],
      summary: upstream.summary ?? null,
      highlights: Array.isArray(upstream.highlights) ? upstream.highlights : [],
    });
  }

  const actors = tier1Only
    ? normalizedActors.filter((actor) => actor.rightsTier === "tier1_open")
    : normalizedActors;

  const rawSuites = Array.isArray(rawCatalog?.suites) ? rawCatalog.suites : [];
  const normalizedSuites = rawSuites.map((suiteObj) => {
    if (typeof suiteObj === "string") {
      const meta = SUITE_METADATA[suiteObj];
      return meta ? { ...meta } : { id: suiteObj, rightsTier: null };
    }
    const id = suiteObj?.id ?? suiteObj?.suite ?? "";
    const meta = SUITE_METADATA[id];
    const normalizedSuite = {
      ...suiteObj,
      id,
      rightsTier: suiteObj?.rightsTier ?? meta?.rightsTier ?? null,
    };
    if (typeof suiteObj?.defaultActor === "string") {
      normalizedSuite.defaultActor = currentActorSlug(suiteObj.defaultActor);
    }
    return normalizedSuite;
  });

  const suites = tier1Only
    ? normalizedSuites.filter(
        (suiteObj) =>
          suiteObj.rightsTier === "tier1_open" ||
          actors.some((actor) => actor.suites.includes(suiteObj.id))
      )
    : normalizedSuites;

  const rawPlans = Array.isArray(rawCatalog?.feedPlans) ? rawCatalog.feedPlans : [];
  const feedPlans = tier1Only
    ? rawPlans.filter((plan) => plan?.rightsTier === "tier1_open")
    : rawPlans;

  const tier1ActorsMeta = Object.values(ACTOR_METADATA).filter((a) => a.rightsTier === "tier1_open");
  const summary = tier1Only
    ? {
        actorsTotal: !suiteFilter && !statusFilter ? actors.length : tier1ActorsMeta.length,
        actorsPublic: !suiteFilter && !statusFilter
          ? actors.filter((a) => a.status === "live").length
          : tier1ActorsMeta.filter((a) => a.status === "live").length,
        actorsPending: !suiteFilter && !statusFilter
          ? actors.filter((a) => a.status === "pending").length
          : tier1ActorsMeta.filter((a) => a.status === "pending").length,
        ...(suites.length > 0 || rawCatalog?.summary?.suitesTotal !== undefined
          ? { suitesTotal: suites.length }
          : {}),
      }
    : (catalogWasStale || !rawCatalog?.summary
        ? {
            // The Hub's own counts include renamed and retired Actors, so
            // they are counted again from the cleaned list.
            ...(rawCatalog?.summary ?? {}),
            actorsTotal: actors.length,
            actorsPublic: actors.filter((a) => a.status === "live").length,
            actorsPending: actors.filter((a) => a.status === "pending").length,
          }
        : rawCatalog.summary);

  return {
    filters: rawCatalog?.filters ?? { suite: suiteFilter, status: statusFilter },
    summary,
    suites,
    actors,
    feedPlans,
  };
}

function isRightsTierRestrictedError(err) {
  if (!err || typeof err !== "object") {
    return false;
  }
  if (err.code === "RIGHTS_TIER_RESTRICTED" || err.errorCode === "rights_tier_restricted") {
    return true;
  }
  if (err.status === 403 && /rights_tier_restricted|TIER1_ONLY_MODE/i.test(String(err.message ?? ""))) {
    return true;
  }
  return false;
}

function formatRightsTierRestrictedMessage(suite, actionLabel) {
  const tier1Suites = ALLOWED_SUITES.filter((s) => getSuiteRightsTier(s) === "tier1_open");
  const actorPointers = formatSuiteActorPointers(suite);
  return [
    `Suite '${suite}' is restricted on Signal Feeds Hub (403 rights_tier_restricted under TIER1_ONLY_MODE) and cannot serve ${actionLabel}.`,
    `Available Tier-1 open-government & public-registry suites: ${tier1Suites.join(", ")}.`,
    `Or run the underlying zero-login Actor directly on Apify (Pay-Per-Event) via run_apify_actor with your own APIFY_API_TOKEN:`,
    actorPointers,
  ].join("\n");
}

function formatSuiteActorPointers(suite) {
  const matching = Object.values(ACTOR_METADATA).filter((a) => a.suites.includes(suite));
  if (matching.length === 0) {
    return `- No Apify Actor is available for suite '${suite}'. Its Actors were retired on ${ACTOR_CATALOG_CHANGE_DATE}.`;
  }
  return matching
    .map((actor) => {
      if (actor.status === "live") {
        return `- ${actor.slug} (Live on Apify Store): ${actor.storeUrl}`;
      }
      return `- ${actor.slug} (Pending Store Listing, workflow templates): ${actor.templatesUrl}`;
    })
    .join("\n");
}

function formatActorAccessPointer(actorSlug) {
  const meta = ACTOR_METADATA[actorSlug];
  if (!meta) {
    return `Templates: ${N8N_TEMPLATES_URL}`;
  }
  if (meta.status === "live") {
    return `Apify Store URL (Live): ${meta.storeUrl}`;
  }
  return `Status: Pending Apify Store Listing. Self-host or deploy via n8n/Actor templates: ${meta.templatesUrl}`;
}

/**
 * Execute a validated MCP tool call.
 * @param {string} toolName
 * @param {Record<string, unknown>} args
 * @param {ReturnType<import("./client.mjs").createSignalFeedsClient>} client
 */
export async function executeTool(toolName, args, client) {
  if (!isPlainObject(args)) {
    return textResult("Tool arguments must be a JSON object.", true);
  }

  const tier1Only =
    typeof client?.isTier1OnlyMode === "function"
      ? client.isTier1OnlyMode()
      : isTier1OnlyMode(process.env);

  try {
    switch (toolName) {
      case "list_signal_actors": {
        const keyErr = rejectUnknownKeys(args, ["suite", "status"]);
        if (keyErr) {
          return textResult(keyErr, true);
        }

        const suite = args.suite ?? null;
        const status = args.status ?? null;

        if (suite !== null && (typeof suite !== "string" || !ALLOWED_SUITES.includes(suite))) {
          return textResult(`Invalid 'suite'. Must be one of: ${ALLOWED_SUITES.join(", ")}.`, true);
        }
        if (status !== null && (typeof status !== "string" || !ALLOWED_STATUSES.includes(status))) {
          return textResult(`Invalid 'status'. Must be one of: ${ALLOWED_STATUSES.join(", ")}.`, true);
        }

        const catalog = await client.getCatalog({ suite, status });
        return jsonResult(normalizeCatalogPayload(catalog, { tier1Only, suite, status }));
      }

      case "get_weekly_drops_status": {
        const keyErr = rejectUnknownKeys(args, []);
        if (keyErr) {
          return textResult(keyErr, true);
        }
        const drops = await client.getDrops();
        return jsonResult(drops);
      }

      case "get_suite_sample": {
        const keyErr = rejectUnknownKeys(args, ["suite", "format"]);
        if (keyErr) {
          return textResult(keyErr, true);
        }
        const suite = args.suite;
        const format = args.format ?? "json";

        if (typeof suite !== "string" || !ALLOWED_SUITES.includes(suite)) {
          return textResult(`Invalid or missing 'suite'. Must be one of: ${ALLOWED_SUITES.join(", ")}.`, true);
        }
        if (typeof format !== "string" || !ALLOWED_FORMATS.includes(format)) {
          return textResult(`Invalid 'format'. Must be one of: ${ALLOWED_FORMATS.join(", ")}.`, true);
        }

        let sample;
        try {
          sample = await client.getSample(suite, format);
        } catch (err) {
          if (isRightsTierRestrictedError(err)) {
            return textResult(formatRightsTierRestrictedMessage(suite, "samples"), true);
          }
          throw err;
        }
        if (format === "csv" || typeof sample === "string") {
          return textResult(String(sample));
        }
        return jsonResult(sample);
      }

      case "download_full_suite_drop": {
        const keyErr = rejectUnknownKeys(args, ["suite", "format"]);
        if (keyErr) {
          return textResult(keyErr, true);
        }
        const suite = args.suite;
        const format = args.format ?? "json";

        if (typeof suite !== "string" || !ALLOWED_SUITES.includes(suite)) {
          return textResult(`Invalid or missing 'suite'. Must be one of: ${ALLOWED_SUITES.join(", ")}.`, true);
        }
        if (typeof format !== "string" || !ALLOWED_FORMATS.includes(format)) {
          return textResult(`Invalid 'format'. Must be one of: ${ALLOWED_FORMATS.join(", ")}.`, true);
        }

        if (tier1Only && getSuiteRightsTier(suite) !== "tier1_open") {
          return textResult(formatRightsTierRestrictedMessage(suite, "full suite downloads"), true);
        }

        if (!client.hasApiKey()) {
          const hubLink = client.hubUrl || DEFAULT_HUB_PUBLIC_URL;
          const actorPointers = formatSuiteActorPointers(suite);
          return textResult(
            [
              `SIGNAL_FEEDS_API_KEY is not set, so full suite downloads cannot be authenticated.`,
              `To download the full '${suite}' weekly drop:`,
              `1. Subscribe or obtain an API key at ${hubLink} and set SIGNAL_FEEDS_API_KEY in your MCP client config.`,
              `2. Or run the underlying zero-login Actor directly on Apify (Pay-Per-Event):`,
              actorPointers,
              `Tip: Use get_suite_sample(suite="${suite}") right now for free live preview records without a key.`,
            ].join("\n"),
            true
          );
        }

        let data;
        try {
          data = await client.downloadSuite(suite, format);
        } catch (err) {
          if (isRightsTierRestrictedError(err)) {
            return textResult(formatRightsTierRestrictedMessage(suite, "full suite downloads"), true);
          }
          throw err;
        }
        if (format === "csv" || typeof data === "string") {
          return textResult(String(data));
        }
        return jsonResult(data);
      }

      case "run_apify_actor": {
        const keyErr = rejectUnknownKeys(args, ["actorSlug", "input", "limit"]);
        if (keyErr) {
          return textResult(keyErr, true);
        }
        const actorSlug = args.actorSlug;
        const input = args.input ?? {};
        const limit = args.limit ?? 20;

        if (typeof actorSlug === "string" && RENAMED_ACTOR_SLUGS[actorSlug]) {
          const newSlug = RENAMED_ACTOR_SLUGS[actorSlug];
          return textResult(
            [
              `Actor '${actorSlug}' no longer exists under that name. Since ${ACTOR_CATALOG_CHANGE_DATE} it is '${newSlug}'.`,
              `Call run_apify_actor again with actorSlug '${newSlug}'. Its input fields changed, so check them first: ${ACTOR_METADATA[newSlug].storeUrl}`,
            ].join("\n"),
            true
          );
        }
        if (typeof actorSlug === "string" && RETIRED_ACTOR_SLUGS.includes(actorSlug)) {
          return textResult(
            `Actor '${actorSlug}' was retired on ${ACTOR_CATALOG_CHANGE_DATE} and has no replacement. Available Actors: ${ALLOWED_ACTOR_SLUGS.join(", ")}.`,
            true
          );
        }
        if (typeof actorSlug !== "string" || !ALLOWED_ACTOR_SLUGS.includes(actorSlug)) {
          return textResult(
            `Disallowed or unknown 'actorSlug'. Only the ${ALLOWED_ACTOR_SLUGS.length} potent_armadillo_rf6 Actors are permitted: ${ALLOWED_ACTOR_SLUGS.join(", ")}.`,
            true
          );
        }
        if (!isPlainObject(input)) {
          return textResult("Invalid 'input': must be a plain JSON object.", true);
        }
        if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
          return textResult("Invalid 'limit': must be an integer between 1 and 100.", true);
        }

        if (!client.hasApifyToken()) {
          return textResult(
            [
              `APIFY_API_TOKEN is not set, so Actor '${APIFY_PUBLISHER}/${actorSlug}' cannot be executed via API.`,
              `Set APIFY_API_TOKEN in your MCP server environment to run this Actor synchronously via MCP.`,
              formatActorAccessPointer(actorSlug),
              `Pricing: ${ACTOR_METADATA[actorSlug].pricingSummary}`,
            ].join("\n"),
            true
          );
        }

        const actorRunSlug = `${APIFY_PUBLISHER}~${actorSlug}`;
        const items = await client.runApifyActor(actorRunSlug, { input, limit });
        return jsonResult({
          actor: `${APIFY_PUBLISHER}/${actorSlug}`,
          limit,
          itemCount: Array.isArray(items) ? items.length : null,
          items,
        });
      }

      default:
        return textResult(`Unknown tool '${toolName}'.`, true);
    }
  } catch (err) {
    return textResult(redactSecrets(err), true);
  }
}

/**
 * Read a known MCP resource URI from Signal Feeds Hub.
 * @param {string} uri
 * @param {ReturnType<import("./client.mjs").createSignalFeedsClient>} client
 */
export async function readResourceByUri(uri, client) {
  const resource = RESOURCES.find((r) => r.uri === uri);
  if (!resource) {
    return null;
  }

  const res = await client.fetchHubResource(resource.hubPath);
  return {
    contents: [
      {
        uri: resource.uri,
        mimeType: resource.mimeType,
        text: res.text,
      },
    ],
  };
}
