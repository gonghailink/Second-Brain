import { describe, expect, it } from "vitest";
import {
  centerPanelCss,
  currentCenterPanelClaim,
  planCockpitCenterPanel,
  validateCenterPanelClaim,
} from "../../src/lib/cockpit-center-panel-core";

const good = () => ({ ...currentCenterPanelClaim() });

describe("cockpit-center-panel own-face", () => {
  it("inherited claim fields read absent, not declared", () => {
    const inherited = Object.create(good());
    const verdict = validateCenterPanelClaim(inherited);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:enabled");
    expect(verdict.sellable).toBe(0);
    expect(centerPanelCss(inherited)).toBe("");
  });

  it("accessor claim fields are never invoked", () => {
    let calls = 0;
    const claim: Record<string, unknown> = { ...good() };
    Object.defineProperty(claim, "glass_opacity", {
      enumerable: true,
      get() {
        calls++;
        return 0.72;
      },
    });
    const verdict = validateCenterPanelClaim(claim);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("accessor:glass_opacity");
    expect(centerPanelCss(claim)).toBe("");
    expect(calls).toBe(0);
  });

  it("hidden, symbol and ghost keys reject the whole claim", () => {
    const hidden: Record<string, unknown> = { ...good() };
    Object.defineProperty(hidden, "extra", {
      enumerable: false,
      value: true,
    });
    expect(validateCenterPanelClaim(hidden).ok).toBe(false);

    const symbol: Record<PropertyKey, unknown> = { ...good() };
    symbol[Symbol("extra")] = true;
    expect(validateCenterPanelClaim(symbol).ok).toBe(false);

    expect(validateCenterPanelClaim({
      ...good(),
      sellable: 0,
    }).ok).toBe(false);
  });

  it("plan opts inherited fields read absent", () => {
    const opts = Object.create({
      panelMode: "chat",
      glassOpacity: 1,
      reducedMotion: true,
    });
    const plan = planCockpitCenterPanel(opts);
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.claim.panel_mode).toBe("settings-display");
      expect(plan.claim.glass_opacity).toBe(0.72);
      expect(plan.claim.blur_px).toBe(18);
      expect(plan.sellable).toBe(0);
    }
  });

  it("plan opts accessors and ghosts reject without getter calls", () => {
    let calls = 0;
    const opts: Record<string, unknown> = {};
    Object.defineProperty(opts, "glassOpacity", {
      enumerable: true,
      get() {
        calls++;
        return 0.5;
      },
    });
    const accessorPlan = planCockpitCenterPanel(opts as never);
    expect(accessorPlan.ok).toBe(false);
    if (!accessorPlan.ok) {
      expect(accessorPlan.reason).toBe("accessor:glassOpacity");
      expect(accessorPlan.sellable).toBe(0);
    }
    expect(calls).toBe(0);
    expect(planCockpitCenterPanel({
      panelMode: "chat",
      sellable: 0,
    } as never).ok).toBe(false);
  });
});
