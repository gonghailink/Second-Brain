import { describe, expect, it } from "vitest";
import {
  currentMemberCenterClaim,
  planCockpitMemberCenter,
  validateMemberCenterClaim,
} from "../../src/lib/cockpit-member-center-core";

describe("cockpit member center sellable face", () => {
  it("claim, verdict and plan shapes all carry sellable=0 hard gate", () => {
    const claim = currentMemberCenterClaim();
    expect(claim.sellable).toBe(0);
    expect(claim.purchasable).toBe(false);
    expect(claim.price).toBeNull();

    const verdict = validateMemberCenterClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    expect(verdict.purchasable).toBe(false);

    const plan = planCockpitMemberCenter({ currentTier: "mid" });
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.sellable).toBe(0);
      expect(plan.purchasable).toBe(false);
      expect(plan.claim.sellable).toBe(0);
    }

    const bad = planCockpitMemberCenter({ currentTier: "nope" });
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    expect(bad.purchasable).toBe(false);
    expect(JSON.stringify([claim, verdict, plan, bad]))
      .not.toContain("�");
  });

  it("validator rejects flipped or missing sellable gate", () => {
    const flipped = { ...currentMemberCenterClaim(), sellable: 1 };
    const v1 = validateMemberCenterClaim(flipped);
    expect(v1.ok).toBe(false);
    expect(v1.defects).toContain("sellable-claimed");
    expect(v1.sellable).toBe(0);

    const missing: Record<string, unknown> =
      { ...currentMemberCenterClaim() };
    delete missing.sellable;
    const v2 = validateMemberCenterClaim(missing);
    expect(v2.ok).toBe(false);
    expect(v2.defects).toContain("missing:sellable");
  });
});
