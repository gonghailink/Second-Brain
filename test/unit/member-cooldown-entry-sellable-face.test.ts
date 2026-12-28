import { describe, expect, it } from "vitest";
import {
  currentCooldownEntryClaim,
  planCockpitCooldownEntry,
  validateCooldownEntryClaim,
} from "../../src/lib/cockpit-cooldown-entry-core";

describe("member cooldown-entry sellable hard gate", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentCooldownEntryClaim();
    expect(claim.sellable).toBe(0);
    expect(claim.purchasable).toBe(false);
    expect(claim.price).toBeNull();
    const verdict = validateCooldownEntryClaim(structuredClone(claim));
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const plan = planCockpitCooldownEntry();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const badPlan = planCockpitCooldownEntry(
      { columns: 9 } as unknown as Parameters<
        typeof planCockpitCooldownEntry>[0]);
    expect(badPlan.ok).toBe(false);
    expect(badPlan.sellable).toBe(0);
    expect(validateCooldownEntryClaim(null).sellable).toBe(0);
  });

  it("flipped/missing sellable rejected by name fail-closed", () => {
    for (const bad of [1, true, "0", null]) {
      const c = structuredClone(currentCooldownEntryClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = bad;
      const v = validateCooldownEntryClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects).toContain("sellable-claimed");
      expect(v.sellable).toBe(0);
    }
    const c = structuredClone(currentCooldownEntryClaim()) as unknown as
      Record<string, unknown>;
    delete c.sellable;
    const v = validateCooldownEntryClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:sellable");
    expect(v.sellable).toBe(0);
  });
});
