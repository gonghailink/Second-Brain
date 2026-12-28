import { describe, expect, it } from "vitest";
import {
  currentDesktopLayoutClaim,
  desktopLayoutCss,
  planCockpitDesktopLayout,
  validateDesktopLayoutClaim,
} from "../../src/lib/cockpit-desktop-layout-core";

const good = () => ({ ...currentDesktopLayoutClaim() });

describe("cockpit-desktop-layout own face", () => {
  it("clean claim and plan pass with sellable 0", () => {
    const verdict = validateDesktopLayoutClaim(good());
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    expect(verdict.facade_ready).toBe(false);

    const plan = planCockpitDesktopLayout({ leftWidthPx: 280 });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) {
      expect(plan.claim.left_width_px).toBe(280);
      expect(plan.css).toContain("280px");
      expect(plan.price).toBeNull();
      expect(plan.purchasable).toBe(false);
    }
  });

  it("inherited claim fields read absent, not declared", () => {
    const inherited = Object.create(good());
    const verdict = validateDesktopLayoutClaim(inherited);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:enabled");
    expect(verdict.sellable).toBe(0);
    expect(desktopLayoutCss(inherited)).toBe("");

    const partial = Object.assign(
      Object.create({ left_width_px: 260 }), good());
    delete (partial as Record<string, unknown>).left_width_px;
    expect(validateDesktopLayoutClaim(partial).defects)
      .toContain("missing:left_width_px");
    expect(desktopLayoutCss(partial)).toBe("");
  });

  it("accessor claim fields reject without invoking getter", () => {
    let calls = 0;
    const claim: Record<string, unknown> = { ...good() };
    Object.defineProperty(claim, "left_width_px", {
      enumerable: true,
      get() {
        calls++;
        return 260;
      },
    });
    const verdict = validateDesktopLayoutClaim(claim);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("accessor:left_width_px");
    expect(desktopLayoutCss(claim)).toBe("");
    expect(calls).toBe(0);
  });

  it("hidden, symbol and ghost keys reject the whole claim", () => {
    const hidden: Record<string, unknown> = { ...good() };
    Object.defineProperty(hidden, "extra", {
      enumerable: false,
      value: true,
    });
    expect(validateDesktopLayoutClaim(hidden).defects)
      .toContain("bad-key:extra");

    const hiddenField: Record<string, unknown> = { ...good() };
    Object.defineProperty(hiddenField, "left_width_px", {
      enumerable: false,
      value: 260,
    });
    expect(validateDesktopLayoutClaim(hiddenField).ok).toBe(false);
    expect(desktopLayoutCss(hiddenField)).toBe("");

    const symbol: Record<PropertyKey, unknown> = { ...good() };
    symbol[Symbol("extra")] = true;
    expect(validateDesktopLayoutClaim(symbol).ok).toBe(false);
    expect(validateDesktopLayoutClaim({ ...good(), sellable: 0 }).ok)
      .toBe(false);
  });

  it("plan opts inherited absent; accessor/hidden/ghost reject", () => {
    const inheritedOpts = Object.create({
      leftWidthPx: 100,
      gapPx: 99,
      breakpointPx: 1024,
    });
    const inheritedPlan = planCockpitDesktopLayout(inheritedOpts);
    expect(inheritedPlan.ok).toBe(true);
    if (inheritedPlan.ok) {
      expect(inheritedPlan.claim.left_width_px).toBe(260);
      expect(inheritedPlan.claim.gap_px).toBe(16);
      expect(inheritedPlan.claim.breakpoint_px).toBe(1440);
      expect(inheritedPlan.sellable).toBe(0);
    }

    let calls = 0;
    const accessorOpts: Record<string, unknown> = {};
    Object.defineProperty(accessorOpts, "leftWidthPx", {
      enumerable: true,
      get() {
        calls++;
        return 280;
      },
    });
    const accessorPlan = planCockpitDesktopLayout(accessorOpts as never);
    expect(accessorPlan.ok).toBe(false);
    if (!accessorPlan.ok) {
      expect(accessorPlan.reason).toBe("accessor:leftWidthPx");
      expect(accessorPlan.sellable).toBe(0);
    }
    expect(calls).toBe(0);

    const hiddenOpts: Record<string, unknown> = {};
    Object.defineProperty(hiddenOpts, "leftWidthPx", {
      enumerable: false,
      value: 280,
    });
    expect(planCockpitDesktopLayout(hiddenOpts as never).ok).toBe(false);
    expect(planCockpitDesktopLayout({
      leftWidthPx: 280,
      sellable: 0,
    } as never).ok).toBe(false);
  });
});
