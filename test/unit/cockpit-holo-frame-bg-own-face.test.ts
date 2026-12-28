import { describe, expect, it } from "vitest";
import { planCockpitHoloFrameBg } from "../../src/lib/cockpit-holo-frame-bg-core";

describe("cockpit holo frame bg own face", () => {
  it("inherited density/motion do not impersonate; hidden rejected", () => {
    const inherited = Object.create({
      density: "basic", motion: false, reducedMotion: true,
    });
    const r = planCockpitHoloFrameBg(inherited);
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    expect(r.background.nebula_layers).toBe(6);
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect(planCockpitHoloFrameBg(hidden as never).ok).toBe(false);
  });
  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    let calls = 0;
    const accessor: Record<string, unknown> = {};
    Object.defineProperty(accessor, "motion", {
      enumerable: true, get() { calls++; return false; },
    });
    for (const bad of [
      { sellable: 1 }, { [Symbol("x")]: 1 }, accessor, null, [],
    ]) {
      const r = planCockpitHoloFrameBg(bad as never);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("invalid_holo_frame_bg_input");
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    expect(calls).toBe(0);
  });
  it("clean shape and present-undefined (batch10 contract) unchanged", () => {
    const r = planCockpitHoloFrameBg({
      density: "basic", motion: undefined, reducedMotion: undefined,
    });
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("basic");
    expect(r.motion_enabled).toBe(true);
    expect(r.background.nebula_layers).toBe(4);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    const still = planCockpitHoloFrameBg({ reducedMotion: true });
    if (!still.ok) throw new Error("expected ok");
    expect(still.motion_enabled).toBe(false);
    expect(still.border.glow_px).toBeGreaterThan(0);
  });
});
