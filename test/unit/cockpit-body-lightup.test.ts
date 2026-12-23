import { describe, expect, it } from "vitest";
import { planCockpitBodyLightup } from "../../src/lib/cockpit-body-lightup-core";

describe("cockpit body lightup layer 4", () => {
  it("mounts switch ceremony in control room, cyan rings", () => {
    const r = planCockpitBodyLightup({ density: "luxury" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer).toBe(4);
    expect(r.target_id).toBe("cockpit-control-room");
    expect(r.column_ids).toHaveLength(3);
    expect(r.center).toEqual({ x: 0.5, y: 0.5 });
    expect(r.z_index).toBeGreaterThan(r.frame_z_index);
    expect(r.pointer_events).toBe("none");
    expect(r.solid_fill).toBe(false);
    expect(r.solid_border).toBe(false);
    expect(r.kind).toBe("switch_on");
    expect(r.color).toBe("#22d3ee");
    expect(r.ring_count).toBe(3);
    expect(r.sound).toBe(false);
    expect(r.moment_source).toBe("lightup_moment_face");
    expect(r.seen_action).toBe("lightup_moment_seen");
    expect(r.plays_once_per_moment).toBe(true);
    expect(r.external_assets).toEqual([]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("tier upgrade is gold with more rings, basic lighter", () => {
    const up = planCockpitBodyLightup({ kind: "tier_upgrade" });
    const basic = planCockpitBodyLightup({ density: "basic", kind: "tier_upgrade" });
    if (!up.ok || !basic.ok) throw new Error("expected ok");
    expect(up.color).toBe("#f59e0b");
    expect(up.ring_count).toBe(4);
    expect(basic.ring_count).toBe(3);
    expect(up.duration_ms).toBeGreaterThan(0);
  });
  it("reduced motion stills to static glow", () => {
    const r = planCockpitBodyLightup({ reducedMotion: true });
    if (!r.ok) throw new Error("expected ok");
    expect(r.motion_enabled).toBe(false);
    expect(r.pulse).toBe("static_glow");
    expect(r.ring_delay_ms).toBe(0);
  });
  it("fail-closed on unknown density/kind/non-boolean", () => {
    expect(planCockpitBodyLightup({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitBodyLightup({ kind: "party" as never }).ok).toBe(false);
    expect(planCockpitBodyLightup({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitBodyLightup({ reducedMotion: 1 as never }).ok).toBe(false);
  });
});
