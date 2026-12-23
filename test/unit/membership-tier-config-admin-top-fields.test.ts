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

// Admin face top level: per-tier configured/ever/never lists
// landed, but the top level only counts them — which fields
// across all tiers are tuned / ever touched / never touched
// forced consumers to rescan four tiers and rebuild tier·field
// zh labels, drifting from the counts.
describe("tier-config admin top-level field lists", () => {
  it("qualified lists + zh single-source, counts from list lengths", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T19:12:00+08:00",
    };
    const post = await handleTierConfigAdminRoute(req("POST", {
      changes: [
        { field: "medium:iot_device_quota", value: 8 },
        { field: "entry:group_quota", value: 1 },
      ],
      reason: "扩容",
    }), admin, deps);
    expect(post.status).toBe(200);
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    expect(b.configured_fields).toEqual(["entry:group_quota", "medium:iot_device_quota"]);
    expect(b.configured_fields_zh).toBe("入门档·群数量、中级档·物联设备台数");
    expect(b.configured_fields.length).toBe(b.configured_field_count);
    expect(b.ever_changed_fields).toEqual(b.configured_fields);
    expect(b.ever_changed_fields_zh).toBe(b.configured_fields_zh);
    expect(b.ever_changed_fields.length).toBe(b.ever_changed_field_count);
    expect(b.never_changed_fields.length).toBe(18);
    expect(b.never_changed_fields.length).toBe(b.never_changed_field_count);
    expect(b.never_changed_fields).not.toContain("medium:iot_device_quota");
    expect(b.never_changed_fields_zh).toContain("免费档·容量（字节）");
    expect(b.ever_changed_field_count + b.never_changed_field_count).toBe(20);
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });

  it("reverted field leaves top configured, stays top ever; default face honest", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T19:12:00+08:00",
    };
    const fresh: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    expect(fresh.configured_fields).toEqual([]);
    expect(fresh.configured_fields_zh).toBe("");
    expect(fresh.ever_changed_fields).toEqual([]);
    expect(fresh.never_changed_fields.length).toBe(20);
    for (const value of [8, 5]) {
      const post = await handleTierConfigAdminRoute(req("POST", {
        changes: [{ field: "medium:iot_device_quota", value }],
        reason: "扩容后改回",
      }), admin, deps);
      expect(post.status).toBe(200);
    }
    const b: any = await (await handleTierConfigAdminRoute(req("GET"), admin, deps)).json();
    expect(b.configured_fields).toEqual([]);
    expect(b.ever_changed_fields).toEqual(["medium:iot_device_quota"]);
    expect(b.never_changed_fields).not.toContain("medium:iot_device_quota");
  });
});
