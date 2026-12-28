import { describe, expect, it } from "vitest";
import { planCockpitHeadParallax } from "../../src/lib/cockpit-head-parallax-core";

describe("cockpit head parallax own face", () => {
  it("inherited tiltOptIn does not impersonate user opt-in; hidden rejects", () => {
    const inherited: any = Object.create({
      density: "basic", motion: false, reducedMotion: true, tiltOptIn: true,
    });
    const r: any = planCockpitHeadParallax(inherited);
    expect(r.ok).toBe(true);
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    expect(r.tilt.opt_in).toBe(false);
    expect(r.sellable).toBe(0);
    expect(r.purchasable).toBe(false);
    const hidden: any = {};
    Object.defineProperty(hidden, "tiltOptIn", {
      value: true, enumerable: false,
    });
    expect(planCockpitHeadParallax(hidden)).toMatchObject({
      ok: false, reason: "invalid_head_parallax_input", sellable: 0,
    });
  });

  it("ghost/symbol/accessor/null/array reject, getter never called", () => {
    let calls = 0;
    const acc: any = {};
    Object.defineProperty(acc, "tiltOptIn", {
      enumerable: true, get() { calls++; return true; },
    });
    for (const bad of [{ sellable: 1 }, { [Symbol("s")]: 1 }, acc, null, []] as any[]) {
      const r: any = planCockpitHeadParallax(bad);
      expect(r).toMatchObject({
        ok: false, reason: "invalid_head_parallax_input",
        sellable: 0, purchasable: false,
      });
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    expect(calls).toBe(0);
  });

  it("own tilt opt-in and present-undefined keep working, reasons kept", () => {
    // batch10 passes every key present, tiltOptIn included.
    const on: any = planCockpitHeadParallax({
      density: "luxury", motion: undefined, reducedMotion: undefined,
      tiltOptIn: true,
    } as any);
    expect(on.ok).toBe(true);
    expect(on.tilt.opt_in).toBe(true);
    expect(on.sellable).toBe(0);
    const off: any = planCockpitHeadParallax({
      density: undefined, motion: undefined, reducedMotion: undefined,
      tiltOptIn: undefined,
    } as any);
    expect(off.ok).toBe(true);
    expect(off.tilt.opt_in).toBe(false);
    expect(planCockpitHeadParallax({ tiltOptIn: "yes" as never }))
      .toMatchObject({
        ok: false, reason: "tilt_opt_in_must_be_boolean", sellable: 0,
      });
    expect(planCockpitHeadParallax({ density: "x" as never }))
      .toMatchObject({ ok: false, reason: "unknown_density", sellable: 0 });
  });
});
