export const DEFAULT_HUB_URL = "https://signal-feeds-hub.randy-232.workers.dev";
export const DEFAULT_APIFY_API_URL = "https://api.apify.com";
export const DEFAULT_TIMEOUT_MS = 30_000;
export const DEFAULT_MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
export const USER_AGENT = "signal-feeds-mcp/1.3.0";

/**
 * Determine whether TIER1_ONLY_MODE is enabled in an environment object.
 * Defaults to false for self-serve local Apify CLI users unless explicitly set to "true".
 * @param {Record<string, string | undefined>} [env]
 * @returns {boolean}
 */
export function isTier1OnlyMode(env = {}) {
  return String(env?.TIER1_ONLY_MODE ?? "false").trim().toLowerCase() === "true";
}

/**
 * Error thrown by the Signal Feeds HTTP client with secrets redacted.
 */
export class SignalFeedsHttpError extends Error {
  /**
   * @param {string} message
   * @param {{ status?: number, code?: string, errorCode?: string | null, cause?: unknown }} [options]
   */
  constructor(message, options = {}) {
    super(message, options.cause ? { cause: options.cause } : undefined);
    this.name = "SignalFeedsHttpError";
    this.status = options.status ?? null;
    this.code = options.code ?? "HTTP_ERROR";
    this.errorCode = options.errorCode ?? null;
  }
}

/**
 * Redact known secret values and auth header patterns from a message string.
 * @param {unknown} input
 * @param {string[]} [secrets]
 * @returns {string}
 */
export function redactSecrets(input, secrets = []) {
  let output = input instanceof Error ? input.message : String(input ?? "");
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length > 0) {
      output = output.split(secret).join("[REDACTED]");
    }
  }
  output = output.replace(/\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]");
  output = output.replace(/(X-API-Key\s*[:=]\s*)[^\s,;]+/gi, "$1[REDACTED]");
  return output;
}

/**
 * Validate and normalize an HTTP/HTTPS base URL.
 * @param {string} rawUrl
 * @param {string} label
 * @returns {string}
 */
export function validateHttpUrl(rawUrl, label = "URL") {
  let parsed;
  try {
    parsed = new URL(String(rawUrl).trim());
  } catch {
    throw new Error(`${label} must be a valid http:// or https:// URL.`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`${label} must use http:// or https://.`);
  }
  return parsed.toString().replace(/\/+$/, "");
}

/**
 * Normalize an optional token/key from environment or options.
 * @param {unknown} value
 * @returns {string | null}
 */
function normalizeSecret(value) {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Read a Fetch Response body safely while enforcing a strict byte limit.
 * @param {Response} response
 * @param {number} maxBytes
 * @returns {Promise<string>}
 */
async function readResponseTextCapped(response, maxBytes) {
  const contentLengthHeader = response.headers?.get?.("content-length");
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > maxBytes) {
      await response.body?.cancel?.().catch(() => {});
      throw new SignalFeedsHttpError(
        `Upstream response exceeded maximum allowed size (${maxBytes} bytes).`,
        { status: response.status, code: "RESPONSE_TOO_LARGE" }
      );
    }
  }

  if (response.body && typeof response.body.getReader === "function") {
    const reader = response.body.getReader();
    const chunks = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            await reader.cancel("Response exceeded size cap").catch(() => {});
            throw new SignalFeedsHttpError(
              `Upstream response exceeded maximum allowed size (${maxBytes} bytes).`,
              { status: response.status, code: "RESPONSE_TOO_LARGE" }
            );
          }
          chunks.push(Buffer.from(value));
        }
      }
    } finally {
      reader.releaseLock?.();
    }
    return Buffer.concat(chunks, totalBytes).toString("utf8");
  }

  const text = await response.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    throw new SignalFeedsHttpError(
      `Upstream response exceeded maximum allowed size (${maxBytes} bytes).`,
      { status: response.status, code: "RESPONSE_TOO_LARGE" }
    );
  }
  return text;
}

/**
 * Create a bounded HTTP client for Signal Feeds Hub and Apify APIs.
 * @param {{
 *   hubUrl?: string,
 *   apifyBaseUrl?: string,
 *   apiKey?: string | null,
 *   apifyToken?: string | null,
 *   tier1OnlyMode?: boolean,
 *   timeoutMs?: number,
 *   maxResponseBytes?: number,
 *   fetchImpl?: typeof fetch,
 *   env?: Record<string, string | undefined>
 * }} [options]
 */
export function createSignalFeedsClient(options = {}) {
  const env = options.env ?? process.env;
  const hubUrl = validateHttpUrl(
    options.hubUrl ?? env.SIGNAL_FEEDS_HUB_URL ?? DEFAULT_HUB_URL,
    "SIGNAL_FEEDS_HUB_URL"
  );
  const apifyBaseUrl = validateHttpUrl(
    options.apifyBaseUrl ?? env.APIFY_API_BASE_URL ?? DEFAULT_APIFY_API_URL,
    "APIFY_API_BASE_URL"
  );
  const apiKey = normalizeSecret(options.apiKey ?? env.SIGNAL_FEEDS_API_KEY);
  const apifyToken = normalizeSecret(options.apifyToken ?? env.APIFY_API_TOKEN);
  const tier1OnlyMode =
    typeof options.tier1OnlyMode === "boolean"
      ? options.tier1OnlyMode
      : isTier1OnlyMode(env);
  const timeoutMs = Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
    ? options.timeoutMs
    : DEFAULT_TIMEOUT_MS;
  const maxResponseBytes =
    Number.isFinite(options.maxResponseBytes) && options.maxResponseBytes > 0
      ? options.maxResponseBytes
      : DEFAULT_MAX_RESPONSE_BYTES;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;

  if (typeof fetchImpl !== "function") {
    throw new Error("Global fetch is not available; Node.js >= 18 is required.");
  }

  const knownSecrets = [apiKey, apifyToken].filter(Boolean);

  /**
   * Perform a bounded, secret-safe HTTP request.
   * @param {string} targetUrl
   * @param {{ method?: string, headers?: Record<string, string>, body?: string }} [init]
   */
  async function performRequest(targetUrl, init = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort(new Error(`Request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    timer.unref?.();

    try {
      const response = await fetchImpl(targetUrl, {
        method: init.method ?? "GET",
        headers: {
          "User-Agent": USER_AGENT,
          ...(init.headers ?? {}),
        },
        body: init.body,
        signal: controller.signal,
      });

      const text = await readResponseTextCapped(response, maxResponseBytes);
      const contentType = response.headers?.get?.("content-type") ?? "";
      let data = null;
      if (contentType.toLowerCase().includes("json") || text.trimStart().startsWith("{") || text.trimStart().startsWith("[")) {
        try {
          data = text.length > 0 ? JSON.parse(text) : null;
        } catch {
          data = null;
        }
      }

      if (!response.ok) {
        const upstreamErrorCode =
          data && typeof data === "object" && typeof data.error === "string"
            ? data.error
            : null;
        const detail =
          data && typeof data === "object" && typeof data.message === "string"
            ? data.message
            : data && typeof data === "object" && typeof data.error?.message === "string"
              ? data.error.message
              : text.slice(0, 300);
        const safeDetail = redactSecrets(detail, knownSecrets).trim();
        throw new SignalFeedsHttpError(
          `HTTP ${response.status} from ${new URL(targetUrl).origin}${new URL(targetUrl).pathname}${safeDetail ? `: ${safeDetail}` : ""}`,
          {
            status: response.status,
            code: upstreamErrorCode === "rights_tier_restricted" ? "RIGHTS_TIER_RESTRICTED" : "UPSTREAM_HTTP_ERROR",
            errorCode: upstreamErrorCode,
          }
        );
      }

      return {
        status: response.status,
        contentType,
        text,
        data,
      };
    } catch (err) {
      if (err instanceof SignalFeedsHttpError) {
        throw err;
      }
      if (err?.name === "AbortError" || controller.signal.aborted) {
        throw new SignalFeedsHttpError(
          `Upstream request timed out after ${timeoutMs}ms.`,
          { code: "TIMEOUT" }
        );
      }
      const safeMessage = redactSecrets(err, knownSecrets);
      throw new SignalFeedsHttpError(`Upstream request failed: ${safeMessage}`, {
        code: "NETWORK_ERROR",
      });
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Request an endpoint on the Signal Feeds Hub.
   * @param {string} pathname
   * @param {{ query?: Record<string, string | null | undefined>, auth?: boolean, accept?: string }} [opts]
   */
  async function requestHub(pathname, opts = {}) {
    const cleanPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
    const url = new URL(`${hubUrl}${cleanPath}`);
    if (opts.query) {
      for (const [key, value] of Object.entries(opts.query)) {
        if (value !== undefined && value !== null && value !== "") {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const headers = {
      Accept: opts.accept ?? "application/json, text/markdown;q=0.9, text/plain;q=0.8",
    };

    if (opts.auth) {
      if (!apiKey) {
        throw new SignalFeedsHttpError("SIGNAL_FEEDS_API_KEY is not configured.", {
          code: "MISSING_API_KEY",
        });
      }
      headers["X-API-Key"] = apiKey;
    }

    return performRequest(url.toString(), { method: "GET", headers });
  }

  return {
    hubUrl,
    apifyBaseUrl,
    timeoutMs,
    maxResponseBytes,
    hasApiKey() {
      return apiKey !== null;
    },
    hasApifyToken() {
      return apifyToken !== null;
    },
    isTier1OnlyMode() {
      return tier1OnlyMode;
    },
    async getCatalog({ suite = null, status = null } = {}) {
      const res = await requestHub("/api/v1/catalog", {
        query: { suite, status },
        accept: "application/json",
      });
      return res.data;
    },
    async getDrops() {
      const res = await requestHub("/api/v1/drops", {
        accept: "application/json",
      });
      return res.data;
    },
    async getSample(suite, format = "json") {
      const res = await requestHub(`/api/v1/samples/${encodeURIComponent(suite)}`, {
        query: { format },
        accept: format === "csv" ? "text/csv" : "application/json",
      });
      return format === "csv" ? res.text : (res.data ?? res.text);
    },
    async downloadSuite(suite, format = "json") {
      const res = await requestHub(`/api/v1/downloads/${encodeURIComponent(suite)}`, {
        query: { format },
        auth: true,
        accept: format === "csv" ? "text/csv" : "application/json",
      });
      return format === "csv" ? res.text : (res.data ?? res.text);
    },
    async fetchHubResource(pathname) {
      return requestHub(pathname);
    },
    async runApifyActor(actorRunSlug, { input = {}, limit = 20 } = {}) {
      if (!apifyToken) {
        throw new SignalFeedsHttpError("APIFY_API_TOKEN is not configured.", {
          code: "MISSING_APIFY_TOKEN",
        });
      }
      const url = new URL(`${apifyBaseUrl}/v2/acts/${actorRunSlug}/run-sync-get-dataset-items`);
      url.searchParams.set("clean", "true");
      url.searchParams.set("limit", String(limit));

      const res = await performRequest(url.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${apifyToken}`,
        },
        body: JSON.stringify(input),
      });
      return res.data ?? res.text;
    },
  };
}
