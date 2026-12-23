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

// Admin face per-tier configured/unconfigured field lists:
// ever/never lists landed, but which fields are currently
// tuned vs still at default was only a count + per-field
// booleans — consumers rescanned and rebuilt zh labels,
// unlike the cockpit face configured_fields_zh lists.
describe("tier-config admin configured/unconfigured field lists", () => {
  it("tuned field named in configured list, rest unconfigured, zh single-source", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T19:07:00+08:00",
    };
    const post = await handleTierConfigAdminRoute(req("POST", {
      changes: [{ field: "medium:iot_device_quota", value: 8 }],
      reason: "中档设备扩容",
    }), admin, deps);
    expect(post.status).toBe(200);
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    const medium = b.admin_fields.find((t: any) => t.tier === "medium");
    expect(medium.configured_fields).toEqual(["iot_device_quota"]);
    expect(medium.configured_fields_zh).toBe("物联设备台数");
    expect(medium.configured_fields.length).toBe(medium.configured_count);
    expect(medium.unconfigured_fields).toEqual([
      "storage_quota_bytes", "group_quota", "data_source_quota", "monthly_cents",
    ]);
    expect(medium.unconfigured_fields_zh).toBe("容量（字节）、群数量、数据源个数、月价（分）");
    expect(medium.unconfigured_count).toBe(4);
    expect(medium.configured_count + medium.unconfigured_count).toBe(5);
    const free = b.admin_fields.find((t: any) => t.tier === "free");
    expect(free.configured_fields).toEqual([]);
    expect(free.configured_fields_zh).toBe("");
    expect(free.unconfigured_fields.length).toBe(5);
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });

  it("reverted field leaves configured list, stays in ever list", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T19:07:00+08:00",
    };
    for (const value of [8, 5]) {
      const post = await handleTierConfigAdminRoute(req("POST", {
        changes: [{ field: "medium:iot_device_quota", value }],
        reason: "扩容后改回",
      }), admin, deps);
      expect(post.status).toBe(200);
    }
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    const medium = b.admin_fields.find((t: any) => t.tier === "medium");
    expect(medium.configured_fields).toEqual([]);
    expect(medium.unconfigured_fields).toContain("iot_device_quota");
    expect(medium.ever_changed_fields).toEqual(["iot_device_quota"]);
  });
});
