import { describe, expect, it } from "vitest";
import {
  currentMergeSubscriptionClaim,
  planCockpitMergeSubscription,
  validateMergeSubscriptionClaim,
} from "../../src/lib/cockpit-merge-subscription-core";

describe("member merge-subscription sellable face", () => {
  it("claim, verdict and plan all pin sellable=0", () => {
    const c = currentMergeSubscriptionClaim();
    expect(c.sellable).toBe(0);
    expect(validateMergeSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(planCockpitMergeSubscription({ signedIn: true }).sellable).toBe(0);
    expect(validateMergeSubscriptionClaim(null).sellable).toBe(0);
  });

  it("flipped or missing sellable is named-rejected", () => {
    for (const v of [1, true, "0", null, undefined]) {
      const c = structuredClone(currentMergeSubscriptionClaim()) as any;
      if (v === undefined) delete c.sellable; else c.sellable = v;
      const verdict = validateMergeSubscriptionClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
    }
  });
});
