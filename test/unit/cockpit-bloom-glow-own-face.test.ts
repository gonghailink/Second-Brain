import { describe, expect, it } from "vitest";
import {
  bloomGlowStack,
  currentBloomGlowClaim,
  planCockpitBloomGlow,
  planCockpitBloomGlowStrict,
  validateBloomGlowClaim,
} from "../../src/lib/cockpit-bloom-glow-core";

describe("cockpit bloom glow own face", () => {
  it("inherited opts do not impersonate declared settings", () => {
    const inherited = Object.create({
      density: "basic", motion: false, reducedMotion: true,
    });
    const plan = planCockpitBloomGlow(inherited);
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.density).toBe("luxury");
      expect(plan.motion).toBe(true);
    }
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "density", { value: "basic" });
    expect(planCockpitBloomGlow(hidden as never).ok).toBe(false);
    // present-undefined keeps the batch10 caller contract
    const clean = planCockpitBloomGlow({
      density: "luxury", motion: undefined, reducedMotion: undefined,
    });
    expect(clean.ok).toBe(true);
  });

  it("ghost/hidden/symbol/accessor/null opts reject, getter never called", () => {
    let calls = 0;
    const accessor: Record<string, unknown> = {};
    Object.defineProperty(accessor, "density", {
      enumerable: true,
      get() { calls++; return "basic"; },
    });
    for (const bad of [
      { sellable: 0 }, accessor, { [Symbol("x")]: 1 }, null, [],
    ]) {
      const plan = planCockpitBloomGlow(bad as never);
      expect(plan.ok).toBe(false);
      if (!plan.ok) expect(plan.reason).toBe("invalid_bloom_glow_input");
    }
    expect(calls).toBe(0);
    const astral = planCockpitBloomGlow({ density: "𐀀" as never });
    expect(astral.ok).toBe(false);
    if (!astral.ok) {
      expect(astral.reason).toBe("unknown_density");
      expect(JSON.stringify(astral)).not.toContain("�");
    }
  });

  it("inherited claim fields do not impersonate a declared claim", () => {
    const base = currentBloomGlowClaim();
    const inherited = Object.create(base);
    expect(validateBloomGlowClaim(inherited).ok).toBe(false);
    expect(bloomGlowStack(inherited)).toBe("");
    let calls = 0;
    const accessor: Record<string, unknown> = { ...base };
    Object.defineProperty(accessor, "facade_ready", {
      enumerable: true,
      get() { calls++; return false; },
    });
    expect(validateBloomGlowClaim(accessor).ok).toBe(false);
    expect(bloomGlowStack(accessor)).toBe("");
    expect(calls).toBe(0);
    const hidden: Record<string, unknown> = { ...base };
    delete hidden.price;
    Object.defineProperty(hidden, "price", { value: null });
    expect(validateBloomGlowClaim(hidden).ok).toBe(false);
    // clean producer shape still validates and stacks
    expect(validateBloomGlowClaim(base).ok).toBe(true);
    expect(bloomGlowStack(base)).toContain("drop-shadow");
    const strict = planCockpitBloomGlowStrict(
      Object.create({ reducedMotion: true, layers: 5 }),
    );
    expect(strict.ok).toBe(true);
    if (strict.ok) {
      expect(strict.claim.enabled).toBe(true);
      expect(strict.claim.layers).toBe(3);
    }
    expect(planCockpitBloomGlowStrict({ sellable: 0 } as never).ok).toBe(false);
  });
});
