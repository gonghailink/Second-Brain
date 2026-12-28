import { describe, expect, it } from "vitest";
import { evaluatePackageTotalAcceptance } from "../../src/lib/package-total-acceptance-core";
import { planPackageFinalAcceptance } from "../../src/lib/package-final-acceptance-core";
import { planPackageRecord } from "../../src/lib/package-record-core";
import { planCopyFinalAudit } from "../../src/lib/copy-final-audit-core";
import { planPackageCopyAcceptance } from "../../src/lib/package-copy-acceptance-core";
import { planPackageRevenueAudit } from "../../src/lib/package-revenue-audit-core";
import { planRevenueLedgerAcceptance } from "../../src/lib/revenue-ledger-acceptance-core";

const faces = () => [
  planPackageFinalAcceptance(), planPackageRecord(), planCopyFinalAudit(),
  planPackageCopyAcceptance(), planPackageRevenueAudit(),
  planRevenueLedgerAcceptance(),
] as [any, any, any, any, any, any];

const BAD = "bad_package_total_acceptance_input";

describe("membership package total acceptance own face 套餐总验收自有面", () => {
  it("inherited face fields never impersonate; inherited stray sellable still lands price=null", () => {
    const f = faces();
    // Whole final face inherited: nothing declared, checks absent,
    // named rejection instead of impersonating an aligned face.
    const ghost = Object.create(f[0]);
    expect(() => evaluatePackageTotalAcceptance(
      ghost, f[1], f[2], f[3], f[4], f[5])).toThrow(BAD);
    let r: any;
    // Inherited aligned/price on an otherwise declared face do not count.
    const g = faces();
    const { aligned, price, ...rest } = g[0];
    const partial = Object.assign(Object.create({ aligned: true, price: null, sellable: 1 }), rest);
    r = evaluatePackageTotalAcceptance(partial, g[1], g[2], g[3], g[4], g[5]);
    expect(r.aligned).toBe(false);
    expect(r.checks.find((c: any) => c.key === "final_acceptance_aligned")?.pass).toBe(false);
    expect(r.checks.find((c: any) => c.key === "price_null_not_purchasable")?.pass).toBe(false);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    // Inherited check pass / entry status do not impersonate either.
    const h = faces();
    h[0].checks = h[0].checks.map(() => Object.create({ pass: true }));
    h[1].entries = h[1].entries.map((x: any) =>
      x.status === "pending_reserved" ? Object.create(x) : x);
    r = evaluatePackageTotalAcceptance(...h);
    expect(r.aligned).toBe(false);
    expect(r.checks.find((c: any) => c.key === "pending_consistent")?.pass).toBe(false);
  });

  it("own ghost sellable, hidden checks, arrays, null and throwing getters throw named", () => {
    const f = faces();
    expect(() => evaluatePackageTotalAcceptance(
      { ...f[0], sellable: 1 }, f[1], f[2], f[3], f[4], f[5])).toThrow(BAD);
    // Undeclared revenue face: even sellable=0 is a ghost there.
    expect(() => evaluatePackageTotalAcceptance(
      f[0], f[1], f[2], f[3], { ...f[4], sellable: 0 }, f[5])).toThrow(BAD);
    // Declared sellable as accessor throws unread, getter never called.
    let sellableReads = 0;
    const acc: any = { ...f[0] };
    Object.defineProperty(acc, "sellable", {
      enumerable: true, get() { sellableReads++; return 0; },
    });
    expect(() => evaluatePackageTotalAcceptance(
      acc, f[1], f[2], f[3], f[4], f[5])).toThrow(BAD);
    expect(sellableReads).toBe(0);
    const hidden: any = { ...f[0] };
    Object.defineProperty(hidden, "checks", { value: f[0].checks, enumerable: false });
    expect(() => evaluatePackageTotalAcceptance(
      hidden, f[1], f[2], f[3], f[4], f[5])).toThrow(BAD);
    expect(() => evaluatePackageTotalAcceptance(
      [], f[1], f[2], f[3], f[4], f[5])).toThrow(BAD);
    expect(() => evaluatePackageTotalAcceptance(
      null, f[1], f[2], f[3], f[4], f[5])).toThrow(BAD);
    const throwing: any = { ...f[0] };
    Object.defineProperty(throwing, "pending", {
      enumerable: true, get() { throw new Error("boom"); },
    });
    expect(() => evaluatePackageTotalAcceptance(
      throwing, f[1], f[2], f[3], f[4], f[5])).toThrow(BAD);
    // Over-cap / holey / ghost-keyed arrays throw instead of joining.
    const over = faces();
    over[0].checks = Array.from({ length: 1001 }, () => ({ pass: true }));
    expect(() => evaluatePackageTotalAcceptance(...over)).toThrow(BAD);
    const holey = faces();
    holey[5].pending = ["final_price", , "deployment"];
    expect(() => evaluatePackageTotalAcceptance(...holey)).toThrow(BAD);
  });

  it("flipping pending/aligned/price getters are read exactly once, same list judged and echoed", () => {
    const f = faces();
    let pendingReads = 0;
    const flip: any = { ...f[0] };
    Object.defineProperty(flip, "pending", {
      enumerable: true,
      get() {
        pendingReads++;
        return pendingReads === 1
          ? ["final_price", "payment_opening", "deployment"]
          : ["deployment"];
      },
    });
    let alignedReads = 0;
    Object.defineProperty(flip, "aligned", {
      enumerable: true,
      get() { alignedReads++; return alignedReads === 1; },
    });
    const r = evaluatePackageTotalAcceptance(flip, f[1], f[2], f[3], f[4], f[5]);
    expect(pendingReads).toBe(1);
    expect(alignedReads).toBe(1);
    expect(r.aligned).toBe(true);
    expect(r.pending).toEqual(["final_price", "payment_opening", "deployment"]);
  });

  it("unverifiable pending fails closed unechoed; clean producer faces still align", () => {
    const f = faces();
    f[0].pending = ["final_price", "payment_opening", "deployment\uD800"];
    let r = evaluatePackageTotalAcceptance(...f);
    expect(r.aligned).toBe(false);
    expect(r.pending).toEqual([]);
    expect(JSON.stringify(r)).not.toContain("\uFFFD");
    const g = faces();
    g[1].settled_count = Number.POSITIVE_INFINITY;
    r = evaluatePackageTotalAcceptance(...g);
    expect(r.checks.find((c: any) => c.key === "record_aligned_settled")?.pass).toBe(false);
    r = evaluatePackageTotalAcceptance(...faces());
    expect(r.aligned).toBe(true);
    expect(r.checks).toHaveLength(10);
    expect(r.pending).toEqual(["final_price", "payment_opening", "deployment"]);
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(r.purchasable).toBe(false);
  });
});
