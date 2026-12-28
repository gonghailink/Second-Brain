import { describe, expect, it } from "vitest";
import {
  currentGraceSubscriptionClaim,
  planCockpitGraceSubscription,
  validateGraceSubscriptionClaim,
} from "../../src/lib/cockpit-grace-subscription-core";

describe("member grace-subscription sellable face", () => {
  it("claim, verdict and plan all pin sellable=0", () => {
    const c = currentGraceSubscriptionClaim();
    expect(c.sellable).toBe(0);
    expect(validateGraceSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(planCockpitGraceSubscription({ signedIn: true }).sellable).toBe(0);
    expect(validateGraceSubscriptionClaim(null).sellable).toBe(0);
  });

  it("flipped or missing sellable is named-rejected", () => {
    for (const v of [1, true, "0", null, undefined]) {
      const c = structuredClone(currentGraceSubscriptionClaim()) as any;
      if (v === undefined) delete c.sellable; else c.sellable = v;
      const verdict = validateGraceSubscriptionClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
    }
  });
});
