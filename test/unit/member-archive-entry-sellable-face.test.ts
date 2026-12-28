import { describe, expect, it } from "vitest";
import {
  currentArchiveEntryClaim,
  planCockpitArchiveEntry,
  validateArchiveEntryClaim,
} from "../../src/lib/cockpit-archive-entry-core";

describe("member archive entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentArchiveEntryClaim();
    expect(claim.sellable).toBe(0);
    expect(claim.price).toBeNull();
    expect(claim.purchasable).toBe(false);
    expect(claim.facade_ready).toBe(false);
    const verdict = validateArchiveEntryClaim(structuredClone(claim));
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitArchiveEntry();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const failed = planCockpitArchiveEntry({ bogus: 1 } as never);
    expect(failed.ok).toBe(false);
    expect(failed.sellable).toBe(0);
    expect(validateArchiveEntryClaim(null).sellable).toBe(0);
  });

  it("flipped/missing sellable rejected fail-closed", () => {
    for (const bad of [1, true, "0", null]) {
      const c = structuredClone(currentArchiveEntryClaim()) as unknown as Record<string, unknown>;
      c.sellable = bad;
      const verdict = validateArchiveEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const missing = structuredClone(currentArchiveEntryClaim()) as unknown as Record<string, unknown>;
    delete missing.sellable;
    const verdict = validateArchiveEntryClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
