import { describe, expect, it } from "vitest";
import { generateDeepSpace, planCockpitDeepSpace } from "../../src/lib/cockpit-deep-space-core";

describe("cockpit deep-space own face", () => {
  it("inherited/hidden settings never impersonate declared ones", () => {
    const inherited: any = Object.create({ density: "basic", motion: false, reducedMotion: true, seed: "planted" });
    const r: any = planCockpitDeepSpace(inherited);
    expect(r.ok).toBe(true);
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    expect(r.puff_count).toBe(400);
    const hidden: any = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    Object.defineProperty(hidden, "reducedMotion", { value: true, enumerable: false });
    const h: any = planCockpitDeepSpace(hidden);
    expect(h.density).toBe("luxury");
    expect(h.motion_enabled).toBe(true);
  });

  it("ghost/symbol/accessor/null/array inputs reject by name, getter never invoked", () => {
    let calls = 0;
    const accessor: any = {};
    Object.defineProperty(accessor, "density", { enumerable: true, get() { calls++; return "basic"; } });
    for (const bad of [
      { sellable: 0 }, { [Symbol("x")]: 1 }, accessor, null, [],
    ]) {
      const r: any = planCockpitDeepSpace(bad as never);
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("invalid_deep_space_input");
      expect(r.price).toBeNull();
    }
    expect(calls).toBe(0);
  });

  it("dirty seeds reject by name; clean astral seed and present-undefined pass", () => {
    for (const seed of ["x".repeat(129), "bad\uD800", "bad\uFFFD", "bad\u0001"]) {
      const r: any = planCockpitDeepSpace({ seed });
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("invalid_seed");
    }
    const ok: any = planCockpitDeepSpace({
      density: "basic", motion: undefined, reducedMotion: undefined, seed: "星云🚀",
    } as never);
    expect(ok.ok).toBe(true);
    expect(ok.puff_count).toBe(132);
    expect(JSON.stringify(ok)).not.toContain("\uFFFD");
    // generateDeepSpace bounds: unknown density reads empty, no crash
    expect(generateDeepSpace("x", "ultra" as never).puffs).toEqual([]);
    expect(generateDeepSpace("y".repeat(100000), "basic").puffs.length).toBe(132);
  });
});
