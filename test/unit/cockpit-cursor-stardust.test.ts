import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-cursor-stardust.js";
import {
  currentCursorStardustClaim, emitCount, magneticTransform,
  planCockpitCursorStardust, spawnParticles, stepParticle,
  validateCursorStardustClaim,
} from "../../src/lib/cockpit-cursor-stardust-core";

describe("cursor stardust + magnetic cards", () => {
  it("deterministic spawn, physics step fades and expires", () => {
    const a = spawnParticles("nexus", 7, 100, 200, 300, -50, 4, 1100, 1.2, 3.6, 1000);
    expect(a).toEqual(spawnParticles("nexus", 7, 100, 200, 300, -50, 4, 1100, 1.2, 3.6, 1000));
    expect(a.length).toBe(4);
    for (const p of a) {
      expect(p.size).toBeGreaterThanOrEqual(1.2);
      expect(p.size).toBeLessThanOrEqual(3.6);
      expect(p.tint).toMatch(/^#(22d3ee|67e8f9|a5f3fc|fbbf24)$/);
      const mid: any = stepParticle(p, 1000 + p.life_ms / 2, 16);
      expect(mid.alpha).toBeGreaterThan(0.9); // sine peak mid-life
      expect(stepParticle(p, 1000 + p.life_ms + 1, 16)).toBeNull();
    }
    // drag decays velocity; drift lifts upward over time
    const p = a[0];
    const s1: any = stepParticle(p, 1016, 16);
    expect(Math.abs(s1.vx)).toBeLessThan(Math.abs(p.vx) + 1);
    // emit: still pointer 0, faster denser, capped at 3x per-move
    expect(emitCount(0, 4)).toBe(0);
    expect(emitCount(600, 4)).toBe(4);
    expect(emitCount(100000, 4)).toBe(12);
    expect(emitCount(Number.NaN, 4)).toBe(0);
  });
  it("magnetic transform leans, tilts, lifts, clamps, identity outside", () => {
    const rect = { left: 100, top: 100, width: 200, height: 120 };
    const centre = magneticTransform(rect, 200, 160, 140, 0.3, 7, 8);
    expect(centre.active).toBe(true);
    expect(centre.tx).toBe(0); expect(centre.ty).toBe(-8); // pure lift at centre
    expect(centre.scale).toBeCloseTo(1.03); expect(centre.glow).toBe(1);
    const right = magneticTransform(rect, 290, 160, 140, 0.3, 7, 8);
    expect(right.tx).toBeGreaterThan(0); expect(right.ry).toBeGreaterThan(0);
    expect(right.tx).toBeLessThanOrEqual(14);
    expect(Math.abs(right.rx)).toBeLessThanOrEqual(7);
    expect(Math.abs(right.ry)).toBeLessThanOrEqual(7);
    const far = magneticTransform(rect, 2000, 2000, 140, 0.3, 7, 8);
    expect(far).toEqual({ active: false, tx: 0, ty: 0, rx: 0, ry: 0, scale: 1, glow: 0 });
    // client mirror agrees on direction and clamps
    const cfg: any = planCockpitCursorStardust({ density: "luxury" });
    const m = (client as any).magnetic(rect, 290, 160, cfg);
    expect(m.tx).toBeCloseTo(right.tx); expect(m.ry).toBeCloseTo(right.ry);
    expect((client as any).magnetic(rect, 2000, 2000, cfg)).toBeNull();
  });
  it("face config: density, touch/reduced-motion off, price null", () => {
    const r: any = planCockpitCursorStardust({ density: "luxury" });
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.trail_enabled).toBe(true); expect(r.magnet_enabled).toBe(true);
    expect(r.card_selector).toContain(".panel");
    const basic: any = planCockpitCursorStardust({ density: "basic" });
    expect(basic.max_particles).toBeLessThan(r.max_particles);
    const touch: any = planCockpitCursorStardust({ pointerFine: false });
    expect(touch.trail_enabled).toBe(false); expect(touch.magnet_enabled).toBe(false);
    const calm: any = planCockpitCursorStardust({ reducedMotion: true });
    expect(calm.trail_enabled).toBe(false);
    expect(planCockpitCursorStardust({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitCursorStardust({ pointerFine: "yes" as never }).ok).toBe(false);
  });
  it("client validator rejects tampered payloads", () => {
    const r: any = planCockpitCursorStardust({ density: "basic" });
    expect((client as any).validStardust(r)).toBe(true);
    expect((client as any).validStardust({ ...r, price: 9 })).toBe(false);
    expect((client as any).validStardust({ ...r, max_particles: 0 })).toBe(false);
    expect((client as any).validStardust({ ...r, magnet_strength: 5 })).toBe(false);
    expect((client as any).validStardust({ ...r, max_tilt_deg: 90 })).toBe(false);
    expect((client as any).validStardust(null)).toBe(false);
  });
});

describe("cursor stardust strict claim validation", () => {
  const good = () => currentCursorStardustClaim();
  it("current claim passes; basic params pass; disabled both-off passes", () => {
    expect(validateCursorStardustClaim(good()).ok).toBe(true);
    const basic = { ...good(), density: "basic", max_particles: 40,
      emit_per_move: 2, life_ms: 700, size_min: 1, size_max: 2.4,
      magnet_radius_px: 90, magnet_strength: 0.18, max_tilt_deg: 4, lift_px: 4 };
    expect(validateCursorStardustClaim(basic).ok).toBe(true);
    expect(validateCursorStardustClaim({ ...good(), enabled: false,
      trail_enabled: false, magnet_enabled: false }).ok).toBe(true);
    expect(validateCursorStardustClaim({ ...good(), enabled: false }).ok).toBe(false);
  });
  it("tampered params, fake numbers, unknown density rejected", () => {
    for (const bad of [
      { ...good(), max_particles: 9000 }, { ...good(), magnet_strength: 5 },
      { ...good(), max_tilt_deg: "7" }, { ...good(), life_ms: Number.NaN },
      { ...good(), size_max: Number.POSITIVE_INFINITY },
      { ...good(), emit_per_move: true }, { ...good(), density: "ultra" },
      { ...good(), density: "LUXURY" }, { ...good(), enabled: 1 },
    ]) expect(validateCursorStardustClaim(bad).ok).toBe(false);
  });
  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const bad of [
      { ...good(), facade_ready: true }, { ...good(), accepted: true },
      { ...good(), purchasable: true }, { ...good(), price: 9 },
      { ...good(), price: 0 }, { ...good(), price: "null" },
    ]) expect(validateCursorStardustClaim(bad).ok).toBe(false);
  });
  it("exact key set: extra/missing/homoglyph/zero-width/fullwidth rejected", () => {
    const { price: _p, ...missing } = good();
    expect(validateCursorStardustClaim(missing).ok).toBe(false);
    expect(validateCursorStardustClaim({ ...good(), extra: 1 }).ok).toBe(false);
    // Cyrillic т (U+0442) / ԁ (U+0501) homoglyph keys
    expect(validateCursorStardustClaim({ ...good(),
      ["trail_enabled".replace("t", "т")]: false }).ok).toBe(false);
    expect(validateCursorStardustClaim({ ...good(),
      ["density".replace("d", "ԁ")]: "luxury" }).ok).toBe(false);
    expect(validateCursorStardustClaim({ ...good(), "price​": null }).ok).toBe(false);
    expect(validateCursorStardustClaim({ ...good(), "ｐrice": null }).ok).toBe(false);
    for (const bad of [null, [], "x", 42, undefined])
      expect(validateCursorStardustClaim(bad).ok).toBe(false);
  });
  it("plan opts strict: unknown/homoglyph key and bad seed rejected", () => {
    expect(planCockpitCursorStardust({ density: "basic" }).ok).toBe(true);
    expect(planCockpitCursorStardust({ seed: "nexus" }).ok).toBe(true);
    expect((planCockpitCursorStardust as any)({ density: "basic", price: 9 }).ok).toBe(false);
    expect((planCockpitCursorStardust as any)({ ["density".replace("d", "ԁ")]: "basic" }).ok).toBe(false);
    expect((planCockpitCursorStardust as any)(null).ok).toBe(false);
    for (const seed of ["", " x", "x".repeat(65), 42])
      expect((planCockpitCursorStardust as any)({ seed }).ok).toBe(false);
  });
});
