import { describe, expect, it } from "vitest";
import { planCockpitBodyStarmap } from "../../src/lib/cockpit-body-starmap-core";

describe("cockpit body starmap layer 3", () => {
  it("mounts touch starmap in control-room center, brain node clear of brain", () => {
    const r = planCockpitBodyStarmap({ density: "luxury" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer).toBe(3);
    expect(r.target_id).toBe("cockpit-control-room");
    expect(r.center_id).toBe("cockpit-hologram-brain");
    expect(r.pointer_events).toBe("auto");
    expect(r.touch_action).toBe("none");
    expect(r.solid_fill).toBe(false);
    expect(r.solid_border).toBe(false);
    expect(r.brain_center).toEqual({ x: 0.5, y: 0.5 });
    const brain = r.nodes.find((n) => n.id === "brain");
    expect(brain).toMatchObject({ x: 0.66, y: 0.18 });
    expect(r.brain_node_clear).toMatchObject({ clear_of_brain: true, anchor: "upper_right" });
    expect(brain!.y).toBeLessThanOrEqual(0.2); expect(brain!.x).toBeGreaterThanOrEqual(0.6);
    expect(r.skeleton_count).toBe(5);
    expect(r.satellite_count).toBe(120);
    expect(r.node_count).toBe(125);
    expect(r.nodes).toHaveLength(125);
    expect(new Set(r.nodes.map((n) => n.id)).size).toBe(125);
    const ids = new Set(r.nodes.map((n) => n.id));
    for (const [a, b] of r.links) { expect(ids.has(a)).toBe(true); expect(ids.has(b)).toBe(true); }
    expect(r.touch.hit_radius_px).toBeGreaterThanOrEqual(44);
    expect(r.touch.min_scale).toBe(0.5);
    expect(r.touch.max_scale).toBe(3);
    expect(r.external_assets).toEqual([]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("skeleton canvas labels are English, zh kept only as label_zh", () => {
    const r = planCockpitBodyStarmap({ density: "luxury" });
    if (!r.ok) throw new Error("expected ok");
    const skel = r.nodes.slice(0, 5);
    expect(skel.map((n) => n.label)).toEqual(["Brain", "Bus", "Panel", "Membership", "Organs"]);
    expect(skel.map((n) => n.label_en)).toEqual(skel.map((n) => n.label));
    for (const n of r.nodes) expect(/[\u4e00-\u9fff]/.test(n.label)).toBe(false);
  });
  it("basic density is lighter and deterministic", () => {
    const a = planCockpitBodyStarmap({ density: "basic" });
    const b = planCockpitBodyStarmap({ density: "basic" });
    if (!a.ok || !b.ok) throw new Error("expected ok");
    expect(a.satellite_count).toBe(48);
    expect(a.nodes).toEqual(b.nodes);
    expect(a.links).toEqual(b.links);
  });
  it("reduced motion stills ripple/light-wave motion", () => {
    const r = planCockpitBodyStarmap({ reducedMotion: true });
    if (!r.ok) throw new Error("expected ok");
    expect(r.motion_enabled).toBe(false);
  });
  it("fail-closed on unknown density / non-boolean flags", () => {
    expect(planCockpitBodyStarmap({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitBodyStarmap({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitBodyStarmap({ reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitBodyStarmap({ seed: 7 as never }).ok).toBe(false);
  });
});
