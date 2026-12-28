import { describe, expect, it } from "vitest";
import {
  currentMobileLayoutClaim,
  mobileLayoutCss,
  planCockpitMobileLayout,
  validateMobileLayoutClaim,
} from "../../src/lib/cockpit-mobile-layout-core";

const good = () => ({ ...currentMobileLayoutClaim() });

describe("cockpit-mobile-layout own face", () => {
  it("clean claim and plan pass with sellable 0", () => {
    const verdict = validateMobileLayoutClaim(good());
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    expect(verdict.facade_ready).toBe(false);

    const plan = planCockpitMobileLayout({ chartColumns: 3 });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) {
      expect(plan.claim.chart_columns).toBe(3);
      expect(plan.css).toContain("repeat(3,1fr)");
      expect(plan.price).toBeNull();
      expect(plan.purchasable).toBe(false);
    }
  });

  it("inherited claim fields read absent, not declared", () => {
    const inherited = Object.create(good());
    const verdict = validateMobileLayoutClaim(inherited);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:enabled");
    expect(verdict.sellable).toBe(0);
    expect(mobileLayoutCss(inherited)).toBe("");

    const partial = Object.assign(
      Object.create({ chart_columns: 2 }), good());
    delete (partial as Record<string, unknown>).chart_columns;
    expect(validateMobileLayoutClaim(partial).defects)
      .toContain("missing:chart_columns");
    expect(mobileLayoutCss(partial)).toBe("");
  });

  it("accessor claim fields reject without invoking getter", () => {
    let calls = 0;
    const claim: Record<string, unknown> = { ...good() };
    Object.defineProperty(claim, "chart_columns", {
      enumerable: true,
      get() {
        calls++;
        return 2;
      },
    });
    const verdict = validateMobileLayoutClaim(claim);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("accessor:chart_columns");
    expect(mobileLayoutCss(claim)).toBe("");
    expect(calls).toBe(0);
  });

  it("hidden, symbol and ghost keys reject the whole claim", () => {
    const hidden: Record<string, unknown> = { ...good() };
    Object.defineProperty(hidden, "extra", {
      enumerable: false,
      value: true,
    });
    expect(validateMobileLayoutClaim(hidden).defects)
      .toContain("bad-key:extra");

    const hiddenField: Record<string, unknown> = { ...good() };
    Object.defineProperty(hiddenField, "chart_columns", {
      enumerable: false,
      value: 2,
    });
    expect(validateMobileLayoutClaim(hiddenField).ok).toBe(false);
    expect(mobileLayoutCss(hiddenField)).toBe("");

    const symbol: Record<PropertyKey, unknown> = { ...good() };
    symbol[Symbol("extra")] = true;
    expect(validateMobileLayoutClaim(symbol).ok).toBe(false);
    expect(validateMobileLayoutClaim({ ...good(), sellable: 0 }).ok)
      .toBe(false);
  });

  it("plan opts inherited absent; accessor/hidden/ghost reject", () => {
    const inheritedOpts = Object.create({
      chartColumns: 3,
      gapPx: 24,
      breakpointPx: 1024,
    });
    const inheritedPlan = planCockpitMobileLayout(inheritedOpts);
    expect(inheritedPlan.ok).toBe(true);
    if (inheritedPlan.ok) {
      expect(inheritedPlan.claim.chart_columns).toBe(2);
      expect(inheritedPlan.claim.gap_px).toBe(12);
      expect(inheritedPlan.claim.breakpoint_px).toBe(430);
      expect(inheritedPlan.sellable).toBe(0);
    }

    let calls = 0;
    const accessorOpts: Record<string, unknown> = {};
    Object.defineProperty(accessorOpts, "chartColumns", {
      enumerable: true,
      get() {
        calls++;
        return 3;
      },
    });
    const accessorPlan = planCockpitMobileLayout(accessorOpts as never);
    expect(accessorPlan.ok).toBe(false);
    if (!accessorPlan.ok) {
      expect(accessorPlan.reason).toBe("accessor:chartColumns");
      expect(accessorPlan.sellable).toBe(0);
    }
    expect(calls).toBe(0);

    const hiddenOpts: Record<string, unknown> = {};
    Object.defineProperty(hiddenOpts, "chartColumns", {
      enumerable: false,
      value: 3,
    });
    expect(planCockpitMobileLayout(hiddenOpts as never).ok).toBe(false);
    expect(planCockpitMobileLayout({
      chartColumns: 3,
      sellable: 0,
    } as never).ok).toBe(false);
  });
});
