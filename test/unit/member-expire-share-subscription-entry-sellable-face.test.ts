import { describe, expect, it } from "vitest";
import {
  currentExpireShareSubscriptionClaim,
  planCockpitExpireShareSubscription,
  validateExpireShareSubscriptionClaim,
} from "../../src/lib/cockpit-expire-share-subscription-core";

describe("member expire-share subscription entry sellable face", () => {
  it("claim, verdict and plan all carry sellable=0", () => {
    const c = currentExpireShareSubscriptionClaim();
    expect(c.sellable).toBe(0);
    expect(validateExpireShareSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(planCockpitExpireShareSubscription({ signedIn: true }).sellable).toBe(0);
    expect(validateExpireShareSubscriptionClaim(null).sellable).toBe(0);
    expect(validateExpireShareSubscriptionClaim(null).ok).toBe(false);
  });

  it("flipped or missing sellable is named-rejected fail-closed", () => {
    for (const v of [1, true, "0", null, undefined]) {
      const c: any = structuredClone(currentExpireShareSubscriptionClaim());
      if (v === undefined) delete c.sellable; else c.sellable = v;
      const verdict = validateExpireShareSubscriptionClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
      if (v === undefined) expect(verdict.defects).toContain("missing-key:sellable");
    }
  });
});
