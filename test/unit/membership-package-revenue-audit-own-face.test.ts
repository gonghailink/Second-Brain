import { describe, expect, it } from "vitest";
import { auditPackageRevenue } from "../../src/lib/package-revenue-audit-core";

const clean = {
  source: "medium", cash_units: 10, recognized_units: 1,
  deferred_units: 9, refunded_units: 0,
} as const;
const bad = "bad_package_revenue_audit_input";

describe("package revenue audit own face", () => {
  it("inherited row/fields never impersonate declared revenue", () => {
    // Whole row inherited: no own fields, source absent.
    expect(() => auditPackageRevenue([Object.create(clean) as never]))
      .toThrow(bad);
    // Inherited cash absent, not booked.
    const partial = Object.create({ cash_units: 10 });
    Object.assign(partial, {
      source: "medium", recognized_units: 1,
      deferred_units: 9, refunded_units: 0,
    });
    expect(() => auditPackageRevenue([partial as never])).toThrow(bad);
    // Inherited stray sellable/price ignored, still price=null.
    const stray = Object.create({ sellable: 1, price: 20 });
    Object.assign(stray, clean);
    const r = auditPackageRevenue([stray as never]);
    expect(r.audited).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });

  it("ghost/non-enumerable/symbol keys and array ghosts throw named", () => {
    expect(() => auditPackageRevenue([{ ...clean, sellable: 1 } as never]))
      .toThrow(bad);
    const hidden = { ...clean };
    Object.defineProperty(hidden, "price", { value: 20, enumerable: false });
    expect(() => auditPackageRevenue([hidden as never])).toThrow(bad);
    expect(() => auditPackageRevenue([{ ...clean, [Symbol("x")]: 1 } as never]))
      .toThrow(bad);
    const ghostArr = [clean] as unknown[] & Record<string, unknown>;
    ghostArr.sellable = 1;
    expect(() => auditPackageRevenue(ghostArr as never)).toThrow(bad);
    const holey = new Array(2);
    holey[1] = clean;
    expect(() => auditPackageRevenue(holey as never)).toThrow(bad);
    expect(() => auditPackageRevenue(null as never)).toThrow(bad);
  });

  it("throwing getter named-rejects, flipping cash read once", () => {
    const throwing = { ...clean };
    Object.defineProperty(throwing, "cash_units", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(() => auditPackageRevenue([throwing as never])).toThrow(bad);
    let reads = 0;
    const flipping = { ...clean };
    Object.defineProperty(flipping, "cash_units", {
      enumerable: true,
      get() { reads++; return reads === 1 ? 10 : 999; },
    });
    const r = auditPackageRevenue([flipping as never]);
    expect(reads).toBe(1);
    expect(r.audited).toBe(true);
    expect(r.totals.cash_units).toBe(10);
  });

  it("unbounded units/rows rejected, clean producer shape passes", () => {
    expect(() => auditPackageRevenue([{
      ...clean, cash_units: 1e308, recognized_units: 1e308,
      deferred_units: 0,
    }])).toThrow(bad);
    expect(() => auditPackageRevenue(
      Array.from({ length: 10_001 }, () => ({ ...clean })))).toThrow(bad);
    const r = auditPackageRevenue([
      { ...clean },
      { source: "shop", cash_units: 4, recognized_units: 4,
        deferred_units: 0, refunded_units: 0 },
    ]);
    expect(r.audited).toBe(true);
    expect(r.tier_cash_units).toBe(10);
    expect(r.addon_cash_units).toBe(4);
  });
});
