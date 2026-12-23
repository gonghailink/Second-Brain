import { describe, expect, it } from "vitest";
import { planCockpitReactorRing } from "../../src/lib/cockpit-reactor-ring-core";

describe("cockpit reactor ring voice-drive", () => {
  it("dashed big circles outside brain deleted, not earth", () => {
    const r = planCockpitReactorRing({ density: "luxury" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.center).toBe("glowing_brain");
    expect(r.ring.segments).toBe(72);
    expect(r.ring.colorful).toBe(true);
    expect(r.ring.colors).toHaveLength(3);
    expect(r.ring.counter_ring).toBe(false);
    expect(r.ring.visible).toBe(false);
    expect(r.breath.idle).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.external_assets).toEqual([]);
  });
  it("voice drive opt-in local only, amplitude drives scale/glow/segments", () => {
    const r = planCockpitReactorRing({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.voice_drive.opt_in_default).toBe(false);
    expect(r.voice_drive.opt_in).toBe(false);
    expect(r.voice_drive.requires_user_gesture).toBe(true);
    expect(r.voice_drive.local_only).toBe(true);
    expect(r.voice_drive.record).toBe(false);
    expect(r.voice_drive.upload).toBe(false);
    expect(r.voice_drive.amplitude_to_scale).toBeGreaterThan(0);
    expect(r.voice_drive.amplitude_to_lit_segments).toBe(true);
    const on = planCockpitReactorRing({ voiceOptIn: true });
    if (!on.ok) throw new Error("expected ok");
    expect(on.voice_drive.opt_in).toBe(true);
  });
  it("basic gentler, reduced motion stills, garbage rejected", () => {
    const b = planCockpitReactorRing({ density: "basic" });
    if (!b.ok) throw new Error("expected ok");
    expect(b.ring.segments).toBe(36);
    expect(b.voice_drive.amplitude_to_scale).toBeLessThan(0.16);
    const s = planCockpitReactorRing({ reducedMotion: true });
    if (!s.ok) throw new Error("expected ok");
    expect(s.motion_enabled).toBe(false);
    expect(planCockpitReactorRing({ density: "x" as never }).ok).toBe(false);
    expect(planCockpitReactorRing({ voiceOptIn: "yes" as never }).ok).toBe(false);
  });
});
