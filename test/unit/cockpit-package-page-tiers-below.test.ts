import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// The page named tiers above current but never the tiers
// already included below it: an advanced user sees three
// lower cards each marked 已包含, yet the top level never
// names the included set in one place, so the superset
// (高档包含低档所有功能) cannot be reconciled at a glance.
// Backend derives tiers_below_current/_zh from card order
// single source (entitlement only, invalid config still
// names it); frontend pins the pair exact against
// current_tier.
describe("cockpit package page tiers below current", () => {
  it("each tier names the lower tiers already included, rendered", () => {
    const cases: Array<[any, number, string]> = [
      [{ iot_connect: true }, 1, "已包含以下1档：免费档"],
      [
        { iot_connect: true, storage_expanded: true },
        2,
        "已包含以下2档：免费档、入门档",
      ],
      [
        { admin: true },
        3,
        "已包含以下3档：免费档、入门档、中级档",
      ],
    ];
    for (const [input, n, zh] of cases) {
      const p: any = planPackagePage(input);
      expect(p.tiers_below_current).toBe(n);
      expect(p.tiers_below_current_zh).toBe(zh);
      expect(client.renderPackagePage(p)).toContain(zh);
      expect(p.price).toBeNull();
      expect(p.sellable).toBe(0);
    }
  });
  it("free honestly zero; invalid config still names it; tamper fails closed", () => {
    const free: any = planPackagePage();
    expect(free.tiers_below_current).toBe(0);
    expect(free.tiers_below_current_zh).toBe("无更低档位");
    expect(client.renderPackagePage(free)).toContain("无更低档位");
    const bad: any = planPackagePage({ config: null, admin: true });
    expect(bad.config_valid).toBe(false);
    expect(bad.tiers_below_current).toBe(3);
    expect(bad.tiers_below_current_zh).toBe(
      "已包含以下3档：免费档、入门档、中级档",
    );
    for (const mutate of [
      (p: any) => { p.tiers_below_current = 1; },
      (p: any) => { p.tiers_below_current_zh = "已包含以下1档：免费档"; },
      (p: any) => { p.tiers_below_current = 3; },
      (p: any) => { delete p.tiers_below_current_zh; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(free));
      mutate(p);
      expect(() => client.validatePackagePage(p)).toThrow();
    }
    const q: any = JSON.parse(JSON.stringify(planPackagePage({ admin: true })));
    q.tiers_below_current = 0;
    q.tiers_below_current_zh = "无更低档位";
    expect(() => client.validatePackagePage(q)).toThrow();
  });
});
