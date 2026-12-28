import { describe, expect, it } from "vitest";
import {
  bodyBackdropStack, currentBodyBackdropClaim, generateStardust,
  planCockpitBodyBackdrop, planCockpitBodyBackdropStrict,
  validateBodyBackdropClaim,
} from "../../src/lib/cockpit-body-backdrop-core";

describe("cockpit body backdrop own face", () => {
  it("inherited opts never impersonate declared settings", () => {
    const inherited = Object.create({
      density: "basic", motion: false, reducedMotion: true, seed: "planted",
    });
    const plan = planCockpitBodyBackdrop(inherited);
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.density).toBe("luxury");
      expect(plan.motion_enabled).toBe(true);
    }
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect(planCockpitBodyBackdrop(hidden as never).ok).toBe(false);
    const strict = planCockpitBodyBackdropStrict(
      Object.create({ reducedMotion: true, layers: 6 }));
    expect(strict.ok).toBe(true);
    if (strict.ok) {
      expect(strict.claim.enabled).toBe(true);
      expect(strict.claim.layers).toBe(4);
    }
  });

  it("ghost/symbol/accessor/null reject, getter never called", () => {
    let calls = 0;
    const accessor: Record<string, unknown> = {};
    Object.defineProperty(accessor, "density", {
      enumerable: true, get() { calls++; return "basic"; },
    });
    for (const bad of [
      { sellable: 0 }, { [Symbol("x")]: 1 }, accessor, null, [],
    ]) {
      expect(planCockpitBodyBackdrop(bad as never).ok).toBe(false);
      expect(planCockpitBodyBackdropStrict(bad as never).ok).toBe(false);
    }
    expect(calls).toBe(0);
    const clean = planCockpitBodyBackdrop({
      density: "luxury", motion: undefined, reducedMotion: undefined,
      seed: "星🌌seed",
    });
    expect(clean.ok).toBe(true);
    expect(JSON.stringify(clean)).not.toContain("\uFFFD");
    for (const seed of ["x".repeat(129), "bad\uD800", "bad\uFFFD", "a\u0001b"]) {
      const r = planCockpitBodyBackdrop({ seed });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("invalid_seed");
    }
    expect(generateStardust("s", Number.POSITIVE_INFINITY)).toEqual([]);
    expect(generateStardust("s", 99999).length).toBe(10000);
  });

  it("inherited claim/accessor facade_ready/hidden price rejected", () => {
    const inherited = Object.create(currentBodyBackdropClaim());
    expect(validateBodyBackdropClaim(inherited).ok).toBe(false);
    expect(bodyBackdropStack(inherited)).toBe("");
    let calls = 0;
    const claim: Record<string, unknown> = { ...currentBodyBackdropClaim() };
    Object.defineProperty(claim, "facade_ready", {
      enumerable: true, get() { calls++; return false; },
    });
    expect(validateBodyBackdropClaim(claim).ok).toBe(false);
    expect(bodyBackdropStack(claim)).toBe("");
    expect(calls).toBe(0);
    const hiddenPrice: Record<string, unknown> = { ...currentBodyBackdropClaim() };
    delete hiddenPrice.price;
    Object.defineProperty(hiddenPrice, "price", { value: null, enumerable: false });
    expect(validateBodyBackdropClaim(hiddenPrice).ok).toBe(false);
    expect(validateBodyBackdropClaim(currentBodyBackdropClaim()).ok).toBe(true);
    expect(bodyBackdropStack(currentBodyBackdropClaim())).toContain("radial-gradient");
  });
});
