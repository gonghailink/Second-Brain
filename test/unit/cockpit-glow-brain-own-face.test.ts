import { describe, expect, it } from "vitest";
import { planCockpitGlowBrain } from "../../src/lib/cockpit-glow-brain-core";

describe("cockpit glow brain own face", () => {
  it("inherited density/motion/reducedMotion/seed do not impersonate", () => {
    const opts = Object.create({
      density: "basic", motion: false, reducedMotion: true, seed: "evil",
    });
    const p = planCockpitGlowBrain(opts);
    if (!p.ok) throw new Error("plan failed");
    expect(p.density).toBe("luxury");
    expect(p.motion).toBe(true);
    expect(p.neuron_count).toBe(96);
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect(planCockpitGlowBrain(hidden as never)).toMatchObject({
      ok: false, reason: "invalid_glow_brain_input", price: null,
    });
  });
  it("ghost/symbol/accessor/null/array reject whole, getter never called", () => {
    let calls = 0;
    const acc: Record<string, unknown> = {};
    Object.defineProperty(acc, "density", {
      enumerable: true, get() { calls++; return "basic"; },
    });
    for (const bad of [
      { sellable: 1 }, { [Symbol("x")]: 1 }, acc, null, [],
    ]) {
      expect(planCockpitGlowBrain(bad as never)).toMatchObject({
        ok: false, reason: "invalid_glow_brain_input",
      });
    }
    expect(calls).toBe(0);
  });
  it("clean shape + present-undefined + astral seed ok, dirty seed named reject", () => {
    const p = planCockpitGlowBrain({
      density: "basic", motion: undefined, reducedMotion: undefined,
      seed: "brain-\u{1f9e0}",
    } as never);
    if (!p.ok) throw new Error("plan failed");
    expect(p.density).toBe("basic");
    expect(p.motion).toBe(true);
    for (const seed of ["\ud800", "a\ufffdb", "x".repeat(129), 42]) {
      const r = planCockpitGlowBrain({ seed } as never);
      expect(r).toMatchObject({ ok: false, reason: "invalid_seed" });
      expect(JSON.stringify(r)).not.toContain("\ufffd");
    }
  });
});
