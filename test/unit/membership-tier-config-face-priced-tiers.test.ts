import { describe, expect, it } from "vitest";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-tier-config.js";

// Cockpit face priced-tier naming (数值配置驾驶舱面已定价档):
// the admin face names priced_paid_tier_count, but the cockpit
// face only exposed per-tier price_cents and its footer
// hardcoded 价格待定 — after the admin sets monthly numerics
// the footer still claimed no price was set. Derive priced /
// unpriced paid tiers single-source; still never on sale
// (price=null, purchasable=false, sellable=0).
const set = (config: any, field: string, value: any, at: string) => {
  const r: any = adminSetTierValue(config, {
    actor_is_admin: true, actor: "owner", field, value, at,
    reason: "数值可设置",
  });
  expect(r.ok).toBe(true);
  return r.config;
};

describe("tier-config face priced tiers", () => {
  it("default: no paid tier priced, footer 价格待定 honest", () => {
    const r: any = planTierConfigFace();
    expect(r.priced_paid_tiers).toEqual([]);
    expect(r.priced_paid_tier_count).toBe(0);
    expect(r.priced_paid_tiers_zh).toBe("");
    expect(r.unpriced_paid_tiers).toEqual(["entry", "medium", "advanced"]);
    expect(r.unpriced_paid_tier_count).toBe(3);
    expect(r.unpriced_paid_tiers_zh).toBe("入门档、中级档、高级档");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(client.renderTierConfig(r)).toContain("价格待定");
  });

  it("names priced vs unpriced paid tiers, footer follows", () => {
    let c = set(defaultTierConfig(), "entry:monthly_cents", 1200,
      "2026-12-23T19:40:00+08:00");
    c = set(c, "advanced:monthly_cents", 5500,
      "2026-12-23T19:40:30+08:00");
    const r: any = planTierConfigFace(c);
    expect(r.priced_paid_tiers).toEqual(["entry", "advanced"]);
    expect(r.priced_paid_tier_count).toBe(2);
    expect(r.priced_paid_tiers_zh).toBe("入门档、高级档");
    expect(r.unpriced_paid_tiers).toEqual(["medium"]);
    expect(r.unpriced_paid_tier_count).toBe(1);
    expect(r.unpriced_paid_tiers_zh).toBe("中级档");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    const html = client.renderTierConfig(r);
    expect(html).toContain("月价已设定2/3档（入门档、高级档），仍未开售");
    expect(html).not.toContain("<span>价格待定</span>");
  });

  it("all priced then cleared back: lists follow config", () => {
    let c = set(defaultTierConfig(), "entry:monthly_cents", 1200,
      "2026-12-23T19:40:00+08:00");
    c = set(c, "medium:monthly_cents", 2500, "2026-12-23T19:40:30+08:00");
    c = set(c, "advanced:monthly_cents", 5500, "2026-12-23T19:41:00+08:00");
    let r: any = planTierConfigFace(c);
    expect(r.priced_paid_tier_count).toBe(3);
    expect(r.unpriced_paid_tiers).toEqual([]);
    expect(r.unpriced_paid_tiers_zh).toBe("");
    c = set(c, "medium:monthly_cents", null, "2026-12-23T19:41:30+08:00");
    r = planTierConfigFace(c);
    expect(r.priced_paid_tiers).toEqual(["entry", "advanced"]);
    expect(client.validateTierConfig(r)).toBe(r);
  });

  it("frontend refuses tampered priced lists fail-closed", () => {
    const c = set(defaultTierConfig(), "entry:monthly_cents", 1200,
      "2026-12-23T19:40:00+08:00");
    const r: any = planTierConfigFace(c);
    const bad = (patch: any) => expect(() =>
      client.validateTierConfig({ ...r, ...patch })).toThrow();
    bad({ priced_paid_tiers: ["entry", "medium"] });
    bad({ priced_paid_tier_count: 3 });
    bad({ priced_paid_tiers_zh: "入门档、中级档" });
    bad({ unpriced_paid_tiers: ["advanced"] });
    bad({ unpriced_paid_tier_count: 0 });
    bad({ unpriced_paid_tiers_zh: "" });
    const d: any = planTierConfigFace();
    expect(() => client.validateTierConfig({
      ...d, priced_paid_tiers: ["entry"], priced_paid_tier_count: 1,
      priced_paid_tiers_zh: "入门档",
    })).toThrow();
  });

  it("invalid config: priced lists null in refusal face", () => {
    const c: any = defaultTierConfig();
    c.tiers.medium.iot_device_quota = 999;
    const r: any = planTierConfigFace(c);
    expect(r.config_valid).toBe(false);
    expect(r.priced_paid_tiers).toBeNull();
    expect(r.priced_paid_tier_count).toBeNull();
    expect(r.unpriced_paid_tiers).toBeNull();
    expect(client.validateTierConfig(r)).toBe(r);
    expect(() => client.validateTierConfig({
      ...r, priced_paid_tiers: [],
    })).toThrow();
  });
});
