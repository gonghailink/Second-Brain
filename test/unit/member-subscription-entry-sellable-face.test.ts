import { describe, expect, it } from "vitest";
import {
  currentSubscriptionEntryClaim,
  planCockpitSubscriptionEntry,
  validateSubscriptionEntryClaim,
} from "../../src/lib/cockpit-subscription-entry-core";

describe("member subscription entry sellable face", () => {
  it("all claim and verdict shapes carry sellable 0 hard gate", () => {
    const shapes = [
      currentSubscriptionEntryClaim(),
      planCockpitSubscriptionEntry(),
      planCockpitSubscriptionEntry({ signedIn: true, columns: 2 }),
      planCockpitSubscriptionEntry({ reducedMotion: true }),
    ];
    for (const c of shapes) {
      expect(c.sellable).toBe(0);
      expect(c.purchasable).toBe(false);
      expect(c.price).toBeNull();
      const v = validateSubscriptionEntryClaim(c);
      expect(v.sellable).toBe(0);
      expect(v.ok).toBe(true);
      expect(JSON.stringify(c)).not.toContain("�");
    }
    const bad = validateSubscriptionEntryClaim(null);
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
      const c: any = structuredClone(currentSubscriptionEntryClaim());
      mut(c);
      const v = validateSubscriptionEntryClaim(c);
      expect(v.ok).toBe(false);
      expect(v.sellable).toBe(0);
      expect(v.defects.join(",")).toMatch(/sellable/);
    }
  });
});
