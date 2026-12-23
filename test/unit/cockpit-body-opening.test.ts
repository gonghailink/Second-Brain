import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client, no types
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
    expect(r.frame_z_index).toBeGreaterThan(r.column_z_index);
    expect(r.solid_fill).toBe(false);
    expect(r.solid_border).toBe(false);
    expect(r.skip_target_px).toBeGreaterThanOrEqual(44);
    expect(r.pointer_events_after).toBe("none");
    expect(r.reveal).toMatchObject({ on: "hatch_open", remove_after: true });
    expect(r.once_per_session).toBe(true);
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
  it("fail-closed on unknown tier / non-boolean / tampered payload", () => {
    expect(planCockpitBodyOpening({ tier: "ultra" as never }).ok).toBe(false);
    expect(planCockpitBodyOpening({ admin: "yes" as never }).ok).toBe(false);
    const r = planCockpitBodyOpening({});
    if (!r.ok) throw new Error("expected ok");
    expect(client.validBodyOpening({ ...r, price: 9 })).toBe(false);
    expect(client.validBodyOpening({ ...r, target_id: "board" })).toBe(false);
    expect(client.validBodyOpening({ ...r, z_index: 1 })).toBe(false);
    expect(client.validBodyOpening(null)).toBe(false);
  });
});
