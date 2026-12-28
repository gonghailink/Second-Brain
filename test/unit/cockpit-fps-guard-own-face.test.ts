import { describe, expect, it } from "vitest";
import { decideFpsTier, planCockpitFpsGuard } from "../../src/lib/cockpit-fps-guard-core";

describe("cockpit fps guard own face", () => {
  it("inherited density/motion/reducedMotion do not impersonate declared settings", () => {
    const p = planCockpitFpsGuard(Object.create({ density: "basic", motion: false, reducedMotion: true }));
    expect(p.ok).toBe(true);
    if (p.ok) { expect(p.density).toBe("luxury"); expect(p.motion).toBe(true); expect(p.start_tier).toBe(0); }
    // inherited basic cap must not clamp recovery in decide face
    expect(decideFpsTier(Object.assign(Object.create({ density: "basic" }), { fps: 60, tier: 2, sinceChangeMs: 99999 })))
      .toEqual({ tier: 1, action: "recover" });
  });
  it("ghost/hidden/symbol/accessor fields named-rejected, getter never invoked", () => {
    let calls = 0;
    const acc: Record<string, unknown> = {};
    Object.defineProperty(acc, "motion", { enumerable: true, get() { calls++; return false; } });
    expect(planCockpitFpsGuard(acc as never)).toMatchObject({ ok: false, reason: "motion_must_be_boolean" });
    expect(calls).toBe(0);
    expect(planCockpitFpsGuard({ sellable: 1 } as never)).toMatchObject({ ok: false, reason: "invalid_fps_guard_input" });
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "density", { enumerable: false, value: "basic" });
    expect(planCockpitFpsGuard(hidden as never).ok).toBe(false);
    expect(planCockpitFpsGuard({ [Symbol("x")]: 1 } as never).ok).toBe(false);
    // flipping fps getter: never invoked, sample reads absent -> fps 0 severe path only via own data
    const flip: Record<string, unknown> = { tier: 0, sinceChangeMs: 99999 };
    Object.defineProperty(flip, "fps", { enumerable: true, get() { calls++; return 60; } });
    expect(decideFpsTier(flip as never).action).toBe("degrade_severe");
    expect(calls).toBe(0);
  });
  it("clean producer shape unchanged, astral density rejected without U+FFFD echo", () => {
    const p = planCockpitFpsGuard({ density: "basic", motion: true, reducedMotion: false });
    expect(p.ok).toBe(true);
    if (p.ok) { expect(p.cap_tier).toBe(2); expect(p.motion).toBe(true); expect(p.price).toBeNull(); }
    expect(planCockpitFpsGuard({ density: "🚀" as never })).toMatchObject({ ok: false, reason: "unknown_density" });
    expect(decideFpsTier({ fps: 40, tier: 0, sinceChangeMs: 3000 })).toEqual({ tier: 1, action: "degrade" });
  });
});
