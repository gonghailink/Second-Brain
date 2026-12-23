import { describe, expect, it } from "vitest";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-tier-config.js";

// Per-field tier lists zh single source (数值配置逐字段档位
// 中文名单源): editable_fields already derives ever/never
// tiers + zh, but configured tiers had no zh and the
// still-default / fixed / editable tier lists had no zh (and
// still-default tiers were missing entirely) — consumers had
// to rebuild zh from their own label map and recount the
// complement, drifting from the marks. Derive all server-side
// from the same per-tier marks; frontend pins exact and the
// footer renders configured field tiers from backend zh.
// Values stay admin-settable, price=null, sellable=0.
const field = (r: any, name: string) =>
  r.editable_fields.find((f: any) => f.field === name);

describe("tier-config face per-field tier lists zh", () => {
  it("default: configured empty, still-default all tiers named", () => {
    const r: any = planTierConfigFace();
    const iot = field(r, "iot_device_quota");
    expect(iot.configured_tiers).toEqual([]);
    expect(iot.configured_tiers_zh).toBe("");
    expect(iot.unconfigured_tiers).toEqual(["free", "entry", "medium", "advanced"]);
    expect(iot.unconfigured_tier_count).toBe(4);
    expect(iot.unconfigured_tiers_zh).toBe("免费档、入门档、中级档、高级档");
    const price = field(r, "monthly_cents");
    expect(price.fixed_tiers).toEqual(["free"]);
    expect(price.fixed_tiers_zh).toBe("免费档");
    expect(price.editable_tiers_zh).toBe("入门档、中级档、高级档");
    const data = field(r, "data_source_quota");
    expect(data.fixed_tiers_zh).toBe("免费档");
    expect(data.editable_tiers_zh).toBe("入门档、中级档、高级档");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(client.renderTierConfig(r)).toContain("暂无字段已改档位");
  });

  it("set then reverted: configured zh names tier, revert returns to still-default", () => {
    const set: any = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T19:20:00+08:00", reason: "数值可设置",
    });
    expect(set.ok).toBe(true);
    const mid: any = planTierConfigFace(set.config);
    const iot = field(mid, "iot_device_quota");
    expect(iot.configured_tiers_zh).toBe("中级档");
    expect(iot.unconfigured_tiers).toEqual(["free", "entry", "advanced"]);
    expect(iot.unconfigured_tiers_zh).toBe("免费档、入门档、高级档");
    expect(client.renderTierConfig(mid)).toContain("已改字段档位万物互联设备台数（中级档）");
    const back: any = adminSetTierValue(set.config, {
      actor_is_admin: true, actor: "owner", field: "medium:iot_device_quota",
      value: 5, at: "2026-12-23T19:21:00+08:00", reason: "改回默认",
    });
    expect(back.ok).toBe(true);
    const r: any = planTierConfigFace(back.config);
    const iot2 = field(r, "iot_device_quota");
    expect(iot2.configured_tiers_zh).toBe("");
    expect(iot2.unconfigured_tiers).toContain("medium");
    expect(iot2.ever_changed_tiers_zh).toBe("中级档");
  });

  it("frontend refuses tampered per-field tier zh fail-closed", () => {
    const r: any = planTierConfigFace();
    const tamper = (name: string, patch: any) => ({
      ...r,
      editable_fields: r.editable_fields.map((f: any) =>
        f.field === name ? { ...f, ...patch } : f),
    });
    expect(() => client.validateTierConfig(tamper("iot_device_quota", { configured_tiers_zh: "中级档" }))).toThrow();
    expect(() => client.validateTierConfig(tamper("iot_device_quota", { unconfigured_tiers: ["free"] }))).toThrow();
    expect(() => client.validateTierConfig(tamper("monthly_cents", { fixed_tiers_zh: "" }))).toThrow();
    expect(() => client.validateTierConfig(tamper("monthly_cents", { editable_tiers_zh: "免费档" }))).toThrow();
  });

  it("invalid config: per-field tier zh honest null, frontend pins null", () => {
    const c: any = defaultTierConfig();
    c.tiers.medium.iot_device_quota = 999;
    const r: any = planTierConfigFace(c);
    expect(r.config_valid).toBe(false);
    const iot = field(r, "iot_device_quota");
    expect(iot.configured_tiers_zh).toBeNull();
    expect(iot.unconfigured_tiers).toBeNull();
    expect(iot.unconfigured_tier_count).toBeNull();
    expect(iot.unconfigured_tiers_zh).toBeNull();
    expect(iot.fixed_tiers_zh).toBeNull();
    expect(iot.editable_tiers_zh).toBeNull();
    const tampered = {
      ...r,
      editable_fields: r.editable_fields.map((f: any) =>
        f.field === "iot_device_quota" ? { ...f, configured_tiers_zh: "" } : f),
    };
    expect(() => client.validateTierConfig(tampered)).toThrow();
    expect(client.renderTierConfig(r)).toContain("不显示任何数值");
  });
});
