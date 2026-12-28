import { describe, expect, it } from "vitest";
import {
  currentAggregateEntryClaim,
  planCockpitAggregateEntry,
  validateAggregateEntryClaim,
} from "../../src/lib/cockpit-aggregate-entry-core";

describe("member aggregate entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentAggregateEntryClaim();
    expect(claim.sellable).toBe(0);
    expect(validateAggregateEntryClaim(claim)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(planCockpitAggregateEntry().sellable).toBe(0);
    expect(planCockpitAggregateEntry({ signedIn: true }).sellable).toBe(0);
    expect(validateAggregateEntryClaim(null).sellable).toBe(0);
  });
  it("flipped/missing sellable named rejected", () => {
    for (const v of [1, true, "0", null] as unknown[]) {
      const c = structuredClone(currentAggregateEntryClaim()) as unknown as Record<string, unknown>;
      c.sellable = v;
      const verdict = validateAggregateEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.sellable).toBe(0);
      expect(verdict.defects).toContain("sellable-claimed");
    }
    const c = structuredClone(currentAggregateEntryClaim()) as unknown as Record<string, unknown>;
    delete c.sellable;
    const verdict = validateAggregateEntryClaim(c);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing-key:sellable");
    expect(verdict.defects).toContain("sellable-claimed");
  });
});
