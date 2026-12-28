import { describe, expect, it } from "vitest";
import {
  currentStarTouchClaim, planCockpitStarTouch, resolveStarTouch,
  starTouchCss, validateStarTouchClaim,
} from "../../src/lib/cockpit-star-touch-core";

describe("cockpit star touch own face", () => {
  it("inherited claim/opts do not impersonate, hidden rejected", () => {
    const inhClaim = Object.create(currentStarTouchClaim());
    expect(validateStarTouchClaim(inhClaim).ok).toBe(false);
    expect(starTouchCss(inhClaim)).toBe("");
    expect(resolveStarTouch(inhClaim, 0, 0)).toBe(false);
    const inh = Object.create({ enabled: false, tint: "crimson", reducedMotion: true });
    const r = planCockpitStarTouch(inh);
    if (!r.ok) throw new Error("expected ok");
    expect(r.claim.enabled).toBe(true);
    expect(r.claim.tint).toBe("deep-blue");
    expect(r.claim.pulse_hz).toBe(1.2);
    const hidden = {};
    Object.defineProperty(hidden, "tint", { value: "crimson", enumerable: false });
    expect(planCockpitStarTouch(hidden).ok).toBe(false);
  });
  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    expect(planCockpitStarTouch({ sellable: 1 } as never).ok).toBe(false);
    expect(planCockpitStarTouch({ [Symbol("x")]: 1 } as never).ok).toBe(false);
    let calls = 0;
    const acc = {};
    Object.defineProperty(acc, "tint", { enumerable: true, get() { calls++; return "crimson"; } });
    expect(planCockpitStarTouch(acc as never).ok).toBe(false);
    const accClaim = { ...currentStarTouchClaim() };
    Object.defineProperty(accClaim, "enabled", { enumerable: true, get() { calls++; return true; } });
    expect(validateStarTouchClaim(accClaim).ok).toBe(false);
    expect(calls).toBe(0);
    expect(planCockpitStarTouch(null as never).ok).toBe(false);
    expect(planCockpitStarTouch([] as never).ok).toBe(false);
  });
  it("clean shape and present-undefined still work", () => {
    const r = planCockpitStarTouch({ tint: "violet", reducedMotion: true, enabled: undefined });
    if (!r.ok) throw new Error("expected ok");
    expect(r.claim.tint).toBe("violet");
    expect(r.claim.pulse_hz).toBe(0);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(validateStarTouchClaim(currentStarTouchClaim()).ok).toBe(true);
    expect(starTouchCss(currentStarTouchClaim())).toContain("cursor:pointer");
  });
});
