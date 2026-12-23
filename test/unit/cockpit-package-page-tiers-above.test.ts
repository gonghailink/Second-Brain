import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// The page named the next tier but never how many tiers sit
// above the current one: free (three upgrades to advanced)
// and medium (one) both read as merely "has a next tier", so
// the length of the upgrade path was invisible. Backend
// derives tiers_above_current/_zh from card order single
// source (entitlement only, invalid config still names it);
// frontend pins the pair exact against current_tier.
describe("cockpit package page tiers above current", () => {
  it("each tier names how many tiers remain above it, rendered", () => {
    const cases: Array<[any, number, string]> = [
      [{}, 3, "还可升3档到高级档"],
      [{ iot_connect: true }, 2, "还可升2档到高级档"],
      [
        { iot_connect: true, storage_expanded: true },
        1,
        "还可升1档到高级档",
      ],
    ];
    for (const [input, n, zh] of cases) {
      const p: any = planPackagePage(input);
      expect(p.tiers_above_current).toBe(n);
      expect(p.tiers_above_current_zh).toBe(zh);
      expect(client.renderPackagePage(p)).toContain(zh);
      expect(p.price).toBeNull();
      expect(p.sellable).toBe(0);
    }
  });
  it("advanced honestly zero; invalid config still names it; tamper fails closed", () => {
    const advanced: any = planPackagePage({ admin: true });
    expect(advanced.tiers_above_current).toBe(0);
    expect(advanced.tiers_above_current_zh).toBe("已是最高档，无更高档位");
    expect(client.renderPackagePage(advanced)).toContain("已是最高档，无更高档位");
    const bad: any = planPackagePage({ config: null });
    expect(bad.config_valid).toBe(false);
    expect(bad.tiers_above_current).toBe(3);
    expect(bad.tiers_above_current_zh).toBe("还可升3档到高级档");
    for (const mutate of [
      (p: any) => { p.tiers_above_current = 1; },
      (p: any) => { p.tiers_above_current_zh = "还可升1档到高级档"; },
      (p: any) => { p.tiers_above_current = 0; },
      (p: any) => { delete p.tiers_above_current_zh; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.validatePackagePage(p)).toThrow();
    }
    const q: any = JSON.parse(JSON.stringify(advanced));
    q.tiers_above_current = 1;
    q.tiers_above_current_zh = "还可升1档到高级档";
    expect(() => client.validatePackagePage(q)).toThrow();
  });
});
