import { describe, expect, it } from "vitest";
import { planCockpitGlassPanel } from "../../src/lib/cockpit-glass-panel-core";

describe("cockpit chamfered glass HUD panel", () => {
  it("cut-corner glass, scan on open, single face", () => {
    const p = planCockpitGlassPanel({});
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.price).toBeNull();
    expect(p.purchasable).toBe(false);
    expect(p.mode).toBe("single_face");
    expect(p.side_columns).toBe(0);
    expect(p.cut_corners).toEqual(["top_right", "bottom_left"]);
    expect(p.clip_path).toContain("polygon(");
    expect(p.clip_path).toContain(`${p.chamfer_px}px`);
    expect(p.glass.solid_fill).toBe(false);
    expect(p.glass.blur_px).toBeGreaterThan(0);
    expect(p.scan.enabled).toBe(true);
    expect(p.scan.max_alpha).toBeLessThanOrEqual(0.9);
    expect(p.touch_target_min_px).toBeGreaterThanOrEqual(44);
    expect(p.panel_selector).toContain("cockpit-button-panel");
  });
  it("basic smaller chamfer/blur, still glass", () => {
    const p = planCockpitGlassPanel({ density: "basic" });
    if (!p.ok) throw new Error("plan failed");
    expect(p.chamfer_px).toBe(12);
    expect(p.glass.blur_px).toBe(8);
  });
  it("reduced motion static glass, no scan", () => {
    const p = planCockpitGlassPanel({ reducedMotion: true });
    if (!p.ok) throw new Error("plan failed");
    expect(p.motion_enabled).toBe(false);
    expect(p.scan.enabled).toBe(false);
    expect(p.glass.blur_px).toBeGreaterThan(0);
  });
  it("tamper inputs rejected named", () => {
    expect(planCockpitGlassPanel({ density: "earth" as never }))
      .toMatchObject({ ok: false, reason: "unknown_density", price: null });
    expect(planCockpitGlassPanel({ chamferPx: 99 }))
      .toMatchObject({ ok: false, reason: "chamfer_out_of_band" });
    expect(planCockpitGlassPanel({ motion: "yes" as never }))
      .toMatchObject({ ok: false, reason: "motion_must_be_boolean" });
  });
});
