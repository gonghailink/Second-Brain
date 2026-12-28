import { describe, expect, it } from "vitest";
import {
  currentAnomalyEntryClaim,
  planCockpitAnomalyEntry,
  validateAnomalyEntryClaim,
} from "../../src/lib/cockpit-anomaly-entry-core";

describe("member-anomaly-entry-sellable-face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentAnomalyEntryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateAnomalyEntryClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const bad = validateAnomalyEntryClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    const plan = planCockpitAnomalyEntry();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const fail = planCockpitAnomalyEntry({ tier: "vip" });
    expect(fail.ok).toBe(false);
    expect(fail.sellable).toBe(0);
  });

  it("flipped or missing sellable rejected by name", () => {
    for (const v of [1, true, "0", null]) {
      const c = structuredClone(currentAnomalyEntryClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = v;
      const verdict = validateAnomalyEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const missing = structuredClone(currentAnomalyEntryClaim()) as unknown as
      Record<string, unknown>;
    delete missing.sellable;
    const verdict = validateAnomalyEntryClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
