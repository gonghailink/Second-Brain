import { describe, expect, it } from "vitest";
import {
  BUTTON_ICON_GROUPS,
  BUTTON_ICON_STYLES,
  buttonIconCss,
  currentButtonIconClaim,
  planCockpitButtonIcon,
  validateButtonIconClaim,
} from "../../src/lib/cockpit-button-icon-core";

describe("cockpit-button-icon-core", () => {
  it("current claim passes, empty icons give empty css", () => {
    const c = currentButtonIconClaim();
    expect(validateButtonIconClaim(c).ok).toBe(true);
    expect(buttonIconCss(c)).toBe("");
    expect(buttonIconCss({ ...c, icon_count: 6 })).toContain("width:24px");
  });

  it("all styles pass with style/stroke pairing", () => {
    const c = currentButtonIconClaim();
    for (const style of BUTTON_ICON_STYLES) {
      const claim = {
        ...c, style, stroke_px: style === "filled" ? 0 : 1.5,
      };
      expect(validateButtonIconClaim(claim).ok).toBe(true);
    }
    expect(validateButtonIconClaim({ ...c, style: "filled" }).ok).toBe(false);
    expect(validateButtonIconClaim({ ...c, stroke_px: 0 }).ok).toBe(false);
    expect(validateButtonIconClaim({ ...c, style: "Line" }).ok).toBe(false);
  });

  it("boundaries", () => {
    const c = currentButtonIconClaim();
    expect(validateButtonIconClaim({ ...c, size_px: 12 }).ok).toBe(true);
    expect(validateButtonIconClaim({ ...c, size_px: 64 }).ok).toBe(true);
    expect(validateButtonIconClaim({ ...c, size_px: 11 }).ok).toBe(false);
    expect(validateButtonIconClaim({ ...c, size_px: 65 }).ok).toBe(false);
    expect(validateButtonIconClaim({ ...c, gap_px: 24 }).ok).toBe(true);
    expect(validateButtonIconClaim({ ...c, gap_px: 25 }).ok).toBe(false);
    expect(validateButtonIconClaim({ ...c, icon_count: 128 }).ok).toBe(true);
    expect(validateButtonIconClaim({ ...c, icon_count: 129 }).ok).toBe(false);
  });

  it("non-finite / imposter numbers rejected", () => {
    const c = currentButtonIconClaim();
    for (const bad of ["24", Number.NaN, Infinity, true, 1.5]) {
      expect(validateButtonIconClaim({ ...c, badge_count: bad }).ok)
        .toBe(false);
    }
    expect(validateButtonIconClaim({ ...c, size_px: "24" }).ok).toBe(false);
    expect(validateButtonIconClaim({ ...c, enabled: 1 }).ok).toBe(false);
    expect(validateButtonIconClaim({ ...c, show_labels: "true" }).ok)
      .toBe(false);
  });

  it("badge without icons rejected", () => {
    const c = currentButtonIconClaim();
    expect(validateButtonIconClaim({ ...c, badge_count: 3 }).ok).toBe(false);
    expect(validateButtonIconClaim(
      { ...c, icon_count: 6, badge_count: 3 }).ok).toBe(true);
  });

  it("groups whitelist, no duplicates", () => {
    const c = currentButtonIconClaim();
    expect(c.groups).toEqual([...BUTTON_ICON_GROUPS]);
    expect(validateButtonIconClaim({ ...c, groups: ["browse"] }).ok)
      .toBe(true);
    expect(validateButtonIconClaim({ ...c, groups: [] }).ok).toBe(false);
    expect(validateButtonIconClaim(
      { ...c, groups: ["browse", "browse"] }).ok).toBe(false);
    expect(validateButtonIconClaim({ ...c, groups: ["admin"] }).ok)
      .toBe(false);
  });

  it("facade/accepted/price imposter rejected", () => {
    const c = currentButtonIconClaim();
    expect(validateButtonIconClaim({ ...c, facade_ready: true }).ok)
      .toBe(false);
    expect(validateButtonIconClaim({ ...c, accepted: true }).ok).toBe(false);
    expect(validateButtonIconClaim({ ...c, price: 0 }).ok).toBe(false);
    expect(validateButtonIconClaim({ ...c, price: "null" }).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const c = currentButtonIconClaim() as unknown as Record<string, unknown>;
    const { size_px: _drop, ...missing } = c;
    expect(validateButtonIconClaim(missing).ok).toBe(false);
    expect(validateButtonIconClaim({ ...c, extra: 1 }).ok).toBe(false);
    // Cyrillic т in "sтyle"
    expect(validateButtonIconClaim({ ...c, "sтyle": "line" }).ok).toBe(false);
    expect(validateButtonIconClaim({ ...c, "style​": "line" }).ok)
      .toBe(false);
    expect(validateButtonIconClaim({ ...c, "ｓtyle": "line" }).ok)
      .toBe(false);
  });

  it("non-object fail-closed, disabled css empty", () => {
    for (const bad of [null, 42, "x", [], new Date()]) {
      expect(validateButtonIconClaim(bad).ok).toBe(false);
    }
    const c = currentButtonIconClaim();
    expect(buttonIconCss({ ...c, enabled: false, icon_count: 6 })).toBe("");
  });

  it("plan strict opts", () => {
    expect(planCockpitButtonIcon(undefined).ok).toBe(true);
    expect(planCockpitButtonIcon({ iconCount: 12 }).ok).toBe(true);
    expect(planCockpitButtonIcon({ iconCount: 129 }).ok).toBe(false);
    expect(planCockpitButtonIcon({ iconCount: "12" }).ok).toBe(false);
    expect(planCockpitButtonIcon({ reducedMotion: "yes" }).ok).toBe(false);
    expect(planCockpitButtonIcon({ purchasable: true }).ok).toBe(false);
    expect(planCockpitButtonIcon({ iconCount: 12 }).purchasable).toBe(false);
  });
});
