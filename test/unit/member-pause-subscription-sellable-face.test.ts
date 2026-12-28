import { describe, expect, it } from "vitest";
import {
  currentPauseSubscriptionClaim,
  planCockpitPauseSubscription,
  validatePauseSubscriptionClaim,
} from "../../src/lib/cockpit-pause-subscription-core";

const clone = () => structuredClone(currentPauseSubscriptionClaim()) as any;

describe("member pause-subscription sellable face", () => {
  it("claim, verdict and plan all pin sellable=0", () => {
    const c = currentPauseSubscriptionClaim();
    expect(c.sellable).toBe(0);
    expect(c.purchasable).toBe(false);
    expect(c.price).toBeNull();
    const v = validatePauseSubscriptionClaim(c);
    expect(v).toEqual({ ok: true, facade_ready: false, defects: [], sellable: 0 });
    expect(planCockpitPauseSubscription({ signedIn: true }).sellable).toBe(0);
    expect(validatePauseSubscriptionClaim(null).sellable).toBe(0);
  });

  it("missing or claimed sellable is named-rejected", () => {
    for (const mut of [
      (c: any) => { delete c.sellable; },
      (c: any) => { c.sellable = 1; },
      (c: any) => { c.sellable = true; },
      (c: any) => { c.sellable = "0"; },
    ]) {
      const c = clone(); mut(c);
      const v = validatePauseSubscriptionClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects).toContain("sellable-claimed");
      expect(v.sellable).toBe(0);
    }
  });
});
