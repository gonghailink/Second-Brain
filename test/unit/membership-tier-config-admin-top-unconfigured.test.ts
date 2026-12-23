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

// Admin face top level names configured/ever/never fields, but
// the still-default complement is missing: which fields across
// all tiers remain at defaults forced consumers to complement
// (20 - configured) and rebuild tier·field zh labels, drifting
// from configured_field_count. A reverted field is still-default
// (and ever-changed), never configured.
describe("tier-config admin top-level unconfigured fields", () => {
  it("qualified list + zh single-source, count from list length", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T19:16:00+08:00",
    };
    const fresh: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    expect(fresh.unconfigured_fields.length).toBe(20);
    expect(fresh.unconfigured_field_count).toBe(20);
    expect(fresh.unconfigured_fields_zh).toContain("免费档·容量（字节）");
    const post = await handleTierConfigAdminRoute(req("POST", {
      changes: [
        { field: "medium:iot_device_quota", value: 8 },
        { field: "entry:group_quota", value: 1 },
      ],
      reason: "扩容",
    }), admin, deps);
    expect(post.status).toBe(200);
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    expect(b.unconfigured_fields.length).toBe(18);
    expect(b.unconfigured_fields.length).toBe(b.unconfigured_field_count);
    expect(b.unconfigured_fields).not.toContain("medium:iot_device_quota");
    expect(b.unconfigured_fields).not.toContain("entry:group_quota");
    expect(b.unconfigured_fields_zh).not.toContain("中级档·物联设备台数");
    expect(b.configured_field_count + b.unconfigured_field_count).toBe(20);
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });

  it("reverted field returns to top unconfigured, stays top ever", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T19:16:00+08:00",
    };
    for (const value of [8, 5]) {
      const post = await handleTierConfigAdminRoute(req("POST", {
        changes: [{ field: "medium:iot_device_quota", value }],
        reason: "扩容后改回",
      }), admin, deps);
      expect(post.status).toBe(200);
    }
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    expect(b.configured_fields).toEqual([]);
    expect(b.unconfigured_fields).toContain("medium:iot_device_quota");
    expect(b.unconfigured_fields.length).toBe(20);
    expect(b.ever_changed_fields).toEqual(["medium:iot_device_quota"]);
  });
});
