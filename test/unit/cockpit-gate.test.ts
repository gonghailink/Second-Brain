import { describe, expect, it } from "vitest";
import {
  COCKPIT_NAVIGATION_LIMIT_PER_MINUTE,
  LOGIN_MAX_TOKEN_CHARS,
  createCockpitNavigationLimiter,
  COCKPIT_LOGOUT_LIMIT_PER_MINUTE,
  createCockpitLogoutLimiter,
  COCKPIT_SESSION_MISS_LIMIT_PER_MINUTE,
  createCockpitSessionMissLimiter,
  COCKPIT_LOGIN_LIMIT_PER_MINUTE,
  createCockpitLoginLimiter,
  isCockpitSessionId,
  decideGate,
  isCockpitLoginRequest,
  isSameOriginJsonRequest,
  isSameOriginRequest,
  parseTicketMintBody,
  parseLoginRateAttempts,
  parseLoginToken,
  isAdminCockpitPath,
  isCockpitLoginPath,
  isCockpitLogoutPath,
  isCockpitPath,
  canonicalCockpitPath,
  isSafeCockpitAssetMethod,
  parseCookie,
  parseSession,
  sessionCookieHeader,
} from "../../src/lib/cockpit-gate-core";

const now = 1_800_000_000;
const member = { userId: "usr-m", role: "member" as const, exp: now + 3600 };
const admin = { userId: "usr-a", role: "admin" as const, exp: now + 3600 };

describe("cockpit gate", () => {
  it("anonymous navigation redirects to login", () => {
    expect(decideGate("/cockpit/", null, true, now).action).toBe("redirect-login");
  });
  it("anonymous JSON direct link is 401-class", () => {
    expect(decideGate("/cockpit/junshi-unified-card-2026-12-22.json", null, false, now).action).toBe("unauthorized");
  });
  it("member full access incl. JSON", () => {
    expect(decideGate("/cockpit/index.html", member, true, now).action).toBe("allow");
    expect(decideGate("/cockpit/chair-star-index-2026-12-22.json", member, false, now).action).toBe("allow");
  });
  it("member blocked from admin surface, admin superset allowed", () => {
    expect(decideGate("/cockpit/admin", member, true, now).action).toBe("forbidden");
    expect(decideGate("/cockpit/admin", admin, true, now).action).toBe("allow");
    expect(decideGate("/cockpit/", admin, true, now).action).toBe("allow");
  });
  it("admin surface: encoded/traversal spellings cannot bypass, boundary respected", () => {
    // Asset layer decodes %61 -> a, so the gate must judge the decoded
    // path or a member reaches admin assets the plain spelling forbids.
    expect(decideGate("/cockpit/%61dmin", member, true, now).action).toBe("forbidden");
    expect(decideGate("/cockpit/admin%2fsecret.html", member, false, now).action).toBe("forbidden");
    expect(decideGate("/cockpit/x/../admin", member, true, now).action).toBe("forbidden");
    expect(decideGate("/cockpit/%2e%2e/cockpit/admin", member, true, now).action).toBe("forbidden");
    expect(isAdminCockpitPath("/cockpit/admin/panel.html")).toBe(true);
    expect(isAdminCockpitPath("/cockpit/administrator")).toBe(false);
    expect(decideGate("/cockpit/administrator", member, true, now).action).toBe("allow");
    expect(decideGate("/cockpit/%61dmin", admin, true, now).action).toBe("allow");
  });
  it("static asset face: read methods only", () => {
    expect(isSafeCockpitAssetMethod("GET")).toBe(true);
    expect(isSafeCockpitAssetMethod("HEAD")).toBe(true);
    expect(isSafeCockpitAssetMethod("POST")).toBe(false);
    expect(isSafeCockpitAssetMethod("PUT")).toBe(false);
    expect(isSafeCockpitAssetMethod("DELETE")).toBe(false);
  });
  it("expired session = anonymous", () => {
    const dead = { ...member, exp: now - 1 };
    expect(decideGate("/cockpit/", dead, false, now).action).toBe("unauthorized");
  });
  it("login page reachable, non-cockpit untouched", () => {
    expect(decideGate("/cockpit/login", null, true, now).action).toBe("login-page");
    expect(decideGate("/entries", null, true, now).action).toBe("not-cockpit");
  });
  it("encoded root segment cannot fall through ungated", () => {
    // Asset layer decodes %63 -> c and %2f -> /, so the raw-prefix
    // check let /%63ockpit/admin return not-cockpit and the route
    // fell through to assets with no session gate at all.
    expect(isCockpitPath("/%63ockpit/admin")).toBe(true);
    expect(isCockpitPath("/cockpit%2fadmin")).toBe(true);
    expect(isCockpitPath("/x/%2e%2e/cockpit/admin")).toBe(true);
    expect(decideGate("/%63ockpit/admin", null, true, now).action).toBe("redirect-login");
    expect(decideGate("/%63ockpit/admin", member, true, now).action).toBe("forbidden");
    expect(decideGate("/cockpit%2fadmin", member, true, now).action).toBe("forbidden");
    expect(decideGate("/%63ockpit/index.html", admin, true, now).action).toBe("allow");
    // Boundary: a lookalike first segment is still not cockpit.
    expect(isCockpitPath("/cockpitfoo/admin")).toBe(false);
    expect(decideGate("/cockpitfoo/admin", null, true, now).action).toBe("not-cockpit");
    // Encoded login is the login page (route dispatches on the same
    // normalized spelling, never falls through to assets).
    expect(isCockpitLoginPath("/%63ockpit/login")).toBe(true);
    expect(isCockpitLoginPath("/cockpit/%6cogin")).toBe(true);
    expect(isCockpitLoginPath("/cockpit/login/extra")).toBe(false);
    expect(decideGate("/%63ockpit/login", null, true, now).action).toBe("login-page");
    // Encoded logout is the logout face (route dispatches on the
    // same normalized spelling): raw-exact dispatch missed it and
    // the session row was never deleted.
    expect(isCockpitLogoutPath("/cockpit/logout")).toBe(true);
    expect(isCockpitLogoutPath("/%63ockpit/logout")).toBe(true);
    expect(isCockpitLogoutPath("/cockpit/%6cogout")).toBe(true);
    expect(isCockpitLogoutPath("/cockpit%2flogout")).toBe(true);
    expect(isCockpitLogoutPath("/cockpit/logout/extra")).toBe(false);
    expect(isCockpitLogoutPath("/cockpit/login")).toBe(false);
    expect(isCockpitLogoutPath("/cockpitfoo/logout")).toBe(false);
    // API-face dispatch canonicalizes the same way: encoded or
    // dot-segment spellings name the same face, case preserved.
    expect(canonicalCockpitPath("/cockpit/api/weather")).toBe("/cockpit/api/weather");
    expect(canonicalCockpitPath("/%63ockpit/api/weather")).toBe("/cockpit/api/weather");
    expect(canonicalCockpitPath("/cockpit/%61pi/gw-ticket")).toBe("/cockpit/api/gw-ticket");
    expect(canonicalCockpitPath("/cockpit%2fapi%2fweather")).toBe("/cockpit/api/weather");
    expect(canonicalCockpitPath("/cockpit/api/../api/weather")).toBe("/cockpit/api/weather");
    expect(canonicalCockpitPath("/cockpit/API/weather")).toBe("/cockpit/API/weather");
  });
  it("cookie parse + 7d header + session parse guards", () => {
    expect(parseCookie("a=1; sb_cockpit=abc123; b=2", "sb_cockpit")).toBe("abc123");
    expect(parseCookie(null, "sb_cockpit")).toBeNull();
    expect(sessionCookieHeader("x")).toContain("Max-Age=604800");
    expect(sessionCookieHeader("x")).toContain("HttpOnly");
    expect(parseSession('{"userId":"u","role":"member","exp":1}')).not.toBeNull();
    expect(parseSession('{"userId":"u","role":"root","exp":1}')).toBeNull();
    expect(parseSession("not-json")).toBeNull();
  });
  it("stored session shape: exactly as minted, polluted KV values are anonymous", () => {
    // Minted sessions are exactly {userId, role, integer exp=now+7d}.
    // The old type-only check let exp 1e999 (JSON.parse -> Infinity,
    // live forever in decideGate), far-future/fractional exp,
    // empty/oversized userId and smuggled fields through.
    const good = JSON.stringify({ userId: "usr-m", role: "member", exp: now + 604800 });
    expect(parseSession(good)).toEqual({ userId: "usr-m", role: "member", exp: now + 604800 });
    expect(parseSession('{"userId":"u","role":"admin","exp":1e999}')).toBeNull();
    expect(parseSession(JSON.stringify({ userId: "u", role: "admin", exp: 9999999999 }))).toBeNull();
    expect(parseSession(JSON.stringify({ userId: "u", role: "member", exp: now + 0.5 }))).toBeNull();
    expect(parseSession(JSON.stringify({ userId: "u", role: "member", exp: 0 }))).toBeNull();
    expect(parseSession(JSON.stringify({ userId: "", role: "member", exp: now }))).toBeNull();
    expect(parseSession(JSON.stringify({ userId: "x".repeat(257), role: "member", exp: now }))).toBeNull();
    expect(parseSession(JSON.stringify({ userId: "u m", role: "member", exp: now }))).toBeNull();
    expect(parseSession(JSON.stringify({ userId: "u", role: "admin", exp: now, caps: ["admin"] }))).toBeNull();
    expect(parseSession(JSON.stringify({ userId: "u", role: "member" }))).toBeNull();
    expect(parseSession('["u","member",1]')).toBeNull();
    expect(parseSession("null")).toBeNull();
    // Raw cap: whitespace-padded polluted KV value is anonymous
    // without parsing; minted shape and 256-char userId still pass.
    expect(parseSession(good + " ".repeat(2000))).toBeNull();
    expect(parseSession(" ".repeat(2000) + good)).toBeNull();
    expect(parseSession(JSON.stringify(
      { userId: "x".repeat(256), role: "admin", exp: now }))).not.toBeNull();
    // Login/ticket bodies are capped in the core too, not only by
    // the route stream cap.
    expect(parseLoginToken('{"token":"abc"}' + " ".repeat(5000))).toBeNull();
    expect(parseLoginToken('{"token":"abc"}')).toBe("abc");
    expect(parseTicketMintBody("{}" + " ".repeat(2000))).toBe(false);
    expect(parseTicketMintBody(" { } ")).toBe(true);
  });
  it("login face: same-origin JSON only (login CSRF / simple-request refused)", () => {
    const self = "https://brain.example";
    expect(isCockpitLoginRequest(self, self, "application/json")).toBe(true);
    expect(isCockpitLoginRequest(self, self, "application/json; charset=utf-8")).toBe(true);
    expect(isCockpitLoginRequest(null, self, "application/json")).toBe(false);
    expect(isCockpitLoginRequest("https://evil.example", self, "application/json")).toBe(false);
    expect(isCockpitLoginRequest(self, self, "text/plain")).toBe(false);
    expect(isCockpitLoginRequest(self, self, null)).toBe(false);
  });
  it("ticket/logout faces: same-origin (JSON for mint), mint body exactly {}", () => {
    const self = "https://brain.example";
    expect(isSameOriginRequest(self, self)).toBe(true);
    expect(isSameOriginRequest(null, self)).toBe(false);
    expect(isSameOriginRequest("https://evil.example", self)).toBe(false);
    expect(isSameOriginJsonRequest(self, self, "application/json")).toBe(true);
    expect(isSameOriginJsonRequest(self, self, "text/plain")).toBe(false);
    expect(isSameOriginJsonRequest(null, self, "application/json")).toBe(false);
    // Non-default port: url.origin drops port, browser Origin
    // carries it — Host-aligned origin passes, cross-site not.
    expect(isSameOriginRequest("http://localhost:8917", "http://localhost", "localhost:8917")).toBe(true);
    expect(isSameOriginRequest("http://evil.example:8917", "http://localhost", "localhost:8917")).toBe(false);
    expect(isSameOriginRequest("https://localhost:8917", "http://localhost", "localhost:8917")).toBe(false);
    expect(isSameOriginRequest("http://localhost:8917", "http://localhost")).toBe(false);
    expect(parseTicketMintBody("{}")).toBe(true);
    expect(parseTicketMintBody('{"caps":["admin"]}')).toBe(false);
    expect(parseTicketMintBody('{"role":"admin"}')).toBe(false);
    expect(parseTicketMintBody("[]")).toBe(false);
    expect(parseTicketMintBody("")).toBe(false);
    expect(parseTicketMintBody("not-json")).toBe(false);
  });
  it("login body: strict one-field whitelist, bounded token", () => {
    expect(parseLoginToken('{"token":"abc"}')).toBe("abc");
    expect(parseLoginToken('{"token":"abc","role":"admin"}')).toBeNull();
    expect(parseLoginToken('{"token":123}')).toBeNull();
    expect(parseLoginToken('{"token":""}')).toBeNull();
    expect(parseLoginToken(JSON.stringify({ token: "x".repeat(LOGIN_MAX_TOKEN_CHARS + 1) }))).toBeNull();
    expect(parseLoginToken(JSON.stringify({ token: "x".repeat(LOGIN_MAX_TOKEN_CHARS) }))).toHaveLength(LOGIN_MAX_TOKEN_CHARS);
    expect(parseLoginToken("not-json")).toBeNull();
    expect(parseLoginToken('["token"]')).toBeNull();
    // Lone surrogate token: UTF-8 encode rewrites it to U+FFFD, so it
    // would hash identically to the replacement-char token.
    expect(parseLoginToken('{"token":"a\\ud800b"}')).toBeNull();
    expect(parseLoginToken('{"token":"a\\udc00b"}')).toBeNull();
    expect(parseLoginToken(JSON.stringify({ token: "a\u{1f600}b" }))).toBe("a\u{1f600}b");
    // Stored session userId carrying a lone surrogate is anonymous.
    expect(parseSession('{"userId":"u\\ud800","role":"member","exp":999999999}')).toBeNull();
    expect(parseSession(JSON.stringify({ userId: "u\u{1f600}", role: "member", exp: now }))).not.toBeNull();
  });
  it("navigation brake: 60/min per session user, separate users, window resets", () => {
    // Navigation re-reads the users row (D1) and forwards to the asset
    // layer; every data face brakes per user before its re-read, the
    // navigation face did not — one session rotating IPs could burn
    // the re-read + asset fetch unbounded. Subresources carry no D1
    // read and stay unbraked (route checks navigation only).
    let t = 1_000_000;
    const limiter = createCockpitNavigationLimiter(() => t);
    expect(COCKPIT_NAVIGATION_LIMIT_PER_MINUTE).toBe(60);
    for (let i = 0; i < 60; i++) expect(limiter.check("usr-m")).toBe(true);
    expect(limiter.check("usr-m")).toBe(false);
    expect(limiter.check("usr-a")).toBe(true);
    t += 60_000;
    expect(limiter.check("usr-m")).toBe(true);
  });
  it("logout brake: 30/min per IP, separate IPs, window resets; session id is 64 lowercase hex", () => {
    // Logout is unauthenticated by design (it kills whatever session
    // the cookie names) and every call deleted a KV key: an arbitrary
    // sid loop burned KV deletes (free write quota 1,000/day) at
    // reconnect rate, no brake anywhere on the face. Login/navigation
    // brake; logout did not. Malformed sids never reach KV at all.
    let t = 2_000_000;
    const limiter = createCockpitLogoutLimiter(() => t);
    expect(COCKPIT_LOGOUT_LIMIT_PER_MINUTE).toBe(30);
    for (let i = 0; i < 30; i++) expect(limiter.check("203.0.113.1")).toBe(true);
    expect(limiter.check("203.0.113.1")).toBe(false);
    expect(limiter.check("203.0.113.2")).toBe(true);
    t += 60_000;
    expect(limiter.check("203.0.113.1")).toBe(true);
    expect(isCockpitSessionId("a".repeat(64))).toBe(true);
    expect(isCockpitSessionId("0123456789abcdef".repeat(4))).toBe(true);
    expect(isCockpitSessionId("a".repeat(63))).toBe(false);
    expect(isCockpitSessionId("a".repeat(65))).toBe(false);
    expect(isCockpitSessionId("A".repeat(64))).toBe(false);
    expect(isCockpitSessionId("g".repeat(64))).toBe(false);
    expect(isCockpitSessionId("")).toBe(false);
    expect(isCockpitSessionId(null)).toBe(false);
  });
  it("session-miss brake: 60 failed gate KV reads/min per IP, failure-only", () => {
    // The gate resolves the session cookie with a KV get on every
    // cockpit request. Login/logout/navigation all brake, the gate
    // read did not: a well-formed fake sid loop burned one KV read
    // per request at reconnect rate, unauthenticated. Failure-only
    // (peek isBlocked before the get, record only misses) so a live
    // session's subresource burst never counts.
    let t = 3_000_000;
    const limiter = createCockpitSessionMissLimiter(() => t);
    expect(COCKPIT_SESSION_MISS_LIMIT_PER_MINUTE).toBe(60);
    expect(limiter.isBlocked("203.0.113.1")).toBe(false);
    for (let i = 0; i < 60; i++) expect(limiter.check("203.0.113.1")).toBe(true);
    expect(limiter.isBlocked("203.0.113.1")).toBe(true);
    expect(limiter.isBlocked("203.0.113.2")).toBe(false);
    t += 60_000;
    expect(limiter.isBlocked("203.0.113.1")).toBe(false);
  });
  it("login pre-brake: 10 attempts/min per IP counted synchronously before KV, reset on success", () => {
    // The login brake itself lives in KV: every attempt pays a KV
    // get + put, attempts past the spent allowance still pay the get
    // per request at reconnect rate, and the get-then-put counter is
    // non-atomic — a concurrent burst all reads the same count and
    // sails past the 10-attempt allowance into the D1 identity
    // lookup. An in-memory pre-brake counted synchronously (before
    // any await) bounds the KV traffic and closes the intra-isolate
    // race at the same allowance; the KV counter stays as the
    // cross-isolate backstop, and success resets both (the route
    // already deletes the KV counter on success).
    let t = 4_000_000;
    const limiter = createCockpitLoginLimiter(() => t);
    expect(COCKPIT_LOGIN_LIMIT_PER_MINUTE).toBe(10);
    for (let i = 0; i < 10; i++) expect(limiter.check("203.0.113.1")).toBe(true);
    expect(limiter.check("203.0.113.1")).toBe(false);
    expect(limiter.check("203.0.113.2")).toBe(true);
    limiter.reset("203.0.113.1");
    expect(limiter.check("203.0.113.1")).toBe(true);
    t += 60_000;
    expect(limiter.check("203.0.113.1")).toBe(true);
  });
  it("login KV counter shape: polluted values fail closed, never NaN-refresh", () => {
    // The route writes String(attempts + 1) with attempts below the
    // limit, so the stored counter is a canonical decimal
    // 1..LOGIN_RATE_LIMIT, absent = 0. The old Number() parse let
    // "abc"/"NaN" become NaN: NaN >= limit is false, and writing
    // String(NaN + 1) back refreshed the TTL on every attempt, so
    // the cross-isolate backstop never fired and never expired; a
    // negative value extended the allowance. Malformed is null and
    // the route refuses without writing.
    expect(parseLoginRateAttempts(null)).toBe(0);
    expect(parseLoginRateAttempts("0")).toBe(0);
    expect(parseLoginRateAttempts("1")).toBe(1);
    expect(parseLoginRateAttempts("10")).toBe(10);
    for (const bad of ["abc", "NaN", "-5", "3.5", "1e999", " 7", "7 ", "0x10", "", "007", "+7", "11", "999999999999999999999"]) {
      expect(parseLoginRateAttempts(bad)).toBeNull();
    }
  });
});
