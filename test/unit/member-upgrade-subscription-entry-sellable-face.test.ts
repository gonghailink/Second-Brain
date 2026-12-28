import { describe, expect, it } from "vitest";
import {
  currentUpgradeSubscriptionClaim,
  planCockpitUpgradeSubscription,
  validateUpgradeSubscriptionClaim,
} from "../../src/lib/cockpit-upgrade-subscription-core";

const clone = () => structuredClone(currentUpgradeSubscriptionClaim()) as any;

describe("member-upgrade-subscription-entry-sellable-face", () => {
  it("claim, verdict and plan all carry sellable=0", () => {
    const c = currentUpgradeSubscriptionClaim();
    expect(c.sellable).toBe(0);
    expect(validateUpgradeSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(planCockpitUpgradeSubscription({ signedIn: true }).sellable).toBe(0);
    expect(planCockpitUpgradeSubscription().sellable).toBe(0);
    expect(validateUpgradeSubscriptionClaim(null).sellable).toBe(0);
  });

  it("flipped, mistyped or missing sellable is named-rejected", () => {
    for (const v of [1, true, "0", null]) {
      const c = clone(); c.sellable = v;
      const verdict = validateUpgradeSubscriptionClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
    }
    const missing = clone(); delete missing.sellable;
    const verdict = validateUpgradeSubscriptionClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing-key:sellable");
    expect(verdict.defects).toContain("sellable-claimed");
  });
});
