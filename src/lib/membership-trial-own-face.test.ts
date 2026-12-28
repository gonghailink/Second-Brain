import { describe, expect, it } from "vitest";
import { planAdvancedTrial } from "./membership-trial-core";

const NOW = "2026-12-28T00:00:00.000Z";
const FUTURE = "2027-01-02T00:00:00.000Z"; // within 7d window

describe("membership trial own face", () => {
  it("inherited used/expiry/current never impersonate active or already_advanced", () => {
    const inheritedActive = Object.create({
      current_tier: "advanced", trial_used: true,
      trial_expires_at: FUTURE, prior_tier: "medium",
    });
    inheritedActive.now = NOW;
    const p = planAdvancedTrial(inheritedActive);
    expect(p.state).toBe("eligible");
    expect(p.effective_tier).toBe("free");
    expect(p.expires_at).toBeNull();
    // Inherited stray sellable/price ignored, still free face.
    const stray = Object.create({ sellable: 1, price: 999 });
    stray.current_tier = "entry";
    stray.now = NOW;
    const q = planAdvancedTrial(stray);
    expect(q.state).toBe("eligible");
    expect(q.effective_tier).toBe("entry");
    expect(q.price).toBeNull();
    expect(q.purchasable).toBe(false);
  });

  it("ghost/non-enumerable/symbol/null/array inputs are unverifiable, never eligible", () => {
    const bad: unknown[] = [
      null, undefined, [], "free", 42,
      { current_tier: "free", sellable: 1, now: NOW },
      { current_tier: "free", price: 1, now: NOW },
      Object.defineProperty({ current_tier: "free", now: NOW },
        "trial_used", { value: false, enumerable: false }),
      { current_tier: "free", now: NOW, [Symbol("x")]: 1 },
    ];
    for (const input of bad) {
      const p = planAdvancedTrial(input as never);
      expect(p.state).toBe("used");
      expect(p.eligible).toBe(false);
      expect(p.effective_tier).toBe("free");
      expect(p.expires_at).toBeNull();
      expect(p.price).toBeNull();
    }
  });

  it("throwing getter refuses by name; flipping now read once", () => {
    const throwing = { current_tier: "free", now: NOW };
    Object.defineProperty(throwing, "trial_used", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    const p = planAdvancedTrial(throwing);
    expect(p.state).toBe("used");
    expect(p.eligible).toBe(false);

    let reads = 0;
    const flipping: Record<string, unknown> = {
      current_tier: "medium", trial_used: true,
      trial_expires_at: FUTURE, prior_tier: "medium",
    };
    Object.defineProperty(flipping, "now", {
      enumerable: true,
      get() { reads += 1; return reads === 1 ? NOW : "2027-06-01T00:00:00.000Z"; },
    });
    const q = planAdvancedTrial(flipping as never);
    expect(reads).toBe(1);
    expect(q.state).toBe("active");
    expect(q.effective_tier).toBe("advanced");
  });

  it("clean producer shapes unchanged", () => {
    const eligible = planAdvancedTrial({ current_tier: "medium", now: NOW });
    expect(eligible.state).toBe("eligible");
    expect(eligible.eligible).toBe(true);
    const active = planAdvancedTrial({
      current_tier: "advanced", trial_used: true,
      trial_expires_at: FUTURE, prior_tier: "medium", now: NOW,
    });
    expect(active.state).toBe("active");
    expect(active.effective_tier).toBe("advanced");
    expect(active.expires_at).toBe(FUTURE);
    const already = planAdvancedTrial({ current_tier: "advanced", now: NOW });
    expect(already.state).toBe("already_advanced");
    expect(already.eligible).toBe(false);
  });
});
