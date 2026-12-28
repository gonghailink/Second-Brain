import { describe, expect, it } from "vitest";
import {
  currentTransferSubscriptionClaim,
  planCockpitTransferSubscription,
  validateTransferSubscriptionClaim,
} from "../../src/lib/cockpit-transfer-subscription-core";

describe("member transfer-subscription sellable face", () => {
  it("claim, verdict and plan all pin sellable=0", () => {
    const c = currentTransferSubscriptionClaim();
    expect(c.sellable).toBe(0);
    expect(validateTransferSubscriptionClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(planCockpitTransferSubscription({ signedIn: true }).sellable).toBe(0);
    expect(validateTransferSubscriptionClaim(null).sellable).toBe(0);
  });

  it("flipped or missing sellable is named-rejected", () => {
    for (const v of [1, true, "0", null, undefined]) {
      const c = structuredClone(currentTransferSubscriptionClaim()) as any;
      if (v === undefined) delete c.sellable; else c.sellable = v;
      const verdict = validateTransferSubscriptionClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
    }
  });
});
