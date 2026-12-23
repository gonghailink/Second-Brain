import { describe, expect, it } from "vitest";
import { planCockpitBodyStardust } from "../../src/lib/cockpit-body-stardust-core";

describe("cockpit body stardust layer 6", () => {
  it("mounts in single-face main interface, scoped magnet", () => {
    const r = planCockpitBodyStardust({ density: "luxury" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer).toBe(6);
    expect(r.target_id).toBe("cockpit-control-room");
    expect(r.layout_mode).toBe("single_face");
    expect(r.side_columns).toBe(0);
    expect(r.canvas_position).toBe("absolute");
    expect(r.pointer_events).toBe("none");
    expect(r.card_selector).toContain(".cockpit-button-panel");
    expect(r.card_selector).not.toContain(".panel,");
    expect(r.max_particles).toBe(90);
    expect(r.magnet_radius_px).toBe(140);
    expect(r.trail_enabled).toBe(false); // extra star layer deleted
    expect(r.magnet_enabled).toBe(true);
    expect(r.external_assets).toEqual([]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("touch / reduced-motion turn both effects off", () => {
    const touch = planCockpitBodyStardust({ pointerFine: false });
    const reduced = planCockpitBodyStardust({ reducedMotion: true });
    if (!touch.ok || !reduced.ok) throw new Error("expected ok");
    expect(touch.trail_enabled).toBe(false);
    expect(touch.magnet_enabled).toBe(false);
    expect(reduced.trail_enabled).toBe(false);
    expect(reduced.magnet_enabled).toBe(false);
  });
  it("basic density + fail-closed on bad input", () => {
    const r = planCockpitBodyStardust({ density: "basic" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.max_particles).toBe(40);
    expect(planCockpitBodyStardust({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitBodyStardust({ motion: "yes" as never }).ok).toBe(false);
  });
});
