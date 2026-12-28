import { describe, expect, it } from "vitest";
import { planCockpitFirstScreenHierarchy } from "../../src/lib/cockpit-first-screen-hierarchy-core";

describe("cockpit first screen hierarchy own face", () => {
  it("inherited density/motion/reducedMotion do not impersonate; hidden rejected", () => {
    const inherited: any = Object.create({
      density: "basic", motion: false, reducedMotion: true,
    });
    const r: any = planCockpitFirstScreenHierarchy(inherited);
    expect(r.ok).toBe(true);
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    expect(r.tiers[1].entrance_delay_ms).toBeGreaterThan(0);
    expect(r.sellable).toBe(0); expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    const hidden: any = {};
    Object.defineProperty(hidden, "motion", { value: false, enumerable: false });
    expect(planCockpitFirstScreenHierarchy(hidden)).toMatchObject({
      ok: false, reason: "invalid_first_screen_hierarchy_input", sellable: 0,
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
      expect(planCockpitFirstScreenHierarchy(bad)).toMatchObject({
        ok: false, reason: "invalid_first_screen_hierarchy_input",
        price: null, sellable: 0, purchasable: false,
      });
    }
    expect(calls).toBe(0);
    expect(JSON.stringify(planCockpitFirstScreenHierarchy({ sellable: 1 } as never)))
      .not.toContain("�");
  });

  it("clean shape + present-undefined unchanged; existing reasons kept", () => {
    const r: any = planCockpitFirstScreenHierarchy({
      density: undefined, motion: undefined, reducedMotion: undefined,
    } as never);
    expect(r.ok).toBe(true); expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true); expect(r.sellable).toBe(0);
    const basic: any = planCockpitFirstScreenHierarchy(
      { density: "basic", reducedMotion: true });
    expect(basic.density).toBe("basic"); expect(basic.motion_enabled).toBe(false);
    expect(basic.tiers.every((t: any) => t.entrance_delay_ms === 0)).toBe(true);
    expect(planCockpitFirstScreenHierarchy({ density: "ultra" as never }))
      .toMatchObject({ ok: false, reason: "unknown_density", sellable: 0 });
    expect(planCockpitFirstScreenHierarchy({ motion: "yes" as never }))
      .toMatchObject({ ok: false, reason: "motion_must_be_boolean", sellable: 0 });
    expect(planCockpitFirstScreenHierarchy({ reducedMotion: "yes" as never }))
      .toMatchObject({ ok: false, reason: "reduced_motion_must_be_boolean", sellable: 0 });
  });
});
