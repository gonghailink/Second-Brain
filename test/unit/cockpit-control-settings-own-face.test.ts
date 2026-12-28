import { describe, expect, it } from "vitest";
import {
  controlSettingsToggles,
  currentControlSettingsClaim,
  planCockpitControlSettings,
  validateControlSettingsClaim,
} from "../../src/lib/cockpit-control-settings-core";

describe("cockpit control-settings own face", () => {
  it("clean claim passes with sellable pinned to 0", () => {
    const claim = currentControlSettingsClaim();
    const verdict = validateControlSettingsClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.facade_ready).toBe(false);
    expect(verdict.sellable).toBe(0);
    expect(controlSettingsToggles(claim)).toHaveLength(5);
    const plan = planCockpitControlSettings({ densityMode: "compact" });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.density_mode).toBe("compact");
  });

  it("inherited claim fields read absent, never impersonate declared", () => {
    const claim = Object.create(currentControlSettingsClaim());
    const verdict = validateControlSettingsClaim(claim);
    expect(verdict.ok).toBe(false);
    expect(verdict.sellable).toBe(0);
    expect(verdict.defects).toContain("missing:density_mode");
    expect(controlSettingsToggles(claim)).toEqual([]);
  });

  it("accessor claim fields reject by name and are never invoked", () => {
    let calls = 0;
    const claim = {
      ...currentControlSettingsClaim(),
    } as Record<string, unknown>;
    Object.defineProperty(claim, "density_mode", {
      enumerable: true,
      get() {
        calls += 1;
        return "comfortable";
      },
    });
    const verdict = validateControlSettingsClaim(claim);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("accessor:density_mode");
    expect(verdict.defects).not.toContain("missing:density_mode");
    expect(controlSettingsToggles(claim)).toEqual([]);
    expect(calls).toBe(0);
  });

  it("hidden, symbol and ghost claim keys reject by name", () => {
    const hidden = {
      ...currentControlSettingsClaim(),
    } as Record<string, unknown>;
    Object.defineProperty(hidden, "ghost", {
      enumerable: false,
      value: true,
    });
    expect(validateControlSettingsClaim(hidden).defects)
      .toContain("bad-key:ghost");

    const symbol = {
      ...currentControlSettingsClaim(),
    } as Record<PropertyKey, unknown>;
    symbol[Symbol("ghost")] = true;
    expect(validateControlSettingsClaim(symbol).ok).toBe(false);

    const ghost = { ...currentControlSettingsClaim(), sellable: 1 };
    expect(validateControlSettingsClaim(ghost).defects)
      .toContain("bad-key:sellable");
  });

  it("plan opts inherited absent; accessor/hidden/ghost reject", () => {
    const inherited = Object.create(
      { densityMode: "compact", reducedMotion: true });
    const plan = planCockpitControlSettings(inherited);
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.claim.density_mode).toBe("comfortable");
      expect(plan.claim.reduced_motion).toBe(false);
      expect(plan.claim.motion_enabled).toBe(true);
    }
    expect(plan.sellable).toBe(0);

    let calls = 0;
    const accessor: Record<string, unknown> = {};
    Object.defineProperty(accessor, "densityMode", {
      enumerable: true,
      get() {
        calls += 1;
        return "compact";
      },
    });
    const rejected = planCockpitControlSettings(accessor as never);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.reason).toBe("accessor:densityMode");
    expect(rejected.sellable).toBe(0);
    expect(calls).toBe(0);

    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "densityMode", {
      enumerable: false,
      value: "compact",
    });
    expect(planCockpitControlSettings(hidden as never).ok).toBe(false);
    expect(planCockpitControlSettings({ price: 1 } as never).ok)
      .toBe(false);
  });
});
