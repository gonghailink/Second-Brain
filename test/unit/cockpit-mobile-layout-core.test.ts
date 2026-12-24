import { describe, expect, it } from "vitest";
import {
  currentMobileLayoutClaim,
  mobileLayoutCss,
  planCockpitMobileLayout,
  validateMobileLayoutClaim,
} from "../../src/lib/cockpit-mobile-layout-core";

const good = () => ({ ...currentMobileLayoutClaim() });

describe("cockpit-mobile-layout-core strict validation", () => {
  it("current claim passes and css is chart-column grid", () => {
    expect(validateMobileLayoutClaim(good()).ok).toBe(true);
    expect(mobileLayoutCss(good())).toBe(
      "grid-template-columns:repeat(2,1fr);gap:12px;padding:16px;" +
      "--input-height:56px");
  });

  it("boundary values pass when chrome fits half breakpoint", () => {
    expect(validateMobileLayoutClaim({
      ...good(), breakpoint_px: 320, chart_columns: 1,
      category_columns: 1, gap_px: 0, padding_px: 8,
      input_height_px: 40,
    }).ok).toBe(true);
    expect(validateMobileLayoutClaim({
      ...good(), breakpoint_px: 1024, chart_columns: 3,
      category_columns: 2, gap_px: 24, padding_px: 32,
      input_height_px: 96,
    }).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite values rejected", () => {
    for (const patch of [
      { breakpoint_px: 319 }, { breakpoint_px: 1025 },
      { chart_columns: 0 }, { chart_columns: 4 },
      { category_columns: 3 }, { gap_px: -1 }, { gap_px: 25 },
      { padding_px: 7 }, { padding_px: 33 },
      { input_height_px: 39 }, { input_height_px: 97 },
      { gap_px: 12.5 }, { padding_px: Number.NaN },
      { breakpoint_px: Number.POSITIVE_INFINITY },
    ]) {
      expect(validateMobileLayoutClaim({ ...good(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("chart column narrower than 96px net rejected", () => {
    const v = validateMobileLayoutClaim({
      ...good(), breakpoint_px: 320, chart_columns: 3,
      gap_px: 24, padding_px: 32,
    });
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("chart-column-too-narrow");
  });

  it("string numbers and boolean impostors rejected, no coercion", () => {
    for (const patch of [
      { breakpoint_px: "430" }, { gap_px: true },
      { enabled: 1 }, { enabled: "true" },
      { chart_columns: "2" },
    ]) {
      expect(validateMobileLayoutClaim({ ...good(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("layout mode, matrix position and popup anchor pinned", () => {
    expect(validateMobileLayoutClaim({
      ...good(), layout_mode: "three-column",
    }).ok).toBe(false);
    expect(validateMobileLayoutClaim({
      ...good(), matrix_plus_position: "main-tiled",
    }).ok).toBe(false);
    expect(validateMobileLayoutClaim({
      ...good(), popup_anchor: "below-input",
    }).ok).toBe(false);
  });

  it("facade/accepted/price claims rejected", () => {
    for (const patch of [
      { facade_ready: true }, { accepted: true },
      { price: 0 }, { price: "null" }, { price: undefined },
    ]) {
      expect(validateMobileLayoutClaim({ ...good(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("extra/missing/homoglyph/zero-width/fullwidth keys rejected", () => {
    expect(validateMobileLayoutClaim({ ...good(), extra: 1 }).ok)
      .toBe(false);
    const missing = good() as Record<string, unknown>;
    delete missing.gap_px;
    expect(validateMobileLayoutClaim(missing).ok).toBe(false);
    // Cyrillic т in "charт_columns", zero-width, fullwidth ｇap_px
    expect(validateMobileLayoutClaim({
      ...good(), "charт_columns": 2,
    }).ok).toBe(false);
    expect(validateMobileLayoutClaim({
      ...good(), "gap​_px": 12,
    }).ok).toBe(false);
    expect(validateMobileLayoutClaim({
      ...good(), "ｇap_px": 12,
    }).ok).toBe(false);
  });

  it("non-object fail-closed, disabled css empty, plan strict", () => {
    for (const bad of [null, [], "x", 42, undefined]) {
      expect(validateMobileLayoutClaim(bad).ok).toBe(false);
      expect(mobileLayoutCss(bad)).toBe("");
    }
    expect(mobileLayoutCss({ ...good(), enabled: false })).toBe("");
    const plan = planCockpitMobileLayout({ chartColumns: 3 });
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.price).toBeNull();
      expect(plan.css).toContain("repeat(3,1fr)");
    }
    expect(planCockpitMobileLayout({ chartColumns: 9 }).ok).toBe(false);
    expect(planCockpitMobileLayout(
      { breakpointPx: 200 } as never).ok).toBe(false);
    expect(planCockpitMobileLayout(
      { "charтColumns": 2 } as never).ok).toBe(false);
  });
});
