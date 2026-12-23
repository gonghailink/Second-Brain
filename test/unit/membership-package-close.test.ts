import { describe, expect, it } from "vitest";
import { planPackageClose, evaluatePackageClose } from "../../src/lib/package-close-core";
import { planPackageTotalAcceptance } from "../../src/lib/package-total-acceptance-core";
import { planTermAcceptance } from "../../src/lib/term-acceptance-core";
import { planRevenueFinalAcceptance } from "../../src/lib/revenue-final-acceptance-core";
import { planIncomeAllocationAcceptance } from "../../src/lib/income-allocation-acceptance-core";
import { planGenerousDecentCopyAudit } from "../../src/lib/generous-decent-copy-audit-core";
import { planFirstComeCareCopyAudit } from "../../src/lib/first-come-care-copy-audit-core";

const faces = () => [planPackageTotalAcceptance(), planTermAcceptance(), planRevenueFinalAcceptance(), planIncomeAllocationAcceptance(), planGenerousDecentCopyAudit(), planFirstComeCareCopyAudit()] as any[];

describe("membership package close 套餐收尾总核", () => {
  it("total+term+revenue-close+allocation+copy faces one verdict, price=null", () => {
    const r = planPackageClose();
    expect(r.ok).toBe(true);
    expect(r.aligned).toBe(true);
    expect(r.checks).toHaveLength(8);
    expect(r.checks.every((c) => c.pass)).toBe(true);
    expect(r.pending).toEqual(["final_price", "payment_opening", "deployment"]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.cost_exposed).toBe(false);
  });
  it("term drift fails close", () => {
    const f = faces(); f[1].aligned = false;
    const r = evaluatePackageClose(...(f as any));
    expect(r.aligned).toBe(false);
    expect(r.checks.find((c) => c.key === "term_acceptance_aligned")?.pass).toBe(false);
  });
  it("pending drift fails close", () => {
    const f = faces(); f[2].pending = ["final_price"];
    expect(evaluatePackageClose(...(f as any)).aligned).toBe(false);
  });
  it("garbage throws", () => {
    expect(() => evaluatePackageClose(null, null, null, null, null, null)).toThrow();
  });
});
