import { describe, expect, it } from "vitest";
import { planCockpitFullscreenNav } from "../../src/lib/cockpit-fullscreen-nav-core";

describe("cockpit fullscreen nav", () => {
  it("whole screen hologram, nav floats on top", () => {
    const r = planCockpitFullscreenNav({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer_name).toBe("fullscreen_nav");
    expect(r.fullscreen.width).toBe("100dvw");
    expect(r.fullscreen.height).toBe("100dvh");
    expect(r.fullscreen.border_radius_px).toBe(0);
    expect(r.fullscreen.padding_px).toBe(0);
    expect(r.fullscreen.gap_px).toBe(0);
    expect(r.nav.position).toBe("fixed");
    expect(r.nav.min_touch_px).toBeGreaterThanOrEqual(44);
    expect(r.nav.pointer_events_container).toBe("none");
    expect(r.nav.pointer_events_nav).toBe("auto");
    expect(r.nav.safe_area).toBe(true);
    expect(r.nav.items).toContain("home");
    expect(r.nav.panel_buttons).toContain("Status");
    expect(r.side_columns).toBe(0);
    expect(r.price).toBeNull();
    expect(r.external_assets).toEqual([]);
  });
  it("basic lighter glass, reduced motion still fullscreen", () => {
    const b = planCockpitFullscreenNav({ density: "basic", reducedMotion: true });
    if (!b.ok) throw new Error("expected ok");
    expect(b.nav.glass_blur_px).toBeLessThan(14);
    expect(b.motion_enabled).toBe(false);
    expect(b.fullscreen.height).toBe("100dvh");
  });
  it("garbage rejected", () => {
    expect(planCockpitFullscreenNav({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitFullscreenNav({ motion: "yes" as never }).ok).toBe(false);
  });
});
