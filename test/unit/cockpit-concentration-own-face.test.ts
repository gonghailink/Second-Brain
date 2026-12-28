import { describe, expect, it } from "vitest";
import {
  concentrationCssVars,
  currentConcentrationClaim,
  planCockpitConcentration,
  validateConcentrationClaim,
} from "../../src/lib/cockpit-concentration-core";

const good = () => structuredClone(currentConcentrationClaim());

describe("cockpit-concentration own face", () => {
  it("clean claim passes with sellable=0", () => {
    const v = validateConcentrationClaim(good());
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    const p = planCockpitConcentration({ concentration: 60, step: 10 });
    expect(p.ok).toBe(true);
    expect(p.sellable).toBe(0);
  });

  it("inherited fields read absent, cannot impersonate claim", () => {
    const inherited = Object.create(good());
    const v = validateConcentrationClaim(inherited);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("not-plain-object");
    expect(concentrationCssVars(inherited)).toBe("");
    const partial = { ...good() } as Record<string, unknown>;
    delete partial.step;
    Object.setPrototypeOf(partial, { step: 5 });
    expect(validateConcentrationClaim(partial).ok).toBe(false);
  });

  it("accessor rejected named and getter never called", () => {
    let calls = 0;
    const c = good() as unknown as Record<string, unknown>;
    Object.defineProperty(c, "concentration", {
      enumerable: true,
      get() { calls++; return 100; },
    });
    const v = validateConcentrationClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("accessor-key:concentration");
    expect(concentrationCssVars(c)).toBe("");
    expect(calls).toBe(0);
  });

  it("hidden/symbol/ghost keys rejected", () => {
    const hidden = good() as unknown as Record<string, unknown>;
    Object.defineProperty(hidden, "extra", { value: 1, enumerable: false });
    expect(validateConcentrationClaim(hidden).defects)
      .toContain("hidden-key:extra");
    const sym = { ...good(), [Symbol("x")]: 1 };
    expect(validateConcentrationClaim(sym).defects).toContain("symbol-key");
    const ghost = { ...good(), sellable: 1 };
    expect(validateConcentrationClaim(ghost).ok).toBe(false);
  });

  it("opts inherited absent, accessor/hidden/symbol/ghost rejected", () => {
    let calls = 0;
    const inherited = Object.create({ concentration: 60, step: 10 });
    const p = planCockpitConcentration(inherited);
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.claim.concentration).toBe(100);
    const acc: Record<string, unknown> = {};
    Object.defineProperty(acc, "concentration", {
      enumerable: true,
      get() { calls++; return 60; },
    });
    expect(planCockpitConcentration(acc as never).ok).toBe(false);
    expect(calls).toBe(0);
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "concentration",
      { value: 60, enumerable: false });
    expect(planCockpitConcentration(hidden as never).ok).toBe(false);
    expect(planCockpitConcentration({ [Symbol("x")]: 1 } as never).ok)
      .toBe(false);
    expect(planCockpitConcentration({ sellable: 1 } as never).ok).toBe(false);
  });
});
