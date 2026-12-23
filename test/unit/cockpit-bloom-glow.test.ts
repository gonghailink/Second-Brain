import { describe, expect, it } from "vitest";
import { planCockpitBloomGlow } from "../../src/lib/cockpit-bloom-glow-core";

describe("cockpit bloom glow layer", () => {
  it("luxury 5-pass mip pyramid over glowing brain, no earth", () => {
    const p = planCockpitBloomGlow({});
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.price).toBeNull();
    expect(p.model).toBe("bloom_glow");
    expect(p.source).toBe("cockpit-glow-brain");
    expect(p.earth).toBe(false);
    expect(p.pass_count).toBe(5);
    for (let i = 1; i < p.passes.length; i++) {
      expect(p.passes[i].scale).toBeLessThan(p.passes[i - 1].scale);
      expect(p.passes[i].radius_px).toBeGreaterThan(p.passes[i - 1].radius_px);
      expect(p.passes[i].weight).toBeLessThan(p.passes[i - 1].weight);
    }
    expect(p.composite.mode).toBe("lighter");
    expect(p.composite.max_alpha).toBeLessThanOrEqual(0.65);
    expect(p.composite.strength).toBeLessThanOrEqual(0.6);
    // mobile bloom capped at half desktop: no washout
    expect(p.composite.mobile.no_washout).toBe(true);
    expect(p.composite.mobile.strength_cap).toBeLessThanOrEqual(0.35);
    expect(p.composite.mobile.max_alpha_cap).toBeLessThanOrEqual(0.4);
  });
  it("soft-knee bright pass: dark zero, bright full, monotonic", () => {
    const p = planCockpitBloomGlow({});
    if (!p.ok) throw new Error("plan failed");
    const c = p.bright_pass.curve;
    expect(c).toHaveLength(9);
    expect(c[0].factor).toBe(0);
    expect(c[8].factor).toBe(1);
    for (let i = 1; i < c.length; i++)
      expect(c[i].factor).toBeGreaterThanOrEqual(c[i - 1].factor);
    expect(p.bright_pass.threshold).toBeGreaterThan(0);
    expect(p.bright_pass.threshold).toBeLessThan(1);
  });
  it("basic fewer passes weaker, reduced motion static breathing", () => {
    const b = planCockpitBloomGlow({ density: "basic" });
    const l = planCockpitBloomGlow({});
    if (!b.ok || !l.ok) throw new Error("plan failed");
    expect(b.pass_count).toBe(3);
    expect(b.composite.strength).toBeLessThan(l.composite.strength);
    const r = planCockpitBloomGlow({ reducedMotion: true });
    if (!r.ok) throw new Error("plan failed");
    expect(r.motion).toBe(false);
    expect(r.composite.breathing.strength_amp).toBe(0);
    expect(r.composite.breathing.period_ms).toBe(4200);
  });
  it("bad density / non-boolean rejected whole", () => {
    expect(planCockpitBloomGlow({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitBloomGlow({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitBloomGlow({ reducedMotion: 1 as never }).ok).toBe(false);
  });
});
