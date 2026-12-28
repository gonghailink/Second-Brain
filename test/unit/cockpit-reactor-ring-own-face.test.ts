import { describe, expect, it } from "vitest";
import { planCockpitReactorRing } from "../../src/lib/cockpit-reactor-ring-core";

describe("cockpit reactor ring own-face", () => {
  it("inherited set never impersonates, esp. voiceOptIn mic consent", () => {
    const proto = { density: "basic", motion: false, reducedMotion: true, voiceOptIn: true };
    const r = planCockpitReactorRing(Object.create(proto));
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("luxury");
    expect(r.ring.segments).toBe(72);
    expect(r.motion_enabled).toBe(true);
    expect(r.voice_drive.opt_in).toBe(false);
    expect(r.sellable).toBe(0);
    const hidden = {};
    Object.defineProperty(hidden, "voiceOptIn", { value: true, enumerable: false });
    expect(planCockpitReactorRing(hidden as never).ok).toBe(false);
  });
  it("ghost/symbol/accessor/null/array named reject, getter never called", () => {
    let calls = 0;
    const acc = {};
    Object.defineProperty(acc, "voiceOptIn", { enumerable: true, get() { calls++; return true; } });
    for (const bad of [{ sellable: 1 }, { [Symbol("x")]: 1 }, acc, null, []]) {
      const r = planCockpitReactorRing(bad as never);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.reason).toBe("invalid_reactor_ring_input");
        expect(r.sellable).toBe(0);
        expect(r.purchasable).toBe(false);
      }
    }
    expect(calls).toBe(0);
    expect(JSON.stringify(planCockpitReactorRing({ density: "x" as never }))).not.toContain("\uFFFD");
  });
  it("clean shape + present-undefined (batch10 contract) unchanged", () => {
    const r = planCockpitReactorRing({ density: "luxury", motion: undefined, reducedMotion: undefined, voiceOptIn: undefined });
    if (!r.ok) throw new Error("expected ok");
    expect(r.voice_drive.opt_in).toBe(false);
    expect(r.motion_enabled).toBe(true);
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(r.purchasable).toBe(false);
    const on = planCockpitReactorRing({ voiceOptIn: true });
    if (!on.ok) throw new Error("expected ok");
    expect(on.voice_drive.opt_in).toBe(true);
  });
});
