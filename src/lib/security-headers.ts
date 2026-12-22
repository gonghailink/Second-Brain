/**
 * Browser-facing security headers for the mother ship / cockpit.
 *
 * The membership and payment organs stay inside the mother; the cockpit is
 * the only browser surface. These headers are the first firewall layer on
 * that surface: no framing (clickjacking / nested phishing), no MIME
 * sniffing, no referrer leakage, a restrictive Permissions-Policy, HSTS on
 * HTTPS, and a CSP fitted to what the panel actually loads.
 *
 * CSP notes (fitted, not aspirational — tightening further requires first
 * removing the named panel habits):
 * - script-src/style-src keep 'unsafe-inline': public/index.html uses inline
 *   event handlers and style attributes throughout.
 * - style-src/font-src allow cdn.jsdelivr.net: the Tabler icon stylesheet.
 * - connect-src allows https:/wss:: the panel ticket client calls the gw bus
 *   cross-origin (GW_ENGINES_BASE is an https override), the update check
 *   calls api.github.com, and the login form can point at another brain.
 *   Plain http: exfiltration stays blocked.
 * - form-action is deliberately absent: the OAuth authorize POST redirects
 *   to the client's registered callback (often another origin, sometimes
 *   http://localhost), and form-action would block that redirect chain.
 * - frame-ancestors 'none' + X-Frame-Options DENY: nothing may embed the
 *   cockpit or the OAuth login page.
 *
 * Static assets that bypass the Worker (everything outside /cockpit/*) get
 * the same headers from public/_headers; test/unit/security-headers.test.ts
 * keeps the two copies in lockstep.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
  "font-src 'self' https://cdn.jsdelivr.net data:",
  "img-src 'self' data: blob:",
  "connect-src 'self' https: wss:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join("; ");

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
};

export const HSTS_HEADER_VALUE = "max-age=31536000; includeSubDomains";

/**
 * Return a copy of `response` carrying the security headers. Existing
 * headers (CORS, cache-control, set-cookie, content-type…) are preserved;
 * the security headers themselves always win over anything a route set.
 * HSTS is added only for https requests (browsers ignore it over http, and
 * local dev must not pin itself to https).
 */
export function withSecurityHeaders(response: Response, requestUrl: string): Response {
  // 101 Switching Protocols carries a live socket in Workers; rebuilding the
  // Response would drop it. Nothing in this Worker upgrades today — if that
  // changes, the upgrade path must set its own headers.
  if (response.status === 101) return response;
  const out = new Response(response.body, response);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    out.headers.set(name, value);
  }
  // Firewall (registry: response-cache face): every Worker response is
  // authenticated brain data, an issued token, or a login page — none of
  // it may sit in a browser/shared cache. Routes that set their own
  // Cache-Control (prompt-capsule revalidation, cockpit no-cache, the
  // shared json() helper's no-store) keep it; everything else — the
  // /chat SSE stream, MCP JSON/SSE, OAuth token/register, the authorize
  // page, plain 404s — gets private, no-store by default here at the
  // single exit instead of relying on each face remembering.
  if (!out.headers.has("cache-control")) {
    out.headers.set("Cache-Control", "private, no-store");
  }
  if (requestUrl.startsWith("https://")) {
    out.headers.set("Strict-Transport-Security", HSTS_HEADER_VALUE);
  }
  return out;
}
