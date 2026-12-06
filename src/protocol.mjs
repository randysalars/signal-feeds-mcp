import { createSignalFeedsClient, redactSecrets } from "./client.mjs";
import {
  RESOURCES,
  TOOL_DEFINITIONS,
  executeTool,
  readResourceByUri,
} from "./tools.mjs";

export const SERVER_NAME = "signal-feeds-mcp";
export const DEFAULT_SERVER_VERSION = "1.1.0";
export const SUPPORTED_PROTOCOL_VERSIONS = Object.freeze([
  "2025-03-26",
  "2024-11-05",
]);
export const MAX_FRAME_BYTES = 10 * 1024 * 1024;

export const JSON_RPC_ERRORS = Object.freeze({
  PARSE_ERROR: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603,
  RESOURCE_NOT_FOUND: -32002,
});

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isValidId(id) {
  return typeof id === "string" || (typeof id === "number" && Number.isFinite(id)) || id === null;
}

export function makeJsonRpcSuccess(id, result) {
  return {
    jsonrpc: "2.0",
    id,
    result,
  };
}

export function makeJsonRpcError(id, code, message, data) {
  const error = { code, message };
  if (data !== undefined) {
    error.data = data;
  }
  return {
    jsonrpc: "2.0",
    id,
    error,
  };
}

/**
 * Format an outgoing JSON-RPC message using either newline-delimited JSON or Content-Length framing.
 * @param {object} payload
 * @param {"ndjson" | "content-length"} framing
 * @returns {Buffer}
 */
export function encodeStdioFrame(payload, framing = "ndjson") {
  const json = JSON.stringify(payload);
  if (framing === "content-length") {
    const body = Buffer.from(json, "utf8");
    const header = Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, "ascii");
    return Buffer.concat([header, body]);
  }
  return Buffer.from(`${json}\n`, "utf8");
}

/**
 * Incremental parser supporting both newline-delimited JSON and Content-Length framed stdio messages.
 * @param {(frame: { payload: string, framing: "ndjson" | "content-length" }) => void} onFrame
 * @param {(err: Error, framing: "ndjson" | "content-length") => void} onParseFramingError
 */
export function createStdioFrameParser(onFrame, onParseFramingError) {
  let buffer = Buffer.alloc(0);
  let lastFraming = "ndjson";

  function skipLeadingEmptyLines() {
    while (buffer.length > 0) {
      const byte = buffer[0];
      if (byte === 0x0a || byte === 0x0d || byte === 0x20 || byte === 0x09) {
        buffer = buffer.subarray(1);
      } else {
        break;
      }
    }
  }

  function findHeaderEnd(buf) {
    const crlf = buf.indexOf("\r\n\r\n");
    const lf = buf.indexOf("\n\n");
    if (crlf === -1 && lf === -1) {
      return null;
    }
    if (crlf !== -1 && (lf === -1 || crlf < lf)) {
      return { headerEnd: crlf, separatorLen: 4 };
    }
    return { headerEnd: lf, separatorLen: 2 };
  }

  function drain(isEof = false) {
    while (buffer.length > 0) {
      skipLeadingEmptyLines();
      if (buffer.length === 0) {
        return;
      }

      const firstChar = buffer[0];
      const looksLikeJson = firstChar === 0x7b /* { */ || firstChar === 0x5b /* [ */;

      if (!looksLikeJson) {
        const firstLineEnd = buffer.indexOf(0x0a);
        const headerPreview = (firstLineEnd === -1 ? buffer : buffer.subarray(0, firstLineEnd)).toString("ascii");
        const looksLikeHeader = /^[a-z0-9-]+\s*:/i.test(headerPreview);

        if (looksLikeHeader) {
          const headerPos = findHeaderEnd(buffer);
          if (!headerPos) {
            if (buffer.length > 16 * 1024) {
              buffer = Buffer.alloc(0);
              onParseFramingError(new Error("Header section exceeded 16 KiB limit."), "content-length");
            }
            return;
          }

          const headerText = buffer.subarray(0, headerPos.headerEnd).toString("ascii");
          const match = /(?:^|\r?\n)content-length\s*:\s*(\d+)\s*(?:\r?\n|$)/i.exec(headerText);
          if (!match) {
            buffer = buffer.subarray(headerPos.headerEnd + headerPos.separatorLen);
            onParseFramingError(new Error("Missing valid Content-Length header."), "content-length");
            continue;
          }

          const contentLength = Number(match[1]);
          if (!Number.isSafeInteger(contentLength) || contentLength < 0 || contentLength > MAX_FRAME_BYTES) {
            buffer = buffer.subarray(headerPos.headerEnd + headerPos.separatorLen);
            onParseFramingError(new Error("Invalid or oversized Content-Length value."), "content-length");
            continue;
          }

          const bodyStart = headerPos.headerEnd + headerPos.separatorLen;
          if (buffer.length < bodyStart + contentLength) {
            if (isEof) {
              buffer = Buffer.alloc(0);
              onParseFramingError(new Error("Truncated Content-Length frame at EOF."), "content-length");
            }
            return;
          }

          const payload = buffer.subarray(bodyStart, bodyStart + contentLength).toString("utf8");
          buffer = buffer.subarray(bodyStart + contentLength);
          lastFraming = "content-length";
          onFrame({ payload, framing: "content-length" });
          continue;
        }
      }

      const newlineIndex = buffer.indexOf(0x0a);
      if (newlineIndex === -1) {
        if (!isEof) {
          if (buffer.length > MAX_FRAME_BYTES) {
            buffer = Buffer.alloc(0);
            onParseFramingError(new Error("JSON line exceeded maximum frame size."), lastFraming);
          }
          return;
        }
        const payload = buffer.toString("utf8").trim();
        buffer = Buffer.alloc(0);
        if (payload.length > 0) {
          lastFraming = "ndjson";
          onFrame({ payload, framing: "ndjson" });
        }
        return;
      }

      const rawLine = buffer.subarray(0, newlineIndex).toString("utf8").replace(/\r$/, "").trim();
      buffer = buffer.subarray(newlineIndex + 1);
      if (rawLine.length > 0) {
        lastFraming = "ndjson";
        onFrame({ payload: rawLine, framing: "ndjson" });
      }
    }
  }

  return {
    push(chunk) {
      const incoming = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, "utf8");
      if (incoming.length === 0) {
        return;
      }
      buffer = buffer.length === 0 ? incoming : Buffer.concat([buffer, incoming]);
      drain(false);
    },
    end() {
      drain(true);
    },
  };
}

/**
 * Create a JSON-RPC 2.0 MCP message handler bound to a Signal Feeds HTTP client.
 * @param {{
 *   client?: ReturnType<typeof createSignalFeedsClient>,
 *   version?: string,
 * }} [options]
 */
export function createMcpHandler(options = {}) {
  const client = options.client ?? createSignalFeedsClient();
  const version = options.version ?? DEFAULT_SERVER_VERSION;
  const knownToolNames = new Set(TOOL_DEFINITIONS.map((tool) => tool.name));
  const publicResources = RESOURCES.map(({ uri, name, description, mimeType }) => ({
    uri,
    name,
    description,
    mimeType,
  }));

  /**
   * Handle one parsed JSON-RPC message. Returns null for notifications.
   * @param {unknown} message
   * @returns {Promise<object | null>}
   */
  async function handleMessage(message) {
    if (!isPlainObject(message)) {
      return makeJsonRpcError(null, JSON_RPC_ERRORS.INVALID_REQUEST, "Invalid Request: expected JSON object.");
    }

    const hasId = Object.hasOwn(message, "id") && message.id !== undefined;
    const id = hasId ? message.id : null;

    if (hasId && !isValidId(id)) {
      return makeJsonRpcError(null, JSON_RPC_ERRORS.INVALID_REQUEST, "Invalid Request: 'id' must be a string, number, or null.");
    }

    if (message.jsonrpc !== "2.0" || typeof message.method !== "string" || message.method.length === 0) {
      return makeJsonRpcError(
        hasId ? id : null,
        JSON_RPC_ERRORS.INVALID_REQUEST,
        "Invalid Request: 'jsonrpc' must be '2.0' and 'method' must be a non-empty string."
      );
    }

    const { method, params } = message;

    // Notifications do not have an id and must not receive a response.
    if (!hasId) {
      return null;
    }

    if (params !== undefined && !isPlainObject(params)) {
      return makeJsonRpcError(id, JSON_RPC_ERRORS.INVALID_PARAMS, "Invalid params: expected an object.");
    }

    switch (method) {
      case "initialize": {
        const requestedVersion = typeof params?.protocolVersion === "string"
          ? params.protocolVersion
          : null;
        const protocolVersion = requestedVersion && SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion)
          ? requestedVersion
          : "2024-11-05";

        return makeJsonRpcSuccess(id, {
          protocolVersion,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
          },
          serverInfo: {
            name: SERVER_NAME,
            version,
          },
          instructions:
            "Use list_signal_actors, get_weekly_drops_status, and get_suite_sample with zero configuration. Configure SIGNAL_FEEDS_API_KEY for download_full_suite_drop or APIFY_API_TOKEN for run_apify_actor.",
        });
      }

      case "ping": {
        return makeJsonRpcSuccess(id, {});
      }

      case "tools/list": {
        return makeJsonRpcSuccess(id, {
          tools: TOOL_DEFINITIONS,
        });
      }

      case "tools/call": {
        if (!params || typeof params.name !== "string" || params.name.length === 0) {
          return makeJsonRpcError(id, JSON_RPC_ERRORS.INVALID_PARAMS, "Invalid params: 'name' must be a non-empty string.");
        }
        if (params.arguments !== undefined && !isPlainObject(params.arguments)) {
          return makeJsonRpcError(id, JSON_RPC_ERRORS.INVALID_PARAMS, "Invalid params: 'arguments' must be a JSON object.");
        }
        if (!knownToolNames.has(params.name)) {
          return makeJsonRpcError(id, JSON_RPC_ERRORS.INVALID_PARAMS, `Unknown tool: '${params.name}'.`);
        }

        const result = await executeTool(params.name, params.arguments ?? {}, client);
        return makeJsonRpcSuccess(id, result);
      }

      case "resources/list": {
        return makeJsonRpcSuccess(id, {
          resources: publicResources,
        });
      }

      case "resources/read": {
        if (!params || typeof params.uri !== "string" || params.uri.length === 0) {
          return makeJsonRpcError(id, JSON_RPC_ERRORS.INVALID_PARAMS, "Invalid params: 'uri' must be a non-empty string.");
        }
        try {
          const readResult = await readResourceByUri(params.uri, client);
          if (!readResult) {
            return makeJsonRpcError(
              id,
              JSON_RPC_ERRORS.RESOURCE_NOT_FOUND,
              `Resource not found: '${params.uri}'.`
            );
          }
          return makeJsonRpcSuccess(id, readResult);
        } catch (err) {
          return makeJsonRpcError(
            id,
            JSON_RPC_ERRORS.INTERNAL_ERROR,
            `Failed to read resource '${params.uri}': ${redactSecrets(err)}`
          );
        }
      }

      default: {
        return makeJsonRpcError(id, JSON_RPC_ERRORS.METHOD_NOT_FOUND, `Method not found: '${method}'.`);
      }
    }
  }

  /**
   * Parse raw JSON text and dispatch to handleMessage.
   * @param {string} rawPayload
   * @returns {Promise<object | null>}
   */
  async function handleRawPayload(rawPayload) {
    let parsed;
    try {
      parsed = JSON.parse(rawPayload);
    } catch {
      return makeJsonRpcError(null, JSON_RPC_ERRORS.PARSE_ERROR, "Parse error: invalid JSON.");
    }

    if (Array.isArray(parsed)) {
      if (parsed.length === 0) {
        return makeJsonRpcError(null, JSON_RPC_ERRORS.INVALID_REQUEST, "Invalid Request: empty batch.");
      }
      const responses = (await Promise.all(parsed.map((item) => handleMessage(item)))).filter(Boolean);
      return responses.length > 0 ? responses : null;
    }

    return handleMessage(parsed);
  }

  return {
    client,
    handleMessage,
    handleRawPayload,
  };
}

/**
 * Start the MCP stdio transport loop.
 * Never writes anything to stdout except valid JSON-RPC 2.0 frames.
 * @param {{
 *   stdin?: NodeJS.ReadableStream,
 *   stdout?: NodeJS.WritableStream,
 *   stderr?: NodeJS.WritableStream,
 *   client?: ReturnType<typeof createSignalFeedsClient>,
 *   version?: string,
 * }} [options]
 */
export function startStdioServer(options = {}) {
  const stdin = options.stdin ?? process.stdin;
  const stdout = options.stdout ?? process.stdout;
  const stderr = options.stderr ?? process.stderr;
  const handler = createMcpHandler({
    client: options.client,
    version: options.version,
  });

  let inFlight = 0;
  let stdinEnded = false;
  let resolved = false;
  let resolveDone;
  let processingChain = Promise.resolve();
  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });

  function maybeFinish() {
    if (!resolved && stdinEnded && inFlight === 0) {
      resolved = true;
      resolveDone();
    }
  }

  function writeResponse(payload, framing) {
    if (!payload) {
      return;
    }
    stdout.write(encodeStdioFrame(payload, framing));
  }

  const parser = createStdioFrameParser(
    ({ payload, framing }) => {
      inFlight += 1;
      processingChain = processingChain
        .then(() => handler.handleRawPayload(payload))
        .then((response) => {
          if (response !== null) {
            writeResponse(response, framing);
          }
        })
        .catch((err) => {
          stderr.write(`[signal-feeds-mcp] Unhandled error: ${redactSecrets(err)}\n`);
          writeResponse(
            makeJsonRpcError(null, JSON_RPC_ERRORS.INTERNAL_ERROR, "Internal error."),
            framing
          );
        })
        .finally(() => {
          inFlight -= 1;
          maybeFinish();
        });
    },
    (err, framing) => {
      stderr.write(`[signal-feeds-mcp] Framing error: ${err.message}\n`);
      writeResponse(
        makeJsonRpcError(null, JSON_RPC_ERRORS.PARSE_ERROR, err.message),
        framing
      );
    }
  );

  stdin.on("data", (chunk) => {
    parser.push(chunk);
  });

  stdin.on("end", () => {
    parser.end();
    stdinEnded = true;
    maybeFinish();
  });

  stdin.on("error", (err) => {
    stderr.write(`[signal-feeds-mcp] Stdin error: ${redactSecrets(err)}\n`);
    stdinEnded = true;
    maybeFinish();
  });

  stdin.resume?.();

  return {
    done,
    handler,
  };
}
