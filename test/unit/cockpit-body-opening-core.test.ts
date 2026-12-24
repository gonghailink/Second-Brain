import { describe, expect, it } from "vitest";
import {
  BODY_OPENING_EASINGS,
  BODY_OPENING_LIMITS,
  BODY_OPENING_SHAPES,
  BODY_OPENING_TINTS,
  bodyOpeningCss,
  currentBodyOpeningClaim,
  planCockpitBodyOpeningStrict,
  validateBodyOpeningClaim,
} from "../../src/lib/cockpit-body-opening-core";

describe("cockpit body opening strict validation", () => {
  it("current claim passes, facade_ready strictly false", () => {
    const v = validateBodyOpeningClaim(currentBodyOpeningClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentBodyOpeningClaim().accepted).toBe(false);
    expect(currentBodyOpeningClaim().price).toBeNull();
  });

  it("boundary values pass", () => {
    const base = currentBodyOpeningClaim();
    for (const patch of [
      { aperture_pct: BODY_OPENING_LIMITS.aperture_pct_min },
      { aperture_pct: BODY_OPENING_LIMITS.aperture_pct_max },
      { duration_ms: 0 }, { duration_ms: 4000 },
      { delay_ms: 0 }, { delay_ms: 2000 },
      { glow_px: 0 }, { glow_px: 64 },
      { opacity: 0 }, { opacity: 1 },
      { enabled: false },
      ...BODY_OPENING_TINTS.map((tint) => ({ tint })),
      ...BODY_OPENING_SHAPES.map((shape) => ({ shape })),
      ...BODY_OPENING_EASINGS.map((easing) => ({ easing })),
    ]) {
      expect(validateBodyOpeningClaim({ ...base, ...patch }).ok).toBe(true);
    }
  });

  it("rejects out-of-range / non-finite numbers", () => {
    const base = currentBodyOpeningClaim();
    for (const patch of [
      { aperture_pct: -1 }, { aperture_pct: 101 },
      { aperture_pct: "72" }, { aperture_pct: true },
      { aperture_pct: NaN }, { aperture_pct: Infinity },
      { duration_ms: -1 }, { duration_ms: 4001 },
      { duration_ms: "1200" }, { duration_ms: null },
      { delay_ms: -1 }, { delay_ms: 2001 }, { delay_ms: false },
      { glow_px: -1 }, { glow_px: 65 }, { glow_px: "24" },
      { opacity: -0.1 }, { opacity: 1.1 }, { opacity: "0.6" },
    ]) {
      expect(validateBodyOpeningClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects non-boolean enabled and non-allowlist tint/shape/easing", () => {
    const base = currentBodyOpeningClaim();
    for (const bad of [1, 0, "true", null, undefined, []]) {
      expect(validateBodyOpeningClaim({ ...base, enabled: bad }).ok)
        .toBe(false);
    }
    for (const bad of ["#ffffff", "red", "#22D3EE", "", 0x22d3ee, null]) {
      expect(validateBodyOpeningClaim({ ...base, tint: bad }).ok).toBe(false);
    }
    for (const bad of ["neon", "IRIS", "", 1, null]) {
      expect(validateBodyOpeningClaim({ ...base, shape: bad }).ok).toBe(false);
    }
    for (const bad of ["linear", "ease", "", 1, null]) {
      expect(validateBodyOpeningClaim({ ...base, easing: bad }).ok)
        .toBe(false);
    }
  });

  it("rejects facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentBodyOpeningClaim();
    for (const patch of [
      { facade_ready: true }, { facade_ready: 1 },
      { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateBodyOpeningClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentBodyOpeningClaim() };
    const missing = { ...base };
    delete missing.aperture_pct;
    expect(validateBodyOpeningClaim(missing).ok).toBe(false);
    expect(validateBodyOpeningClaim({ ...base, presented: false }).ok)
      .toBe(false);
    expect(validateBodyOpeningClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateBodyOpeningClaim(homo).ok).toBe(false);
    expect(validateBodyOpeningClaim({ ...base, "aperture_pct​": 1 }).ok)
      .toBe(false);
    expect(validateBodyOpeningClaim({ ...base, "ａperture_pct": 1 }).ok)
      .toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [
      null, undefined, 42, "opening", true, [],
      [currentBodyOpeningClaim()],
    ]) {
      const v = validateBodyOpeningClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("css stacks clip-path, glow, transition; invalid/disabled empty", () => {
    const css = bodyOpeningCss(currentBodyOpeningClaim());
    expect(css).toContain("clip-path:circle(72% at 50% 50%)");
    expect(css).toContain("0 0 24px rgba(34,211,238,0.6000)");
    expect(css).toContain("0 0 60px rgba(34,211,238,0.2700)");
    expect(css).toContain(
      "transition:clip-path 1200ms cubic-bezier(0.22,1,0.36,1) 120ms");
    expect(bodyOpeningCss({ ...currentBodyOpeningClaim(), shape: "curtain" }))
      .toContain("clip-path:inset(0 14% 0 14%)");
    expect(bodyOpeningCss({ ...currentBodyOpeningClaim(), shape: "portal" }))
      .toContain("clip-path:ellipse(72%");
    expect(bodyOpeningCss({ ...currentBodyOpeningClaim(), enabled: false }))
      .toBe("");
    expect(bodyOpeningCss({ ...currentBodyOpeningClaim(), opacity: 0 }))
      .toBe("");
    expect(bodyOpeningCss({ ...currentBodyOpeningClaim(), aperture_pct: 0 }))
      .toBe("");
    expect(bodyOpeningCss({ ...currentBodyOpeningClaim(), aperture_pct: 101 }))
      .toBe("");
    expect(bodyOpeningCss(null)).toBe("");
  });

  it("plan strict: defaults, reducedMotion, bad opts rejected", () => {
    const plan = planCockpitBodyOpeningStrict();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
      expect(plan.css).toContain("clip-path:");
    }
    const still = planCockpitBodyOpeningStrict({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.css).toBe("");
    for (const bad of [
      { aperturePct: 101 }, { durationMs: 4001 }, { delayMs: -1 },
      { glowPx: 65 }, { opacity: "1" }, { tint: "#000000" },
      { shape: "neon" }, { easing: "linear" },
      { reducedMotion: "yes" }, { facade_ready: true },
      { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitBodyOpeningStrict(bad).ok).toBe(false);
    }
    expect(planCockpitBodyOpeningStrict(null as never).ok).toBe(false);
  });
});
