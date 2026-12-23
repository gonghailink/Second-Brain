import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Cards never named their relation to the current tier: a
// medium/advanced user saw lower cards carrying the same
// 价格待定/免费档 CTA as the upgrade card, reading as a
// separate purchase — against the superset rule (高档包含
// 低档所有功能). Backend names relation_zh per card single
// source (current / already included / above current);
// frontend pins it exact against current_tier and renders it.
describe("cockpit package page relation zh", () => {
  it("free user: current free, all paid above current, rendered", () => {
    const p: any = planPackagePage();
    expect(p.cards.map((c: any) => c.relation_zh)).toEqual([
      "当前套餐",
      "高于当前套餐",
      "高于当前套餐",
      "高于当前套餐",
    ]);
    expect(client.renderPackagePage(p)).toContain("高于当前套餐");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("medium/advanced: lower tiers already included, not re-buyable", () => {
    const medium: any = planPackagePage({
      iot_connect: true,
      storage_expanded: true,
    });
    expect(medium.cards.map((c: any) => c.relation_zh)).toEqual([
      "已包含在当前套餐内",
      "已包含在当前套餐内",
      "当前套餐",
      "高于当前套餐",
    ]);
    const advanced: any = planPackagePage({ admin: true });
    expect(advanced.cards.map((c: any) => c.relation_zh)).toEqual([
      "已包含在当前套餐内",
      "已包含在当前套餐内",
      "已包含在当前套餐内",
      "当前套餐",
    ]);
    expect(client.renderPackagePage(advanced)).toContain("已包含在当前套餐内");
  });
  it("invalid config still names relation; tamper fails closed", () => {
    const bad: any = planPackagePage({ config: null, iot_connect: true });
    expect(bad.config_valid).toBe(false);
    expect(bad.cards.map((c: any) => c.relation_zh)).toEqual([
      "已包含在当前套餐内",
      "当前套餐",
      "高于当前套餐",
      "高于当前套餐",
    ]);
    for (const mutate of [
      (p: any) => { p.cards[0].relation_zh = "高于当前套餐"; },
      (p: any) => { p.cards[2].relation_zh = "已包含在当前套餐内"; },
      (p: any) => { delete p.cards[1].relation_zh; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.validatePackagePage(p)).toThrow();
    }
  });
});
