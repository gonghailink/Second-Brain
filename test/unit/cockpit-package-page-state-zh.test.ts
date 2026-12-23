import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Top-level state was machine-only (price_pending /
// config_invalid): the page summary named config numerics
// but never the sale state in words, so "not yet on sale"
// lived only in disabled buttons. Backend names state_zh
// single source; frontend pins it exact against state /
// config_valid and renders it — a tampered line claiming
// on-sale fails closed. price=null, sellable=0.
describe("cockpit package page state zh", () => {
  it("valid config: price pending, not yet on sale, rendered", () => {
    const p: any = planPackagePage();
    expect(p.state).toBe("price_pending");
    expect(p.state_zh).toBe("套餐状态：价格待定，尚未开售");
    expect(client.renderPackagePage(p)).toContain("套餐状态：价格待定，尚未开售");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("invalid config names invalid state, still not on sale", () => {
    const bad: any = planPackagePage({ config: null });
    expect(bad.state).toBe("config_invalid");
    expect(bad.state_zh).toBe("套餐状态：数值配置无效，尚未开售");
    expect(client.renderPackagePage(bad)).toContain("套餐状态：数值配置无效，尚未开售");
  });
  it("tampered/missing state line fails closed", () => {
    for (const mutate of [
      (p: any) => { p.state_zh = "套餐状态：已开售"; },
      (p: any) => { p.state_zh = "套餐状态：数值配置无效，尚未开售"; },
      (p: any) => { delete p.state_zh; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.validatePackagePage(p)).toThrow();
    }
  });
});
