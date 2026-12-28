// Cockpit gate core — pure logic, no bindings. Ruling 2026-12-22: session 7d,
// member full access, admin superset (admin-only /cockpit/admin*).
import { MembershipRateLimiter } from "./membership-firewall";
export const COCKPIT_COOKIE = "sb_cockpit";
export const SESSION_TTL_SECONDS = 7 * 24 * 3600;
export const SESSION_KV_PREFIX = "cockpit-session:";
export const LOGIN_RATE_LIMIT = 10; // attempts per window per IP
export const LOGIN_RATE_WINDOW_SECONDS = 600;
export const LOGIN_MAX_BODY_BYTES = 4096;
export const LOGIN_MAX_TOKEN_CHARS = 512;

/** Brain230: the three gate JSON faces below capped chars only
 *  (ticket 1024 / login 4096 / session 1024), so an unauthenticated
 *  body or polluted KV value could nest brackets ~2000 deep inside
 *  the budget and hand JSON.parse a depth bomb on every gate check,
 *  though every producer shape is one flat object (depth 1).
 *  Brackets inside strings/escapes do not count. */
export function gateJsonTooDeep(raw: string): boolean {
  let depth = 0;
  let inString = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === "{" || c === "[") { if (++depth > 8) return true; }
    else if (c === "}" || c === "]") depth--;
  }
  return false;
}

/** Per-session-user brake for cockpit navigation. Navigation re-reads
 *  the users row (D1 survival line) and forwards to the asset layer;
 *  status/intent/ticket/generic-API all brake per user before their
 *  re-reads, navigation did not — one session rotating IPs could burn
 *  the re-read plus asset fetch unbounded. 60/min is ample for human
 *  page loads/reloads; subresources carry no D1 read and stay
 *  unbraked. Checked before the re-read, keyed by session userId.
 *  Per-isolate best-effort, same honest limit as the other brakes. */
export const COCKPIT_NAVIGATION_LIMIT_PER_MINUTE = 60;
export function createCockpitNavigationLimiter(
  now: () => number = Date.now,
): MembershipRateLimiter {
  return new MembershipRateLimiter(COCKPIT_NAVIGATION_LIMIT_PER_MINUTE, now);
}
export const cockpitNavigationLimiter = createCockpitNavigationLimiter();

/** Per-IP brake for cockpit logout. Logout is unauthenticated by
 *  design (it kills whatever session the cookie names) and every call
 *  deleted a KV key, so an arbitrary-sid loop burned KV deletes
 *  (free write quota 1,000/day) at reconnect rate with no brake on
 *  the face. Login brakes per IP in KV, navigation per user; logout
 *  did neither. 30/min per IP is ample for human logouts behind a
 *  NAT; checked only when a well-formed sid would actually delete,
 *  so absent/malformed cookies burn no allowance and no KV.
 *  Per-isolate best-effort, same honest limit as the other brakes. */
export const COCKPIT_LOGOUT_LIMIT_PER_MINUTE = 30;
export function createCockpitLogoutLimiter(
  now: () => number = Date.now,
): MembershipRateLimiter {
  return new MembershipRateLimiter(COCKPIT_LOGOUT_LIMIT_PER_MINUTE, now);
}
export const cockpitLogoutLimiter = createCockpitLogoutLimiter();

/** Per-IP failure-only brake for the gate session KV read. Every
 *  cockpit request resolves the session cookie with one KV get;
 *  login/logout/navigation all brake, the gate read did not — a
 *  well-formed fake sid loop burned one KV read per request at
 *  reconnect rate, unauthenticated (malformed sids already never
 *  reach KV). Failure-only: peek isBlocked before the get and record
 *  only misses (absent/expired session), so a live session's
 *  subresource burst never counts; once the allowance is spent the
 *  refusal lands before KV. 60 misses/min per IP is ample for an
 *  expired-cookie browser behind a NAT. Per-isolate best-effort,
 *  same honest limit as the other brakes. */
export const COCKPIT_SESSION_MISS_LIMIT_PER_MINUTE = 60;
export function createCockpitSessionMissLimiter(
  now: () => number = Date.now,
): MembershipRateLimiter {
  return new MembershipRateLimiter(COCKPIT_SESSION_MISS_LIMIT_PER_MINUTE, now);
}
export const cockpitSessionMissLimiter = createCockpitSessionMissLimiter();

/** Per-IP in-memory pre-brake for cockpit login attempts, ahead of
 *  the KV counter. The KV brake itself costs a get + put per attempt,
 *  attempts past the spent allowance still pay the get per request at
 *  reconnect rate, and its get-then-put counter is non-atomic — a
 *  concurrent burst all reads the same count and sails past the
 *  10-attempt allowance into the D1 identity lookup. Counting
 *  synchronously here (before any await) bounds the KV traffic and
 *  closes the intra-isolate race at the same allowance; the KV
 *  counter stays as the cross-isolate backstop (10 per 10 minutes),
 *  and success resets both, as the route already deletes the KV
 *  counter on success. Per-isolate best-effort, same honest limit as
 *  the other brakes. */
export const COCKPIT_LOGIN_LIMIT_PER_MINUTE = LOGIN_RATE_LIMIT;
export function createCockpitLoginLimiter(
  now: () => number = Date.now,
): MembershipRateLimiter {
  return new MembershipRateLimiter(COCKPIT_LOGIN_LIMIT_PER_MINUTE, now);
}
export const cockpitLoginLimiter = createCockpitLoginLimiter();

/** Session ids are minted as 32 random bytes in lowercase hex
 *  (handleLogin). Anything else in the cookie can never name a
 *  session, so it must not reach KV as a get/delete key at all. */
export function isCockpitSessionId(sid: string | null): sid is string {
  return !!sid && /^[0-9a-f]{64}$/.test(sid);
}

/** Login POST face check: the login page is a same-origin browser fetch,
 *  so a missing/foreign Origin or a non-JSON content type is not the
 *  cockpit calling. Without this, a cross-site simple request
 *  (text/plain, no preflight) can POST an attacker's token and plant a
 *  session cookie in the victim's browser (login CSRF), and the body
 *  was read unbounded before the token ever reached identity lookup. */
export function isSameOriginRequest(
  origin: string | null,
  selfOrigin: string,
  host?: string | null,
): boolean {
  if (!origin) return false;
  if (origin === selfOrigin) return true;
  // Non-default port （栏目数据入镜）: workerd/harness url.origin
  // drops the port (http://localhost) while the browser Origin
  // carries it (http://localhost:8917), so exact compare refused
  // every same-origin call and the glass columns stayed
  // "Live data unavailable". Accept when the Origin host equals
  // the Host the browser addressed and schemes match; a
  // cross-site Origin host never equals the victim Host.
  if (!host) return false;
  try {
    const o = new URL(origin);
    const self = new URL(selfOrigin);
    return o.protocol === self.protocol && o.host === host;
  } catch {
    return false;
  }
}

export function isSameOriginJsonRequest(
  origin: string | null,
  selfOrigin: string,
  contentType: string | null,
  host?: string | null,
): boolean {
  if (!isSameOriginRequest(origin, selfOrigin, host)) return false;
  const ct = (contentType ?? "").split(";")[0].trim().toLowerCase();
  return ct === "application/json";
}

export function isCockpitLoginRequest(
  origin: string | null,
  selfOrigin: string,
  contentType: string | null,
  host?: string | null,
): boolean {
  return isSameOriginJsonRequest(origin, selfOrigin, contentType, host);
}

/** Ticket-mint body: the panel sends exactly `{}`; anything else
 *  (smuggled caps/role/workspace fields, arrays, junk) is refused,
 *  not ignored — mint parameters come from the session + membership
 *  lighting server-side, never from the request body. */
export const TICKET_MINT_MAX_BODY_CHARS = 1024;
export function parseTicketMintBody(raw: string): boolean {
  // Core-level cap, not just the route's stream cap: "{}" padded
  // with megabytes of whitespace parsed fine and minted.
  if (typeof raw !== "string" || raw.length > TICKET_MINT_MAX_BODY_CHARS || gateJsonTooDeep(raw)) {
    return false;
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return false;
  }
  return (
    !!body &&
    typeof body === "object" &&
    !Array.isArray(body) &&
    Object.keys(body as Record<string, unknown>).length === 0
  );
}

/** A lone surrogate (JSON "\ud800" escape is legal bytes) has no
 *  UTF-8 encoding: the first encode downstream silently rewrites it
 *  to U+FFFD, so a login token carrying one hashes identically to
 *  the replacement-char token, and a stored session userId carrying
 *  one keys brakes/lookups under a tampered id. Complete astral
 *  pairs are fine. */
export function hasLoneSurrogate(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const d = s.charCodeAt(i + 1);
      if (!(d >= 0xdc00 && d <= 0xdfff)) return true;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) {
      return true;
    }
  }
  return false;
}

/** Strict login body: exactly one string field, bounded length. Extra
 *  fields are refused, not ignored, same whitelist face as membership
 *  intent; an oversized token never reaches hashing / D1 lookup. */
export function parseLoginToken(raw: string): string | null {
  if (typeof raw !== "string" || raw.length > LOGIN_MAX_BODY_BYTES || gateJsonTooDeep(raw)) {
    return null;
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const keys = Object.keys(body as Record<string, unknown>);
  if (keys.length !== 1 || keys[0] !== "token") return null;
  const token = (body as { token?: unknown }).token;
  if (
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > LOGIN_MAX_TOKEN_CHARS ||
    hasLoneSurrogate(token)
  ) {
    return null;
  }
  return token;
}

/** Stored login-rate counter, exactly as the route writes it
 *  (String(attempts + 1) with attempts below the limit, so a
 *  canonical decimal 1..LOGIN_RATE_LIMIT; absent = 0). The old
 *  Number() parse let a polluted KV value kill the cross-isolate
 *  backstop: "abc"/"NaN" parse to NaN, NaN >= limit is false, and
 *  String(NaN + 1) wrote "NaN" back with a fresh TTL on every
 *  attempt, so the counter never reached the limit and never
 *  expired while attempts continued; a negative value silently
 *  extended the allowance. Anything the route never writes is
 *  null, and the route refuses without writing, so a polluted
 *  value stops refreshing its TTL and expires on its own. */
export function parseLoginRateAttempts(raw: string | null): number | null {
  if (raw === null) return 0;
  if (!/^(0|[1-9][0-9]*)$/.test(raw)) return null;
  const attempts = Number(raw);
  return attempts <= LOGIN_RATE_LIMIT ? attempts : null;
}

export interface CockpitSession {
  userId: string;
  role: "admin" | "member";
  exp: number; // epoch seconds
}

export type GateDecision =
  | { action: "allow"; session: CockpitSession }
  | { action: "login-page" }
  | { action: "redirect-login" }
  | { action: "unauthorized" }
  | { action: "forbidden" }
  | { action: "not-cockpit" };

/** Cockpit membership is judged on the normalized segments, not the
 *  raw spelling: the asset layer decodes percent-escapes before
 *  serving, so /%63ockpit/admin or /cockpit%2fadmin reaches the same
 *  assets as /cockpit/admin while a raw-prefix check returned
 *  not-cockpit and the route fell through ungated. The admin segment
 *  was already normalized; the root segment was the remaining hole. */
export function isCockpitPath(pathname: string): boolean {
  return normalizedPathSegments(pathname)[0] === "cockpit";
}

/** Normalized path segments for gate decisions: the asset layer decodes
 *  percent-escapes and resolves dot segments before serving, so judging
 *  the raw spelling lets /cockpit/%61dmin or /cockpit/x/../admin reach
 *  admin assets the plain spelling forbids a member. Decode each segment
 *  (encoded slashes/backslashes split too), then resolve . and .. */
export function normalizedPathSegments(pathname: string): string[] {
  const out: string[] = [];
  for (const raw of pathname.split("/")) {
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      /* malformed escape: judge the raw segment */
    }
    for (const seg of decoded.split(/[\\/]/)) {
      if (seg === "" || seg === ".") continue;
      if (seg === "..") out.pop();
      else out.push(seg);
    }
  }
  return out;
}

/** Canonical cockpit path for API-face dispatch, same normalized
 *  spelling the gate judges: login/logout already dispatch on it,
 *  but the API faces compared the raw pathname, so an encoded
 *  /%63ockpit/api/weather or /cockpit/%61pi/gw-ticket passed the
 *  gate as a cockpit path, missed every API face, and fell through
 *  to the asset face (GET served/404ed as a file, POST 405) — the
 *  face silently did not run on a spelling the asset layer treats
 *  as the same. Case is preserved: faces that were case-sensitive
 *  stay so, faces that lowercased keep lowercasing this. */
export function canonicalCockpitPath(pathname: string): string {
  return "/" + normalizedPathSegments(pathname).join("/");
}

export function isAdminCockpitPath(pathname: string): boolean {
  const segs = normalizedPathSegments(pathname);
  return segs[0] === "cockpit" && segs[1] === "admin";
}

/** Login dispatch on the same normalized spelling: an encoded
 *  /%63ockpit/login is the login page, and the route must hand it to
 *  the login handler — judging it login-page in decideGate while
 *  dispatching on the raw spelling would fall through to assets
 *  unauthenticated. */
export function isCockpitLoginPath(pathname: string): boolean {
  const segs = normalizedPathSegments(pathname);
  return segs.length === 2 && segs[0] === "cockpit" && segs[1] === "login";
}

/** Logout dispatch on the same normalized spelling as login: the
 *  route judged the raw exact "/cockpit/logout", so an encoded
 *  /%63ockpit/logout or /cockpit/%6cogout passed the gate as a
 *  cockpit path, missed the logout handler, and fell through to
 *  the asset face (405 on POST) — the session KV row was never
 *  deleted and the cookie never cleared, i.e. logout silently did
 *  not happen on a spelling the asset layer treats as the same. */
export function isCockpitLogoutPath(pathname: string): boolean {
  const segs = normalizedPathSegments(pathname);
  return segs.length === 2 && segs[0] === "cockpit" && segs[1] === "logout";
}

/** Static cockpit assets are read-only: a write method falling through
 *  the API faces must not be forwarded to the asset layer with a body. */
export function isSafeCockpitAssetMethod(method: string): boolean {
  return method === "GET" || method === "HEAD";
}

export function parseCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === name) {
      const v = part.slice(eq + 1).trim();
      return v.length > 0 ? v : null;
    }
  }
  return null;
}

export function sessionCookieHeader(sessionId: string): string {
  return `${COCKPIT_COOKIE}=${sessionId}; HttpOnly; Secure; SameSite=Lax; Path=/cockpit; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function clearCookieHeader(): string {
  return `${COCKPIT_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/cockpit; Max-Age=0`;
}

export function isNavigationRequest(request: Request): boolean {
  const mode = request.headers.get("sec-fetch-mode");
  if (mode) return mode === "navigate";
  return (request.headers.get("accept") ?? "").includes("text/html");
}

/** Decide gate outcome. session=null means anonymous / expired / revoked. */
export function decideGate(
  pathname: string,
  session: CockpitSession | null,
  navigation: boolean,
  nowSeconds: number,
): GateDecision {
  if (!isCockpitPath(pathname)) return { action: "not-cockpit" };
  if (isCockpitLoginPath(pathname)) return { action: "login-page" };
  const live = session !== null && session.exp > nowSeconds;
  if (!live) {
    return navigation ? { action: "redirect-login" } : { action: "unauthorized" };
  }
  if (isAdminCockpitPath(pathname) && session.role !== "admin") {
    return { action: "forbidden" };
  }
  return { action: "allow", session };
}

/** Stored-session shape, exactly as minted at login
 *  ({userId, role, exp = now + 7d integer epoch seconds}). The old
 *  type-only check let a polluted KV value carry exp 1e999
 *  (JSON.parse -> Infinity, live forever in decideGate), a
 *  far-future/fractional exp, an empty/oversized userId, or smuggled
 *  extra fields; anything the minter never writes is anonymous. */
export const SESSION_MAX_USER_ID_CHARS = 256;
// 2100-01-01 epoch seconds: minted exp is now+7d, so anything past
// this is not a cockpit session whatever the KV TTL says.
export const SESSION_MAX_EXP_SECONDS = 4_102_444_800;
// Minted value is ~320 chars worst case (256-char userId + frame);
// a polluted KV value padded with whitespace parsed unbounded on
// every cockpit request before any shape check ran.
export const SESSION_MAX_RAW_CHARS = 1024;

export function parseSession(raw: string | null): CockpitSession | null {
  if (!raw || typeof raw !== "string" ||
      raw.length > SESSION_MAX_RAW_CHARS || gateJsonTooDeep(raw)) {
    return null;
  }
  try {
    const v = JSON.parse(raw) as Partial<CockpitSession> | null;
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    const keys = Object.keys(v);
    if (
      keys.length !== 3 ||
      !keys.includes("userId") ||
      !keys.includes("role") ||
      !keys.includes("exp")
    ) {
      return null;
    }
    if (
      typeof v.userId === "string" &&
      v.userId.length > 0 &&
      v.userId.length <= SESSION_MAX_USER_ID_CHARS &&
      !/[\s\u0000-\u001f\u007f]/.test(v.userId) &&
      !hasLoneSurrogate(v.userId) &&
      (v.role === "admin" || v.role === "member") &&
      typeof v.exp === "number" &&
      Number.isSafeInteger(v.exp) &&
      v.exp > 0 &&
      v.exp <= SESSION_MAX_EXP_SECONDS
    ) {
      return { userId: v.userId, role: v.role, exp: v.exp };
    }
  } catch {
    /* malformed KV value = anonymous */
  }
  return null;
}
