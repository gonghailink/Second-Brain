import { describe, expect, it } from "vitest";
import { planCockpitBodyBackdrop } from "../../src/lib/cockpit-body-backdrop-core";

describe("cockpit body backdrop layer 1", () => {
  it("mounts starfield+deep-space inside control room behind columns", () => {
    const r = planCockpitBodyBackdrop({ density: "luxury" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer).toBe(1);
    expect(r.target_id).toBe("cockpit-control-room");
    expect(r.column_ids).toEqual([
      "cockpit-left-column", "cockpit-hologram-brain", "cockpit-right-market"]);
    expect(r.z_index).toBeLessThan(r.column_z_index);
    expect(r.pointer_events).toBe("none");
    expect(r.solid_fill).toBe(false);
    expect(r.solid_border).toBe(false);
    expect(r.star_count).toBe(520);
    expect(r.stars).toHaveLength(520);
    expect(r.core_count).toBe(7);
    expect(r.puff_count).toBe(182);
    expect(r.external_assets).toEqual([]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("basic density is lighter and deterministic", () => {
    const a = planCockpitBodyBackdrop({ density: "basic" });
    const b = planCockpitBodyBackdrop({ density: "basic" });
    if (!a.ok || !b.ok) throw new Error("expected ok");
    expect(a.star_count).toBe(220);
    expect(a.stars).toEqual(b.stars);
    expect(a.puffs).toEqual(b.puffs);
  });
  it("reduced motion stills the backdrop", () => {
    const r = planCockpitBodyBackdrop({ reducedMotion: true });
    if (!r.ok) throw new Error("expected ok");
    expect(r.motion_enabled).toBe(false);
  });
  it("fail-closed on unknown density / non-boolean flags", () => {
    expect(planCockpitBodyBackdrop({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitBodyBackdrop({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitBodyBackdrop({ reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitBodyBackdrop({ seed: 7 as never }).ok).toBe(false);
  });
});
