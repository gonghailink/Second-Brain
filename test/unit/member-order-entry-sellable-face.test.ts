import { describe, expect, it } from "vitest";
import {
  currentOrderEntryClaim,
  planCockpitOrderEntry,
  validateOrderEntryClaim,
} from "../../src/lib/cockpit-order-entry-core";

describe("member order entry sellable face", () => {
  it("all claim and verdict shapes carry sellable 0 hard gate", () => {
    const claim = currentOrderEntryClaim();
    expect(claim.sellable).toBe(0);
    expect(claim.purchasable).toBe(false);
    expect(claim.price).toBeNull();
    const v = validateOrderEntryClaim(claim);
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    for (const plan of [
      planCockpitOrderEntry(),
      planCockpitOrderEntry({ selectedTier: "entry", columns: 2 }),
      planCockpitOrderEntry({ reducedMotion: true }),
      planCockpitOrderEntry({ selectedTier: "bogus" }),
    ]) {
      expect(plan.sellable).toBe(0);
      expect(plan.price).toBeNull();
      expect(JSON.stringify(plan)).not.toContain("�");
    }
    const okPlan = planCockpitOrderEntry();
    if (!okPlan.ok) throw new Error("expected ok plan");
    expect(okPlan.claim.sellable).toBe(0);
    expect(validateOrderEntryClaim(okPlan.claim).sellable).toBe(0);
    const bad = validateOrderEntryClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
  });

  it("flipped or missing sellable gate rejected fail-closed", () => {
    for (const mut of [
      (c: any) => { c.sellable = 1; },
      (c: any) => { c.sellable = "0"; },
      (c: any) => { c.sellable = null; },
      (c: any) => { delete c.sellable; },
    ]) {
      const c: any = structuredClone(currentOrderEntryClaim());
      mut(c);
      const v = validateOrderEntryClaim(c);
      expect(v.ok).toBe(false);
      expect(v.sellable).toBe(0);
      expect(v.defects.join(",")).toMatch(/sellable/);
    }
  });
});
