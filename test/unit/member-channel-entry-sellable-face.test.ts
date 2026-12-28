import { describe, expect, it } from "vitest";
import {
  currentChannelEntryClaim,
  planCockpitChannelEntry,
  validateChannelEntryClaim,
} from "../../src/lib/cockpit-channel-entry-core";

const good = () => structuredClone(currentChannelEntryClaim());
const asRec = (c: unknown) => c as Record<string, unknown>;

describe("member channel entry sellable face", () => {
  it("claim, verdict and plan all carry sellable=0", () => {
    const claim = good();
    expect(claim.sellable).toBe(0);
    const verdict = validateChannelEntryClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);

    const plan = planCockpitChannelEntry();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);

    const failedPlan = planCockpitChannelEntry({ tier: "bogus" });
    expect(failedPlan.ok).toBe(false);
    expect(failedPlan.sellable).toBe(0);

    const failedVerdict = validateChannelEntryClaim(null);
    expect(failedVerdict.ok).toBe(false);
    expect(failedVerdict.sellable).toBe(0);
  });

  it("flipped or missing sellable is rejected by name", () => {
    for (const bad of [1, true, "0", null]) {
      const claim = good();
      asRec(claim).sellable = bad;
      const verdict = validateChannelEntryClaim(claim);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
    }

    const missing = good();
    delete asRec(missing).sellable;
    const verdict = validateChannelEntryClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.sellable).toBe(0);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
