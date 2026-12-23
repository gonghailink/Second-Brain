import { describe, expect, it } from "vitest";
import { planCockpitBodySound } from "../../src/lib/cockpit-body-sound-core";
import { defaultSoundSettings } from "../../src/lib/cockpit-sound-design-core";

describe("cockpit body sound layer 5", () => {
  it("mounts in control room, default off, all silent", () => {
    const r = planCockpitBodySound();
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer).toBe(5);
    expect(r.target_id).toBe("cockpit-control-room");
    expect(r.default_off).toBe(true);
    expect(r.enabled).toBe(false);
    expect(r.cue_count).toBe(12);
    expect(r.events).toHaveLength(10);
    expect(r.events.every((e) => e.allowed === false)).toBe(true);
    expect(r.external_assets).toEqual([]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("enabled settings allow mapped events by category", () => {
    const s = { ...defaultSoundSettings(), enabled: true, volume: 60 };
    const r = planCockpitBodySound({ settings: s, event: "tier_upgrade" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.event_cue).toBe("lightup_tier");
    expect(r.event_allowed).toBe(true);
    const muted = planCockpitBodySound({
      settings: { ...s, categories: { ...s.categories, ritual: false } },
      event: "opening_ceremony",
    });
    if (!muted.ok) throw new Error("expected ok");
    expect(muted.event_allowed).toBe(false);
  });
  it("fail-closed on unknown event / corrupt settings", () => {
    expect(planCockpitBodySound({ event: "party" }).ok).toBe(false);
    expect(planCockpitBodySound({
      settings: { enabled: "yes", volume: 40, categories: {} } as never,
    }).ok).toBe(false);
    expect(planCockpitBodySound({
      settings: { ...defaultSoundSettings(), volume: 101 },
    }).ok).toBe(false);
  });
});
