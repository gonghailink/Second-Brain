import { describe, expect, it } from "vitest";
import { planCockpitHoloInteract } from "../../src/lib/cockpit-holo-interact-core";

describe("cockpit holo interact", () => {
  it("three depth layers parallax, near swings most", () => {
    const r = planCockpitHoloInteract({ density: "luxury" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer_count).toBe(3);
    expect(r.layers.map((l) => l.id)).toEqual(["far", "mid", "near"]);
    expect(r.layers[0].parallax_px).toBeLessThan(r.layers[1].parallax_px);
    expect(r.layers[1].parallax_px).toBeLessThan(r.layers[2].parallax_px);
    expect(r.parallax.max_shift_px).toBe(r.layers[2].parallax_px);
    expect(r.wraps_existing_organ).toBe(true);
    expect(r.host_class).toBe("cockpit-body-starmap");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.external_assets).toEqual([]);
  });
  it("floats, drag-rotates with spring back, composes with pan/zoom", () => {
    const r = planCockpitHoloInteract({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.float.levitate).toBe(true);
    expect(r.float.amplitude_px).toBeGreaterThan(0);
    expect(r.drag_rotate.enabled).toBe(true);
    expect(r.drag_rotate.max_yaw_deg).toBe(18);
    expect(r.drag_rotate.max_pitch_deg).toBe(12);
    expect(r.drag_rotate.spring_back_ms).toBeGreaterThan(0);
    expect(r.drag_rotate.composes_with_pan_zoom).toBe(true);
    expect(r.glow.colorful).toBe(true);
    expect(r.glow.colors).toHaveLength(3);
    expect(r.motion_enabled).toBe(true);
  });
  it("basic is gentler, reduced motion stills, garbage rejected", () => {
    const b = planCockpitHoloInteract({ density: "basic" });
    if (!b.ok) throw new Error("expected ok");
    expect(b.parallax.max_shift_px).toBeLessThan(26);
    expect(b.float.amplitude_px).toBeLessThan(10);
    const s = planCockpitHoloInteract({ reducedMotion: true });
    if (!s.ok) throw new Error("expected ok");
    expect(s.motion_enabled).toBe(false);
    expect(planCockpitHoloInteract({ density: "x" as never }).ok).toBe(false);
    expect(planCockpitHoloInteract({ motion: "yes" as never }).ok).toBe(false);
  });
});
