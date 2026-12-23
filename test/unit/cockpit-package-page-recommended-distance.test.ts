import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// The page names both the recommended tier (medium) and the
// next tier, but never how far the recommendation sits above
// the current tier: a free user is recommended medium while
// the next tier is entry, so the recommendation silently
// skips a tier with nothing naming the skip. Backend derives
// recommended_tiers_above/_zh from the card badge single
// source; frontend pins the pair exact against current_tier.
describe("cockpit package page recommended distance", () => {
  it("free recommendation skips entry and says so; entry recommendation is the next tier", () => {
    const free: any = planPackagePage();
    expect(free.recommended_tiers_above).toBe(2);
    expect(free.recommended_tiers_above_zh).toBe(
      "推荐套餐在当前之上2档（跳过入门档）",
    );
    expect(client.renderPackagePage(free)).toContain(
      "推荐套餐在当前之上2档（跳过入门档）",
    );
    const entry: any = planPackagePage({ iot_connect: true });
    expect(entry.recommended_tiers_above).toBe(1);
    expect(entry.recommended_tiers_above_zh).toBe("推荐套餐即下一档");
    expect(client.renderPackagePage(entry)).toContain("推荐套餐即下一档");
    expect(free.price).toBeNull();
    expect(free.sellable).toBe(0);
  });
  it("no recommendation honestly null; tamper fails closed", () => {
    for (const input of [
      { iot_connect: true, storage_expanded: true },
      { admin: true },
      { config: null },
    ]) {
      const p: any = planPackagePage(input as any);
      expect(p.recommended_tier).toBeNull();
      expect(p.recommended_tiers_above).toBeNull();
      expect(p.recommended_tiers_above_zh).toBeNull();
      expect(() => client.validatePackagePage(p)).not.toThrow();
    }
    for (const mutate of [
      (p: any) => { p.recommended_tiers_above = 1; },
      (p: any) => { p.recommended_tiers_above_zh = "推荐套餐即下一档"; },
      (p: any) => { p.recommended_tiers_above = null; p.recommended_tiers_above_zh = null; },
      (p: any) => { delete p.recommended_tiers_above_zh; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.validatePackagePage(p)).toThrow();
    }
    const q: any = JSON.parse(JSON.stringify(planPackagePage({ admin: true })));
    q.recommended_tiers_above = 2;
    q.recommended_tiers_above_zh = "推荐套餐在当前之上2档（跳过入门档）";
    expect(() => client.validatePackagePage(q)).toThrow();
  });
});
