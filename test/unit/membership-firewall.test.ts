import { describe, expect, it } from "vitest";
import {
  inspectMembershipRequest,
  MembershipRateLimiter,
  readBodyCapped,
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

  it("enforces session, origin, csrf, signature, type and size", () => {
    const intent = "/cockpit/api/membership/intent";
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: intent, hasSession: false })).toMatchObject({ status: 401 });
    expect(inspectMembershipRequest({ ...base, method: "POST", pathname: intent, origin: "https://evil.example" })).toMatchObject({ status: 403 });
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
});
