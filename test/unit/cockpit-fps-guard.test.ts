import { describe, expect, it } from "vitest";
import {
  decideFpsTier, planCockpitFpsGuard,
} from "../../src/lib/cockpit-fps-guard-core";

describe("cockpit facade fps guard", () => {
  it("five tiers shed particles/pixels/bloom, brain shape survives", () => {
    const p = planCockpitFpsGuard({});
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.price).toBeNull();
    expect(p.model).toBe("fps_guard");
    expect(p.earth).toBe(false);
    expect(p.tier_count).toBe(5);
    expect(p.tiers[0].particle_budget).toBe(7000);
    expect(p.tiers[4].particle_budget).toBe(800);
    for (let i = 1; i < p.tiers.length; i++) {
      expect(p.tiers[i].particle_budget).toBeLessThan(p.tiers[i - 1].particle_budget);
      expect(p.tiers[i].dpr_cap).toBeLessThanOrEqual(p.tiers[i - 1].dpr_cap);
      expect(p.tiers[i].bloom_passes).toBeLessThan(p.tiers[i - 1].bloom_passes);
    }
    // hysteresis dead zone stops flapping
    expect(p.guard.degrade_below_fps).toBeLessThan(p.guard.recover_above_fps);
    expect(p.guard.recover_cooldown_ms).toBeGreaterThan(p.guard.degrade_cooldown_ms);
    expect(p.start_tier).toBe(0);
  });
  it("basic density caps at tier 2, reduced motion parks survival", () => {
    const b = planCockpitFpsGuard({ density: "basic" });
    if (!b.ok) throw new Error("plan failed");
    expect(b.cap_tier).toBe(2);
    expect(b.start_tier).toBe(2);
    const r = planCockpitFpsGuard({ reducedMotion: true });
    if (!r.ok) throw new Error("plan failed");
    expect(r.start_tier).toBe(4);
    expect(r.motion).toBe(false);
  });
  it("degrade / severe / recover with cooldown and cap", () => {
    // healthy: hold full
    expect(decideFpsTier({ fps: 60, tier: 0, sinceChangeMs: 99999 }))
      .toEqual({ tier: 0, action: "hold" });
    // dead zone 45..57: hold wherever we are (no flap)
    expect(decideFpsTier({ fps: 50, tier: 2, sinceChangeMs: 99999 }).action).toBe("hold");
    // jank after cooldown: one tier down
    expect(decideFpsTier({ fps: 40, tier: 0, sinceChangeMs: 3000 }))
      .toEqual({ tier: 1, action: "degrade" });
    // jank inside cooldown: hold (prove it is sustained)
    expect(decideFpsTier({ fps: 40, tier: 0, sinceChangeMs: 500 }).action).toBe("hold");
    // severe jank: two tiers at once, half cooldown
    expect(decideFpsTier({ fps: 20, tier: 0, sinceChangeMs: 1500 }))
      .toEqual({ tier: 2, action: "degrade_severe" });
    // floor: survival cannot degrade further
    expect(decideFpsTier({ fps: 10, tier: 4, sinceChangeMs: 99999 }).tier).toBe(4);
    // recovery climbs one tier, only after long cooldown
    expect(decideFpsTier({ fps: 60, tier: 3, sinceChangeMs: 7000 }))
      .toEqual({ tier: 2, action: "recover" });
    expect(decideFpsTier({ fps: 60, tier: 3, sinceChangeMs: 3000 }).action).toBe("hold");
    // basic cap: never recover above tier 2
    expect(decideFpsTier({ fps: 60, tier: 2, sinceChangeMs: 99999, density: "basic" }).tier).toBe(2);
  });
  it("tamper inputs rejected whole", () => {
    expect(planCockpitFpsGuard({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitFpsGuard({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitFpsGuard({ reducedMotion: 1 as never }).ok).toBe(false);
  });
});
