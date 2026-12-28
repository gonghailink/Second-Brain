import { describe, expect, it } from "vitest";
import {
  currentBalanceEntryClaim,
  planCockpitBalanceEntry,
  validateBalanceEntryClaim,
} from "../../src/lib/cockpit-balance-entry-core";

const clone = () => structuredClone(currentBalanceEntryClaim()) as any;

describe("member balance entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const c = currentBalanceEntryClaim();
    expect(c.sellable).toBe(0);
    const v = validateBalanceEntryClaim(c);
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    const bad = validateBalanceEntryClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    const plan = planCockpitBalanceEntry();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.sellable).toBe(0);
      expect(plan.claim.sellable).toBe(0);
      expect(plan.price).toBeNull();
      expect(plan.purchasable).toBe(false);
    }
    const fail = planCockpitBalanceEntry({ columns: 9 } as any);
    expect(fail.ok).toBe(false);
    expect(fail.sellable).toBe(0);
  });
  it("flipped/missing sellable rejected named fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = clone(); c.sellable = v;
      const verdict = validateBalanceEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const c = clone(); delete c.sellable;
    const verdict = validateBalanceEntryClaim(c);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
