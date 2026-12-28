import { describe, expect, it } from "vitest";
import { planCockpitWaveformBars } from "../../src/lib/cockpit-waveform-bars-core";

describe("cockpit waveform bars own face", () => {
  it("inherited settings do not impersonate declared ones", () => {
    const opts = Object.create({
      density: "basic", motion: false, reducedMotion: true,
    });
    const r = planCockpitWaveformBars(opts);
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    expect(r.bars.count).toBe(16);
    expect(r.sellable).toBe(0);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "density", {
      value: "basic", enumerable: false,
    });
    expect(planCockpitWaveformBars(hidden as never)).toMatchObject({
      ok: false, reason: "invalid_waveform_bars_input", sellable: 0,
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
      const r = planCockpitWaveformBars(bad as never);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.reason).toBe("invalid_waveform_bars_input");
        expect(r.sellable).toBe(0);
        expect(r.purchasable).toBe(false);
      }
    }
    expect(calls).toBe(0);
  });

  it("clean shape and present-undefined keep caller contract", () => {
    const r = planCockpitWaveformBars({
      density: undefined, motion: undefined, reducedMotion: undefined,
    });
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    const basic = planCockpitWaveformBars({
      density: "basic", reducedMotion: true,
    });
    if (!basic.ok) throw new Error("expected ok");
    expect(basic.density).toBe("basic");
    expect(basic.motion_enabled).toBe(false);
    expect(basic.bars.count).toBe(16);
    expect(basic.drive.own_mic).toBe(false);
    expect(JSON.stringify(basic)).not.toContain("\uFFFD");
    expect(planCockpitWaveformBars({ motion: "y" as never }))
      .toMatchObject({ ok: false, reason: "motion_must_be_boolean" });
    expect(planCockpitWaveformBars({ reducedMotion: "y" as never }))
      .toMatchObject({ ok: false, reason: "reducedMotion_must_be_boolean" });
  });
});
