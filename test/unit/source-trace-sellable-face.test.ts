import { describe, expect, it } from "vitest";
import {
  currentSourceTraceClaim,
  planCockpitSourceTrace,
  validateSourceTraceClaim,
} from "../../src/lib/cockpit-source-trace-core";

describe("source-trace sellable hard gate", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentSourceTraceClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateSourceTraceClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const badVerdict = validateSourceTraceClaim(null);
    expect(badVerdict.ok).toBe(false);
    expect(badVerdict.sellable).toBe(0);
    const plan = planCockpitSourceTrace({ sourceCount: 3, verifiedCount: 1 });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const failed = planCockpitSourceTrace({ citationCount: 5 });
    expect(failed.ok).toBe(false);
    expect(failed.sellable).toBe(0);
  });

  it("flipped or missing sellable named-rejected fail-closed", () => {
    for (const bad of [1, true, "0", null, -0.5]) {
      const c = {
        ...currentSourceTraceClaim(),
        sellable: bad,
      } as unknown;
      const verdict = validateSourceTraceClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const missing = { ...currentSourceTraceClaim() } as unknown as
      Record<string, unknown>;
    delete missing.sellable;
    const verdict = validateSourceTraceClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
