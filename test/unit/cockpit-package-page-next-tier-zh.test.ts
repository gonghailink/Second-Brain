import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// The page named current and recommended tiers but never the
// next tier up: a free user is recommended medium yet the
// adjacent entry tier is named nowhere as the upgrade path,
// and an advanced user gets no "already highest" naming.
// Backend derives next_tier/_zh from card order single
// source (entitlement only, invalid config still names it);
// frontend pins the pair exact against current_tier.
describe("cockpit package page next tier zh", () => {
  it("each tier names the next one up, rendered", () => {
    const cases: Array<[any, string, string]> = [
      [{}, "entry", "下一档：入门档"],
      [{ iot_connect: true }, "medium", "下一档：中级档"],
      [
        { iot_connect: true, storage_expanded: true },
        "advanced",
        "下一档：高级档",
      ],
    ];
    for (const [input, tier, zh] of cases) {
      const p: any = planPackagePage(input);
      expect(p.next_tier).toBe(tier);
      expect(p.next_tier_zh).toBe(zh);
      expect(client.renderPackagePage(p)).toContain(zh);
      expect(p.price).toBeNull();
      expect(p.sellable).toBe(0);
    }
  });
  it("advanced is honestly highest; invalid config still names next; tamper fails closed", () => {
    const advanced: any = planPackagePage({ admin: true });
    expect(advanced.next_tier).toBeNull();
    expect(advanced.next_tier_zh).toBe("已是最高档");
    expect(client.renderPackagePage(advanced)).toContain("已是最高档");
    const bad: any = planPackagePage({ config: null });
    expect(bad.config_valid).toBe(false);
    expect(bad.next_tier).toBe("entry");
    expect(bad.next_tier_zh).toBe("下一档：入门档");
    for (const mutate of [
      (p: any) => { p.next_tier = "advanced"; },
      (p: any) => { p.next_tier_zh = "下一档：高级档"; },
      (p: any) => { p.next_tier = null; },
      (p: any) => { delete p.next_tier_zh; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.validatePackagePage(p)).toThrow();
    }
    const q: any = JSON.parse(JSON.stringify(advanced));
    q.next_tier = "medium";
    q.next_tier_zh = "下一档：中级档";
    expect(() => client.validatePackagePage(q)).toThrow();
  });
});
