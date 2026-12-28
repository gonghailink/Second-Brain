import { describe, expect, it } from "vitest";
import {
  currentExtendShareSubscriptionClaim,
  planCockpitExtendShareSubscription,
  validateExtendShareSubscriptionClaim,
} from "../../src/lib/cockpit-extend-share-subscription-core";

describe("member extend-share-subscription sellable face", () => {
  it("claim, verdict and plan all pin sellable=0", () => {
    const c = currentExtendShareSubscriptionClaim();
    expect(c.sellable).toBe(0);
    expect(validateExtendShareSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(planCockpitExtendShareSubscription({ signedIn: true }).sellable).toBe(0);
    expect(validateExtendShareSubscriptionClaim(null).sellable).toBe(0);
  });

  it("flipped or missing sellable is named-rejected", () => {
    for (const v of [1, true, "0", null, undefined]) {
      const c = structuredClone(currentExtendShareSubscriptionClaim()) as any;
      if (v === undefined) delete c.sellable; else c.sellable = v;
      const verdict = validateExtendShareSubscriptionClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
    }
  });
});
