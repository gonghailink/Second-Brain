import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-body-opening.js";
import { planCockpitBodyOpening } from "../../src/lib/cockpit-body-opening-core";

describe("cockpit body opening layer 4", () => {
  it("mounts three-phase ceremony overlay on first-screen control room", () => {
    const r = planCockpitBodyOpening({ tier: "high", firstLogin: true });
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer).toBe(4);
    expect(r.target_id).toBe("cockpit-control-room");
    expect(r.column_ids).toHaveLength(3);
    expect(r.z_index).toBeGreaterThan(r.frame_z_index);
    expect(r.frame_z_index).toBe(0); // border line bottom layer
    expect(r.column_z_index).toBeGreaterThan(r.frame_z_index);
    expect(r.solid_fill).toBe(false);
    expect(r.solid_border).toBe(false);
    expect(r.skip_target_px).toBeGreaterThanOrEqual(44);
    expect(r.pointer_events_after).toBe("none");
    expect(r.reveal).toMatchObject({ on: "hatch_open", remove_after: true });
    expect(r.once_per_session).toBe(true);
    expect(r.fullscreen).toBe(true);
    expect(r.position).toBe("fixed");
    expect(r.width).toBe("100dvw");
    expect(r.height).toBe("100dvh");
    expect(r.edge_to_edge).toBe(true);
    expect(r.z_index).toBeGreaterThan(r.nav_z_index);
    expect(r.hologram).toMatchObject({ transparent: true, colorful: true, hatch_doors: 2, safe_area: true });
    expect(r.reveal.uncovers).toBe("fullscreen_single_face");
    expect(r.greeting_en).toBe("Welcome aboard");
    expect(r.ceremony.phase_count).toBe(3);
    expect(r.ceremony.phases.map((p) => p.key)).toEqual(
      ["starmap_converge", "badge_ignite", "hatch_open"]);
    expect(r.ceremony.total_ms).toBe(3000);
    expect(r.ceremony.greeting_zh).toBe("欢迎登舱");
    expect(r.ceremony.badge.rings).toBe(4);
    expect(r.external_assets).toEqual([]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(client.validBodyOpening(r)).toBe(true);
  });
  it("admin superset full gold badge, returning greeting", () => {
    const r = planCockpitBodyOpening({ tier: "free", admin: true });
    if (!r.ok) throw new Error("expected ok");
    expect(r.ceremony.badge.rings).toBe(4);
    expect(r.ceremony.greeting_zh).toBe("欢迎回来");
  });
  it("reduced motion reveals instantly, no fade", () => {
    const r = planCockpitBodyOpening({ reducedMotion: true });
    if (!r.ok) throw new Error("expected ok");
    expect(r.motion_enabled).toBe(false);
    expect(r.ceremony.total_ms).toBe(0);
    expect(r.reveal.fade_ms).toBe(0);
  });
  it("mobile opening layer auto-disperses at hard cap, no tap", () => {
    const r = planCockpitBodyOpening({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.mobile_auto_dismiss).toMatchObject({
      breakpoint_px: 767, auto: true, requires_tap: false,
      max_hold_ms: 1800, disperse_ms: 600, disperse: "scale_blur_fade",
    });
    // Phone widths arm the cap; desktop keeps hatch reveal.
    expect(client.mobileAutoDismissMs(r, 390)).toBe(1800);
    expect(client.mobileAutoDismissMs(r, 767)).toBe(1800);
    expect(client.mobileAutoDismissMs(r, 768)).toBeNull();
    expect(client.mobileAutoDismissMs(r, 1600)).toBeNull();
    expect(client.mobileAutoDismissMs(r, 0)).toBeNull();
    // Reduced motion: cap is 0, disperses immediately.
    const still = planCockpitBodyOpening({ reducedMotion: true });
    if (!still.ok) throw new Error("expected ok");
    expect(still.mobile_auto_dismiss.max_hold_ms).toBe(0);
    expect(client.mobileAutoDismissMs(still, 390)).toBe(0);
    // Tampered auto-dismiss contract rejected whole.
    expect(client.validBodyOpening({ ...r,
      mobile_auto_dismiss: { ...r.mobile_auto_dismiss, auto: false } })).toBe(false);
    expect(client.validBodyOpening({ ...r,
      mobile_auto_dismiss: { ...r.mobile_auto_dismiss, requires_tap: true } })).toBe(false);
    expect(client.validBodyOpening({ ...r,
      mobile_auto_dismiss: { ...r.mobile_auto_dismiss, max_hold_ms: 99999 } })).toBe(false);
    expect(client.mobileAutoDismissMs({ ...r,
      mobile_auto_dismiss: { ...r.mobile_auto_dismiss, auto: false } }, 390)).toBeNull();
    // Regression: cap must stay below full ceremony so the
    // mask scatters without waiting it out or tapping Skip.
    expect(r.mobile_auto_dismiss.max_hold_ms).toBeLessThan(r.ceremony.total_ms);
    expect(client.validBodyOpening({ ...r,
      mobile_auto_dismiss: { ...r.mobile_auto_dismiss, max_hold_ms: 3000 } })).toBe(false);
  });
  it("fail-closed on unknown tier / non-boolean / tampered payload", () => {
    expect(planCockpitBodyOpening({ tier: "ultra" as never }).ok).toBe(false);
    expect(planCockpitBodyOpening({ admin: "yes" as never }).ok).toBe(false);
    const r = planCockpitBodyOpening({});
    if (!r.ok) throw new Error("expected ok");
    expect(client.validBodyOpening({ ...r, price: 9 })).toBe(false);
    expect(client.validBodyOpening({ ...r, target_id: "board" })).toBe(false);
    expect(client.validBodyOpening({ ...r, z_index: 1 })).toBe(false);
    expect(client.validBodyOpening({ ...r, fullscreen: false })).toBe(false);
    expect(client.validBodyOpening({ ...r, position: "absolute" })).toBe(false);
    expect(client.validBodyOpening({ ...r, hologram: { ...r.hologram, transparent: false } })).toBe(false);
    expect(client.validBodyOpening(null)).toBe(false);
  });
});
