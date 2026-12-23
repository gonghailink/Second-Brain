import { describe, expect, it } from "vitest";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-tier-config.js";

// Cockpit face config-source Chinese name (数值配置驾驶舱面
// 配置来源中文单源): the admin face carries config_source_zh,
// but this face only exposed the machine value
// (admin_set/default) and the footer never named the source —
// a reader could not tell default numerics from admin-set
// ones without decoding version/audit counts. Derive the
// Chinese name single-source from config_source; values stay
// configurable, price=null, sellable=0.
const set = (config: any, field: string, value: any, at: string) => {
  const r: any = adminSetTierValue(config, {
    actor_is_admin: true, actor: "owner", field, value, at,
    reason: "数值可设置",
  });
  expect(r.ok).toBe(true);
  return r.config;
};

describe("tier-config face config source zh", () => {
  it("default config names 默认配置（尚未修改）", () => {
    const r: any = planTierConfigFace();
    expect(r.config_source).toBe("default");
    expect(r.config_source_zh).toBe("默认配置（尚未修改）");
    expect(client.renderTierConfig(r)).toContain("默认配置（尚未修改）");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });

  it("admin-set config names 管理员已设定的配置, even reverted", () => {
    let c = set(defaultTierConfig(), "medium:iot_device_quota", 8,
      "2026-12-23T19:46:00+08:00");
    let r: any = planTierConfigFace(c);
    expect(r.config_source).toBe("admin_set");
    expect(r.config_source_zh).toBe("管理员已设定的配置");
    expect(client.renderTierConfig(r)).toContain("管理员已设定的配置");
    // Set back to the default 5: values read default again,
    // but the source is still admin-set (audit/version > 0).
    c = set(c, "medium:iot_device_quota", 5, "2026-12-23T19:46:30+08:00");
    r = planTierConfigFace(c);
    expect(r.configured_field_count).toBe(0);
    expect(r.config_source_zh).toBe("管理员已设定的配置");
    expect(client.validateTierConfig(r)).toBe(r);
  });

  it("frontend refuses tampered source zh fail-closed", () => {
    const d: any = planTierConfigFace();
    expect(() => client.validateTierConfig({
      ...d, config_source_zh: "管理员已设定的配置",
    })).toThrow();
    const c = set(defaultTierConfig(), "medium:iot_device_quota", 8,
      "2026-12-23T19:46:00+08:00");
    const r: any = planTierConfigFace(c);
    expect(() => client.validateTierConfig({
      ...r, config_source_zh: "默认配置（尚未修改）",
    })).toThrow();
    expect(() => client.validateTierConfig({
      ...r, config_source_zh: null,
    })).toThrow();
  });

  it("invalid config: source zh null in refusal face", () => {
    const c: any = defaultTierConfig();
    c.tiers.medium.iot_device_quota = 999;
    const r: any = planTierConfigFace(c);
    expect(r.config_valid).toBe(false);
    expect(r.config_source).toBeNull();
    expect(r.config_source_zh).toBeNull();
    expect(client.validateTierConfig(r)).toBe(r);
    expect(() => client.validateTierConfig({
      ...r, config_source_zh: "默认配置（尚未修改）",
    })).toThrow();
  });
});
