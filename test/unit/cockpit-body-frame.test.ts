import { describe, expect, it } from "vitest";
import { planCockpitBodyFrame } from "../../src/lib/cockpit-body-frame-core";

describe("cockpit body frame layer 2", () => {
  it("mounts cyan light-vein frame inside control room above columns", () => {
    const r = planCockpitBodyFrame({ density: "luxury" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer).toBe(2);
    expect(r.target_id).toBe("cockpit-control-room");
    expect(r.column_ids).toEqual([
      "cockpit-left-column", "cockpit-hologram-brain", "cockpit-right-market"]);
    expect(r.z_index).toBe(0); // border bottom, below columns/buttons
    expect(r.column_z_index).toBeGreaterThan(r.z_index);
    expect(r.column_z_index).toBeGreaterThan(r.backdrop_z_index);
    expect(r.pointer_events).toBe("none");
    expect(r.solid_fill).toBe(false);
    expect(r.solid_border).toBe(false);
    expect(r.trace_count).toBe(20);
    expect(r.traces).toHaveLength(20);
    expect(r.via_count).toBe(60);
    expect(r.corners).toHaveLength(4);
    expect(r.external_assets).toEqual([]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("basic density is lighter and deterministic", () => {
    const a = planCockpitBodyFrame({ density: "basic" });
    const b = planCockpitBodyFrame({ density: "basic" });
    if (!a.ok || !b.ok) throw new Error("expected ok");
    expect(a.trace_count).toBe(10);
    expect(a.traces).toEqual(b.traces);
  });
  it("reduced motion stills the frame pulses", () => {
    const r = planCockpitBodyFrame({ reducedMotion: true });
    if (!r.ok) throw new Error("expected ok");
    expect(r.motion_enabled).toBe(false);
  });
  it("fail-closed on unknown density / non-boolean flags", () => {
    expect(planCockpitBodyFrame({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitBodyFrame({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitBodyFrame({ reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitBodyFrame({ seed: 7 as never }).ok).toBe(false);
  });
});
