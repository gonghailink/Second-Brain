import { describe, expect, it } from "vitest";
import {
  currentProrationEntryClaim,
  planCockpitProrationEntry,
  validateProrationEntryClaim,
} from "../../src/lib/cockpit-proration-entry-core";

describe("member proration entry sellable face", () => {
  it("all claim, verdict and plan shapes carry sellable 0 hard gate", () => {
    const c = currentProrationEntryClaim();
    expect(c.sellable).toBe(0);
    expect(c.purchasable).toBe(false);
    expect(c.price).toBeNull();
    const v = validateProrationEntryClaim(c);
    expect(v.sellable).toBe(0);
    expect(v.ok).toBe(true);
    for (const plan of [
      planCockpitProrationEntry(),
      planCockpitProrationEntry({ reducedMotion: true }),
      planCockpitProrationEntry({ currentTier: "entry", targetTier: "mid" }),
    ]) {
      expect(plan.ok).toBe(true);
      if (plan.ok) {
        expect(plan.sellable).toBe(0);
        expect(plan.claim.sellable).toBe(0);
        expect(plan.purchasable).toBe(false);
        expect(plan.price).toBeNull();
      }
    }
    const badPlan = planCockpitProrationEntry({ columns: 99 });
    expect(badPlan.ok).toBe(false);
    expect(badPlan.sellable).toBe(0);
    const bad = validateProrationEntryClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
  });

  it("flipped or missing sellable gate rejected fail-closed", () => {
    for (const mut of [
      (c: any) => { c.sellable = 1; },
      (c: any) => { c.sellable = true; },
      (c: any) => { c.sellable = "0"; },
      (c: any) => { c.sellable = null; },
      (c: any) => { delete c.sellable; },
    ]) {
      const c: any = structuredClone(currentProrationEntryClaim());
      mut(c);
      const v = validateProrationEntryClaim(c);
      expect(v.ok).toBe(false);
      expect(v.sellable).toBe(0);
      expect(v.defects.join(",")).toMatch(/sellable/);
    }
  });
});
