import { describe, expect, it } from "vitest";
import {
  findForbiddenField,
  inspectMembershipRequest,
  isMembershipPath,
  membershipDenyResponse,
  MembershipRateLimiter,
  readBodyCapped,
  readBodyCappedUtf8,
} from "../../src/lib/membership-firewall";

const base = {
  contentType: "application/json",
  contentLength: 64,
  hasSession: true,
  origin: "https://brain.333200.xyz",
  selfOrigin: "https://brain.333200.xyz",
  csrfHeader: "1",
  signatureHeader: null,
  body: { package_id: "pkg_basic" },
};

describe("membership firewall gate", () => {
  it("allows the three narrow routes", () => {
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: "/cockpit/api/membership/intent" }).allow).toBe(true);
    expect(inspectMembershipRequest({ ...base, method: "GET", pathname: "/cockpit/api/membership/status" }).allow).toBe(true);
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: "/cockpit/api/membership/webhook", signatureHeader: "t=1,v1=x" }).allow).toBe(true);
  });

  it("hides internal membership surfaces behind generic 404", () => {
    for (const p of ["grant", "admin", "db", "orders", "direct_grant"]) {
      const v = inspectMembershipRequest({ ...base, method: "POST", pathname: `/cockpit/api/membership/${p}` });
      expect(v).toEqual({ allow: false, status: 404, reason: "not_found" });
    }
    expect(inspectMembershipRequest({ ...base, method: "GET", pathname: "/cockpit/api/membership/intent" }).allow).toBe(false);
    expect(inspectMembershipRequest({ ...base, method: "GET", pathname: "/cockpit/api/membership/.env" }).allow).toBe(false);
  });

  it("rejects smuggled entitlement fields, nested too", () => {
    for (const body of [{ price: 1 }, { nested: [{ is_admin: true }] }, { features: ["x"] }]) {
      const v = inspectMembershipRequest({ ...base, method: "POST", pathname: "/cockpit/api/membership/intent", body });
      expect(v.allow).toBe(false);
      if (!v.allow) expect(v.status).toBe(400);
    }
  });

  it("scan cannot be bypassed by respelling or deep nesting", () => {
    const intent = "/cockpit/api/membership/intent";
    for (const body of [
      { Price: 1 },
      { nested: [{ "IS-ADMIN": true }] },
      { user_id: "someone-else" },
      { workspaceId: "ws-other" },
    ]) {
      const v = inspectMembershipRequest({ ...base, method: "POST", pathname: intent, body });
      expect(v.allow).toBe(false);
      if (!v.allow) expect(v.status).toBe(400);
    }
    // Nest far past any plausible depth cap: still caught.
    let deep: unknown = { price: 1 };
    for (let i = 0; i < 40; i++) deep = { a: [deep] };
    expect(findForbiddenField(deep)).toBe("price");
    expect(findForbiddenField({ package_id: "pkg_basic" })).toBeNull();
  });

  it("intent body is a strict whitelist: only package_id", () => {
    const intent = "/cockpit/api/membership/intent";
    // Fields no blocklist enumerates must still be refused, not ignored.
    for (const body of [
      { package_id: "pkg_basic", coupon: "FREE100" },
      { package_id: "pkg_basic", channel: "stripe" },
      { package_id: "pkg_basic", discount: 100 },
      // Wire bodies arrive via JSON.parse, where __proto__ is an own key.
      JSON.parse('{"package_id":"pkg_basic","__proto__":{"isAdmin":true}}'),
      { package_id: "pkg_basic", nested: { anything: 1 } },
      [{ package_id: "pkg_basic" }],
      null,
      "pkg_basic",
      { package_id: 42 },
      { package_id: "" },
      { package_id: "x".repeat(129) },
      {},
    ]) {
      const v = inspectMembershipRequest({ ...base, method: "POST", pathname: intent, body });
      expect(v.allow).toBe(false);
      if (!v.allow) expect(v.status).toBe(400);
    }
    expect(
      inspectMembershipRequest({ ...base, method: "POST", pathname: intent, body: { package_id: "pkg_basic" } }).allow,
    ).toBe(true);
  });

  it("prefix boundary: sibling routes are not membership surface", () => {
    expect(isMembershipPath("/cockpit/api/membership")).toBe(true);
    expect(isMembershipPath("/cockpit/api/membership/intent")).toBe(true);
    expect(isMembershipPath("/cockpit/api/membership-status")).toBe(false);
    expect(isMembershipPath("/cockpit/api/membershipXYZ")).toBe(false);
  });

  it("encoded spellings are judged as the route the dispatcher runs", () => {
    // The cockpit faces dispatch on the canonical (decoded) spelling,
    // so an encoded membership path reaches intent/webhook — the gate
    // must judge the same spelling or brake/origin/CSRF/scan skip.
    for (const p of [
      "/cockpit/api/%6dembership/intent",
      "/cockpit/api/membership/%69ntent",
      "/cockpit%2fapi%2fmembership%2fintent",
      "/cockpit/api/x/../membership/intent",
    ]) {
      expect(isMembershipPath(p)).toBe(true);
      expect(inspectMembershipRequest({ ...base, method: "POST", pathname: p }).allow).toBe(true);
      expect(inspectMembershipRequest({ ...base, method: "POST", pathname: p, csrfHeader: null }))
        .toMatchObject({ status: 403 });
      expect(inspectMembershipRequest({ ...base, method: "POST", pathname: p, body: { price: 1 } }))
        .toMatchObject({ status: 400 });
    }
    // Encoded webhook still needs a signature; encoded internal
    // surfaces and probe markers stay generic 404.
    expect(inspectMembershipRequest({
      ...base, method: "POST", pathname: "/cockpit/api/membership/%77ebhook",
    })).toMatchObject({ status: 401 });
    expect(inspectMembershipRequest({
      ...base, method: "POST", pathname: "/cockpit/api/membership/%67rant",
    })).toEqual({ allow: false, status: 404, reason: "not_found" });
    expect(inspectMembershipRequest({
      ...base, method: "GET", pathname: "/cockpit/api/membership/%2eenv",
    })).toEqual({ allow: false, status: 404, reason: "not_found" });
    expect(isMembershipPath("/cockpit/api/membership%2dstatus")).toBe(false);
  });

  it("content-type must be exactly application/json, parameters allowed", () => {
    const intent = "/cockpit/api/membership/intent";
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: intent, contentType: "application/jsonx" })).toMatchObject({ status: 415 });
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: intent, contentType: "application/json; charset=utf-8" }).allow).toBe(true);
  });

  it("enforces session, origin, csrf, signature, type and size", () => {
    const intent = "/cockpit/api/membership/intent";
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: intent, hasSession: false })).toMatchObject({ status: 401 });
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: intent, origin: "https://evil.example" })).toMatchObject({ status: 403 });
    // Missing Origin must not skip the cross-origin check on the
    // state-changing intent route (browser POST always carries it);
    // a presence-only CSRF header alone is not the defence.
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: intent, origin: null })).toMatchObject({ status: 403 });
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: intent, selfOrigin: null })).toMatchObject({ status: 403 });
    // Status is a read: absent Origin stays allowed, mismatch still denied.
    expect(inspectMembershipRequest({ ...base, method: "GET", pathname: "/cockpit/api/membership/status", origin: null }).allow).toBe(true);
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: intent, csrfHeader: null })).toMatchObject({ status: 403 });
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: "/cockpit/api/membership/webhook" })).toMatchObject({ status: 401 });
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: intent, contentType: "text/plain" })).toMatchObject({ status: 415 });
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: intent, contentLength: 999_999 })).toMatchObject({ status: 413 });
  });

  it("rate limiter brakes bursts per key and resets by window", () => {
    let t = 0;
    const rl = new MembershipRateLimiter(3, () => t);
    expect([rl.check("a"), rl.check("a"), rl.check("a"), rl.check("a")]).toEqual([true, true, true, false]);
    expect(rl.check("b")).toBe(true);
    t = 61_000;
    expect(rl.check("a")).toBe(true);
  });

  it("rate limiter table stays bounded under key spray", () => {
    const rl = new MembershipRateLimiter(60, () => 0, 100);
    for (let i = 0; i < 5_000; i++) rl.check(`ip-${i}`);
    expect(rl.size).toBeLessThanOrEqual(100);
  });

  it("readBodyCapped measures the stream, not the header", async () => {
    const small = new Request("https://x.example/", { method: "POST", body: "hello" });
    expect(await readBodyCapped(small, 16)).toBe("hello");
    const big = new Request("https://x.example/", {
      method: "POST",
      body: "x".repeat(1_000),
    });
    expect(await readBodyCapped(big, 16)).toBeNull();
    const exact = new Request("https://x.example/", { method: "POST", body: "x".repeat(16) });
    expect(await readBodyCapped(exact, 16)).toBe("x".repeat(16));
  });

  it("strict UTF-8 body reader refuses invalid bytes, keeps valid U+FFFD", async () => {
    const enc = new TextEncoder();
    const mk = (bytes: Uint8Array) => new Request("https://x.example/", {
      method: "POST", body: bytes as BodyInit,
    });
    for (const bad of [0xff, 0xfe, 0xc3]) {
      const bytes = new Uint8Array([...enc.encode('{"reason":"'), bad, ...enc.encode('"}')]);
      expect(await readBodyCappedUtf8(mk(bytes), 64)).toEqual({
        ok: false, error: "invalid_utf8",
      });
    }
    expect(await readBodyCappedUtf8(mk(enc.encode('{"reason":"�"}')), 64)).toEqual({
      ok: true, text: '{"reason":"�"}',
    });
    expect(await readBodyCappedUtf8(mk(enc.encode("x".repeat(65))), 64)).toEqual({
      ok: false, error: "body_too_large",
    });
  });

  it("deny responses are private and CORS-free (no denial oracle)", async () => {
    const res = membershipDenyResponse(404, "not_found");
    expect(res.status).toBe(404);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(((await res.json()) as any).error).toBe("not_found");
  });
});
