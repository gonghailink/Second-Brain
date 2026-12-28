import { describe, expect, it } from "vitest";
import {
  currentSettingsDisplayClaim,
  planCockpitSettingsDisplay,
  settingsDisplayCssVars,
  validateSettingsDisplayClaim,
} from "../../src/lib/cockpit-settings-display-core";

describe("cockpit settings-display own face", () => {
  it("clean claim passes with sellable pinned to 0", () => {
    const claim = currentSettingsDisplayClaim();
    const verdict = validateSettingsDisplayClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.facade_ready).toBe(false);
    expect(verdict.sellable).toBe(0);
    expect(settingsDisplayCssVars(claim))
      .toContain("--settings-template:crystal");
    const plan = planCockpitSettingsDisplay({ template: "aurora" });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
  });

  it("inherited claim fields read absent, never impersonate declared", () => {
    const claim = Object.create(currentSettingsDisplayClaim());
    const verdict = validateSettingsDisplayClaim(claim);
    expect(verdict.ok).toBe(false);
    expect(verdict.sellable).toBe(0);
    expect(verdict.defects).toContain("missing:template");
    expect(settingsDisplayCssVars(claim)).toBe("");
  });

  it("accessor claim fields reject by name and are never invoked", () => {
    let calls = 0;
    const claim = {
      ...currentSettingsDisplayClaim(),
    } as Record<string, unknown>;
    Object.defineProperty(claim, "template", {
      enumerable: true,
      get() {
        calls += 1;
        return "crystal";
      },
    });
    const verdict = validateSettingsDisplayClaim(claim);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("accessor:template");
    expect(verdict.defects).not.toContain("missing:template");
    expect(settingsDisplayCssVars(claim)).toBe("");
    expect(calls).toBe(0);

    // sections 元素 accessor 同样不调用、不冒充四节
    const sections = [...currentSettingsDisplayClaim().sections];
    Object.defineProperty(sections, "0", {
      enumerable: true,
      get() {
        calls += 1;
        return "theme";
      },
    });
    const v2 = validateSettingsDisplayClaim(
      { ...currentSettingsDisplayClaim(), sections });
    expect(v2.ok).toBe(false);
    expect(v2.defects).toContain("sections-not-pinned");
    expect(calls).toBe(0);
  });

  it("hidden, symbol and ghost claim keys reject by name", () => {
    const hidden = {
      ...currentSettingsDisplayClaim(),
    } as Record<string, unknown>;
    Object.defineProperty(hidden, "ghost", {
      enumerable: false,
      value: true,
    });
    expect(validateSettingsDisplayClaim(hidden).defects)
      .toContain("bad-key:ghost");

    const symbol = {
      ...currentSettingsDisplayClaim(),
    } as Record<PropertyKey, unknown>;
    symbol[Symbol("ghost")] = true;
    expect(validateSettingsDisplayClaim(symbol).ok).toBe(false);

    const ghost = { ...currentSettingsDisplayClaim(), purchasable: true };
    expect(validateSettingsDisplayClaim(ghost).defects)
      .toContain("bad-key:purchasable");
  });

  it("plan opts inherited absent; accessor/hidden/ghost reject", () => {
    const inherited = Object.create(
      { template: "aurora", reducedMotion: true });
    const plan = planCockpitSettingsDisplay(inherited);
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.claim.template).toBe("crystal");
      expect(plan.claim.reduced_motion).toBe(false);
    }
    expect(plan.sellable).toBe(0);

    let calls = 0;
    const accessor: Record<string, unknown> = {};
    Object.defineProperty(accessor, "template", {
      enumerable: true,
      get() {
        calls += 1;
        return "aurora";
      },
    });
    const rejected = planCockpitSettingsDisplay(accessor as never);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.reason).toBe("accessor:template");
    expect(rejected.sellable).toBe(0);
    expect(calls).toBe(0);

    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "template", {
      enumerable: false,
      value: "aurora",
    });
    expect(planCockpitSettingsDisplay(hidden as never).ok).toBe(false);
    expect(planCockpitSettingsDisplay({ price: 1 } as never).ok)
      .toBe(false);
  });
});
