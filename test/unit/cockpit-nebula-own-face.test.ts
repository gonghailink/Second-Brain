import { describe, expect, it } from "vitest";
import {
  currentNebulaClaim, nebulaCss, planCockpitNebula, validateNebulaClaim,
} from "../../src/lib/cockpit-nebula-core";

describe("cockpit nebula own face", () => {
  it("inherited claim/opts do not impersonate, hidden rejected", () => {
    const inhClaim = Object.create(currentNebulaClaim());
    expect(validateNebulaClaim(inhClaim).ok).toBe(false);
    expect(nebulaCss(inhClaim)).toBe("");
    const inh = Object.create({ palette: "crimson", layers: 1, reducedMotion: true });
    const r = planCockpitNebula(inh);
    if (!r.ok) throw new Error("expected ok");
    expect(r.claim.palette).toBe("deep-blue");
    expect(r.claim.layers).toBe(4);
    expect(r.claim.drift_period_ms).toBe(36000);
    const hidden = {};
    Object.defineProperty(hidden, "layers", { value: 1, enumerable: false });
    expect(planCockpitNebula(hidden).ok).toBe(false);
  });
  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    expect(planCockpitNebula({ sellable: 1 } as never).ok).toBe(false);
    expect(planCockpitNebula({ [Symbol("x")]: 1 } as never).ok).toBe(false);
    let calls = 0;
    const acc = {};
    Object.defineProperty(acc, "layers", { enumerable: true, get() { calls++; return 1; } });
    expect(planCockpitNebula(acc as never).ok).toBe(false);
    const accClaim = { ...currentNebulaClaim() };
    Object.defineProperty(accClaim, "layers", { enumerable: true, get() { calls++; return 4; } });
    expect(validateNebulaClaim(accClaim).ok).toBe(false);
    expect(nebulaCss(accClaim)).toBe("");
    expect(calls).toBe(0);
    expect(planCockpitNebula(null as never).ok).toBe(false);
    expect(planCockpitNebula([] as never).ok).toBe(false);
  });
  it("clean shape and present-undefined unchanged", () => {
    const r = planCockpitNebula({ palette: undefined, layers: undefined, reducedMotion: undefined });
    if (!r.ok) throw new Error("expected ok");
    expect(r.claim.palette).toBe("deep-blue");
    expect(r.css).toContain("radial-gradient");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(validateNebulaClaim(currentNebulaClaim()).ok).toBe(true);
  });
});
