import { describe, expect, it } from "vitest";
import {
  currentSwapSubscriptionClaim,
  planCockpitSwapSubscription,
  validateSwapSubscriptionClaim,
} from "../../src/lib/cockpit-swap-subscription-core";

describe("member swap-subscription sellable face", () => {
  it("claim, verdict and plan all pin sellable=0", () => {
    const c = currentSwapSubscriptionClaim();
    expect(c.sellable).toBe(0);
    expect(validateSwapSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(planCockpitSwapSubscription({ signedIn: true }).sellable).toBe(0);
    expect(validateSwapSubscriptionClaim(null).sellable).toBe(0);
  });

  it("flipped or missing sellable is named-rejected", () => {
    for (const v of [1, true, "0", null, undefined]) {
      const c = structuredClone(currentSwapSubscriptionClaim()) as any;
      if (v === undefined) delete c.sellable; else c.sellable = v;
      const verdict = validateSwapSubscriptionClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
    }
  });
});
