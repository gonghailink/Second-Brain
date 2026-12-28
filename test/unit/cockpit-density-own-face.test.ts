import { describe, expect, it } from "vitest";
import {
  currentDensityClaim,
  densityCssVars,
  planCockpitDensity,
  validateDensityClaim,
} from "../../src/lib/cockpit-density-core";

describe("cockpit density own face", () => {
  it("clean claim passes with sellable pinned to 0", () => {
    const claim = currentDensityClaim();
    const verdict = validateDensityClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.facade_ready).toBe(false);
    expect(verdict.sellable).toBe(0);
    expect(densityCssVars(claim)).toContain("--density-row-height:44px");
    const plan = planCockpitDensity({ mode: "compact" });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
  });

  it("inherited claim fields read absent, never impersonate declared", () => {
    const claim = Object.create(currentDensityClaim());
    const verdict = validateDensityClaim(claim);
    expect(verdict.ok).toBe(false);
    expect(verdict.sellable).toBe(0);
    expect(verdict.defects).toContain("missing:mode");
    expect(densityCssVars(claim)).toBe("");
  });

  it("accessor claim fields reject by name and are never invoked", () => {
    let calls = 0;
    const claim = { ...currentDensityClaim() } as Record<string, unknown>;
    Object.defineProperty(claim, "mode", {
      enumerable: true,
      get() {
        calls += 1;
        return "comfortable";
      },
    });
    const verdict = validateDensityClaim(claim);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("accessor:mode");
    expect(verdict.defects).not.toContain("missing:mode");
    expect(densityCssVars(claim)).toBe("");
    expect(calls).toBe(0);
  });

  it("hidden, symbol and ghost claim keys reject by name", () => {
    const hidden = { ...currentDensityClaim() } as Record<string, unknown>;
    Object.defineProperty(hidden, "ghost", {
      enumerable: false,
      value: true,
    });
    expect(validateDensityClaim(hidden).defects).toContain("bad-key:ghost");

    const symbol = { ...currentDensityClaim() } as Record<PropertyKey, unknown>;
    symbol[Symbol("ghost")] = true;
    expect(validateDensityClaim(symbol).ok).toBe(false);

    const ghost = { ...currentDensityClaim(), purchasable: true };
    expect(validateDensityClaim(ghost).defects)
      .toContain("bad-key:purchasable");
  });

  it("plan opts inherited fields absent; accessor/hidden/ghost reject", () => {
    const inherited = Object.create({ mode: "spacious", reducedMotion: true });
    const plan = planCockpitDensity(inherited);
    expect(plan.ok).toBe(true);
    if (plan.ok) expect(plan.claim.mode).toBe("comfortable");
    expect(plan.sellable).toBe(0);

    let calls = 0;
    const accessor: Record<string, unknown> = {};
    Object.defineProperty(accessor, "mode", {
      enumerable: true,
      get() {
        calls += 1;
        return "compact";
      },
    });
    const rejected = planCockpitDensity(accessor as never);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.reason).toBe("accessor:mode");
    expect(rejected.sellable).toBe(0);
    expect(calls).toBe(0);

    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "mode", {
      enumerable: false,
      value: "compact",
    });
    expect(planCockpitDensity(hidden as never).ok).toBe(false);
    expect(planCockpitDensity({ price: 1 } as never).ok).toBe(false);
  });
});
