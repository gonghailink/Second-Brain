import { describe, expect, it } from "vitest";
import {
  currentStarTouchClaim,
  planCockpitStarTouch,
  resolveStarTouch,
  starTouchCss,
  validateStarTouchClaim,
} from "../../src/lib/cockpit-star-touch-core";

describe("cockpit-star-touch-core strict validation", () => {
  it("current claim passes, facade pinned false", () => {
    const v = validateStarTouchClaim(currentStarTouchClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(currentStarTouchClaim().price).toBeNull();
    expect(currentStarTouchClaim().selected_star_id).toBeNull();
  });

  it("boundary values pass", () => {
    const c = currentStarTouchClaim();
    expect(validateStarTouchClaim({ ...c, hit_radius_px: 22 }).ok).toBe(true);
    expect(validateStarTouchClaim({ ...c, hit_radius_px: 96 }).ok).toBe(true);
    expect(validateStarTouchClaim({ ...c, star_count: 0 }).ok).toBe(true);
    expect(validateStarTouchClaim({ ...c, star_count: 4096 }).ok).toBe(true);
    expect(validateStarTouchClaim({ ...c, selected_star_id: "brain-1" }).ok)
      .toBe(true);
  });

  it("out-of-range / non-integer / non-finite rejected", () => {
    const c = currentStarTouchClaim();
    for (const bad of [
      { hit_radius_px: 21 }, { hit_radius_px: 97 },
      { star_count: -1 }, { star_count: 4097 }, { star_count: 1.5 },
      { glow_radius_px: 65 }, { pulse_hz: 4.1 }, { pulse_hz: -0.1 },
      { hit_radius_px: Number.NaN }, { pulse_hz: Infinity },
    ]) {
      expect(validateStarTouchClaim({ ...c, ...bad }).ok).toBe(false);
    }
  });

  it("string/boolean number impersonation rejected", () => {
    const c = currentStarTouchClaim();
    expect(validateStarTouchClaim({ ...c, hit_radius_px: "28" }).ok)
      .toBe(false);
    expect(validateStarTouchClaim({ ...c, star_count: true }).ok).toBe(false);
    expect(validateStarTouchClaim({ ...c, enabled: 1 }).ok).toBe(false);
    expect(validateStarTouchClaim({ ...c, label_visible: "yes" }).ok)
      .toBe(false);
  });

  it("tint whitelist + selected-star rules", () => {
    const c = currentStarTouchClaim();
    expect(validateStarTouchClaim({ ...c, tint: "Deep-Blue" }).ok).toBe(false);
    expect(validateStarTouchClaim({ ...c, tint: "gold" }).ok).toBe(false);
    expect(validateStarTouchClaim({ ...c, selected_star_id: "Brain" }).ok)
      .toBe(false);
    expect(validateStarTouchClaim({ ...c, selected_star_id: "" }).ok)
      .toBe(false);
    expect(validateStarTouchClaim(
      { ...c, star_count: 0, selected_star_id: "brain-1" }).ok).toBe(false);
    expect(validateStarTouchClaim(
      { ...c, enabled: false, selected_star_id: "brain-1" }).ok).toBe(false);
  });

  it("facade/accepted/price impersonation rejected", () => {
    const c = currentStarTouchClaim();
    expect(validateStarTouchClaim({ ...c, facade_ready: true }).ok)
      .toBe(false);
    expect(validateStarTouchClaim({ ...c, accepted: true }).ok).toBe(false);
    expect(validateStarTouchClaim({ ...c, price: 0 }).ok).toBe(false);
    expect(validateStarTouchClaim({ ...c, price: "null" }).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const c = currentStarTouchClaim() as unknown as Record<string, unknown>;
    const { enabled: _e, ...missing } = c;
    expect(validateStarTouchClaim(missing).ok).toBe(false);
    expect(validateStarTouchClaim({ ...c, purchasable: true }).ok).toBe(false);
    expect(validateStarTouchClaim({ ...c, "еnabled": true }).ok).toBe(false);
    expect(validateStarTouchClaim({ ...c, "enabled​": true }).ok).toBe(false);
    expect(validateStarTouchClaim({ ...c, "ｅｎａｂｌｅｄ": true }).ok)
      .toBe(false);
  });

  it("non-object fail-closed, css empty when disabled/no-stars/invalid", () => {
    for (const bad of [null, 42, "x", [], undefined]) {
      expect(validateStarTouchClaim(bad).ok).toBe(false);
    }
    expect(starTouchCss(currentStarTouchClaim())).toContain("56px");
    expect(starTouchCss({ ...currentStarTouchClaim(), enabled: false }))
      .toBe("");
    expect(starTouchCss({ ...currentStarTouchClaim(), star_count: 0 }))
      .toBe("");
    expect(starTouchCss(null)).toBe("");
  });

  it("hit resolution inside/outside radius", () => {
    const c = currentStarTouchClaim();
    expect(resolveStarTouch(c, 0, 0)).toBe(true);
    expect(resolveStarTouch(c, 28, 0)).toBe(true);
    expect(resolveStarTouch(c, 29, 0)).toBe(false);
    expect(resolveStarTouch(c, 20, 20)).toBe(false);
    expect(resolveStarTouch({ ...c, enabled: false }, 0, 0)).toBe(false);
    expect(resolveStarTouch({ ...c, star_count: 0 }, 0, 0)).toBe(false);
    expect(resolveStarTouch(c, "0", 0)).toBe(false);
  });

  it("plan strict + reducedMotion kills pulse", () => {
    expect(planCockpitStarTouch().ok).toBe(true);
    const rm = planCockpitStarTouch({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) {
      expect(rm.claim.pulse_hz).toBe(0);
      expect(rm.price).toBeNull();
      expect(rm.purchasable).toBe(false);
    }
    expect(planCockpitStarTouch({ hitRadiusPx: 10 }).ok).toBe(false);
    expect(planCockpitStarTouch({ tint: "gold" }).ok).toBe(false);
    expect(planCockpitStarTouch({ enabled: "yes" as never }).ok).toBe(false);
  });
});
