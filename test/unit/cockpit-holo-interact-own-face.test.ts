import { describe, expect, it } from "vitest";
import { planCockpitHoloInteract } from "../../src/lib/cockpit-holo-interact-core";

describe("cockpit holo interact own face", () => {
  it("inherited density/motion/reducedMotion do not impersonate, hidden rejected", () => {
    const inh = Object.create({ density: "basic", motion: false, reducedMotion: true });
    const r = planCockpitHoloInteract(inh);
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    const hidden = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect(planCockpitHoloInteract(hidden).ok).toBe(false);
  });
  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    expect(planCockpitHoloInteract({ sellable: 1 } as never).ok).toBe(false);
    expect(planCockpitHoloInteract({ [Symbol("x")]: 1 } as never).ok).toBe(false);
    let calls = 0;
    const acc = {};
    Object.defineProperty(acc, "density", { enumerable: true, get() { calls++; return "basic"; } });
    expect(planCockpitHoloInteract(acc as never).ok).toBe(false);
    expect(calls).toBe(0);
    expect(planCockpitHoloInteract(null as never).ok).toBe(false);
    expect(planCockpitHoloInteract([] as never).ok).toBe(false);
    const bad = planCockpitHoloInteract({ sellable: 1 } as never);
    expect(JSON.stringify(bad)).not.toContain("\uFFFD");
  });
  it("clean shape and present-undefined unchanged", () => {
    const r = planCockpitHoloInteract({ density: "basic", motion: undefined, reducedMotion: undefined });
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("basic");
    expect(r.motion_enabled).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
});
