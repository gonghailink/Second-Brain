import { describe, expect, it } from "vitest";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-tier-config.js";

// Cockpit face top-level ever/never field counts (数值配置驾驶舱面
// 曾改/从未改总项数): the admin face already derives
// ever_changed_field_count / never_changed_field_count, but the
// cockpit face only carried configured_field_count — a value set
// then reverted read 已改0项 with no top-level trace that anything
// was ever touched, and consumers had to sum per-tier counts
// themselves where they can drift. Derive both totals server-side
// from the same audit marks; frontend pins them exact and renders
// 已改/曾改/从未改项数. Values stay admin-settable, price=null.
describe("tier-config face top-level ever/never field counts", () => {
  it("default config: ever 0, never 20, rendered in footer", () => {
    const r: any = planTierConfigFace();
    expect(r.configured_field_count).toBe(0);
    expect(r.ever_changed_field_count).toBe(0);
    expect(r.never_changed_field_count).toBe(20);
    const html = client.renderTierConfig(r);
    expect(html).toContain("已改0项");
    expect(html).toContain("曾改0项");
    expect(html).toContain("从未改20项");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });

  it("set then reverted: configured 0 but ever 1, never 19", () => {
    const set: any = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T18:00:00+08:00", reason: "数值可设置",
    });
    expect(set.ok).toBe(true);
    const back: any = adminSetTierValue(set.config, {
      actor_is_admin: true, actor: "owner", field: "medium:iot_device_quota",
      value: 5, at: "2026-12-23T18:01:00+08:00", reason: "改回默认",
    });
    expect(back.ok).toBe(true);
    const r: any = planTierConfigFace(back.config);
    expect(r.configured_field_count).toBe(0);
    expect(r.ever_changed_field_count).toBe(1);
    expect(r.never_changed_field_count).toBe(19);
    const html = client.renderTierConfig(r);
    expect(html).toContain("已改0项");
    expect(html).toContain("曾改1项");
    expect(html).toContain("从未改19项");
  });

  it("frontend refuses tampered top-level counts fail-closed", () => {
    const r: any = planTierConfigFace();
    expect(() => client.validateTierConfig({ ...r, ever_changed_field_count: 1 })).toThrow();
    expect(() => client.validateTierConfig({ ...r, never_changed_field_count: 19 })).toThrow();
    expect(() => client.validateTierConfig({ ...r, ever_changed_field_count: null })).toThrow();
  });

  it("invalid config: counts honest null, frontend pins null", () => {
    const c: any = defaultTierConfig();
    c.tiers.medium.iot_device_quota = 999; // silent edit
    const r: any = planTierConfigFace(c);
    expect(r.config_valid).toBe(false);
    expect(r.ever_changed_field_count).toBeNull();
    expect(r.never_changed_field_count).toBeNull();
    expect(() => client.validateTierConfig({ ...r, ever_changed_field_count: 0 })).toThrow();
    expect(client.renderTierConfig(r)).toContain("不显示任何数值");
  });
});
