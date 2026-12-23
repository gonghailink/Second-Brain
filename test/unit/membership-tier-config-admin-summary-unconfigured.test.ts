import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
const req = (method: string, body?: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

// Admin face summary names configured/ever/never counts, but
// not the still-default count: 已改+仍默认=20 cannot be
// reconciled from the summary the admin actually reads, while
// the cockpit footer already names all four counts. A reverted
// field must read still-default in the summary too.
describe("tier-config admin summary still-default count", () => {
  it("summary names all four counts, reconciling to 20", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T19:26:00+08:00",
    };
    const fresh: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    expect(fresh.summary_zh).toContain("已改0项");
    expect(fresh.summary_zh).toContain("仍默认20项");
    expect(fresh.summary_zh).toContain("曾改0项");
    expect(fresh.summary_zh).toContain("从未改20项");
    const post = await handleTierConfigAdminRoute(req("POST", {
      field: "medium:iot_device_quota", value: 8, reason: "扩容",
    }), admin, deps);
    expect(post.status).toBe(200);
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    expect(b.summary_zh).toContain("已改1项");
    expect(b.summary_zh).toContain("仍默认19项");
    expect(b.summary_zh).toContain("曾改1项");
    expect(b.summary_zh).toContain("从未改19项");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });

  it("reverted field reads still-default and ever-changed in summary", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T19:26:00+08:00",
    };
    for (const value of [8, 5]) {
      const post = await handleTierConfigAdminRoute(req("POST", {
        field: "medium:iot_device_quota", value, reason: "调测",
      }), admin, deps);
      expect(post.status).toBe(200);
    }
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    expect(b.summary_zh).toContain("已改0项");
    expect(b.summary_zh).toContain("仍默认20项");
    expect(b.summary_zh).toContain("曾改1项");
    expect(b.summary_zh).toContain("从未改19项");
  });
});
