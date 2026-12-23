import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

// 数值配置批量保存竞态: when another admin saves between this
// admin's read and the batch save, the storage guard throws
// tier_config_version_race. The route flattened that into 503
// config_save_failed — indistinguishable from the DB being
// down, so the admin retries blind instead of refreshing.
// A race is a version conflict: 409 + Chinese refresh reason +
// the current stored version when it can be re-read. Other
// save failures stay 503. Values stay admin-settable;
// price=null, sellable=0.
const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
const req = (body: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const batchBody = {
  changes: [
    { field: "medium:iot_device_quota", value: 8 },
    { field: "entry:group_quota", value: 1 },
  ],
  reason: "运营批量调数值",
  expected_version: 0,
};

function deps(saveError: Error, reload: () => Promise<unknown>) {
  let loads = 0;
  return {
    loadConfig: async () => {
      loads += 1;
      return loads === 1 ? defaultTierConfig() : reload();
    },
    saveConfig: async () => { throw saveError; },
    now: () => "2026-12-23T16:50:00+08:00",
  } as any;
}

describe("tier-config batch save race", () => {
  it("batch save race is 409 version_conflict with current version, not 503", async () => {
    const current: any = { ...defaultTierConfig(), version: 5 };
    const r = await handleTierConfigAdminRoute(
      req(batchBody), admin,
      deps(new Error("tier_config_version_race"), async () => current));
    expect(r.status).toBe(409);
    const b: any = await r.json();
    expect(b.ok).toBe(false);
    expect(b.reason).toBe("version_conflict");
    expect(b.reason_zh).toContain("刷新");
    expect(b.config_version).toBe(5);
  });

  it("single save race is also 409 version_conflict", async () => {
    const r = await handleTierConfigAdminRoute(
      req({ field: "medium:iot_device_quota", value: 8, reason: "扩容", expected_version: 0 }),
      admin,
      deps(new Error("tier_config_version_race"), async () => null));
    expect(r.status).toBe(409);
    const b: any = await r.json();
    expect(b.reason).toBe("version_conflict");
    expect(b.config_version).toBeUndefined();
  });

  it("race still 409 when re-reading current version fails", async () => {
    const r = await handleTierConfigAdminRoute(
      req(batchBody), admin,
      deps(new Error("tier_config_version_race"), async () => { throw new Error("db down"); }));
    expect(r.status).toBe(409);
    const b: any = await r.json();
    expect(b.reason).toBe("version_conflict");
  });

  it("non-race save failure stays 503 config_save_failed", async () => {
    const r = await handleTierConfigAdminRoute(
      req(batchBody), admin,
      deps(new Error("d1 unavailable"), async () => null));
    expect(r.status).toBe(503);
    const b: any = await r.json();
    expect(b.reason).toBe("config_save_failed");
    expect(b.reason_zh).toContain("未生效");
  });
});
