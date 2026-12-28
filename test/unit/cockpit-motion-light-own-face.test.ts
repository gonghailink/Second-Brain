import { describe, expect, it } from "vitest";
import { planCockpitMotionLight } from "../../src/lib/cockpit-motion-light-core";

describe("cockpit motion light own face", () => {
  it("inherited density/motion/reducedMotion/seed do not impersonate; hidden rejected", () => {
    const inherited: any = Object.create({
      density: "basic", motion: false, reducedMotion: true, seed: "ghost-seed",
    });
    const r: any = planCockpitMotionLight(inherited);
    expect(r.ok).toBe(true);
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    expect(r.flow_enabled).toBe(true);
    expect(r.paths).toEqual((planCockpitMotionLight({}) as any).paths);
    expect(r.sellable).toBe(0); expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    const hidden: any = {};
    Object.defineProperty(hidden, "motion", { value: false, enumerable: false });
    expect(planCockpitMotionLight(hidden)).toMatchObject({
      ok: false, reason: "invalid_motion_light_input", sellable: 0,
    });
  });

  it("ghost/symbol/accessor/null/array whole-input named refusal, getter never called", () => {
    let calls = 0;
    const accessor: any = {};
    Object.defineProperty(accessor, "motion", {
      enumerable: true, get() { calls++; return false; },
    });
    for (const bad of [
      { sellable: 1 }, { [Symbol("x")]: 1 }, accessor, null, [],
    ] as never[]) {
      expect(planCockpitMotionLight(bad)).toMatchObject({
        ok: false, reason: "invalid_motion_light_input",
        price: null, sellable: 0, purchasable: false,
      });
    }
    expect(calls).toBe(0);
    expect(JSON.stringify(planCockpitMotionLight({ sellable: 1 } as never)))
      .not.toContain("\uFFFD");
  });

  it("clean shape + present-undefined unchanged; existing reasons + seed gate kept", () => {
    const r: any = planCockpitMotionLight({
      density: undefined, motion: undefined, reducedMotion: undefined,
      seed: undefined,
    } as never);
    expect(r.ok).toBe(true); expect(r.density).toBe("luxury");
    expect(r.flow_enabled).toBe(true); expect(r.sellable).toBe(0);
    const basic: any = planCockpitMotionLight({ density: "basic", motion: false });
    expect(basic.density).toBe("basic"); expect(basic.flow_enabled).toBe(false);
    expect(planCockpitMotionLight({ density: "ultra" as never }))
      .toMatchObject({ ok: false, reason: "unknown_density", sellable: 0 });
    expect(planCockpitMotionLight({ motion: "yes" as never }))
      .toMatchObject({ ok: false, reason: "motion_must_be_boolean", sellable: 0 });
    expect(planCockpitMotionLight({ reducedMotion: "yes" as never }))
      .toMatchObject({ ok: false, reason: "reducedMotion_must_be_boolean", sellable: 0 });
    for (const seed of ["x".repeat(129), "bad\uD800", 7] as never[])
      expect(planCockpitMotionLight({ seed }))
        .toMatchObject({ ok: false, reason: "invalid_seed", sellable: 0 });
  });
});
