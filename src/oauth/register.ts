import { readBodyCapped } from "../lib/membership-firewall";
import { OAUTH_REGISTER_MAX_BODY_BYTES } from "../lib/oauth-firewall";

// Cursor (and other MCP clients) may register different OAuth redirect URIs across
// versions. Accept every known callback so authorize does not fail after a client update.
export const CURSOR_MCP_REDIRECT_URIS = [
  "http://localhost:8787/callback",
  "cursor://anysphere.cursor-mcp/oauth/callback",
  "https://www.cursor.com/agents/mcp/oauth/callback",
];

/**
 * Returns the augmented request, the original request when the body is
 * not JSON (the provider then refuses it in its own shape), or null when
 * the body exceeds the cap — registration is unauthenticated and every
 * accepted client record lives in KV forever, so the body is measured
 * on the actual stream, never trusted to content-length.
 */
export async function augmentOAuthRegistrationRequest(request: Request): Promise<Request | null> {
  if (request.method !== "POST") return request;
  // Read the original, not a clone: cancelling a tee'd clone branch at
  // the cap can hang while the original branch sits unread.
  const raw = await readBodyCapped(request, OAUTH_REGISTER_MAX_BODY_BYTES);
  if (raw === null) return null;
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Request(request.url, { method: "POST", headers: request.headers, body: raw });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return new Request(request.url, { method: "POST", headers: request.headers, body: raw });
  }
  const existing = Array.isArray(body.redirect_uris) ? body.redirect_uris as string[] : [];
  const merged = [...new Set([...existing, ...CURSOR_MCP_REDIRECT_URIS])];
  const headers = new Headers(request.headers);
  headers.set("Content-Type", "application/json");
  return new Request(request.url, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...body, redirect_uris: merged }),
  });
}
