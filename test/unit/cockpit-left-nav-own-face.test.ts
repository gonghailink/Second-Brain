import { describe, expect, it } from "vitest";
import {
  currentLeftNavClaim,
  leftNavCss,
  leftNavEffectiveWidth,
  planCockpitLeftNav,
  validateLeftNavClaim,
} from "../../src/lib/cockpit-left-nav-core";

const good = () => ({ ...currentLeftNavClaim() });

describe("cockpit-left-nav own-face", () => {
  it("inherited claim fields read absent, not declared", () => {
    const inherited = Object.create(good());
    const verdict = validateLeftNavClaim(inherited);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:enabled");
    expect(verdict.sellable).toBe(0);
    expect(leftNavEffectiveWidth(inherited)).toBe(0);
    expect(leftNavCss(inherited)).toBe("");
  });

  it("accessor claim fields are never invoked", () => {
    let calls = 0;
    const claim: Record<string, unknown> = { ...good() };
    Object.defineProperty(claim, "width_px", {
      enumerable: true,
      get() {
        calls++;
        return 260;
      },
    });
    const verdict = validateLeftNavClaim(claim);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("accessor:width_px");
    expect(leftNavEffectiveWidth(claim)).toBe(0);
    expect(leftNavCss(claim)).toBe("");
    expect(calls).toBe(0);
  });

  it("hidden, symbol and ghost keys reject the whole claim", () => {
    const hidden: Record<string, unknown> = { ...good() };
    Object.defineProperty(hidden, "extra", {
      enumerable: false,
      value: true,
    });
    expect(validateLeftNavClaim(hidden).ok).toBe(false);

    const hiddenField: Record<string, unknown> = { ...good() };
    Object.defineProperty(hiddenField, "width_px", {
      enumerable: false,
      value: 260,
    });
    expect(validateLeftNavClaim(hiddenField).ok).toBe(false);
    expect(leftNavEffectiveWidth(hiddenField)).toBe(0);

    const symbol: Record<PropertyKey, unknown> = { ...good() };
    symbol[Symbol("extra")] = true;
    expect(validateLeftNavClaim(symbol).ok).toBe(false);

    expect(validateLeftNavClaim({
      ...good(),
      sellable: 0,
    }).ok).toBe(false);
  });

  it("plan opts inherited fields read absent", () => {
    const opts = Object.create({
      collapsed: true,
      activeItem: "data-tools",
      widthPx: 100,
      reducedMotion: true,
    });
    const plan = planCockpitLeftNav(opts);
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.claim.collapsed).toBe(false);
      expect(plan.claim.active_item).toBe("browse");
      expect(plan.claim.width_px).toBe(260);
      expect(plan.claim.enabled).toBe(true);
      expect(plan.effective_width_px).toBe(260);
      expect(plan.sellable).toBe(0);
    }
  });

  it("plan opts accessors and ghosts reject without getter calls", () => {
    let calls = 0;
    const opts: Record<string, unknown> = {};
    Object.defineProperty(opts, "widthPx", {
      enumerable: true,
      get() {
        calls++;
        return 300;
      },
    });
    const accessorPlan = planCockpitLeftNav(opts as never);
    expect(accessorPlan.ok).toBe(false);
    if (!accessorPlan.ok) {
      expect(accessorPlan.reason).toBe("accessor:widthPx");
      expect(accessorPlan.sellable).toBe(0);
    }
    expect(calls).toBe(0);

    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "collapsed", {
      enumerable: false,
      value: true,
    });
    expect(planCockpitLeftNav(hidden as never).ok).toBe(false);
    expect(planCockpitLeftNav({
      collapsed: true,
      sellable: 0,
    } as never).ok).toBe(false);
  });
});
