import { describe, expect, it } from "vitest";
import { planCockpitBodyMotion } from "../../src/lib/cockpit-body-motion-core";
import { planCockpitBodyFrame } from "../../src/lib/cockpit-body-frame-core";
import { MOTION_LIGHT_CAPS } from "../../src/lib/cockpit-motion-light-core";

describe("cockpit body motion layer 7", () => {
  it("mounts pulses on single-face border traces", () => {
    const r = planCockpitBodyMotion({ density: "luxury" });
    const frame = planCockpitBodyFrame({ density: "luxury" });
    if (!r.ok || !frame.ok) throw new Error("expected ok");
    expect(r.layer).toBe(7);
    expect(r.mode).toBe("single_face");
    expect(r.side_columns).toBe(0);
    expect(r.target_id).toBe("cockpit-control-room");
    // Light paths ARE the border frame traces (single source).
    expect(r.path_count).toBe(frame.trace_count);
    expect(r.paths[0].points).toEqual(frame.traces[0].points);
    expect(r.via_count).toBe(frame.via_count);
    expect(r.z_index).toBeGreaterThanOrEqual(r.frame_z_index);
    expect(r.frame_z_index).toBe(0);
    expect(r.column_z_index).toBeGreaterThan(r.frame_z_index);
    expect(r.pointer_events).toBe("none");
    expect(r.solid_fill).toBe(false);
    expect(r.solid_border).toBe(false);
    expect(r.toggle_label).toBe("光流");
    expect(r.external_assets).toEqual([]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("anti-dizzy caps hold at both densities", () => {
    for (const density of ["basic", "luxury"] as const) {
      const r = planCockpitBodyMotion({ density });
      if (!r.ok) throw new Error("expected ok");
      expect(r.speed).toBeLessThanOrEqual(MOTION_LIGHT_CAPS.max_speed);
      expect(r.pulses_total).toBeLessThanOrEqual(MOTION_LIGHT_CAPS.max_pulses_total);
      expect(r.pulses_total).toBeGreaterThan(0);
      expect(r.paths.every((p) => p.length > 0 &&
        p.points.every((pt) => pt.x >= 0 && pt.x <= 1 && pt.y >= 0 && pt.y <= 1)))
        .toBe(true);
    }
    const basic = planCockpitBodyMotion({ density: "basic" });
    const luxury = planCockpitBodyMotion({ density: "luxury" });
    if (!basic.ok || !luxury.ok) throw new Error("expected ok");
    expect(luxury.path_count).toBeGreaterThan(basic.path_count);
  });
  it("reduced motion / switch off stills to static glow", () => {
    const reduced = planCockpitBodyMotion({ reducedMotion: true });
    const off = planCockpitBodyMotion({ motion: false });
    if (!reduced.ok || !off.ok) throw new Error("expected ok");
    expect(reduced.flow_enabled).toBe(false);
    expect(reduced.motion_enabled).toBe(false);
    expect(off.flow_enabled).toBe(false);
    expect(reduced.node_glow).toBeGreaterThan(0);
  });
  it("fail-closed on unknown density/non-boolean/non-string seed", () => {
    expect(planCockpitBodyMotion({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitBodyMotion({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitBodyMotion({ reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitBodyMotion({ seed: 7 as never }).ok).toBe(false);
  });
});
