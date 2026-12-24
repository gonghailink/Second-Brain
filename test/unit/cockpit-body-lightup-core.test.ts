import { describe, expect, it } from "vitest";
import {
  BODY_LIGHTUP_HUES,
  BODY_LIGHTUP_LIMITS,
  bodyLightupField,
  currentBodyLightupClaim,
  planCockpitBodyLightupStrict,
  validateBodyLightupClaim,
} from "../../src/lib/cockpit-body-lightup-core";

describe("cockpit body lightup strict validation", () => {
  it("current claim passes, facade_ready strictly false", () => {
    const v = validateBodyLightupClaim(currentBodyLightupClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentBodyLightupClaim().accepted).toBe(false);
    expect(currentBodyLightupClaim().price).toBeNull();
  });

  it("boundary values pass", () => {
    const base = currentBodyLightupClaim();
    for (const patch of [
      { stars: BODY_LIGHTUP_LIMITS.stars_min },
      { stars: BODY_LIGHTUP_LIMITS.stars_max },
      { glow_radius_px: 0 }, { glow_radius_px: 64 },
      { intensity: 0 }, { intensity: 1 },
      { twinkle_hz: 0 }, { twinkle_hz: 4 },
      { enabled: false },
      ...BODY_LIGHTUP_HUES.map((hue) => ({ hue })),
    ]) {
      expect(validateBodyLightupClaim({ ...base, ...patch }).ok).toBe(true);
    }
  });

  it("rejects out-of-range / non-integer / non-finite numbers", () => {
    const base = currentBodyLightupClaim();
    for (const patch of [
      { stars: -1 }, { stars: 241 }, { stars: 12.5 }, { stars: "120" },
      { stars: true }, { stars: NaN }, { stars: Infinity },
      { glow_radius_px: -1 }, { glow_radius_px: 65 },
      { glow_radius_px: "18" }, { glow_radius_px: NaN },
      { glow_radius_px: Infinity }, { glow_radius_px: false },
      { intensity: -0.1 }, { intensity: 1.1 }, { intensity: "0.85" },
      { twinkle_hz: -1 }, { twinkle_hz: 4.1 }, { twinkle_hz: null },
    ]) {
      expect(validateBodyLightupClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects non-boolean enabled and non-allowlist hue", () => {
    const base = currentBodyLightupClaim();
    for (const bad of [1, 0, "true", null, undefined, []]) {
      expect(validateBodyLightupClaim({ ...base, enabled: bad }).ok).toBe(false);
    }
    for (const bad of ["#ffffff", "sky", "#7DD3FC", "", 0x7dd3fc, null]) {
      expect(validateBodyLightupClaim({ ...base, hue: bad }).ok).toBe(false);
    }
  });

  it("rejects facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentBodyLightupClaim();
    for (const patch of [
      { facade_ready: true }, { facade_ready: 1 }, { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateBodyLightupClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentBodyLightupClaim() };
    const missing = { ...base };
    delete missing.stars;
    expect(validateBodyLightupClaim(missing).ok).toBe(false);
    expect(validateBodyLightupClaim({ ...base, presented: false }).ok).toBe(false);
    expect(validateBodyLightupClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateBodyLightupClaim(homo).ok).toBe(false);
    expect(validateBodyLightupClaim({ ...base, "stars​": 120 }).ok).toBe(false);
    expect(validateBodyLightupClaim({ ...base, "ｓtars": 120 }).ok).toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "lightup", true, [], [currentBodyLightupClaim()]]) {
      const v = validateBodyLightupClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("field is deterministic, one glow per star, alpha decays", () => {
    const claim = currentBodyLightupClaim();
    const field = bodyLightupField(claim);
    expect(field).toBe(bodyLightupField(claim));
    const parts = field.split(", ");
    expect(parts).toHaveLength(claim.stars);
    expect(parts[0]).toContain("18px 0 rgba(125,211,252,0.8500)");
    const lastAlpha = Number(/rgba\([^,]+,[^,]+,[^,]+,([\d.]+)\)/.exec(parts[parts.length - 1])?.[1]);
    expect(lastAlpha).toBeLessThan(0.85);
    expect(lastAlpha).toBeGreaterThan(0.4);
    expect(bodyLightupField({ ...claim, enabled: false })).toBe("");
    expect(bodyLightupField({ ...claim, stars: 0 })).toBe("");
    expect(bodyLightupField({ ...claim, intensity: 0 })).toBe("");
    expect(bodyLightupField({ ...claim, stars: 999 })).toBe("");
    expect(bodyLightupField(null)).toBe("");
  });

  it("plan strict: defaults, reducedMotion stops twinkle, bad opts rejected", () => {
    const plan = planCockpitBodyLightupStrict();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
      expect(plan.field.split(", ")).toHaveLength(120);
    }
    const still = planCockpitBodyLightupStrict({ reducedMotion: true, twinkleHz: 2 });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.claim.twinkle_hz).toBe(0);
      expect(still.field).not.toBe("");
    }
    for (const bad of [
      { stars: -1 }, { stars: 12.5 }, { glowRadiusPx: 100 },
      { intensity: "1" }, { hue: "#000000" },
      { reducedMotion: "yes" }, { facade_ready: true },
      { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitBodyLightupStrict(bad).ok).toBe(false);
    }
    expect(planCockpitBodyLightupStrict(null as never).ok).toBe(false);
  });
});
