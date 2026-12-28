import { describe, expect, it } from "vitest";
import {
  bodyLightupField, currentBodyLightupClaim, planCockpitBodyLightup,
  planCockpitBodyLightupStrict, validateBodyLightupClaim,
} from "../../src/lib/cockpit-body-lightup-core";

describe("cockpit body lightup own face", () => {
  it("inherited opts never impersonate declared settings", () => {
    const inherited = Object.create({
      density: "basic", kind: "tier_upgrade", motion: false, reducedMotion: true,
    });
    const plan = planCockpitBodyLightup(inherited);
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.density).toBe("luxury");
      expect(plan.kind).toBe("switch_on");
      expect(plan.motion_enabled).toBe(true);
    }
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect(planCockpitBodyLightup(hidden as never).ok).toBe(false);
    const strict = planCockpitBodyLightupStrict(
      Object.create({ reducedMotion: true, stars: 240 }));
    expect(strict.ok).toBe(true);
    if (strict.ok) {
      expect(strict.claim.twinkle_hz).toBe(1.2);
      expect(strict.claim.stars).toBe(120);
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
      expect(planCockpitBodyLightup(bad as never).ok).toBe(false);
      expect(planCockpitBodyLightupStrict(bad as never).ok).toBe(false);
    }
    expect(calls).toBe(0);
    const clean = planCockpitBodyLightup({
      density: "luxury", kind: "tier_upgrade",
      motion: undefined, reducedMotion: undefined,
    });
    expect(clean.ok).toBe(true);
    expect(JSON.stringify(clean)).not.toContain("\uFFFD");
    const badDensity = planCockpitBodyLightup({ density: "星🌌" as never });
    expect(badDensity.ok).toBe(false);
    expect(JSON.stringify(badDensity)).not.toContain("\uFFFD");
  });

  it("inherited claim/accessor facade_ready/hidden price rejected", () => {
    const inherited = Object.create(currentBodyLightupClaim());
    expect(validateBodyLightupClaim(inherited).ok).toBe(false);
    expect(bodyLightupField(inherited)).toBe("");
    let calls = 0;
    const claim: Record<string, unknown> = { ...currentBodyLightupClaim() };
    Object.defineProperty(claim, "facade_ready", {
      enumerable: true, get() { calls++; return false; },
    });
    expect(validateBodyLightupClaim(claim).ok).toBe(false);
    expect(bodyLightupField(claim)).toBe("");
    expect(calls).toBe(0);
    const hiddenPrice: Record<string, unknown> = { ...currentBodyLightupClaim() };
    delete hiddenPrice.price;
    Object.defineProperty(hiddenPrice, "price", { value: null, enumerable: false });
    expect(validateBodyLightupClaim(hiddenPrice).ok).toBe(false);
    expect(validateBodyLightupClaim(currentBodyLightupClaim()).ok).toBe(true);
    expect(bodyLightupField(currentBodyLightupClaim())).toContain("rgba(");
  });
});
