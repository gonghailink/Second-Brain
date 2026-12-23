import { describe, expect, it } from "vitest";
import { planCockpitScanline } from "../../src/lib/cockpit-scanline-core";

describe("cockpit scanline layer", () => {
  it("luxury fine lines + slow sweep, stage-color driven", () => {
    const r = planCockpitScanline({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer_name).toBe("scanline");
    expect(r.target_id).toBe("cockpit-control-room");
    expect(r.mode).toBe("single_face");
    expect(r.side_columns).toBe(0);
    expect(r.line_gap_px).toBe(3);
    expect(r.line_alpha).toBeLessThanOrEqual(0.12);
    expect(r.sweep_enabled).toBe(true);
    expect(r.sweep_period_ms).toBeGreaterThanOrEqual(4000);
    expect(r.sweep_alpha).toBeLessThanOrEqual(0.25);
    expect(r.color_var).toBe("--stage-color");
    expect(r.pointer_events).toBe("none");
    expect(r.solid_fill).toBe(false);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.external_assets).toEqual([]);
  });
  it("basic sparser, reduced motion static no sweep", () => {
    const b = planCockpitScanline({ density: "basic" });
    if (!b.ok) throw new Error("expected ok");
    expect(b.line_gap_px).toBeGreaterThan(3);
    expect(b.sweep_period_ms).toBeGreaterThan(7000);
    const s = planCockpitScanline({ reducedMotion: true });
    if (!s.ok) throw new Error("expected ok");
    expect(s.sweep_enabled).toBe(false);
    expect(s.motion_enabled).toBe(false);
    expect(s.line_alpha).toBeGreaterThan(0); // faint lines remain
  });
  it("garbage rejected", () => {
    expect(planCockpitScanline({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitScanline({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitScanline({ reducedMotion: 1 as never }).ok).toBe(false);
  });
});
