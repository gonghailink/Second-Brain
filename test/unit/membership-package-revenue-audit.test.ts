import { describe, expect, it } from "vitest";
import { auditPackageRevenue, planPackageRevenueAudit } from "../../src/lib/package-revenue-audit-core";
// @ts-ignore frontend CJS
import fe from "../../public/js/membership-package-revenue-audit.js";
import { readFileSync } from "node:fs";

describe("package revenue audit", () => {
  it("plan: identity + sources, price null", () => {
    const p = planPackageRevenueAudit();
    expect(p.price).toBeNull(); expect(p.purchasable).toBe(false);
    expect(p.identity).toBe("cash=recognized+deferred+refunded");
    expect(p.sources).toEqual(["medium", "advanced", "shop", "ads"]);
    expect(p.ordinary_revenue_units).toBe(0);
    expect(p.addon_separate_from_tier).toBe(true);
    expect(p.deferred_fully_reserved).toBe(true);
    expect(p.cost_exposed).toBe(false);
  });
  it("audit balanced ledger passes, mix computed", () => {
    const r = auditPackageRevenue([
      { source: "medium", cash_units: 10, recognized_units: 1, deferred_units: 9, refunded_units: 0 },
      { source: "advanced", cash_units: 20, recognized_units: 2, deferred_units: 17, refunded_units: 1 },
      { source: "shop", cash_units: 4, recognized_units: 4, deferred_units: 0, refunded_units: 0 },
    ]);
    expect(r.audited).toBe(true);
    expect(r.totals).toEqual({ cash_units: 34, recognized_units: 7, deferred_units: 26, refunded_units: 1 });
    expect(r.tier_cash_units).toBe(30); expect(r.addon_cash_units).toBe(4);
    expect(r.future_money_share).toBeCloseTo(26 / 34, 4);
  });
  it("imbalanced ledger fails loudly in checks, garbage throws", () => {
    const r = auditPackageRevenue([{ source: "medium", cash_units: 10, recognized_units: 10, deferred_units: 9, refunded_units: 0 }]);
    expect(r.audited).toBe(false);
    expect(r.failed_checks).toContain("cash_identity");
    expect(() => auditPackageRevenue([{ source: "ordinary", cash_units: 1, recognized_units: 1, deferred_units: 0, refunded_units: 0 } as never])).toThrow();
    expect(() => auditPackageRevenue([{ source: "medium", cash_units: -1, recognized_units: 0, deferred_units: 0, refunded_units: 0 }])).toThrow();
    expect(() => auditPackageRevenue("x" as never)).toThrow();
  });
  it("frontend fail-closed + homepage wiring", () => {
    const p = planPackageRevenueAudit();
    expect(fe.validatePackageRevenueAudit(p)).toBe(p);
    expect(() => fe.validatePackageRevenueAudit({ ...p, price: 20 })).toThrow();
    expect(() => fe.validatePackageRevenueAudit({ ...p, ordinary_revenue_units: 5 })).toThrow();
    expect(fe.renderPackageRevenueAudit(p)).toContain("收入核查");
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-package-revenue-audit-head"');
    expect(html).toContain("js/membership-package-revenue-audit.js");
  });
});
