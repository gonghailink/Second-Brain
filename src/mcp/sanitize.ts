// Newer @modelcontextprotocol/sdk releases attach an `execution` (task-support)
// field to each tool definition in tools/list responses. Strict MCP clients —
// OpenAI Codex at the time of writing — reject the entire tool list when they
// see the unknown field, which breaks the connection outright. Strip it so any
// client can connect; the server doesn't use MCP task execution, so nothing is
// lost. Remove this shim if we ever adopt task execution or once strict clients
// tolerate unknown fields.
//
// Bug discovered, and fix originally authored, in the
// guoyingwei6/second-brain-cloudflare fork (commit a3fa15f).

import { readBoundedBody, passthroughResponse } from "./bounded-body";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Brain232: the byte caps bound size, not nesting -- a planted body could
// nest brackets thousands deep inside the budget and hand JSON.parse (and
// the recursive schema walk after it) a depth bomb, though a producer
// tools/list payload nests only as deep as its tool schemas. Scan bracket
// depth before parsing (brackets inside strings/escapes do not count);
// over-cap bodies pass through byte-intact, never parsed or rewritten.
const MAX_MCP_SANITIZE_JSON_DEPTH = 64;

function jsonTooDeep(text: string): boolean {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (const ch of text) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") {
      depth += 1;
      if (depth > MAX_MCP_SANITIZE_JSON_DEPTH) return true;
    } else if (ch === "}" || ch === "]") {
      if (depth > 0) depth -= 1;
    }
  }
  return false;
}

export async function probeToolsListRequest(
  request: Request,
): Promise<{ isToolsList: boolean; request: Request }> {
  if (request.method !== "POST") return { isToolsList: false, request };
  // Brain154: bounded materialize — a producer tools/list request is a
  // few hundred bytes; anything past 64KiB is not one, and buffering it
  // whole just to learn that is the leak. Oversize/invalid splices the
  // prefix back onto the remainder for the SDK, byte-intact.
  const { text, passthrough } = await readBoundedBody(request.body, 64 * 1024);
  if (text === null) {
    return {
      isToolsList: false,
      request: new Request(request, { body: passthrough, duplex: "half" } as RequestInit),
    };
  }
  let isToolsList = false;
  try {
    if (jsonTooDeep(text)) throw new Error("too deep");
    const payload: unknown = JSON.parse(text);
    isToolsList = isRecord(payload) && payload.method === "tools/list";
  } catch { /* not JSON: not a tools/list request */ }
  return { isToolsList, request: new Request(request, { body: text }) };
}

// zod 4.6 writes an optional-nullable field as `type: ["string", "null"]`, where
// zod 4.4 wrote `anyOf: [{ type: "string" }, { type: "null" }]`. The two mean the
// same thing in JSON Schema, but some MCP clients translate tool schemas into a
// stricter format of their own (OpenAPI-style `type` must be a single string), and
// a client that rejects one tool's schema can drop the whole tool list. Rewrite the
// array form back to the anyOf form these clients have always been sent, in the
// same key position, so the security upgrade to zod 4.6 leaves tools/list
// byte-for-byte unchanged. Only a two-member [type, "null"] array is rewritten.
export function normalizeNullableTypes(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(normalizeNullableTypes);
  if (!isRecord(schema)) return schema;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema)) {
    if (
      key === "type" &&
      Array.isArray(value) &&
      value.length === 2 &&
      value.includes("null") &&
      value.every((t) => typeof t === "string") &&
      !("anyOf" in schema)
    ) {
      const other = value.find((t) => t !== "null");
      out.anyOf = [{ type: other }, { type: "null" }];
      continue;
    }
    // `properties` maps names to schemas; every other value is a schema or a list
    // of them, or a plain value that the walk leaves unchanged.
    out[key] = normalizeNullableTypes(value);
  }
  return out;
}

export function removeToolExecutionMetadata(payload: unknown): unknown {
  if (!isRecord(payload) || !isRecord(payload.result) || !Array.isArray(payload.result.tools)) {
    return payload;
  }

  const tools = payload.result.tools.map(tool => {
    if (!isRecord(tool)) return tool;
    const { execution: _execution, ...toolWithoutExecution } = tool;
    if ("inputSchema" in toolWithoutExecution) {
      toolWithoutExecution.inputSchema = normalizeNullableTypes(toolWithoutExecution.inputSchema);
    }
    return toolWithoutExecution;
  });

  return {
    ...payload,
    result: {
      ...payload.result,
      tools,
    },
  };
}

export async function sanitizeToolsListResponse(response: Response): Promise<Response> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json") && !contentType.includes("text/event-stream")) {
    return response;
  }

  const headers = new Headers(response.headers);
  headers.delete("content-length");

  // Brain154: bounded materialize; oversize/invalid splices back
  // byte-intact instead of buffering whole (and a parse failure no
  // longer returns an already-consumed body).
  const { text: raw, passthrough } = await readBoundedBody(response.body, 8 * 1024 * 1024);
  if (raw === null) return passthroughResponse(response, passthrough!);

  if (contentType.includes("text/event-stream")) {
    const body = raw;
    const sanitized = body.split("\n").map(line => {
      if (!line.startsWith("data: ")) return line;
      if (jsonTooDeep(line.slice(6))) return line;
      try {
        return `data: ${JSON.stringify(removeToolExecutionMetadata(JSON.parse(line.slice(6))))}`;
      } catch {
        return line;
      }
    }).join("\n");

    return new Response(sanitized, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  try {
    if (jsonTooDeep(raw)) throw new Error("too deep");
    const payload: unknown = JSON.parse(raw);
    return new Response(JSON.stringify(removeToolExecutionMetadata(payload)), {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch {
    return new Response(raw, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  }
}
