import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { planCockpitFullscreenNav } from "../../src/lib/cockpit-fullscreen-nav-core";

describe("cockpit fullscreen nav own face", () => {
  it("inherited density/motion/reducedMotion do not impersonate; hidden rejected", () => {
    const inherited: any = Object.create({
      density: "basic", motion: false, reducedMotion: true,
    });
    const r: any = planCockpitFullscreenNav(inherited);
    expect(r.ok).toBe(true);
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    expect(r.nav.glass_blur_px).toBe(14);
    expect(r.sellable).toBe(0); expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    const hidden: any = {};
    Object.defineProperty(hidden, "motion", { value: false, enumerable: false });
    expect(planCockpitFullscreenNav(hidden)).toMatchObject({
      ok: false, reason: "invalid_fullscreen_nav_input", sellable: 0,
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
      expect(planCockpitFullscreenNav(bad)).toMatchObject({
        ok: false, reason: "invalid_fullscreen_nav_input",
        price: null, sellable: 0, purchasable: false,
      });
    }
    expect(calls).toBe(0);
    expect(JSON.stringify(planCockpitFullscreenNav({ sellable: 1 } as never)))
      .not.toContain("�");
  });

  it("clean shape + present-undefined unchanged; existing reasons kept; client gate", () => {
    const r: any = planCockpitFullscreenNav({
      density: undefined, motion: undefined, reducedMotion: undefined,
    } as never);
    expect(r.ok).toBe(true); expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true); expect(r.sellable).toBe(0);
    const basic: any = planCockpitFullscreenNav(
      { density: "basic", reducedMotion: true });
    expect(basic.density).toBe("basic"); expect(basic.motion_enabled).toBe(false);
    expect(basic.nav.glass_blur_px).toBe(8);
    expect(planCockpitFullscreenNav({ density: "ultra" as never }))
      .toMatchObject({ ok: false, reason: "unknown_density", sellable: 0 });
    expect(planCockpitFullscreenNav({ motion: "yes" as never }))
      .toMatchObject({ ok: false, reason: "motion_must_be_boolean", sellable: 0 });
    expect(planCockpitFullscreenNav({ reducedMotion: "yes" as never }))
      .toMatchObject({ ok: false, reason: "reduced_motion_must_be_boolean", sellable: 0 });
    const js = readFileSync(
      join(process.cwd(), "public/js/cockpit-fullscreen-nav.js"), "utf8");
    expect(js).toContain("r.sellable !== 0");
  });
});
