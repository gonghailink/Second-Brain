import { describe, expect, it } from "vitest";
import {
  classifyTouchGesture,
  currentTouchClaim,
  planCockpitTouch,
  touchTargetCss,
  validateTouchClaim,
} from "../../src/lib/cockpit-touch-core";

describe("cockpit-touch-core strict validation", () => {
  it("current claim passes, facade pinned false", () => {
    const v = validateTouchClaim(currentTouchClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(currentTouchClaim().price).toBeNull();
  });

  it("boundary values pass", () => {
    const c = currentTouchClaim();
    expect(validateTouchClaim({ ...c, target_min_px: 44 }).ok).toBe(true);
    expect(validateTouchClaim({ ...c, target_min_px: 96 }).ok).toBe(true);
    expect(validateTouchClaim({ ...c, feedback: "none", ripple_ms: 0 }).ok)
      .toBe(true);
    expect(validateTouchClaim({ ...c, gestures: ["tap"] }).ok).toBe(true);
  });

  it("out-of-range / non-finite rejected", () => {
    const c = currentTouchClaim();
    for (const bad of [
      { target_min_px: 43 }, { target_min_px: 97 },
      { tap_slop_px: -1 }, { long_press_ms: 199 },
      { swipe_threshold_px: 11 }, { ripple_ms: 1201 },
      { target_min_px: Number.NaN }, { ripple_ms: Infinity },
    ]) {
      expect(validateTouchClaim({ ...c, ...bad }).ok).toBe(false);
    }
  });

  it("string/boolean number impersonation rejected", () => {
    const c = currentTouchClaim();
    expect(validateTouchClaim({ ...c, target_min_px: "48" }).ok).toBe(false);
    expect(validateTouchClaim({ ...c, ripple_ms: true }).ok).toBe(false);
    expect(validateTouchClaim({ ...c, enabled: 1 }).ok).toBe(false);
  });

  it("feedback/gestures whitelist + none-ripple mismatch", () => {
    const c = currentTouchClaim();
    expect(validateTouchClaim({ ...c, feedback: "vibrate" }).ok).toBe(false);
    expect(validateTouchClaim({ ...c, feedback: "none" }).ok).toBe(false);
    expect(validateTouchClaim({ ...c, gestures: [] }).ok).toBe(false);
    expect(validateTouchClaim({ ...c, gestures: ["tap", "tap"] }).ok)
      .toBe(false);
    expect(validateTouchClaim({ ...c, gestures: ["shake"] }).ok).toBe(false);
  });

  it("facade/accepted/price impersonation rejected", () => {
    const c = currentTouchClaim();
    expect(validateTouchClaim({ ...c, facade_ready: true }).ok).toBe(false);
    expect(validateTouchClaim({ ...c, accepted: true }).ok).toBe(false);
    expect(validateTouchClaim({ ...c, price: 0 }).ok).toBe(false);
    expect(validateTouchClaim({ ...c, price: "null" }).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const c = currentTouchClaim() as unknown as Record<string, unknown>;
    const { enabled: _e, ...missing } = c;
    expect(validateTouchClaim(missing).ok).toBe(false);
    expect(validateTouchClaim({ ...c, purchasable: true }).ok).toBe(false);
    expect(validateTouchClaim({ ...c, "еnabled": true }).ok).toBe(false);
    expect(validateTouchClaim({ ...c, "enabled​": true }).ok).toBe(false);
    expect(validateTouchClaim({ ...c, "ｅｎａｂｌｅｄ": true }).ok).toBe(false);
  });

  it("non-object fail-closed, css empty when disabled/invalid", () => {
    for (const bad of [null, 42, "x", [], undefined]) {
      expect(validateTouchClaim(bad).ok).toBe(false);
    }
    expect(touchTargetCss(currentTouchClaim())).toContain("48px");
    expect(touchTargetCss({ ...currentTouchClaim(), enabled: false }))
      .toBe("");
    expect(touchTargetCss(null)).toBe("");
  });

  it("gesture classification tap/long-press/swipe/none", () => {
    const c = currentTouchClaim();
    expect(classifyTouchGesture(c, 2, 2, 100)).toBe("tap");
    expect(classifyTouchGesture(c, 2, 2, 600)).toBe("long-press");
    expect(classifyTouchGesture(c, 80, 0, 100)).toBe("swipe");
    expect(classifyTouchGesture(c, 20, 0, 100)).toBe("none");
    expect(classifyTouchGesture({ ...c, enabled: false }, 2, 2, 100))
      .toBe("none");
    expect(classifyTouchGesture(c, "2", 2, 100)).toBe("none");
  });

  it("plan strict + reducedMotion kills ripple", () => {
    expect(planCockpitTouch().ok).toBe(true);
    const rm = planCockpitTouch({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) {
      expect(rm.claim.ripple_ms).toBe(0);
      expect(rm.claim.feedback).toBe("glow");
      expect(rm.price).toBeNull();
    }
    expect(planCockpitTouch({ targetMinPx: 20 }).ok).toBe(false);
    expect(planCockpitTouch({ enabled: "yes" as never }).ok).toBe(false);
  });
});
