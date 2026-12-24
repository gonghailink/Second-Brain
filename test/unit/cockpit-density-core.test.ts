import { describe, expect, it } from "vitest";
import {
  DENSITY_MODES,
  DENSITY_PRESETS,
  currentDensityClaim,
  densityCssVars,
  planCockpitDensity,
  validateDensityClaim,
} from "../../src/lib/cockpit-density-core";

describe("cockpit density strict validation", () => {
  it("current claim passes, facade_ready strictly false", () => {
    const v = validateDensityClaim(currentDensityClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentDensityClaim().accepted).toBe(false);
    expect(currentDensityClaim().price).toBeNull();
  });

  it("all three presets pass as claims", () => {
    for (const mode of DENSITY_MODES) {
      const claim = {
        enabled: true, mode, ...DENSITY_PRESETS[mode],
        facade_ready: false, accepted: false, price: null,
      };
      expect(validateDensityClaim(claim).ok).toBe(true);
    }
  });

  it("mode whitelist is case-sensitive, unknown modes rejected", () => {
    for (const mode of ["Compact", "COMPACT", "cozy", "", 1, null, true]) {
      const v = validateDensityClaim({ ...currentDensityClaim(), mode });
      expect(v.ok).toBe(false);
      expect(v.defects).toContain("mode-not-allowed");
    }
  });

  it("preset mismatch rejected: compact mode with spacious numbers", () => {
    const claim = {
      enabled: true, mode: "compact", ...DENSITY_PRESETS.spacious,
      facade_ready: false, accepted: false, price: null,
    };
    const v = validateDensityClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("spacing_px-preset-mismatch");
    expect(v.defects).toContain("font_scale-preset-mismatch");
  });

  it("out-of-range and non-finite numbers rejected", () => {
    for (const bad of [
      { spacing_px: 1 }, { spacing_px: 25 }, { gap_px: -1 },
      { padding_px: 33 }, { row_height_px: 23 }, { row_height_px: 73 },
      { font_scale: 0.79 }, { font_scale: 1.41 },
      { spacing_px: "8" }, { font_scale: NaN }, { gap_px: Infinity },
      { padding_px: true }, { row_height_px: null },
    ]) {
      expect(validateDensityClaim({ ...currentDensityClaim(), ...bad }).ok)
        .toBe(false);
    }
  });

  it("enabled must be strict boolean", () => {
    for (const enabled of [1, 0, "true", null]) {
      const v = validateDensityClaim({ ...currentDensityClaim(), enabled });
      expect(v.ok).toBe(false);
      expect(v.defects).toContain("enabled-not-boolean");
    }
    expect(validateDensityClaim({ ...currentDensityClaim(), enabled: false }).ok)
      .toBe(true);
  });

  it("facade/accepted/price impersonation rejected", () => {
    for (const bad of [
      { facade_ready: true }, { facade_ready: 0 }, { accepted: true },
      { accepted: "false" }, { price: 0 }, { price: 9.99 },
      { price: "null" }, { price: undefined },
    ]) {
      expect(validateDensityClaim({ ...currentDensityClaim(), ...bad }).ok)
        .toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const base = currentDensityClaim() as unknown as Record<string, unknown>;
    const missing = { ...base };
    delete missing.mode;
    expect(validateDensityClaim(missing).defects).toContain("missing:mode");
    expect(validateDensityClaim({ ...base, purchasable: true }).ok).toBe(false);
    // Cyrillic т (U+0442) / ԁ (U+0501) homoglyphs, zero-width, fullwidth
    expect(validateDensityClaim({ ...base, ["accepted".replace("t", "т")]: false }).ok)
      .toBe(false);
    expect(validateDensityClaim({ ...base, ["mode".replace("d", "ԁ")]: "compact" }).ok)
      .toBe(false);
    expect(validateDensityClaim({ ...base, "mo​de": "compact" }).ok).toBe(false);
    expect(validateDensityClaim({ ...base, "ｍode": "compact" }).ok).toBe(false);
  });

  it("non-object input fail-closed, no throw", () => {
    for (const bad of [null, undefined, 42, "compact", [], true]) {
      const v = validateDensityClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(v.defects).toContain("not-object");
    }
  });

  it("css vars only for valid enabled claim", () => {
    const css = densityCssVars(currentDensityClaim());
    expect(css).toContain("--density-row-height:44px");
    expect(css).toContain("--density-font-scale:1");
    expect(densityCssVars({ ...currentDensityClaim(), enabled: false })).toBe("");
    expect(densityCssVars({ ...currentDensityClaim(), mode: "cozy" })).toBe("");
    expect(densityCssVars(null)).toBe("");
  });

  it("plan strict: mode presets, bad keys and bad types rejected", () => {
    const p = planCockpitDensity({ mode: "spacious" });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.row_height_px).toBe(56);
      expect(p.facade_ready).toBe(false);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitDensity().ok).toBe(true);
    expect(planCockpitDensity({ mode: "cozy" }).ok).toBe(false);
    expect(planCockpitDensity({ reducedMotion: "yes" as never }).ok).toBe(false);
    expect(planCockpitDensity({ "moԁe": "compact" } as never).ok).toBe(false);
    expect(planCockpitDensity({ price: 1 } as never).ok).toBe(false);
  });
});
