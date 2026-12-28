import { describe, expect, it } from "vitest";
import {
  currentShorternSubscriptionClaim,
  planCockpitShorternSubscription,
  validateShorternSubscriptionClaim,
} from "../../src/lib/cockpit-shortern-subscription-core";

describe("member shortern-subscription sellable face", () => {
  it("claim, verdict and plan all pin sellable=0", () => {
    const c = currentShorternSubscriptionClaim();
    expect(c.sellable).toBe(0);
    expect(validateShorternSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(planCockpitShorternSubscription({ signedIn: true }).sellable).toBe(0);
    expect(validateShorternSubscriptionClaim(null).sellable).toBe(0);
  });

  it("flipped or missing sellable is named-rejected", () => {
    for (const v of [1, true, "0", null, undefined]) {
      const c = structuredClone(currentShorternSubscriptionClaim()) as any;
      if (v === undefined) delete c.sellable; else c.sellable = v;
      const verdict = validateShorternSubscriptionClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
    }
  });
});
