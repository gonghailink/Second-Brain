import { describe, expect, it } from "vitest";
import {
  currentDiscountEntryClaim,
  planCockpitDiscountEntry,
  validateDiscountEntryClaim,
} from "../../src/lib/cockpit-discount-entry-core";

const clone = () => structuredClone(currentDiscountEntryClaim()) as any;

describe("member-discount-entry-sellable-face", () => {
  it("claim/verdict/current/plan all carry sellable=0", () => {
    const c = currentDiscountEntryClaim();
    expect(c.sellable).toBe(0);
    expect(validateDiscountEntryClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    const p = planCockpitDiscountEntry({ selectedTier: "mid" });
    expect(p.sellable).toBe(0);
    if (p.ok) expect(p.claim.sellable).toBe(0);
    expect(planCockpitDiscountEntry({ couponCount: 1 }).sellable).toBe(0);
    expect(validateDiscountEntryClaim(null).sellable).toBe(0);
  });

  it("flipped/missing/string/null/true sellable rejected named", () => {
    for (const v of [1, true, "0", null]) {
      const c = clone(); c.sellable = v;
      const verdict = validateDiscountEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const c = clone(); delete c.sellable;
    const verdict = validateDiscountEntryClaim(c);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
