import { describe, expect, it } from "vitest";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-tier-config.js";

// Cockpit face summary counts (数值配置驾驶舱面摘要四计数):
// the admin face summary names 已改/仍默认/曾改/从未改 counts
// from the same top-level lists, but the cockpit face summary
// was a static sentence with no counts — a consumer reading
// summary_zh alone could not reconcile 已改+仍默认=20, and a
// reverted field read the same summary as never touched.
// Derive the four counts into summary_zh server-side from the
// same top lists; frontend pins the exact derived sentence
// fail-closed. Values stay admin-settable, price=null.
const BASE =
  "四档数值可设置：容量、设备台数、群数量、数据源、价格全由管理员后台修改，改完即生效，不用重新发布版本，老用户权益不缩水";

describe("tier-config face summary counts", () => {
  it("default summary names 0/20/0/20", () => {
    const r: any = planTierConfigFace();
    expect(r.summary_zh).toBe(
      `${BASE}；已改0项，仍默认20项，曾改0项，从未改20项`,
    );
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(client.renderTierConfig(r)).toContain("已改0项");
  });

  it("set then reverted: summary counts follow the lists", () => {
    const set: any = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T19:30:00+08:00", reason: "数值可设置",
    });
    expect(set.ok).toBe(true);
    const mid: any = planTierConfigFace(set.config);
    expect(mid.summary_zh).toBe(
      `${BASE}；已改1项，仍默认19项，曾改1项，从未改19项`,
    );
    const back: any = adminSetTierValue(set.config, {
      actor_is_admin: true, actor: "owner", field: "medium:iot_device_quota",
      value: 5, at: "2026-12-23T19:31:00+08:00", reason: "改回默认",
    });
    expect(back.ok).toBe(true);
    const r: any = planTierConfigFace(back.config);
    // Reverted: still-default and ever-changed, never configured.
    expect(r.summary_zh).toBe(
      `${BASE}；已改0项，仍默认20项，曾改1项，从未改19项`,
    );
    expect(client.renderTierConfig(r)).toContain("曾改1项");
  });

  it("frontend refuses tampered summary counts fail-closed", () => {
    const r: any = planTierConfigFace();
    expect(() =>
      client.validateTierConfig({ ...r, summary_zh: BASE }),
    ).toThrow();
    expect(() =>
      client.validateTierConfig({
        ...r,
        summary_zh: `${BASE}；已改1项，仍默认19项，曾改1项，从未改19项`,
      }),
    ).toThrow();
    expect(() =>
      client.validateTierConfig({
        ...r,
        summary_zh: `${BASE}；已改0项，仍默认20项，曾改0项，从未改19项`,
      }),
    ).toThrow();
  });

  it("invalid config summary stays the refusal sentence", () => {
    const c: any = defaultTierConfig();
    c.tiers.medium.iot_device_quota = 999;
    const r: any = planTierConfigFace(c);
    expect(r.config_valid).toBe(false);
    expect(r.summary_zh).toBe("档位数值配置无效，已整面拒绝，不显示任何数值");
    expect(client.validateTierConfig(r)).toBe(r);
  });
});
