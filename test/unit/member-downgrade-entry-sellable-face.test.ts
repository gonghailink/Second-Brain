import { describe, expect, it } from "vitest";
import {
  currentDowngradeEntryClaim,
  planCockpitDowngradeEntry,
  validateDowngradeEntryClaim,
} from "../../src/lib/cockpit-downgrade-entry-core";

describe("member downgrade entry sellable face", () => {
  it("claim, verdict and plan shapes carry sellable 0 hard gate", () => {
    const claim = currentDowngradeEntryClaim();
    expect(claim.sellable).toBe(0);
    expect(claim.purchasable).toBe(false);
    expect(claim.price).toBeNull();
    const verdict = validateDowngradeEntryClaim(claim);
    expect(verdict).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    for (const plan of [
      planCockpitDowngradeEntry(),
      planCockpitDowngradeEntry({ reducedMotion: true }),
      planCockpitDowngradeEntry({ currentTier: "vip" }),
    ]) {
      expect(plan.sellable).toBe(0);
      expect(plan.price).toBeNull();
      if (plan.ok) {
        expect(plan.claim.sellable).toBe(0);
        expect(plan.purchasable).toBe(false);
      }
    }
    const bad = validateDowngradeEntryClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
  });

  it("flipped, mistyped or missing sellable gate rejected fail-closed", () => {
    for (const mut of [
      (c: any) => { c.sellable = 1; },
      (c: any) => { c.sellable = "0"; },
      (c: any) => { c.sellable = null; },
      (c: any) => { c.sellable = true; },
      (c: any) => { delete c.sellable; },
    ]) {
      const c: any = structuredClone(currentDowngradeEntryClaim());
      mut(c);
      const v = validateDowngradeEntryClaim(c);
      expect(v.ok).toBe(false);
      expect(v.sellable).toBe(0);
      expect(v.defects.join(",")).toMatch(/sellable/);
    }
  });
});
