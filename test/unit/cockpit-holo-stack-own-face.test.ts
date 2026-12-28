import { describe, expect, it } from "vitest";
import {
  currentHoloStackClaim, holoStackLayers, planCockpitHoloStack,
  validateHoloStackClaim,
} from "../../src/lib/cockpit-holo-stack-core";

describe("cockpit holo stack own face", () => {
  it("inherited claim/opts do not impersonate, hidden rejected", () => {
    const inhClaim = Object.create(currentHoloStackClaim());
    expect(validateHoloStackClaim(inhClaim).ok).toBe(false);
    expect(holoStackLayers(inhClaim)).toEqual([]);
    const inh = Object.create({ layers: 1, reducedMotion: true });
    const r = planCockpitHoloStack(inh);
    if (!r.ok) throw new Error("expected ok");
    expect(r.claim.layers).toBe(5);
    expect(r.claim.tilt_deg).toBe(6);
    const hidden = {};
    Object.defineProperty(hidden, "layers", { value: 1, enumerable: false });
    expect(planCockpitHoloStack(hidden).ok).toBe(false);
  });
  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    expect(planCockpitHoloStack({ sellable: 1 } as never).ok).toBe(false);
    expect(planCockpitHoloStack({ [Symbol("x")]: 1 } as never).ok).toBe(false);
    let calls = 0;
    const acc = {};
    Object.defineProperty(acc, "layers", { enumerable: true, get() { calls++; return 1; } });
    expect(planCockpitHoloStack(acc as never).ok).toBe(false);
    const accClaim = { ...currentHoloStackClaim() };
    Object.defineProperty(accClaim, "layers", { enumerable: true, get() { calls++; return 5; } });
    expect(validateHoloStackClaim(accClaim).ok).toBe(false);
    expect(calls).toBe(0);
    expect(planCockpitHoloStack(null as never).ok).toBe(false);
    expect(planCockpitHoloStack([] as never).ok).toBe(false);
  });
  it("clean shape and present-undefined unchanged", () => {
    const r = planCockpitHoloStack({ layers: undefined, reducedMotion: undefined });
    if (!r.ok) throw new Error("expected ok");
    expect(r.claim.layers).toBe(5);
    expect(r.stack).toHaveLength(5);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(validateHoloStackClaim(currentHoloStackClaim()).ok).toBe(true);
  });
});
