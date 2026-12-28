import { describe, expect, it } from "vitest";
import {
  bodyMotionCss, currentBodyMotionClaim, planCockpitBodyMotion,
  planCockpitBodyMotionStrict, validateBodyMotionClaim,
} from "../../src/lib/cockpit-body-motion-core";

describe("cockpit body motion own face", () => {
  it("inherited opts never impersonate declared settings", () => {
    const inherited = Object.create({
      density: "basic", motion: false, reducedMotion: true, seed: "planted",
    });
    const plan = planCockpitBodyMotion(inherited);
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.density).toBe("luxury");
      expect(plan.motion_enabled).toBe(true);
    }
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect(planCockpitBodyMotion(hidden as never).ok).toBe(false);
    const strict = planCockpitBodyMotionStrict(
      Object.create({ reducedMotion: true, durationMs: 2000 }));
    expect(strict.ok).toBe(true);
    if (strict.ok) {
      expect(strict.claim.enabled).toBe(true);
      expect(strict.claim.duration_ms).toBe(420);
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
      expect(planCockpitBodyMotion(bad as never).ok).toBe(false);
      expect(planCockpitBodyMotionStrict(bad as never).ok).toBe(false);
    }
    expect(calls).toBe(0);
    const clean = planCockpitBodyMotion({
      density: "luxury", motion: undefined, reducedMotion: undefined,
      seed: "星🌌seed",
    });
    expect(clean.ok).toBe(true);
    expect(JSON.stringify(clean)).not.toContain("\uFFFD");
    for (const seed of ["x".repeat(129), "bad\uD800", "bad\uFFFD", "a\u0001b"]) {
      const r = planCockpitBodyMotion({ seed });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("invalid_seed");
    }
  });

  it("inherited claim/accessor facade_ready/hidden price rejected", () => {
    const inherited = Object.create(currentBodyMotionClaim());
    expect(validateBodyMotionClaim(inherited).ok).toBe(false);
    expect(bodyMotionCss(inherited).transition).toBe("none");
    let calls = 0;
    const claim: Record<string, unknown> = { ...currentBodyMotionClaim() };
    Object.defineProperty(claim, "facade_ready", {
      enumerable: true, get() { calls++; return false; },
    });
    expect(validateBodyMotionClaim(claim).ok).toBe(false);
    expect(bodyMotionCss(claim).transition).toBe("none");
    expect(calls).toBe(0);
    const hiddenPrice: Record<string, unknown> = { ...currentBodyMotionClaim() };
    delete hiddenPrice.price;
    Object.defineProperty(hiddenPrice, "price", { value: null, enumerable: false });
    expect(validateBodyMotionClaim(hiddenPrice).ok).toBe(false);
    expect(validateBodyMotionClaim(currentBodyMotionClaim()).ok).toBe(true);
    expect(bodyMotionCss(currentBodyMotionClaim()).transition).toContain("420ms");
  });
});
