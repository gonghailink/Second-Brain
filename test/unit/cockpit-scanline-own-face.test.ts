import { describe, expect, it } from "vitest";
import { planCockpitScanline } from "../../src/lib/cockpit-scanline-core";

describe("cockpit scanline own face", () => {
  it("inherited settings do not impersonate declared ones", () => {
    const opts = Object.create({
      density: "basic", motion: false, reducedMotion: true,
    });
    const r = planCockpitScanline(opts);
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("luxury");
    expect(r.sweep_enabled).toBe(true);
    expect(r.motion_enabled).toBe(true);
    expect(r.sellable).toBe(0);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "density", {
      value: "basic", enumerable: false,
    });
    expect(planCockpitScanline(hidden as never)).toMatchObject({
      ok: false, reason: "invalid_scanline_input", sellable: 0,
    });
  });

  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    let calls = 0;
    const accessor: Record<string, unknown> = {};
    Object.defineProperty(accessor, "motion", {
      enumerable: true,
      get() { calls++; return false; },
    });
    for (const bad of [
      { sellable: 1 }, { density: "basic", extra: true },
      { [Symbol("x")]: 1 }, accessor, null, [],
    ]) {
      const r = planCockpitScanline(bad as never);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.reason).toBe("invalid_scanline_input");
        expect(r.sellable).toBe(0);
        expect(r.purchasable).toBe(false);
      }
    }
    expect(calls).toBe(0);
  });

  it("clean shape and present-undefined keep caller contract", () => {
    const r = planCockpitScanline({
      density: undefined, motion: undefined, reducedMotion: undefined,
    });
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("luxury");
    expect(r.sweep_enabled).toBe(true);
    const basic = planCockpitScanline({ density: "basic", reducedMotion: true });
    if (!basic.ok) throw new Error("expected ok");
    expect(basic.density).toBe("basic");
    expect(basic.sweep_enabled).toBe(false);
    expect(basic.line_alpha).toBeGreaterThan(0);
    expect(JSON.stringify(basic)).not.toContain("\uFFFD");
  });
});
