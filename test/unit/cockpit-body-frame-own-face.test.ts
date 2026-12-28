import { describe, expect, it } from "vitest";
import {
  bodyFrameCss, currentBodyFrameClaim, planCockpitBodyFrame,
  planCockpitBodyFrameStrict, validateBodyFrameClaim,
} from "../../src/lib/cockpit-body-frame-core";

describe("cockpit body frame own face", () => {
  it("inherited opts never impersonate declared settings", () => {
    const inherited = Object.create({
      density: "basic", motion: false, reducedMotion: true, seed: "planted",
    });
    const plan = planCockpitBodyFrame(inherited);
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.density).toBe("luxury");
      expect(plan.motion_enabled).toBe(true);
    }
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect(planCockpitBodyFrame(hidden as never).ok).toBe(false);
    const strict = planCockpitBodyFrameStrict(
      Object.create({ reducedMotion: true, borderPx: 8 }));
    expect(strict.ok).toBe(true);
    if (strict.ok) {
      expect(strict.claim.enabled).toBe(true);
      expect(strict.claim.border_px).toBe(1.5);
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
      expect(planCockpitBodyFrame(bad as never).ok).toBe(false);
      expect(planCockpitBodyFrameStrict(bad as never).ok).toBe(false);
    }
    expect(calls).toBe(0);
    const clean = planCockpitBodyFrame({
      density: "luxury", motion: undefined, reducedMotion: undefined,
      seed: "星🌌seed",
    });
    expect(clean.ok).toBe(true);
    expect(JSON.stringify(clean)).not.toContain("\uFFFD");
    for (const seed of ["x".repeat(129), "bad\uD800", "bad\uFFFD", "a\u0001b"]) {
      const r = planCockpitBodyFrame({ seed });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("invalid_seed");
    }
  });

  it("inherited claim/accessor facade_ready/hidden price rejected", () => {
    const inherited = Object.create(currentBodyFrameClaim());
    expect(validateBodyFrameClaim(inherited).ok).toBe(false);
    expect(bodyFrameCss(inherited)).toBe("");
    let calls = 0;
    const claim: Record<string, unknown> = { ...currentBodyFrameClaim() };
    Object.defineProperty(claim, "facade_ready", {
      enumerable: true, get() { calls++; return false; },
    });
    expect(validateBodyFrameClaim(claim).ok).toBe(false);
    expect(bodyFrameCss(claim)).toBe("");
    expect(calls).toBe(0);
    const hiddenPrice: Record<string, unknown> = { ...currentBodyFrameClaim() };
    delete hiddenPrice.price;
    Object.defineProperty(hiddenPrice, "price", { value: null, enumerable: false });
    expect(validateBodyFrameClaim(hiddenPrice).ok).toBe(false);
    expect(validateBodyFrameClaim(currentBodyFrameClaim()).ok).toBe(true);
    expect(bodyFrameCss(currentBodyFrameClaim())).toContain("border:1.5px");
  });
});
