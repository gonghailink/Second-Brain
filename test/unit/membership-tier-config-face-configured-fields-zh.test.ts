import { describe, expect, it } from "vitest";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-tier-config.js";

// Per-tier configured / still-default Chinese field names
// (数值配置逐档已改/仍默认中文名单): ever/never names are
// backend single-source, but configured/unconfigured names
// were rebuilt in the frontend from its own label map, so a
// drifted label rendered a different field than the backend
// marks with no reconciliation. Derive both names server-side
// from the same marks; frontend pins them exact, renders the
// backend strings. Values stay admin-settable, price=null.
function set(cfg: any, field: string, value: any, at: string) {
  const r: any = adminSetTierValue(cfg, {
    actor_is_admin: true, actor: "owner", field, value, at,
    reason: "test",
  });
  expect(r.ok).toBe(true);
  return r.config;
}

describe("tier-config face per-tier configured fields zh", () => {
  it("default: configured zh empty, unconfigured zh all fields", () => {
    const r: any = planTierConfigFace();
    for (const t of r.tiers) {
      expect(t.configured_fields_zh).toBe("");
      expect(t.unconfigured_fields_zh).toBe(
        "储存容量、万物互联设备台数、群数量、数据源个数、月价");
    }
    expect(client.renderTierConfig(r)).toContain("默认值");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });

  it("changed tier names configured and still-default fields, rendered from backend", () => {
    let cfg: any = defaultTierConfig();
    cfg = set(cfg, "medium:iot_device_quota", 8, "2026-12-23T16:40:00+08:00");
    cfg = set(cfg, "medium:group_quota", 3, "2026-12-23T16:41:00+08:00");
    const r: any = planTierConfigFace(cfg);
    const medium = r.tiers[2];
    expect(medium.configured_fields_zh).toBe("万物互联设备台数、群数量");
    expect(medium.unconfigured_fields_zh).toBe("储存容量、数据源个数、月价");
    const html = client.renderTierConfig(r);
    expect(html).toContain("管理员设置（万物互联设备台数、群数量）");
    expect(html).toContain("仍默认（储存容量、数据源个数、月价）");
  });

  it("reverted value: configured zh empty again, unconfigured zh full", () => {
    let cfg: any = defaultTierConfig();
    cfg = set(cfg, "medium:iot_device_quota", 8, "2026-12-23T16:40:00+08:00");
    cfg = set(cfg, "medium:iot_device_quota", 5, "2026-12-23T16:42:00+08:00");
    const r: any = planTierConfigFace(cfg);
    expect(r.tiers[2].configured_fields_zh).toBe("");
    expect(r.tiers[2].unconfigured_fields_zh).toContain("万物互联设备台数");
    expect(r.tiers[2].ever_changed_fields_zh).toBe("万物互联设备台数");
  });

  it("tampered zh names refuse whole face fail-closed", () => {
    let cfg: any = defaultTierConfig();
    cfg = set(cfg, "medium:iot_device_quota", 8, "2026-12-23T16:40:00+08:00");
    const r: any = planTierConfigFace(cfg);
    const bad1 = JSON.parse(JSON.stringify(r));
    bad1.tiers[2].configured_fields_zh = "储存容量";
    expect(() => client.validateTierConfig(bad1)).toThrow();
    const bad2 = JSON.parse(JSON.stringify(r));
    bad2.tiers[2].unconfigured_fields_zh = "";
    expect(() => client.validateTierConfig(bad2)).toThrow();
    const bad3 = JSON.parse(JSON.stringify(r));
    delete bad3.tiers[0].configured_fields_zh;
    expect(() => client.validateTierConfig(bad3)).toThrow();
  });
});
