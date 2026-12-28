import { describe, expect, it } from "vitest";
import {
  currentExpireSubscriptionClaim,
  planCockpitExpireSubscription,
  validateExpireSubscriptionClaim,
} from "../../src/lib/cockpit-expire-subscription-core";

describe("member expire subscription entry sellable face", () => {
  it("all claim and verdict shapes carry sellable 0 hard gate", () => {
    const shapes = [
      currentExpireSubscriptionClaim(),
      planCockpitExpireSubscription(),
      planCockpitExpireSubscription({ signedIn: true, columns: 2 }),
      planCockpitExpireSubscription({ reducedMotion: true }),
    ];
    for (const c of shapes) {
      expect(c.sellable).toBe(0);
      expect(c.purchasable).toBe(false);
      expect(c.price).toBeNull();
      const v = validateExpireSubscriptionClaim(c);
      expect(v.sellable).toBe(0);
      expect(v.ok).toBe(true);
    }
    const bad = validateExpireSubscriptionClaim(null);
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
      const c: any = structuredClone(currentExpireSubscriptionClaim());
      mut(c);
      const v = validateExpireSubscriptionClaim(c);
      expect(v.ok).toBe(false);
      expect(v.sellable).toBe(0);
      expect(v.defects.join(",")).toMatch(/sellable/);
    }
  });
});
