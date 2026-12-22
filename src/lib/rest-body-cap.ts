/**
 * REST write-body cap (registry: docs/firewall-registry/README.md).
 *
 * Every password face carries a brake and a body cap, but the REST write
 * routes behind requireIdentity (capture/append/update/chat/admin/…)
 * read `request.json()` unbounded: a member token — or a guessing flood
 * that never authenticates — could stream an arbitrarily large body into
 * isolate memory before any field-level limit (entry content ≤128KB,
 * src/lib/content-size.ts) ever runs, and each attempt first burns a D1
 * identity read. This cap sits in the default handler ahead of routing,
 * measured on the actual byte stream (content-length alone is bypassed
 * by chunked/headerless bodies), and rebuilds the request byte-faithfully
 * so handlers see exactly what was sent.
 *
 * 2MiB is a memory bound, not a tight fit: the largest legitimate write
 * is /chat carrying five full-length memories (topK=5 × ≤128KB content)
 * plus JSON escaping. Exempt: POST /import resends the whole export file
 * per page under its own paging contract; /cockpit/* and /oauth/* carry
 * tighter per-face caps already. /mcp never reaches the default handler.
 */
import { readBodyCappedBytes } from "./membership-firewall";

export const REST_WRITE_MAX_BODY_BYTES = 2_097_152;

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function isExempt(pathname: string): boolean {
  return (
    pathname === "/import" ||
    pathname === "/cockpit" ||
    pathname.startsWith("/cockpit/") ||
    pathname.startsWith("/oauth/")
  );
}

/**
 * Returns the request to route (the original for reads/exempt faces, a
 * byte-faithful rebuild for capped writes), or null when the body
 * exceeds the cap — the caller refuses 413 before any D1 work.
 */
export async function capRestWriteBody(
  request: Request,
  pathname: string,
): Promise<Request | null> {
  if (READ_METHODS.has(request.method) || isExempt(pathname)) return request;
  const raw = await readBodyCappedBytes(request, REST_WRITE_MAX_BODY_BYTES);
  if (raw === null) return null;
  return new Request(request.url, {
    method: request.method,
    headers: request.headers,
    body: raw.byteLength > 0 ? raw : undefined,
  });
}

/** Private, no-store denial — never cached, never the shared CORS wildcard. */
export function restBodyDenyResponse(): Response {
  return new Response(JSON.stringify({ ok: false, error: "body_too_large" }), {
    status: 413,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "private, no-store",
    },
  });
}
