import { describe, expect, it } from "vitest";
import {
  currentSearchEntryClaim,
  planCockpitSearchEntry,
  validateSearchEntryClaim,
} from "../../src/lib/cockpit-search-entry-core";

describe("member search-entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentSearchEntryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateSearchEntryClaim(structuredClone(claim));
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const bad = validateSearchEntryClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    const plan = planCockpitSearchEntry();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const fail = planCockpitSearchEntry(
      { columns: 9 } as unknown as Parameters<
        typeof planCockpitSearchEntry>[0]);
    expect(fail.ok).toBe(false);
    expect(fail.sellable).toBe(0);
  });

  it("flipped/missing sellable named reject fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = structuredClone(currentSearchEntryClaim()) as
        unknown as Record<string, unknown>;
      c.sellable = v;
      const verdict = validateSearchEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const c = structuredClone(currentSearchEntryClaim()) as
      unknown as Record<string, unknown>;
    delete c.sellable;
    const verdict = validateSearchEntryClaim(c);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
