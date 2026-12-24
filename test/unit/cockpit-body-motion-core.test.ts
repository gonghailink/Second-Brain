import { describe, expect, it } from "vitest";
import {
  BODY_MOTION_EASINGS,
  BODY_MOTION_LIMITS,
  bodyMotionCss,
  currentBodyMotionClaim,
  planCockpitBodyMotionStrict,
  validateBodyMotionClaim,
} from "../../src/lib/cockpit-body-motion-core";

describe("cockpit body motion strict validation", () => {
  it("current claim passes, facade_ready strictly false", () => {
    const v = validateBodyMotionClaim(currentBodyMotionClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentBodyMotionClaim().accepted).toBe(false);
    expect(currentBodyMotionClaim().price).toBeNull();
  });

  it("boundary values pass", () => {
    const base = currentBodyMotionClaim();
    for (const patch of [
      { duration_ms: BODY_MOTION_LIMITS.duration_ms_min },
      { duration_ms: BODY_MOTION_LIMITS.duration_ms_max },
      { delay_ms: 0 }, { delay_ms: 1000 },
      { parallax_px: 0 }, { parallax_px: 40 },
      { tilt_deg: 0 }, { tilt_deg: 12 },
      { pulse_hz: 0 }, { pulse_hz: 2 },
      { enabled: false },
      ...BODY_MOTION_EASINGS.map((easing) => ({ easing })),
    ]) {
      expect(validateBodyMotionClaim({ ...base, ...patch }).ok).toBe(true);
    }
  });

  it("rejects out-of-range / non-integer / non-finite numbers", () => {
    const base = currentBodyMotionClaim();
    for (const patch of [
      { duration_ms: -1 }, { duration_ms: 2001 }, { duration_ms: 420.5 },
      { duration_ms: "420" }, { duration_ms: true },
      { duration_ms: NaN }, { duration_ms: Infinity },
      { delay_ms: -1 }, { delay_ms: 1001 }, { delay_ms: 1.5 },
      { parallax_px: -1 }, { parallax_px: 41 }, { parallax_px: "14" },
      { tilt_deg: -0.1 }, { tilt_deg: 12.1 }, { tilt_deg: null },
      { pulse_hz: -1 }, { pulse_hz: 2.1 }, { pulse_hz: false },
    ]) {
      expect(validateBodyMotionClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects non-boolean enabled and non-allowlist easing", () => {
    const base = currentBodyMotionClaim();
    for (const bad of [1, 0, "true", null, undefined, []]) {
      expect(validateBodyMotionClaim({ ...base, enabled: bad }).ok).toBe(false);
    }
    for (const bad of ["bounce", "EASE", "cubic-bezier(0,0,1,1)", "", 42, null]) {
      expect(validateBodyMotionClaim({ ...base, easing: bad }).ok).toBe(false);
    }
  });

  it("rejects facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentBodyMotionClaim();
    for (const patch of [
      { facade_ready: true }, { facade_ready: 1 }, { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateBodyMotionClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentBodyMotionClaim() };
    const missing = { ...base };
    delete missing.duration_ms;
    expect(validateBodyMotionClaim(missing).ok).toBe(false);
    expect(validateBodyMotionClaim({ ...base, presented: false }).ok).toBe(false);
    expect(validateBodyMotionClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateBodyMotionClaim(homo).ok).toBe(false);
    expect(validateBodyMotionClaim({ ...base, "duration_ms​": 420 }).ok).toBe(false);
    expect(validateBodyMotionClaim({ ...base, "ｄuration_ms": 420 }).ok).toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "motion", true, [], [currentBodyMotionClaim()]]) {
      const v = validateBodyMotionClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("css from valid claim; invalid/disabled/zero-duration still", () => {
    const css = bodyMotionCss(currentBodyMotionClaim());
    expect(css.transition).toContain("transform 420ms cubic-bezier(0.22,1,0.36,1) 0ms");
    expect(css.parallax_px).toBe(14);
    expect(css.tilt_deg).toBe(4);
    expect(css.pulse_period_ms).toBe(2000);
    const still = { transition: "none", parallax_px: 0, tilt_deg: 0, pulse_period_ms: 0 };
    expect(bodyMotionCss({ ...currentBodyMotionClaim(), enabled: false })).toEqual(still);
    expect(bodyMotionCss({ ...currentBodyMotionClaim(), duration_ms: 0 })).toEqual(still);
    expect(bodyMotionCss({ ...currentBodyMotionClaim(), duration_ms: 99999 })).toEqual(still);
    expect(bodyMotionCss(null)).toEqual(still);
    expect(bodyMotionCss({ ...currentBodyMotionClaim(), pulse_hz: 0 }).pulse_period_ms).toBe(0);
  });

  it("plan strict: defaults, reducedMotion, bad opts rejected", () => {
    const plan = planCockpitBodyMotionStrict();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
      expect(plan.css.transition).toContain("420ms");
    }
    const still = planCockpitBodyMotionStrict({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.css.transition).toBe("none");
    for (const bad of [
      { durationMs: -1 }, { durationMs: 420.5 }, { delayMs: 1001 },
      { parallaxPx: "14" }, { tiltDeg: 99 }, { pulseHz: 3 },
      { easing: "bounce" }, { reducedMotion: "yes" },
      { facade_ready: true }, { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitBodyMotionStrict(bad).ok).toBe(false);
    }
    expect(planCockpitBodyMotionStrict(null as never).ok).toBe(false);
  });
});
