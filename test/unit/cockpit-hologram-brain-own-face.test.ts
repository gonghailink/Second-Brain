import { describe, expect, it } from "vitest";
import { planCockpitHologramBrain } from "../../src/lib/cockpit-hologram-brain-core";

describe("cockpit hologram brain own face", () => {
  it("inherited opts do not impersonate declared settings", () => {
    const proto = { density: "basic", motion: false, reducedMotion: true, seed: "proto" };
    const r: any = planCockpitHologramBrain(Object.create(proto));
    expect(r.ok).toBe(true);
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    const hidden: any = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect(planCockpitHologramBrain(hidden).ok).toBe(false);
  });
  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    let calls = 0;
    const acc: any = {};
    Object.defineProperty(acc, "motion", { enumerable: true, get() { calls++; return false; } });
    for (const bad of [{ sellable: 1 }, { [Symbol("x")]: 1 }, acc, null, []])
      expect(planCockpitHologramBrain(bad as never).ok).toBe(false);
    expect(calls).toBe(0);
    expect(planCockpitHologramBrain({ seed: "x".repeat(129) }).ok).toBe(false);
    expect(planCockpitHologramBrain({ seed: "\ud800" }).ok).toBe(false);
    expect(JSON.stringify(planCockpitHologramBrain({ seed: "\ufffd" }))).not.toContain("\ufffd");
  });
  it("clean shape and present-undefined unchanged, astral seed ok", () => {
    const r: any = planCockpitHologramBrain(
      { density: "basic", motion: undefined, reducedMotion: undefined, seed: "𐀀seed" } as never);
    expect(r.ok).toBe(true); expect(r.density).toBe("basic");
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.motion_enabled).toBe(true);
    expect(planCockpitHologramBrain()).toEqual(planCockpitHologramBrain({}));
  });
});
