import { describe, expect, it } from "vitest";
import {
  currentCapacityEntryClaim,
  planCockpitCapacityEntry,
  validateCapacityEntryClaim,
} from "../../src/lib/cockpit-capacity-entry-core";

const good = () => structuredClone(currentCapacityEntryClaim());
const asRec = (c: unknown) => c as unknown as Record<string, unknown>;

describe("member capacity entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    expect(currentCapacityEntryClaim().sellable).toBe(0);
    const verdict = validateCapacityEntryClaim(good());
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    expect(validateCapacityEntryClaim(null).sellable).toBe(0);
    expect(validateCapacityEntryClaim("x").sellable).toBe(0);
    const plan = planCockpitCapacityEntry();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const badPlan = planCockpitCapacityEntry(
      null as unknown as Parameters<typeof planCockpitCapacityEntry>[0]);
    expect(badPlan.ok).toBe(false);
    expect(badPlan.sellable).toBe(0);
  });

  it("flipped/missing sellable named-rejected fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = good();
      asRec(c).sellable = v;
      const verdict = validateCapacityEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const c = good();
    delete asRec(c).sellable;
    const verdict = validateCapacityEntryClaim(c);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
    expect(verdict.sellable).toBe(0);
  });
});
