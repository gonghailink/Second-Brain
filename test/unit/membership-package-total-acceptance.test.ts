import { describe, expect, it } from "vitest";
import { planPackageTotalAcceptance, evaluatePackageTotalAcceptance } from "../../src/lib/package-total-acceptance-core";
import { planPackageFinalAcceptance } from "../../src/lib/package-final-acceptance-core";
import { planPackageRecord } from "../../src/lib/package-record-core";
import { planCopyFinalAudit } from "../../src/lib/copy-final-audit-core";
import { planPackageCopyAcceptance } from "../../src/lib/package-copy-acceptance-core";
import { planPackageRevenueAudit } from "../../src/lib/package-revenue-audit-core";
import { planRevenueLedgerAcceptance } from "../../src/lib/revenue-ledger-acceptance-core";

const faces = () => [planPackageFinalAcceptance(), planPackageRecord(), planCopyFinalAudit(), planPackageCopyAcceptance(), planPackageRevenueAudit(), planRevenueLedgerAcceptance()] as [any, any, any, any, any, any];

describe("membership package total acceptance 套餐总验收", () => {
  it("all package faces one verdict, price=null", () => {
    const r = planPackageTotalAcceptance();
    expect(r.ok).toBe(true);
    expect(r.aligned).toBe(true);
    expect(r.checks).toHaveLength(10);
    expect(r.checks.every((c) => c.pass)).toBe(true);
    expect(r.pending).toEqual(["final_price", "payment_opening", "deployment"]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.cost_exposed).toBe(false);
  });
  it("pending drift between faces fails", () => {
    const f = faces();
    f[5].pending = ["final_price"];
    const r = evaluatePackageTotalAcceptance(...f);
    expect(r.aligned).toBe(false);
    expect(r.checks.find((c) => c.key === "pending_consistent")?.pass).toBe(false);
  });
  it("revenue identity / future-money drift fails", () => {
    const f = faces();
    f[4].future_money_counted_as_earned = true;
    const r = evaluatePackageTotalAcceptance(...f);
    expect(r.aligned).toBe(false);
  });
  it("garbage input throws", () => {
    expect(() => evaluatePackageTotalAcceptance(null, null, null, null, null, null)).toThrow();
  });
});
