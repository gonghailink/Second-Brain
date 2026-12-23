import { describe, expect, it } from "vitest";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-tier-config.js";

// Cockpit face per-tier fixed/editable Chinese names (数值配置
// 驾驶舱面逐档固定/可改字段中文单源): every other per-tier
// field list (configured/still-default/ever/never) carries
// count + Chinese names single-source, but fixed_fields and
// editable_field_names were machine names only — the frontend
// hardcoded 「免费档无数据接口、月价固定为零不可改」, so a
// changed fixed set would render a stale claim. Derive
// count + zh from the same marks; values stay configurable,
// price=null, sellable=0.
describe("tier-config face per-tier fixed/editable zh", () => {
  it("free tier names fixed 数据源个数、月价, paid tiers none", () => {
    const r: any = planTierConfigFace();
    const free = r.tiers[0];
    expect(free.fixed_fields).toEqual(["data_source_quota", "monthly_cents"]);
    expect(free.fixed_field_count).toBe(2);
    expect(free.fixed_fields_zh).toBe("数据源个数、月价");
    expect(free.editable_field_count).toBe(3);
    expect(free.editable_fields_zh).toBe("储存容量、万物互联设备台数、群数量");
    for (const t of r.tiers.slice(1)) {
      expect(t.fixed_field_count).toBe(0);
      expect(t.fixed_fields_zh).toBe("");
      expect(t.editable_field_count).toBe(5);
      expect(t.editable_fields_zh).toBe(
        "储存容量、万物互联设备台数、群数量、数据源个数、月价");
    }
    const html = client.renderTierConfig(r);
    expect(html).toContain("固定不可改（数据源个数、月价）");
    expect(html).not.toContain("免费档无数据接口、月价固定为零不可改");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });

  it("fixed/editable marks unchanged by admin numeric changes", () => {
    const c: any = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner",
      field: "medium:iot_device_quota", value: 8,
      at: "2026-12-23T19:50:00+08:00", reason: "数值可设置",
    });
    expect(c.ok).toBe(true);
    const r: any = planTierConfigFace(c.config);
    expect(r.tiers[0].fixed_fields_zh).toBe("数据源个数、月价");
    expect(r.tiers[2].editable_field_count).toBe(5);
    expect(client.validateTierConfig(r)).toBe(r);
  });

  it("frontend refuses tampered fixed/editable zh fail-closed", () => {
    const d: any = planTierConfigFace();
    const tiers = d.tiers.map((t: any, i: number) => i === 0
      ? { ...t, fixed_fields_zh: "月价" } : t);
    expect(() => client.validateTierConfig({ ...d, tiers })).toThrow();
    const tiers2 = d.tiers.map((t: any, i: number) => i === 1
      ? { ...t, editable_field_count: 4 } : t);
    expect(() => client.validateTierConfig({ ...d, tiers: tiers2 })).toThrow();
    const tiers3 = d.tiers.map((t: any, i: number) => i === 0
      ? { ...t, editable_fields_zh: "储存容量" } : t);
    expect(() => client.validateTierConfig({ ...d, tiers: tiers3 })).toThrow();
  });

  it("invalid config exposes no fixed/editable names", () => {
    const bad: any = defaultTierConfig();
    bad.tiers.free.monthly_cents = 100;
    const r: any = planTierConfigFace(bad);
    expect(r.ok).toBe(false);
    expect(r.tiers).toEqual([]);
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });
});
