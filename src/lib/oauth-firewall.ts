/**
 * OAuth face firewall (registry: docs/firewall-registry/README.md).
 *
 * The cockpit login face has a per-IP brake, but the OAuth authorize
 * password POST — which accepts the deployment-wide AUTH_TOKEN or any
 * member token — had none: unlimited online guessing, each attempt
 * burning a D1 identity lookup, with an unbounded formData() read.
 * Dynamic client registration (/oauth/register) is unauthenticated by
 * design and every accepted registration writes a KV client record that
 * never expires (clientRegistrationTTL is undefined), so unbraked spray
 * is unbounded KV writes; its body was also read unbounded. The token
 * endpoint (/oauth/token) is likewise unauthenticated — the credential
 * rides in the body — and reached the provider unbraked, unbounded.
 *
 * Brakes are per-isolate burst protection (same MembershipRateLimiter
 * the membership/cockpit faces use), keyed by cf-connecting-ip only —
 * the edge-set header, never a client-supplied forwarding header.
 * Distributed quota still belongs to CF edge rules (commander, unset).
 */
import { MembershipRateLimiter, readBodyCapped, readBodyCappedBytes } from "./membership-firewall";

export const OAUTH_AUTHORIZE_LIMIT_PER_MINUTE = 10;
// The authorize PAGE (GET) is unauthenticated and parseAuthRequest
// looks the client_id up in KV on every load — the password POST was
// braked, the page load was not, so a client_id loop burned KV reads
// at reconnect rate. Own bucket so a page flood cannot lock the
// password POST out for NAT-shared callers; a legit connect loads
// the page once, 30/min per IP leaves ample retry room.
export const OAUTH_AUTHORIZE_PAGE_LIMIT_PER_MINUTE = 30;
export const OAUTH_REGISTER_LIMIT_PER_MINUTE = 10;
// Token exchange/refresh is unauthenticated by design (the code, refresh
// token or client secret in the body is the credential), so it reached
// the provider unbraked with an unbounded body: unlimited guessing
// spray, each attempt burning KV lookups. Legit clients exchange once
// and refresh on an hourly cadence; 30/min per IP leaves NAT-shared
// clients ample room while bounding the spray.
export const OAUTH_TOKEN_LIMIT_PER_MINUTE = 30;
export const OAUTH_AUTHORIZE_MAX_BODY_BYTES = 4096;
export const OAUTH_REGISTER_MAX_BODY_BYTES = 16_384;
export const OAUTH_TOKEN_MAX_BODY_BYTES = 16_384;
export const OAUTH_PASSWORD_MAX_CHARS = 512;
// The MCP static-bearer face (resolveExternalToken in src/index.ts) accepts
// the same AUTH_TOKEN or any member token, and was the last password face
// without a brake: unlimited guessing, each miss burning a D1 identity
// lookup. Failures only — a working MCP client calls constantly and must
// never count; 30/min failures leaves NAT-shared clients room while
// bounding the spray, same allowance as the token endpoint.
export const MCP_TOKEN_FAILURE_LIMIT_PER_MINUTE = 30;
export const MCP_TOKEN_MAX_CHARS = 512;
// The REST identity face (requireIdentity in src/lib/identity.ts, guarding
// every REST route) accepts the same AUTH_TOKEN or any member token and
// was the remaining password face without a brake once the MCP static
// bearer got one: unlimited guessing, each miss burning a D1 identity
// lookup plus a failure-classification read, token length unbounded.
// Failures only, own bucket so REST guessing never locks out MCP clients
// behind the same NAT (or vice versa); same allowance as the MCP face.
export const REST_TOKEN_FAILURE_LIMIT_PER_MINUTE = 30;
export const REST_TOKEN_MAX_CHARS = 512;
// The MCP face (/mcp) never reaches the default handler, so the REST
// write-body cap (src/lib/rest-body-cap.ts) does not cover it: the
// provider dispatches straight to the MCP apiHandler, which parses the
// JSON-RPC body unbounded — a member token could stream an arbitrarily
// large body into isolate memory before the per-note content limit
// (128KB) ever runs. Same 2MiB memory bound as the REST write face;
// the largest legitimate MCP call carries one full-length note plus
// JSON-RPC framing and escaping.
export const MCP_MAX_BODY_BYTES = 2_097_152;

const authorizeLimiter = new MembershipRateLimiter(OAUTH_AUTHORIZE_LIMIT_PER_MINUTE);
const authorizePageLimiter = new MembershipRateLimiter(OAUTH_AUTHORIZE_PAGE_LIMIT_PER_MINUTE);
const registerLimiter = new MembershipRateLimiter(OAUTH_REGISTER_LIMIT_PER_MINUTE);
const tokenLimiter = new MembershipRateLimiter(OAUTH_TOKEN_LIMIT_PER_MINUTE);
const mcpTokenFailureLimiter = new MembershipRateLimiter(MCP_TOKEN_FAILURE_LIMIT_PER_MINUTE);
const restTokenFailureLimiter = new MembershipRateLimiter(REST_TOKEN_FAILURE_LIMIT_PER_MINUTE);

export function oauthClientIp(request: Request): string {
  // A caller that hands us no request (a provider version that does not
  // pass one to resolveExternalToken) degrades to the shared "unknown"
  // bucket — the brake still bounds guessing, it just cannot tell IPs
  // apart. Crashing here would 500 the whole password face instead.
  return request?.headers.get("cf-connecting-ip") ?? "unknown";
}

export function checkOAuthAuthorizeBrake(
  request: Request,
  limiter: MembershipRateLimiter = authorizeLimiter,
): boolean {
  return limiter.check(oauthClientIp(request));
}

export function checkOAuthAuthorizePageBrake(
  request: Request,
  limiter: MembershipRateLimiter = authorizePageLimiter,
): boolean {
  return limiter.check(oauthClientIp(request));
}

export function checkOAuthRegisterBrake(
  request: Request,
  limiter: MembershipRateLimiter = registerLimiter,
): boolean {
  return limiter.check(oauthClientIp(request));
}

export function checkOAuthTokenBrake(
  request: Request,
  limiter: MembershipRateLimiter = tokenLimiter,
): boolean {
  return limiter.check(oauthClientIp(request));
}

/** Peek the MCP static-bearer failure brake without counting (see above). */
export function isMcpTokenFailureBlocked(
  request: Request,
  limiter: MembershipRateLimiter = mcpTokenFailureLimiter,
): boolean {
  return limiter.isBlocked(oauthClientIp(request));
}

/** Record one failed MCP static-bearer attempt against the caller's IP. */
export function recordMcpTokenFailure(
  request: Request,
  limiter: MembershipRateLimiter = mcpTokenFailureLimiter,
): void {
  limiter.check(oauthClientIp(request));
}

/**
 * Entry precheck for internal-format MCP bearers: the provider treats
 * any three-part bearer as possibly its own grant token and pays an
 * OAUTH_KV get (`token:user:grant:id`) before resolveExternalToken
 * ever peeks the failure brake above, so looping invented three-part
 * tokens burned one KV read per call even after the brake was spent —
 * the brake bounded the D1 identity lookup behind it, never the KV
 * read in front of it. Refuse at the entry, before the provider,
 * only for that shape (static tokens pay no provider KV read and the
 * existing peek bounds them; no bearer keeps the provider's
 * discovery challenge). Calibre matches the static face: failures
 * only, and once spent even a correct token from that IP waits out
 * the window — a legitimate OAuth client behind the same NAT waits
 * the same minute a legitimate static-token client already did.
 */
export function mcpTokenFailurePrecheck(
  request: Request,
  pathname: string,
  limiter: MembershipRateLimiter = mcpTokenFailureLimiter,
): Response | null {
  if (!isMcpApiPath(pathname)) return null;
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  if (authHeader.substring(7).split(":").length !== 3) return null;
  if (!limiter.isBlocked(oauthClientIp(request))) return null;
  return oauthDenyResponse(401, "invalid_token");
}

/** Peek the REST identity failure brake without counting (see above). */
export function isRestTokenFailureBlocked(
  request: Request,
  limiter: MembershipRateLimiter = restTokenFailureLimiter,
): boolean {
  return limiter.isBlocked(oauthClientIp(request));
}

/** Record one failed REST identity attempt against the caller's IP. */
export function recordRestTokenFailure(
  request: Request,
  limiter: MembershipRateLimiter = restTokenFailureLimiter,
): void {
  limiter.check(oauthClientIp(request));
}

/**
 * Cap the token-endpoint body on the actual byte stream (never
 * content-length) and rebuild the request byte-faithfully for the
 * provider — decoding first would collapse invalid UTF-8 in a client
 * secret/code into U+FFFD and change the credential being checked.
 * Returns null when over the cap (caller refuses 413 before any KV
 * work). Reads the original, not a clone, for the same tee-hang reason
 * as registration.
 */
export async function capOAuthTokenRequest(request: Request): Promise<Request | null> {
  const raw = await readBodyCappedBytes(request, OAUTH_TOKEN_MAX_BODY_BYTES);
  if (raw === null) return null;
  return new Request(request.url, {
    method: "POST",
    headers: request.headers,
    body: raw.byteLength > 0 ? raw : undefined,
  });
}

/**
 * Cap the MCP POST body on the actual byte stream (never
 * content-length) and rebuild the request byte-faithfully for the
 * provider. Returns null when over the cap (caller refuses 413 before
 * any provider/D1 work). GET (SSE stream) and DELETE (session
 * termination) carry no body worth capping and pass through untouched.
 * Reads the original, not a clone, for the same tee-hang reason as
 * registration.
 */
/**
 * Is this pathname dispatched to the MCP apiHandler? The provider's
 * matchApiRoute is a PREFIX match (pathname.startsWith("/mcp")), so
 * /mcp/anything and /mcpfoo reach the MCP handler exactly like /mcp —
 * a body cap gated on the exact path alone is bypassed by suffix, and
 * the handler itself never checks the pathname. Mirror the provider's
 * own match here so the cap covers every path it dispatches.
 */
export function isMcpApiPath(pathname: string): boolean {
  return pathname.startsWith("/mcp");
}

export async function capMcpRequestBody(request: Request): Promise<Request | null> {
  if (request.method !== "POST") return request;
  const raw = await readBodyCappedBytes(request, MCP_MAX_BODY_BYTES);
  if (raw === null) return null;
  return new Request(request.url, {
    method: "POST",
    headers: request.headers,
    body: raw.byteLength > 0 ? raw : undefined,
  });
}

/** Private, no-store denial — OAuth refusals never enter a cache and
 *  never carry the shared CORS wildcard. */
export function oauthDenyResponse(status: number, error: string): Response {
  return new Response(JSON.stringify({ ok: false, error }), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "private, no-store",
      ...(status === 429 ? { "Retry-After": "60" } : {}),
    },
  });
}

/**
 * Read the authorize password from a capped urlencoded body (the login
 * form's default encoding). Returns the trimmed password ("" when the
 * field is absent), or null when the body exceeds the cap or the
 * password exceeds the length bound — callers refuse, never truncate
 * a credential into a different one.
 */
export async function parseAuthorizePassword(request: Request): Promise<string | null> {
  const raw = await readBodyCapped(request, OAUTH_AUTHORIZE_MAX_BODY_BYTES);
  if (raw === null) return null;
  const password = (new URLSearchParams(raw).get("password") ?? "").trim();
  if (password.length > OAUTH_PASSWORD_MAX_CHARS) return null;
  return password;
}
