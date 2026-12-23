import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
const req = (body: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const batch = {
  changes: [
    { field: "medium:iot_device_quota", value: 8 },
    { field: "entry:group_quota", value: 1 },
  ],
  reason: "运营批量调数值",
  expected_version: 0,
};

// 保存回读验收: the apply receipt says 已生效, so a save that
// resolves without actually landing (silent no-op, wrong row,
// unreadable read-back) must never be reported as applied.
describe("数值配置批量保存回读验收", () => {
  it("batch save resolving without landing refuses 503, never 已生效", async () => {
    const stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async () => { /* resolves, persists nothing */ },
      now: () => "2026-12-23T16:50:00+08:00",
    };
    const r = await handleTierConfigAdminRoute(req(batch), admin, deps);
    expect(r.status).toBe(503);
    const b: any = await r.json();
    expect(b.ok).toBe(false);
    expect(b.reason).toBe("config_save_failed");
    expect(b.reason_zh).toBe("档位数值保存失败，未生效");
    expect(JSON.stringify(b)).not.toContain("已生效");
  });

  it("batch save landing a different config refuses 503", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => {
        stored = JSON.parse(JSON.stringify(c));
        stored.tiers.medium.iot_device_quota = 99; // landed wrong
      },
      now: () => "2026-12-23T16:50:00+08:00",
    };
    const r = await handleTierConfigAdminRoute(req(batch), admin, deps);
    expect(r.status).toBe(503);
    const b: any = await r.json();
    expect(b.reason).toBe("config_save_failed");
  });

  it("batch save with unreadable read-back refuses 503, does not claim applied", async () => {
    let loads = 0;
    const deps = {
      loadConfig: async () => {
        loads += 1;
        if (loads > 1) throw new Error("d1 down on read-back");
        return defaultTierConfig();
      },
      saveConfig: async () => {},
      now: () => "2026-12-23T16:50:00+08:00",
    };
    const r = await handleTierConfigAdminRoute(req(batch), admin, deps);
    expect(r.status).toBe(503);
    const b: any = await r.json();
    expect(b.reason).toBe("config_save_failed");
    expect(JSON.stringify(b)).not.toContain("已生效");
  });

  it("single save resolving without landing refuses 503 same gate", async () => {
    const stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async () => {},
      now: () => "2026-12-23T16:50:00+08:00",
    };
    const r = await handleTierConfigAdminRoute(
      req({ field: "medium:iot_device_quota", value: 8, reason: "调数值" }),
      admin, deps);
    expect(r.status).toBe(503);
    const b: any = await r.json();
    expect(b.reason).toBe("config_save_failed");
  });

  it("batch save landing exactly (JSON round-trip) applies 200 已生效", async () => {
    let stored: any = defaultTierConfig();
    const deps = {
      loadConfig: async () => stored,
      saveConfig: async (c: any) => { stored = JSON.parse(JSON.stringify(c)); },
      now: () => "2026-12-23T16:50:00+08:00",
    };
    const r = await handleTierConfigAdminRoute(req(batch), admin, deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.config.version).toBe(2);
    expect(b.applied.summary_zh).toContain("批量修改2项已生效");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
  });
});
