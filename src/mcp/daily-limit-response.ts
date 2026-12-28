import { classifyD1DailyLimitError, dailyLimitMcpMessage } from "../lib/daily-limit";
import { readBoundedBody, passthroughResponse } from "./bounded-body";

/**
 * R3 (budget audit, MAJOR): a D1 daily-cap error thrown inside a tool handler is already caught by
 * the MCP SDK itself (server/mcp.js's tools/call dispatch) and turned into an ordinary-looking
 * `CallToolResult` whose text is the raw D1 error — never an exception this file could catch with
 * try/catch. Rewriting that text here is the "catch" for this surface: mirrors
 * sanitizeToolsListResponse's own JSON/SSE handling, and returns the SAME response object,
 * untouched, whenever nothing matches, so a caller that compares identity (or just never needed a
 * rewrite) sees no difference.
 */
// Brain233: the 8MiB materialize cap bounded bytes, not nesting — a
// planted tool result could nest brackets millions deep inside the
// budget and hand both JSON.parse faces (JSON body and SSE data line)
// a depth bomb on every response, though the producer shape is a
// shallow JSON-RPC envelope (depth ~5). Pre-scan bracket depth
// (brackets inside strings/escapes do not count); over-deep payloads
// pass through byte-intact, same as an unmatched payload.
const DAILY_LIMIT_JSON_MAX_DEPTH = 32;
function dailyLimitJsonTooDeep(text: string): boolean {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") {
      depth++;
      if (depth > DAILY_LIMIT_JSON_MAX_DEPTH) return true;
    } else if (ch === "}" || ch === "]") {
      if (depth > 0) depth--;
    }
  }
  return false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function rewriteToolErrorPayload(payload: unknown): { payload: unknown; changed: boolean } {
  if (!isRecord(payload) || !isRecord(payload.result) || payload.result.isError !== true) {
    return { payload, changed: false };
  }
  const content = payload.result.content;
  if (!Array.isArray(content) || !content.length) return { payload, changed: false };
  const first = content[0];
  if (!isRecord(first) || typeof first.text !== "string") return { payload, changed: false };

  const kind = classifyD1DailyLimitError(new Error(first.text));
  if (!kind) return { payload, changed: false };

  const rewritten = {
    ...payload,
    result: {
      ...payload.result,
      content: [{ ...first, text: dailyLimitMcpMessage(kind) }, ...content.slice(1)],
    },
  };
  return { payload: rewritten, changed: true };
}

export async function rewriteDailyLimitToolErrors(response: Response): Promise<Response> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json") && !contentType.includes("text/event-stream")) {
    return response;
  }

  // Brain154: bounded materialize — a daily-limit error result is
  // small; an oversize tool result splices back byte-intact instead
  // of being buffered whole to learn nothing matches.
  const { text: raw, passthrough } = await readBoundedBody(response.body, 8 * 1024 * 1024);
  if (raw === null) return passthroughResponse(response, passthrough!);
  const intact = () => new Response(raw, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });

  if (contentType.includes("text/event-stream")) {
    const body = raw;
    let changedAny = false;
    const rewritten = body.split("\n").map(line => {
      if (!line.startsWith("data: ")) return line;
      if (dailyLimitJsonTooDeep(line.slice(6))) return line;
      try {
        const { payload, changed } = rewriteToolErrorPayload(JSON.parse(line.slice(6)));
        if (!changed) return line;
        changedAny = true;
        return `data: ${JSON.stringify(payload)}`;
      } catch {
        return line;
      }
    }).join("\n");
    if (!changedAny) return intact();
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    return new Response(rewritten, { status: response.status, statusText: response.statusText, headers });
  }

  if (dailyLimitJsonTooDeep(raw)) return intact();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return intact();
  }
  const { payload, changed } = rewriteToolErrorPayload(parsed);
  if (!changed) return intact();
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return new Response(JSON.stringify(payload), { status: response.status, statusText: response.statusText, headers });
}
