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

// Admin face per-tier ever/never field lists: counts and
// per-field booleans existed, but which fields a tier ever
// touched (incl. reverted to default) vs never touched was
// not machine-readable as a list with zh names — consumers
// had to rescan booleans and rebuild labels, unlike the
// cockpit face lists.
describe("tier-config admin ever/never field lists", () => {
  it("reverted field named in ever list, rest in never list, zh single-source", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = c; },
      now: () => "2026-12-23T18:46:00+08:00",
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
    expect(medium.ever_changed_fields).toEqual(["iot_device_quota"]);
    expect(medium.ever_changed_fields_zh).toBe("物联设备台数");
    expect(medium.never_changed_fields).toEqual([
      "storage_quota_bytes", "group_quota", "data_source_quota", "monthly_cents",
    ]);
    expect(medium.never_changed_fields_zh).toBe("容量（字节）、群数量、数据源个数、月价（分）");
    expect(medium.ever_changed_fields.length).toBe(medium.ever_changed_count);
    expect(medium.never_changed_fields.length).toBe(medium.never_changed_count);
    const free = b.admin_fields.find((t: any) => t.tier === "free");
    expect(free.ever_changed_fields).toEqual([]);
    expect(free.ever_changed_fields_zh).toBe("");
    expect(free.never_changed_fields.length).toBe(5);
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });
});
