import { describe, expect, it } from "vitest";
import {
  currentDesktopLayoutClaim,
  desktopLayoutCss,
  planCockpitDesktopLayout,
  validateDesktopLayoutClaim,
} from "../../src/lib/cockpit-desktop-layout-core";

const good = () => ({ ...currentDesktopLayoutClaim() });

describe("cockpit-desktop-layout-core strict validation", () => {
  it("current claim passes and css is three-column grid", () => {
    expect(validateDesktopLayoutClaim(good()).ok).toBe(true);
    expect(desktopLayoutCss(good())).toBe(
      "grid-template-columns:260px minmax(640px,1fr) 360px;gap:16px");
  });

  it("boundary widths pass when total fits breakpoint", () => {
    expect(validateDesktopLayoutClaim({
      ...good(), left_width_px: 200, center_min_width_px: 480,
      right_width_px: 280, gap_px: 0, breakpoint_px: 1024,
    }).ok).toBe(true);
    expect(validateDesktopLayoutClaim({
      ...good(), left_width_px: 360, center_min_width_px: 1200,
      right_width_px: 520, gap_px: 32, breakpoint_px: 2560,
    }).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite widths rejected", () => {
    for (const patch of [
      { left_width_px: 199 }, { left_width_px: 361 },
      { center_min_width_px: 479 }, { right_width_px: 521 },
      { gap_px: -1 }, { gap_px: 33 }, { breakpoint_px: 1023 },
      { left_width_px: 260.5 }, { gap_px: Number.NaN },
      { right_width_px: Number.POSITIVE_INFINITY },
    ]) {
      expect(validateDesktopLayoutClaim({ ...good(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("total width exceeding breakpoint rejected", () => {
    const v = validateDesktopLayoutClaim({
      ...good(), breakpoint_px: 1280,
    });
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("total-width-exceeds-breakpoint");
  });

  it("string numbers and boolean impostors rejected, no coercion", () => {
    for (const patch of [
      { left_width_px: "260" }, { gap_px: true },
      { enabled: 1 }, { enabled: "true" },
    ]) {
      expect(validateDesktopLayoutClaim({ ...good(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("layout mode and matrix position pinned", () => {
    expect(validateDesktopLayoutClaim({
      ...good(), layout_mode: "two-column",
    }).ok).toBe(false);
    expect(validateDesktopLayoutClaim({
      ...good(), matrix_plus_position: "main-tiled",
    }).ok).toBe(false);
  });

  it("facade/accepted/price claims rejected", () => {
    for (const patch of [
      { facade_ready: true }, { accepted: true },
      { price: 0 }, { price: "null" }, { price: undefined },
    ]) {
      expect(validateDesktopLayoutClaim({ ...good(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("extra/missing/homoglyph/zero-width/fullwidth keys rejected", () => {
    expect(validateDesktopLayoutClaim({ ...good(), extra: 1 }).ok)
      .toBe(false);
    const missing = good() as Record<string, unknown>;
    delete missing.gap_px;
    expect(validateDesktopLayoutClaim(missing).ok).toBe(false);
    // Cyrillic т in "lefт_width_px", zero-width, fullwidth ｇap_px
    expect(validateDesktopLayoutClaim({
      ...good(), "lefт_width_px": 260,
    }).ok).toBe(false);
    expect(validateDesktopLayoutClaim({
      ...good(), "gap​_px": 16,
    }).ok).toBe(false);
    expect(validateDesktopLayoutClaim({
      ...good(), "ｇap_px": 16,
    }).ok).toBe(false);
  });

  it("non-object fail-closed, disabled css empty, plan strict", () => {
    for (const bad of [null, [], "x", 42, undefined]) {
      expect(validateDesktopLayoutClaim(bad).ok).toBe(false);
      expect(desktopLayoutCss(bad)).toBe("");
    }
    expect(desktopLayoutCss({ ...good(), enabled: false })).toBe("");
    const plan = planCockpitDesktopLayout({ leftWidthPx: 280 });
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.price).toBeNull();
      expect(plan.css).toContain("280px");
    }
    expect(planCockpitDesktopLayout({ leftWidthPx: 100 }).ok).toBe(false);
    expect(planCockpitDesktopLayout(
      { breakpointPx: 1100 } as never).ok).toBe(false);
    expect(planCockpitDesktopLayout(
      { "lefтWidthPx": 280 } as never).ok).toBe(false);
  });
});
