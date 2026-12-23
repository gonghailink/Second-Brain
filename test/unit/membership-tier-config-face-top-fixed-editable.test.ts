import { describe, expect, it } from "vitest";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-tier-config.js";

// Cockpit face top-level fixed/editable all-tier lists: the
// top level names configured/still-default/ever/never field
// lists (tier:field + zh), but fixed/editable exist only
// per-tier — the footer hardcoded 「月价免费档固定为零、付费
// 三档可设置」, stale the moment the fixed set changes, and
// fixed+editable=20 cannot reconcile at the top level.
// Derive both lists from the same per-tier marks; values
// stay configurable, price=null, sellable=0.
describe("tier-config face top fixed/editable lists", () => {
  it("names the 2 fixed and 18 editable tier-fields", () => {
    const r: any = planTierConfigFace();
    expect(r.fixed_tier_fields).toEqual([
      "free:data_source_quota", "free:monthly_cents",
    ]);
    expect(r.fixed_tier_field_count).toBe(2);
    expect(r.fixed_tier_fields_zh).toBe("免费档·数据源个数、免费档·月价");
    expect(r.editable_tier_field_count).toBe(18);
    expect(r.editable_tier_fields).toHaveLength(18);
    expect(r.editable_tier_fields).toContain("medium:iot_device_quota");
    expect(r.editable_tier_fields).not.toContain("free:monthly_cents");
    expect(r.editable_tier_fields_zh).toContain("中级档·万物互联设备台数");
    expect(r.fixed_tier_field_count + r.editable_tier_field_count).toBe(20);
    const html = client.renderTierConfig(r);
    expect(html).toContain("固定不可改2项（免费档·数据源个数、免费档·月价）");
    expect(html).toContain("可改18项");
    expect(html).not.toContain("月价免费档固定为零、付费三档可设置");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });

  it("lists unchanged by admin numeric changes", () => {
    const c: any = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner",
      field: "medium:iot_device_quota", value: 8,
      at: "2026-12-23T19:55:00+08:00", reason: "数值可设置",
    });
    expect(c.ok).toBe(true);
    const r: any = planTierConfigFace(c.config);
    expect(r.fixed_tier_field_count).toBe(2);
    expect(r.editable_tier_field_count).toBe(18);
    expect(client.validateTierConfig(r)).toBe(r);
  });

  it("frontend refuses tampered top fixed/editable fail-closed", () => {
    const d: any = planTierConfigFace();
    expect(() => client.validateTierConfig({
      ...d, fixed_tier_fields: [],
    })).toThrow();
    expect(() => client.validateTierConfig({
      ...d, fixed_tier_fields_zh: "免费档·月价",
    })).toThrow();
    expect(() => client.validateTierConfig({
      ...d, editable_tier_field_count: 20,
    })).toThrow();
    expect(() => client.validateTierConfig({
      ...d, editable_tier_fields_zh: "",
    })).toThrow();
  });

  it("invalid config exposes null top fixed/editable", () => {
    const bad: any = defaultTierConfig();
    bad.tiers.free.monthly_cents = 100;
    const r: any = planTierConfigFace(bad);
    expect(r.ok).toBe(false);
    expect(r.fixed_tier_fields).toBeNull();
    expect(r.fixed_tier_field_count).toBeNull();
    expect(r.fixed_tier_fields_zh).toBeNull();
    expect(r.editable_tier_fields).toBeNull();
    expect(r.editable_tier_field_count).toBeNull();
    expect(r.editable_tier_fields_zh).toBeNull();
    expect(client.validateTierConfig(r)).toBe(r);
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });
});
