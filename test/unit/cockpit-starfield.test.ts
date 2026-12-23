import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-starfield.js";
import { generateStars, planCockpitStarfield } from "../../src/lib/cockpit-starfield-core";

describe("luxury cockpit starfield", () => {
  it("deterministic seeded deep-space layers", () => {
    const a = generateStars("nexus", 300);
    const b = generateStars("nexus", 300);
    expect(a).toEqual(b);
    expect(a.length).toBe(300);
    expect(new Set(a.map((s: any) => s.layer))).toEqual(new Set([0, 1, 2]));
    for (const s of a) {
      expect(s.x).toBeGreaterThanOrEqual(0); expect(s.x).toBeLessThan(1);
      expect(s.y).toBeGreaterThanOrEqual(0); expect(s.y).toBeLessThan(1);
      expect(s.r).toBeGreaterThan(0); expect(s.twinkle).toBeGreaterThan(0);
    }
    // nearer layer = bigger stars + stronger parallax
    const near = a.filter((s: any) => s.layer === 2);
    const far = a.filter((s: any) => s.layer === 0);
    expect(Math.min(...near.map((s: any) => s.parallax)))
      .toBeGreaterThan(Math.max(...far.map((s: any) => s.parallax)));
    expect(generateStars("other", 300)).not.toEqual(a);
  });
  it("face config: nebula, density caps, reduced motion, price null", () => {
    const r: any = planCockpitStarfield({ density: "luxury", motion: true });
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.star_count).toBe(r.stars.length);
    expect(r.nebula.length).toBeGreaterThanOrEqual(3);
    expect(r.motion_enabled).toBe(true);
    const calm: any = planCockpitStarfield({ density: "luxury", motion: true, reducedMotion: true });
    expect(calm.motion_enabled).toBe(false);
    const basic: any = planCockpitStarfield({ density: "basic" });
    expect(basic.star_count).toBeLessThan(r.star_count);
    expect(planCockpitStarfield({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitStarfield({ density: "luxury", motion: "yes" as never }).ok).toBe(false);
  });
  it("client validator rejects tampered payloads", () => {
    const r: any = planCockpitStarfield({ density: "basic" });
    expect((client as any).validStarfield(r)).toBe(true);
    expect((client as any).validStarfield({ ...r, star_count: r.star_count + 1 })).toBe(false);
    expect((client as any).validStarfield({ ...r, price: 9 })).toBe(false);
    expect((client as any).validStarfield(null)).toBe(false);
  });
});
