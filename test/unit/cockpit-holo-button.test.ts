import { describe, expect, it } from "vitest";
import {
  planCockpitHoloButton, rippleRing, magnetAmplify, pressScale,
  effectiveTouchTarget, MIN_TOUCH_TARGET_PX,
} from "../../src/lib/cockpit-holo-button-core";

describe("cockpit mobile holographic button", () => {
  it("luxury: ripple rings, magnet amplify, cyan outline, 44px floor", () => {
    const r = planCockpitHoloButton({ density: "luxury" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.ripple_rings).toBe(3);
    expect(r.magnet_scale).toBeGreaterThan(1);
    expect(r.press_scale).toBeLessThan(1);
    expect(r.outline).toBe("#22d3ee");
    expect(r.min_touch_target_px).toBe(44);
    expect(r.touch_target_px).toBeGreaterThanOrEqual(44);
    expect(r.ripple_enabled).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("touch target never below 44px", () => {
    expect(effectiveTouchTarget(20)).toBe(44);
    expect(effectiveTouchTarget(44)).toBe(44);
    expect(effectiveTouchTarget(56)).toBe(56);
    const r = planCockpitHoloButton({ touchTargetPx: 30 });
    if (!r.ok) throw new Error("expected ok");
    expect(r.touch_target_px).toBe(MIN_TOUCH_TARGET_PX);
  });
  it("ripple light propagates and fades, rings delayed", () => {
    const early = rippleRing(100, 0, 720, 200);
    const late = rippleRing(600, 0, 720, 200);
    if (!early || !late) throw new Error("expected rings");
    expect(late.radius_px).toBeGreaterThan(early.radius_px);
    expect(late.alpha).toBeLessThan(early.alpha);
    expect(rippleRing(50, 110, 720, 200)).toBeNull(); // ring 2 not born
    expect(rippleRing(900, 0, 720, 200)).toBeNull(); // fully propagated
  });
  it("magnet origin follows finger clamped; press dip then spring", () => {
    const m = magnetAmplify({ width: 100, height: 48 }, 150, -10, 1.07);
    expect(m.scale).toBe(1.07);
    expect(m.origin_x).toBe(1);
    expect(m.origin_y).toBe(0);
    expect(pressScale("down", 0.96, 1.07)).toBe(0.96);
    expect(pressScale("up", 0.96, 1.07)).toBe(1.07);
    expect(pressScale("idle", 0.96, 1.07)).toBe(1);
  });
  it("reduced motion / motion off: static outline, still tappable", () => {
    for (const opts of [{ reducedMotion: true }, { motion: false }]) {
      const r = planCockpitHoloButton(opts);
      if (!r.ok) throw new Error("expected ok");
      expect(r.motion_enabled).toBe(false);
      expect(r.ripple_enabled).toBe(false);
      expect(r.magnet_enabled).toBe(false);
      expect(r.outline_always).toBe(true);
      expect(r.touch_target_px).toBeGreaterThanOrEqual(44);
    }
  });
  it("fail-closed on bad density / flags / target", () => {
    expect(planCockpitHoloButton({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitHoloButton({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitHoloButton({ reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitHoloButton({ touchTargetPx: -5 }).ok).toBe(false);
    expect(planCockpitHoloButton({ touchTargetPx: "big" as never }).ok).toBe(false);
  });
});
