import { describe, expect, it } from "vitest";
import { generateStars, planCockpitStarfield } from "../../src/lib/cockpit-starfield-core";

describe("cockpit starfield own face", () => {
  it("inherited/hidden settings do not impersonate declared ones", () => {
    const inherited: any = Object.create({ density: "basic", motion: false, reducedMotion: true, seed: "planted" });
    const r: any = planCockpitStarfield(inherited);
    expect(r.ok).toBe(true);
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    expect(r.stars).toEqual(planCockpitStarfield({}).stars);
    const hidden: any = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect((planCockpitStarfield(hidden) as any).density).toBe("luxury");
  });
  it("ghost/hidden/symbol/accessor/null/array reject by name, getter never invoked", () => {
    let calls = 0;
    const accessor: any = {};
    Object.defineProperty(accessor, "motion", { enumerable: true, get() { calls++; return false; } });
    for (const bad of [
      { sellable: 1 }, accessor, null, [], "luxury",
      { [Symbol("x")]: 1 },
    ]) {
      const r: any = planCockpitStarfield(bad as never);
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("invalid_starfield_input");
      expect(r.price).toBeNull();
    }
    expect(calls).toBe(0);
  });
  it("seed bounded and clean; astral seed preserved; count bounded", () => {
    for (const seed of ["x".repeat(129), "bad\ud800", "bad\ufffd", "", 42]) {
      const r: any = planCockpitStarfield({ seed: seed as never });
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("invalid_seed");
    }
    const astral: any = planCockpitStarfield({ density: "basic", seed: "星🚀field" });
    expect(astral.ok).toBe(true);
    expect(JSON.stringify(astral)).not.toContain("\ufffd");
    expect(generateStars("s", Number.POSITIVE_INFINITY)).toEqual([]);
    expect(generateStars("s", 10001)).toEqual([]);
    expect(generateStars("s", 3)).toHaveLength(3);
    // present-undefined stays absent (batch10 caller contract)
    const r: any = planCockpitStarfield({ density: "luxury", motion: undefined, reducedMotion: undefined });
    expect(r.ok).toBe(true);
    expect(r.motion_enabled).toBe(true);
  });
});
