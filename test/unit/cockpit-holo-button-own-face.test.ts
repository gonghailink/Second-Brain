import { describe, expect, it } from "vitest";
import { planCockpitHoloButton } from "../../src/lib/cockpit-holo-button-core";

describe("cockpit holo button own face", () => {
  it("inherited density/motion/target do not impersonate; hidden rejected", () => {
    const inherited = Object.create({
      density: "basic", motion: false, reducedMotion: true, touchTargetPx: 30,
    });
    const r = planCockpitHoloButton(inherited);
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    expect(r.touch_target_px).toBe(44);
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect(planCockpitHoloButton(hidden as never).ok).toBe(false);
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
      const r = planCockpitHoloButton(bad as never);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("invalid_holo_button_input");
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    expect(calls).toBe(0);
  });
  it("clean shape and present-undefined (batch10 contract) unchanged", () => {
    const r = planCockpitHoloButton({
      density: "basic", motion: undefined, reducedMotion: undefined,
      touchTargetPx: undefined,
    });
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("basic");
    expect(r.motion_enabled).toBe(true);
    expect(r.touch_target_px).toBe(44);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    const big = planCockpitHoloButton({ touchTargetPx: 56 });
    if (!big.ok) throw new Error("expected ok");
    expect(big.touch_target_px).toBe(56);
  });
});
