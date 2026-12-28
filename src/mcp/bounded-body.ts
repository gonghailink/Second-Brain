// Brain154: the MCP request probe and the two response rewrites read
// bodies with clone().json() / .text() unbounded — an authenticated
// client's multi-MB POST was cloned whole into isolate memory just to
// check method === "tools/list", and a large tool result was buffered
// whole twice (daily-limit rewrite, then sanitize) before the client
// saw a byte. Materialize the original body only up to a cap instead:
// within cap the caller rewrites from the text; past cap the read
// prefix is spliced back onto the unread remainder and the body
// passes through byte-intact, never whole-buffered. (Reading a clone
// branch while the original sits unread stalls on tee backpressure —
// verified locally — so no clone reads here.)
export interface BoundedBody {
  /** Decoded text when the whole body fit the cap and is valid UTF-8. */
  text: string | null;
  /** Byte-intact body stream when text is null (oversize/invalid). */
  passthrough: ReadableStream<Uint8Array> | null;
}

export async function readBoundedBody(
  body: ReadableStream<Uint8Array> | null,
  maxBytes: number,
): Promise<BoundedBody> {
  if (!body) return { text: "", passthrough: null };
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
    if (total > maxBytes) {
      const prefix = concat(chunks, total);
      const passthrough = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(prefix);
        },
        async pull(controller) {
          const next = await reader.read();
          if (next.done) controller.close();
          else controller.enqueue(next.value);
        },
        cancel: () => reader.cancel().catch(() => undefined),
      });
      return { text: null, passthrough };
    }
  }
  const bytes = concat(chunks, total);
  try {
    return { text: new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes), passthrough: null };
  } catch {
    return {
      text: null,
      passthrough: new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(bytes);
          controller.close();
        },
      }),
    };
  }
}

function concat(chunks: Uint8Array[], total: number): Uint8Array {
  const buf = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    buf.set(c, off);
    off += c.byteLength;
  }
  return buf;
}

/** Rebuild a response carrying a passthrough body, same status/headers. */
export function passthroughResponse(response: Response, body: ReadableStream<Uint8Array>): Response {
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}
