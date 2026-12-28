import { describe, expect, it } from "vitest";
import {
  currentCursorStardustClaim, planCockpitCursorStardust,
  validateCursorStardustClaim,
} from "../../src/lib/cockpit-cursor-stardust-core";

describe("cockpit cursor stardust own face", () => {
  it("inherited density/motion/reducedMotion/pointerFine/seed do not impersonate; hidden rejected", () => {
    const inherited: any = Object.create({
      density: "basic", motion: false, reducedMotion: true,
      pointerFine: false, seed: "ghost-seed",
    });
    const r: any = planCockpitCursorStardust(inherited);
    expect(r.ok).toBe(true);
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    expect(r.pointer_fine).toBe(true);
    expect(r.trail_enabled).toBe(true); expect(r.magnet_enabled).toBe(true);
    expect(r.seed).toBe("nexus-cursor-stardust");
    expect(r.sellable).toBe(0); expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    const hidden: any = {};
    Object.defineProperty(hidden, "motion", { value: false, enumerable: false });
    expect(planCockpitCursorStardust(hidden)).toMatchObject({
      ok: false, reason: "invalid_cursor_stardust_input", sellable: 0,
    });
    // inherited claim does not impersonate a declared claim
    expect(validateCursorStardustClaim(
      Object.create(currentCursorStardustClaim())).ok).toBe(false);
    expect(currentCursorStardustClaim().sellable).toBe(0);
    expect(validateCursorStardustClaim(
      { ...currentCursorStardustClaim(), sellable: 1 }).ok).toBe(false);
  });

  it("ghost/symbol/accessor/null/array whole-input named refusal, getter never called", () => {
    let calls = 0;
    const accessor: any = {};
    Object.defineProperty(accessor, "motion", {
      enumerable: true, get() { calls++; return false; },
    });
    for (const bad of [
      { [Symbol("x")]: 1 }, accessor, null, [],
    ] as never[]) {
      expect(planCockpitCursorStardust(bad)).toMatchObject({
        ok: false, reason: "invalid_cursor_stardust_input",
        price: null, sellable: 0, purchasable: false,
      });
    }
    expect(calls).toBe(0);
    // clean ghost key keeps its named reason; dirty key not echoed
    expect(planCockpitCursorStardust({ sellable: 1 } as never))
      .toMatchObject({ ok: false, reason: "unknown_field:sellable", sellable: 0 });
    const dirty: any = planCockpitCursorStardust({ ["bad\uFFFD"]: 1 } as never);
    expect(dirty.ok).toBe(false);
    expect(JSON.stringify(dirty)).not.toContain("\uFFFD");
  });

  it("clean shape + present-undefined unchanged; existing reasons + seed gate kept", () => {
    const r: any = planCockpitCursorStardust({
      density: undefined, motion: undefined, reducedMotion: undefined,
      pointerFine: undefined, seed: undefined,
    } as never);
    expect(r.ok).toBe(true); expect(r.density).toBe("luxury");
    expect(r.trail_enabled).toBe(true); expect(r.sellable).toBe(0);
    const basic: any = planCockpitCursorStardust({ density: "basic", pointerFine: false });
    expect(basic.density).toBe("basic"); expect(basic.trail_enabled).toBe(false);
    expect(planCockpitCursorStardust({ density: "ultra" as never }))
      .toMatchObject({ ok: false, reason: "unknown_density", sellable: 0 });
    expect(planCockpitCursorStardust({ motion: "yes" as never }))
      .toMatchObject({ ok: false, reason: "motion_must_be_boolean", sellable: 0 });
    expect(planCockpitCursorStardust({ pointerFine: "yes" as never }))
      .toMatchObject({ ok: false, reason: "pointerFine_must_be_boolean", sellable: 0 });
    for (const seed of ["", " x", "x".repeat(65), "bad\uD800", "bad\uFFFD", 42] as never[])
      expect(planCockpitCursorStardust({ seed }))
        .toMatchObject({ ok: false, reason: "bad_seed", sellable: 0 });
  });
});
