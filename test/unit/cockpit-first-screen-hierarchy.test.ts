import { describe, expect, it } from "vitest";
import { planCockpitFirstScreenHierarchy } from "../../src/lib/cockpit-first-screen-hierarchy-core";

describe("cockpit first screen hierarchy", () => {
  it("brain first nav second buttons third inside 3s", () => {
    const r = planCockpitFirstScreenHierarchy({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer_name).toBe("first_screen_hierarchy");
    expect(r.window_ms).toBeLessThanOrEqual(3000);
    expect(r.settle_ms).toBeLessThanOrEqual(r.window_ms);
    expect(r.tiers.map((t) => t.role)).toEqual(["brain", "nav", "buttons"]);
    expect(r.tiers[0].visual_weight).toBe(1);
    expect(r.tiers[0].visual_weight).toBeGreaterThan(r.tiers[1].visual_weight);
    expect(r.tiers[1].visual_weight).toBeGreaterThan(r.tiers[2].visual_weight);
    expect(r.tiers[0].entrance_delay_ms).toBe(0);
    expect(r.tiers[1].entrance_delay_ms).toBeGreaterThan(0);
    expect(r.tiers[2].entrance_delay_ms).toBeGreaterThan(r.tiers[1].entrance_delay_ms);
    expect(r.glance.brain_brightest).toBe(true);
    expect(r.price).toBeNull();
    expect(r.external_assets).toEqual([]);
  });
  it("brain owns area, buttons keep touch floor", () => {
    const r = planCockpitFirstScreenHierarchy({});
    if (!r.ok) throw new Error("expected ok");
    const brain = r.tiers[0] as { min_area_share: number };
    const buttons = r.tiers[2] as { min_touch_px: number };
    expect(brain.min_area_share).toBeGreaterThanOrEqual(0.5);
    expect(buttons.min_touch_px).toBeGreaterThanOrEqual(44);
  });
  it("reduced motion instant, nothing waits hidden", () => {
    const r = planCockpitFirstScreenHierarchy({ reducedMotion: true });
    if (!r.ok) throw new Error("expected ok");
    expect(r.motion_enabled).toBe(false);
    expect(r.reduced_motion_instant).toBe(true);
    expect(r.tiers.every((t) => t.entrance_delay_ms === 0)).toBe(true);
  });
  it("garbage rejected", () => {
    expect(planCockpitFirstScreenHierarchy({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitFirstScreenHierarchy({ motion: "yes" as never }).ok).toBe(false);
  });
});
