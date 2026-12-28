import { describe, expect, it } from "vitest";
import {
  currentAckEntryClaim,
  planCockpitAckEntry,
  validateAckEntryClaim,
} from "../../src/lib/cockpit-ack-entry-core";

describe("member ack entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentAckEntryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateAckEntryClaim(structuredClone(claim));
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const bad = validateAckEntryClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    const plan = planCockpitAckEntry({});
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const fail = planCockpitAckEntry({ columns: 99 });
    expect(fail.ok).toBe(false);
    expect(fail.sellable).toBe(0);
  });

  it("flipped or missing sellable is named-rejected fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = structuredClone(currentAckEntryClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = v;
      const verdict = validateAckEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const c = structuredClone(currentAckEntryClaim()) as unknown as
      Record<string, unknown>;
    delete c.sellable;
    const verdict = validateAckEntryClaim(c);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
    expect(verdict.sellable).toBe(0);
  });
});
