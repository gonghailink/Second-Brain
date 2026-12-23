import { describe, expect, it } from "vitest";
import { planCockpitMembershipNumeric } from "../../src/lib/cockpit-membership-numeric-face-core";
import { adminSetTierValue, defaultTierConfig } from "../../src/lib/membership-tier-config-core";

describe("cockpit membership numeric face (values from config, never hardcoded)", () => {
  it("default config renders four zh rows, price pending, sellable=0", () => {
    const f: any = planCockpitMembershipNumeric(defaultTierConfig());
    expect(f.config_valid).toBe(true);
    expect(f.rows.map((r: any) => r.label_zh)).toEqual(["免费档", "入门档", "中级档", "高级档"]);
    expect(f.rows[2]).toMatchObject({ iot_device_quota: 5, group_quota: 1, configured: false });
    expect(f.rows[2].summary_zh).toContain("5台设备");
    expect(f.rows.map((r: any) => r.capacity_label)).toEqual(["4 MB", "300 MB", "1 GB", "10 GB"]);
    expect(f.rows[1].summary_zh).toContain("300 MB");
    expect(f.rows[3].summary_zh).toContain("全部数据");
    expect(f.price).toBeNull();
    expect(f.purchasable).toBe(false);
    expect(f.sellable).toBe(0);
  });

  it("admin-set values flow into the face without a release", () => {
    const r: any = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner", field: "medium:iot_device_quota", value: 8,
      at: "2026-12-23T16:45:00+08:00", reason: "数值可设置",
    });
    expect(r.ok).toBe(true);
    const f: any = planCockpitMembershipNumeric(r.config);
    expect(f.rows[2].iot_device_quota).toBe(8);
    expect(f.rows[2].summary_zh).toContain("8台设备");
    expect(f.rows[2].configured).toBe(true);
    expect(f.config_version).toBe(1);
    expect(f.summary_zh).toContain("管理员设置");
  });

  it("tampered config fails closed: no rows, no fake numbers", () => {
    const c: any = defaultTierConfig();
    c.tiers.medium.iot_device_quota = 999; // silent edit, audit untouched
    const f: any = planCockpitMembershipNumeric(c);
    expect(f.config_valid).toBe(false);
    expect(f.rows).toEqual([]);
    expect(f.price).toBeNull();
    expect(f.sellable).toBe(0);
  });
});

describe("capacity label exactness (admin-set bytes never rounded away)", () => {
  it("non-round admin capacity renders exact bytes, not rounded MB", () => {
    const r: any = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner", field: "entry:storage_quota_bytes",
      value: 300 * 1024 * 1024 + 12345,
      at: "2026-12-23T16:52:00+08:00", reason: "数值可设置",
    });
    expect(r.ok).toBe(true);
    const f: any = planCockpitMembershipNumeric(r.config);
    expect(f.rows[1].capacity_label).toBe(`${300 * 1024 * 1024 + 12345} 字节`);
    expect(f.rows[1].summary_zh).toContain("字节");
    expect(f.rows[1].summary_zh).not.toContain("300 MB");
  });
});

describe("invalid config named reason (parity with package page / tier-config face)", () => {
  it("tampered config exposes config_invalid_reason, valid exposes null", () => {
    const okF: any = planCockpitMembershipNumeric(defaultTierConfig());
    expect(okF.config_invalid_reason).toBeNull();
    const c: any = defaultTierConfig();
    c.tiers.medium.iot_device_quota = 999;
    const f: any = planCockpitMembershipNumeric(c);
    expect(f.config_valid).toBe(false);
    expect(typeof f.config_invalid_reason).toBe("string");
    expect(f.config_invalid_reason.length).toBeGreaterThan(0);
    expect(f.rows).toEqual([]);
  });
  it("missing config fails closed as config_missing, never throws", () => {
    const f: any = planCockpitMembershipNumeric(null as any);
    expect(f.config_valid).toBe(false);
    expect(f.config_invalid_reason).toBe("config_missing");
    expect(f.rows).toEqual([]);
    expect(f.price).toBeNull();
    expect(f.sellable).toBe(0);
  });
});
