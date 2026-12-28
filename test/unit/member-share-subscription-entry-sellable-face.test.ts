import { describe, expect, it } from "vitest";
import {
  currentShareSubscriptionClaim,
  planCockpitShareSubscription,
  validateShareSubscriptionClaim,
} from "../../src/lib/cockpit-share-subscription-core";

describe("member share-subscription sellable face", () => {
  it("claim, verdict and plan all pin sellable=0", () => {
    const c = currentShareSubscriptionClaim();
    expect(c.sellable).toBe(0);
    expect(validateShareSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(planCockpitShareSubscription({ signedIn: true }).sellable).toBe(0);
    expect(validateShareSubscriptionClaim(null).sellable).toBe(0);
  });

  it("flipped or missing sellable is named-rejected", () => {
    for (const v of [1, true, "0", null, undefined]) {
      const c = structuredClone(currentShareSubscriptionClaim()) as any;
      if (v === undefined) delete c.sellable; else c.sellable = v;
      const verdict = validateShareSubscriptionClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
    }
  });
});
