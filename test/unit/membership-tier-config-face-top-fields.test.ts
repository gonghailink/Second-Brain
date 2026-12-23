import { describe, expect, it } from "vitest";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-tier-config.js";

// Cockpit face top-level all-tier field lists (数值配置驾驶舱面
// 顶层全档字段名单): the admin face derives configured /
// unconfigured / ever_changed / never_changed fields (tier:field
// qualified + 档位·字段 zh), but the cockpit face only carried
// counts — which fields across all tiers are changed / still
// default / ever / never had to be rebuilt by consumers scanning
// per-tier marks and rebuilding zh labels, drifting from counts.
// It also lacked unconfigured_field_count entirely. Derive all
// four lists + zh server-side from the same per-tier marks,
// counts from list lengths; frontend pins exact, footer renders
// the configured list. Values stay admin-settable, price=null.
describe("tier-config face top-level all-tier field lists", () => {
  it("default: configured/ever empty, unconfigured/never all 20", () => {
    const r: any = planTierConfigFace();
    expect(r.configured_fields).toEqual([]);
    expect(r.configured_fields_zh).toBe("");
    expect(r.ever_changed_fields).toEqual([]);
    expect(r.ever_changed_fields_zh).toBe("");
    expect(r.unconfigured_field_count).toBe(20);
    expect(r.unconfigured_fields).toHaveLength(20);
    expect(r.unconfigured_fields[0]).toBe("free:storage_quota_bytes");
    expect(r.never_changed_fields).toEqual(r.unconfigured_fields);
    expect(r.unconfigured_fields_zh).toContain("免费档·储存容量");
    expect(r.never_changed_fields_zh).toBe(r.unconfigured_fields_zh);
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(client.renderTierConfig(r)).toContain("仍默认20项");
  });

  it("set then reverted: configured empty, ever names the field", () => {
    const set: any = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T18:00:00+08:00", reason: "数值可设置",
    });
    expect(set.ok).toBe(true);
    const mid: any = planTierConfigFace(set.config);
    expect(mid.configured_fields).toEqual(["medium:iot_device_quota"]);
    expect(mid.configured_fields_zh).toBe("中级档·万物互联设备台数");
    expect(mid.unconfigured_field_count).toBe(19);
    expect(client.renderTierConfig(mid)).toContain("已改字段名单中级档·万物互联设备台数");
    const back: any = adminSetTierValue(set.config, {
      actor_is_admin: true, actor: "owner", field: "medium:iot_device_quota",
      value: 5, at: "2026-12-23T18:01:00+08:00", reason: "改回默认",
    });
    expect(back.ok).toBe(true);
    const r: any = planTierConfigFace(back.config);
    expect(r.configured_fields).toEqual([]);
    expect(r.unconfigured_fields).toContain("medium:iot_device_quota");
    expect(r.ever_changed_fields).toEqual(["medium:iot_device_quota"]);
    expect(r.ever_changed_fields_zh).toBe("中级档·万物互联设备台数");
    expect(r.never_changed_fields).toHaveLength(19);
    expect(r.never_changed_fields).not.toContain("medium:iot_device_quota");
  });

  it("frontend refuses tampered top-level lists fail-closed", () => {
    const r: any = planTierConfigFace();
    expect(() => client.validateTierConfig({ ...r, configured_fields: ["medium:iot_device_quota"] })).toThrow();
    expect(() => client.validateTierConfig({ ...r, ever_changed_fields_zh: "中级档·万物互联设备台数" })).toThrow();
    expect(() => client.validateTierConfig({ ...r, unconfigured_field_count: 19 })).toThrow();
    expect(() => client.validateTierConfig({ ...r, never_changed_fields: r.never_changed_fields.slice(1) })).toThrow();
  });

  it("invalid config: lists honest null, frontend pins null", () => {
    const c: any = defaultTierConfig();
    c.tiers.medium.iot_device_quota = 999; // silent edit
    const r: any = planTierConfigFace(c);
    expect(r.config_valid).toBe(false);
    expect(r.configured_fields).toBeNull();
    expect(r.unconfigured_fields).toBeNull();
    expect(r.ever_changed_fields).toBeNull();
    expect(r.never_changed_fields).toBeNull();
    expect(r.unconfigured_field_count).toBeNull();
    expect(() => client.validateTierConfig({ ...r, configured_fields: [] })).toThrow();
    expect(client.renderTierConfig(r)).toContain("不显示任何数值");
  });
});
