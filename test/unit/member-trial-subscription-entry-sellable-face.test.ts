import { describe, expect, it } from "vitest";
import {
  currentTrialSubscriptionClaim,
  planCockpitTrialSubscription,
  validateTrialSubscriptionClaim,
} from "../../src/lib/cockpit-trial-subscription-core";

describe("member trial-subscription sellable face", () => {
  it("claim, verdict and plan all pin sellable=0", () => {
    const c = currentTrialSubscriptionClaim();
    expect(c.sellable).toBe(0);
    expect(validateTrialSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(planCockpitTrialSubscription({ signedIn: true }).sellable).toBe(0);
    expect(validateTrialSubscriptionClaim(null).sellable).toBe(0);
  });

  it("flipped or missing sellable is named-rejected", () => {
    for (const v of [1, true, "0", null, undefined]) {
      const c = structuredClone(currentTrialSubscriptionClaim()) as any;
      if (v === undefined) delete c.sellable; else c.sellable = v;
      const verdict = validateTrialSubscriptionClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
    }
  });
});
