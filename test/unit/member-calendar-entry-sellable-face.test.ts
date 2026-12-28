import { describe, expect, it } from "vitest";
import {
  currentCalendarEntryClaim,
  planCockpitCalendarEntry,
  validateCalendarEntryClaim,
} from "../../src/lib/cockpit-calendar-entry-core";

describe("member calendar-entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentCalendarEntryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateCalendarEntryClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitCalendarEntry();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.sellable).toBe(0);
      expect(plan.claim.sellable).toBe(0);
      expect(plan.price).toBeNull();
      expect(plan.purchasable).toBe(false);
    }
    const failed = planCockpitCalendarEntry({ calendarCount: 1 });
    expect(failed.ok).toBe(false);
    expect(failed.sellable).toBe(0);
    expect(validateCalendarEntryClaim(null).sellable).toBe(0);
  });

  it("flipped/missing sellable rejected named fail-closed", () => {
    for (const bad of [1, true, "0", null]) {
      const c = structuredClone(currentCalendarEntryClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = bad;
      const v = validateCalendarEntryClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects).toContain("sellable-claimed");
      expect(v.sellable).toBe(0);
    }
    const c = structuredClone(currentCalendarEntryClaim()) as unknown as
      Record<string, unknown>;
    delete c.sellable;
    const v = validateCalendarEntryClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:sellable");
  });
});
