import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-deep-space.js";
import { generateDeepSpace, planCockpitDeepSpace } from "../../src/lib/cockpit-deep-space-core";

describe("cockpit deep-space imagery", () => {
  it("deterministic procedural nebula: clusters, octaves, dust", () => {
    const a = generateDeepSpace("nexus", "luxury");
    const b = generateDeepSpace("nexus", "luxury");
    expect(a).toEqual(b);
    expect(a.cores.length).toBe(10);
    expect(a.puffs.length).toBe(10 * 40);
    expect(a.dust.length).toBe(8);
    expect(new Set(a.puffs.map((p: any) => p.octave))).toEqual(new Set([0, 1, 2]));
    for (const p of a.puffs) {
      expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(1);
      expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(1);
      expect(p.radius).toBeGreaterThan(0); expect(p.alpha).toBeGreaterThan(0);
    }
    // tight knots brighter than wide wash
    const wash = a.puffs.filter((p: any) => p.octave === 0);
    const knots = a.puffs.filter((p: any) => p.octave === 2);
    expect(Math.min(...knots.map((p: any) => p.alpha)))
      .toBeGreaterThan(Math.max(...wash.map((p: any) => p.alpha)) * 0.5);
    expect(a.aurora.length).toBe(3);
    expect(new Set(a.puffs.map((p: any) => p.rgb.join(','))).size).toBeGreaterThanOrEqual(7);
    expect(generateDeepSpace("other", "luxury")).not.toEqual(a);
    const basic = generateDeepSpace("nexus", "basic");
    expect(basic.puffs.length).toBeLessThan(a.puffs.length);
  });
  it("face config: no external assets, reduced motion, price null", () => {
    const r: any = planCockpitDeepSpace({ density: "luxury", motion: true });
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.asset_source).toBe("procedural");
    expect(r.external_assets).toEqual([]);
    expect(r.puff_count).toBe(r.puffs.length);
    expect(r.core_count).toBe(r.cores.length);
    expect(r.dust_count).toBe(r.dust.length);
    expect(r.motion_enabled).toBe(true);
    const calm: any = planCockpitDeepSpace({ density: "luxury", motion: true, reducedMotion: true });
    expect(calm.motion_enabled).toBe(false);
    expect(planCockpitDeepSpace({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitDeepSpace({ density: "luxury", motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitDeepSpace({ seed: 7 as never }).ok).toBe(false);
  });
  it("client validator rejects tampered payloads", () => {
    const r: any = planCockpitDeepSpace({ density: "basic" });
    expect((client as any).validDeepSpace(r)).toBe(true);
    expect((client as any).validDeepSpace({ ...r, puff_count: r.puff_count + 1 })).toBe(false);
    expect((client as any).validDeepSpace({ ...r, price: 9 })).toBe(false);
    expect((client as any).validDeepSpace({ ...r, external_assets: ["nasa.jpg"] })).toBe(false);
    expect((client as any).validDeepSpace(null)).toBe(false);
  });
  it("mobile portrait exposure: alpha scaled, radius geometric, no pastel", () => {
    const r: any = planCockpitDeepSpace({ density: "luxury" });
    expect(r.mobile_exposure.pastel_wash).toBe(false);
    expect(r.mobile_exposure.portrait_alpha_scale).toBeLessThanOrEqual(0.5);
    const mob = (client as any).exposureFor(390, 844, r);
    expect(mob.portrait).toBe(true);
    expect(mob.alphaScale).toBe(r.mobile_exposure.portrait_alpha_scale);
    expect(mob.radiusBasis).toBeCloseTo(Math.sqrt(390 * 844));
    expect(mob.radiusBasis).toBeLessThan(844);
    const desk = (client as any).exposureFor(1600, 1000, r);
    expect(desk.portrait).toBe(false);
    expect(desk.alphaScale).toBe(r.desktop_exposure.landscape_alpha_scale);
    expect(desk.alphaScale).toBeLessThanOrEqual(0.5);
    expect(desk.radiusBasis).toBeCloseTo(Math.sqrt(1600 * 1000));
    expect(r.background).toBe(r.mobile_background);
    expect(r.background).not.toContain("0.38");
    expect((client as any).validDeepSpace({ ...r,
      desktop_exposure: { ...r.desktop_exposure, landscape_alpha_scale: 1 } })).toBe(false);
    // tampered pastel exposure rejected
    expect((client as any).validDeepSpace({ ...r,
      mobile_exposure: { ...r.mobile_exposure, portrait_alpha_scale: 1 } })).toBe(false);
    expect((client as any).validDeepSpace({ ...r, mobile_background: "" })).toBe(false);
  });
});
