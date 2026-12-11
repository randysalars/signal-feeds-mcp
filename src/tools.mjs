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
    defaultActor: "shopify-store-intel-actor",
  },
  {
    id: "hiring",
    label: "Hiring & ATS",
    rightsTier: "tier3_restricted",
    description: "Normalized job postings and salary bands across Greenhouse, Lever, Ashby, Workday, SmartRecruiters, and HN Who's Hiring.",
    defaultActor: "ats-jobs-intel-actor",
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
    label: "Social & HN",
    rightsTier: "tier3_restricted",
    description: "Bluesky AT Protocol profiles, posts, and threads plus Hacker News stories, comments, and hiring leads.",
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
    defaultActor: "steam-games-intel-actor",
  },
  {
    id: "funding",
    label: "SEC Funding & 8-K",
    rightsTier: "tier1_open",
    description: "Official SEC EDGAR Form D & D/A startup funding filings and Form 8-K material events, M&A, and C-suite changes.",
    defaultActor: "sec-form-d-intel-actor",
  },
  {
    id: "devtools",
    label: "GitHub & DevTools",
    rightsTier: "tier1_open",
    description: "Rising GitHub repositories, star velocity (starsPerDay), latest releases, and deduplicated maintainer/organization lead profiles.",
    defaultActor: "github-repo-intel-actor",
  },
  {
    id: "startups",
    label: "YC Startups",
    rightsTier: "tier3_restricted",
    description: "Y Combinator company directory, batch, stage, hiring status, team size, locations, and founder/product tags.",
    defaultActor: "yc-companies-intel-actor",
  },
  {
    id: "govcon",
    label: "GovCon",
    rightsTier: "tier1_open",
    description: "USASpending federal contract awards, recipient UEI identifiers, NAICS/PSC codes, awarding agencies, and obligation amounts.",
    defaultActor: "usaspending-contracts-intel-actor",
  },
  {
    id: "packages",
    label: "npm, PyPI & WP Plugins",
    rightsTier: "tier1_open",
    description: "npm, PyPI, and WordPress.org plugin adoption metrics, downloads/installs, ratings, and maintainer/author contacts.",
    defaultActor: "package-registry-intel-actor",
  },
  {
    id: "regulatory",
    label: "Regulatory & Recalls",
    rightsTier: "tier1_open",
    description: "Federal Register rules, notices, and comment deadlines plus openFDA drug, device, and food recall enforcement actions.",
    defaultActor: "federal-register-intel-actor",
  },
  {
    id: "clinical",
    label: "Clinical Trials",
    rightsTier: "tier1_open",
    description: "ClinicalTrials.gov recruiting Phase 1-3 trials, sponsor and CRO central contacts, conditions, enrollment targets, and locations.",
    defaultActor: "clinicaltrials-intel-actor",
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
  "shopify-store-intel-actor",
  "ats-jobs-intel-actor",
  "app-store-intel-actor",
  "workday-smartrecruiters-ats-actor",
  "google-play-intel-actor",
  "woocommerce-store-intel-actor",
  "bluesky-social-intel-actor",
  "hacker-news-intel-actor",
  "apple-podcasts-intel-actor",
  "steam-games-intel-actor",
  "sec-form-d-intel-actor",
  "github-repo-intel-actor",
  "yc-companies-intel-actor",
  "usaspending-contracts-intel-actor",
  "package-registry-intel-actor",
]);

export const PENDING_ACTOR_SLUGS = Object.freeze([
  "sec-8k-filings-intel-actor",
  "wp-plugins-intel-actor",
  "federal-register-intel-actor",
  "openfda-recalls-intel-actor",
  "clinicaltrials-intel-actor",
]);

export const ALLOWED_ACTOR_SLUGS = Object.freeze([
  ...LIVE_ACTOR_SLUGS,
  ...PENDING_ACTOR_SLUGS,
]);

export const ACTOR_METADATA = Object.freeze({
  "shopify-store-intel-actor": {
    slug: "shopify-store-intel-actor",
    name: "Shopify Store Leads & Tech Stack",
    suite: "ecommerce",
    suites: ["ecommerce"],
    rightsTier: "tier3_restricted",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/shopify-store-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$5.00/1K stores · $2.00/1K deep scan · $0.005 start",
  },
  "ats-jobs-intel-actor": {
    slug: "ats-jobs-intel-actor",
    name: "Greenhouse, Lever & Ashby ATS Jobs",
    suite: "hiring",
    suites: ["hiring"],
    rightsTier: "tier3_restricted",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/ats-jobs-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$1.00/1K jobs · $0.005 start",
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
  "workday-smartrecruiters-ats-actor": {
    slug: "workday-smartrecruiters-ats-actor",
    name: "Workday & SmartRecruiters Enterprise ATS",
    suite: "hiring",
    suites: ["hiring"],
    rightsTier: "tier3_restricted",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/workday-smartrecruiters-ats-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$1.50/1K jobs · $0.005 start",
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
  "woocommerce-store-intel-actor": {
    slug: "woocommerce-store-intel-actor",
    name: "WooCommerce & WordPress Store Intel",
    suite: "ecommerce",
    suites: ["ecommerce"],
    rightsTier: "tier3_restricted",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/woocommerce-store-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$5.00/1K stores · $2.00/1K deep scan · $0.005 start",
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
  "hacker-news-intel-actor": {
    slug: "hacker-news-intel-actor",
    name: "Hacker News & Who's Hiring Intel",
    suite: "hiring",
    suites: ["hiring", "social"],
    rightsTier: "tier1_open",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/hacker-news-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$0.50/1K stories/comments/Who's Hiring leads · $0.005 start",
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
  "steam-games-intel-actor": {
    slug: "steam-games-intel-actor",
    name: "Steam Games, Deals & Live Players",
    suite: "gaming",
    suites: ["gaming"],
    rightsTier: "tier3_restricted",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/steam-games-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$1.00/1K games + live player counts · $0.005 start",
  },
  "sec-form-d-intel-actor": {
    slug: "sec-form-d-intel-actor",
    name: "SEC Form D Startup Funding & Private Raises",
    suite: "funding",
    suites: ["funding"],
    rightsTier: "tier1_open",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/sec-form-d-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$5.00/1K filings · $0.005 start",
  },
  "sec-8k-filings-intel-actor": {
    slug: "sec-8k-filings-intel-actor",
    name: "SEC Form 8-K Material Events, M&A & C-Suite Intel",
    suite: "funding",
    suites: ["funding"],
    rightsTier: "tier1_open",
    status: "pending",
    storeUrl: null,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$5.00/1K filings · $0.005 start",
  },
  "github-repo-intel-actor": {
    slug: "github-repo-intel-actor",
    name: "GitHub Trending, Repos & Maintainer Leads",
    suite: "devtools",
    suites: ["devtools"],
    rightsTier: "tier1_open",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/github-repo-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$2.00/1K repos · $1.00/1K maintainers · $0.005 start",
  },
  "yc-companies-intel-actor": {
    slug: "yc-companies-intel-actor",
    name: "Y Combinator Startups & Hiring Directory Intel",
    suite: "startups",
    suites: ["startups"],
    rightsTier: "tier3_restricted",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/yc-companies-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$2.00/1K companies · $0.005 start",
  },
  "usaspending-contracts-intel-actor": {
    slug: "usaspending-contracts-intel-actor",
    name: "US Federal Contracts & GovCon Awards Intel",
    suite: "govcon",
    suites: ["govcon"],
    rightsTier: "tier1_open",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/usaspending-contracts-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$5.00/1K awards · $0.005 start",
  },
  "package-registry-intel-actor": {
    slug: "package-registry-intel-actor",
    name: "npm & PyPI Package Adoption & Maintainer Intel",
    suite: "packages",
    suites: ["packages"],
    rightsTier: "tier1_open",
    status: "live",
    storeUrl: `https://apify.com/${APIFY_PUBLISHER}/package-registry-intel-actor?${APIFY_AFFILIATE_PARAM}`,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$2.00/1K packages · $0.005 start",
  },
  "wp-plugins-intel-actor": {
    slug: "wp-plugins-intel-actor",
    name: "WordPress.org Plugins Adoption, Ratings & Author Intel",
    suite: "packages",
    suites: ["packages"],
    rightsTier: "tier1_open",
    status: "pending",
    storeUrl: null,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$2.00/1K plugins · $0.005 start",
  },
  "federal-register-intel-actor": {
    slug: "federal-register-intel-actor",
    name: "US Federal Register Rules, Notices & Regulatory Intel",
    suite: "regulatory",
    suites: ["regulatory"],
    rightsTier: "tier1_open",
    status: "pending",
    storeUrl: null,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$5.00/1K documents · $0.005 start",
  },
  "openfda-recalls-intel-actor": {
    slug: "openfda-recalls-intel-actor",
    name: "FDA Drug, Device & Food Recalls & Enforcement Intel",
    suite: "regulatory",
    suites: ["regulatory"],
    rightsTier: "tier1_open",
    status: "pending",
    storeUrl: null,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$5.00/1K recalls · $0.005 start",
  },
  "clinicaltrials-intel-actor": {
    slug: "clinicaltrials-intel-actor",
    name: "ClinicalTrials.gov Recruiting Trials & Sponsor Leads Intel",
    suite: "clinical",
    suites: ["clinical"],
    rightsTier: "tier1_open",
    status: "pending",
    storeUrl: null,
    templatesUrl: N8N_TEMPLATES_URL,
    pricingSummary: "$5.00/1K studies · $0.005 start",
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
    description: "Current Cloudflare KV freshness, timestamps, and record counts across all 13 suites.",
    mimeType: "application/json",
    hubPath: "/api/v1/drops",
  },
]);

const SUITE_LIST_TEXT = ALLOWED_SUITES.join(", ");

export const TOOL_DEFINITIONS = Object.freeze([
  {
    name: "list_signal_actors",
    description:
      "List all 20 zero-login potent_armadillo_rf6 Apify Pay-Per-Event Actors from Signal Feeds Hub (15 live on Apify Store, 5 pending Store listing) with PPE pricing, rightsTier metadata, and links. Free, zero-config.",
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
      "Inspect live Cloudflare KV freshness, timestamps, record counts, and source Actors across all 13 Signal Feeds suites. Free, zero-config.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "get_suite_sample",
    description:
      "Fetch live Cloudflare KV preview records (up to 5 items) for any of the 13 Signal Feeds suites in JSON or CSV format without an API key. Free, zero-config.",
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
      "Run one of the 20 allow-listed potent_armadillo_rf6 zero-login Apify Pay-Per-Event Actors synchronously and return up to 100 clean dataset items. Requires APIFY_API_TOKEN.",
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

export function normalizeCatalogPayload(rawCatalog, options = {}) {
  const tier1Only = Boolean(options.tier1Only);
  const suiteFilter = options.suite ?? rawCatalog?.filters?.suite ?? null;
  const statusFilter = options.status ?? rawCatalog?.filters?.status ?? null;

  const rawActors = Array.isArray(rawCatalog?.actors) ? rawCatalog.actors : [];
  const normalizedActors = rawActors.map((actor) => {
    const slug = actor.id ?? actor.slug ?? "";
    const meta = ACTOR_METADATA[slug];
    const status = actor.status ?? meta?.status ?? "pending";
    const storeUrl =
      status === "live"
        ? (actor.storeUrl ?? meta?.storeUrl ?? `https://apify.com/${APIFY_PUBLISHER}/${slug}?${APIFY_AFFILIATE_PARAM}`)
        : null;

    return {
      slug,
      name: actor.name ?? meta?.name ?? slug,
      suite: actor.suite ?? meta?.suite ?? null,
      suites: Array.isArray(actor.suites) ? actor.suites : (meta?.suites ?? []),
      rightsTier: actor.rightsTier ?? meta?.rightsTier ?? null,
      status,
      statusBadge: actor.statusBadge ?? (status === "live" ? "Live on Apify Store" : "Pending Store Listing"),
      apifySlug: actor.apifySlug ?? `${APIFY_PUBLISHER}/${slug}`,
      apifyRunSlug: actor.apifyRunSlug ?? `${APIFY_PUBLISHER}~${slug}`,
      storeUrl,
      templatesUrl: actor.templatesUrl ?? meta?.templatesUrl ?? N8N_TEMPLATES_URL,
      pricingSummary: actor.pricingSummary ?? meta?.pricingSummary ?? null,
      pricingEvents: Array.isArray(actor.pricingEvents) ? actor.pricingEvents : [],
      summary: actor.summary ?? null,
      highlights: Array.isArray(actor.highlights) ? actor.highlights : [],
    };
  });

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
    return {
      ...suiteObj,
      id,
      rightsTier: suiteObj?.rightsTier ?? meta?.rightsTier ?? null,
    };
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
    : (rawCatalog?.summary ?? {
        actorsTotal: actors.length,
        actorsPublic: actors.filter((a) => a.status === "live").length,
        actorsPending: actors.filter((a) => a.status === "pending").length,
      });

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

        if (typeof actorSlug !== "string" || !ALLOWED_ACTOR_SLUGS.includes(actorSlug)) {
          return textResult(
            `Disallowed or unknown 'actorSlug'. Only the 20 potent_armadillo_rf6 Actors are permitted: ${ALLOWED_ACTOR_SLUGS.join(", ")}.`,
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
