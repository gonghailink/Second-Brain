import { describe, expect, it } from "vitest";
import {
  BODY_BACKDROP_LIMITS,
  BODY_BACKDROP_TINTS,
  bodyBackdropStack,
  currentBodyBackdropClaim,
  planCockpitBodyBackdropStrict,
  validateBodyBackdropClaim,
} from "../../src/lib/cockpit-body-backdrop-core";

describe("cockpit body backdrop strict validation", () => {
  it("current claim passes, facade_ready strictly false", () => {
    const v = validateBodyBackdropClaim(currentBodyBackdropClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentBodyBackdropClaim().accepted).toBe(false);
    expect(currentBodyBackdropClaim().price).toBeNull();
  });

  it("boundary values pass", () => {
    const base = currentBodyBackdropClaim();
    for (const patch of [
      { layers: BODY_BACKDROP_LIMITS.layers_min },
      { layers: BODY_BACKDROP_LIMITS.layers_max },
      { blur_px: 0 }, { blur_px: 48 },
      { opacity: 0 }, { opacity: 1 },
      { saturation: 0 }, { saturation: 2 },
      { enabled: false },
      ...BODY_BACKDROP_TINTS.map((tint) => ({ tint })),
    ]) {
      expect(validateBodyBackdropClaim({ ...base, ...patch }).ok).toBe(true);
    }
  });

  it("rejects out-of-range / non-integer / non-finite numbers", () => {
    const base = currentBodyBackdropClaim();
    for (const patch of [
      { layers: 0 }, { layers: 7 }, { layers: 2.5 }, { layers: "4" },
      { layers: true }, { layers: NaN }, { layers: Infinity },
      { blur_px: -1 }, { blur_px: 49 }, { blur_px: "24" },
      { blur_px: NaN }, { blur_px: Infinity }, { blur_px: false },
      { opacity: -0.1 }, { opacity: 1.1 }, { opacity: "0.9" },
      { saturation: -1 }, { saturation: 2.1 }, { saturation: null },
    ]) {
      expect(validateBodyBackdropClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects non-boolean enabled and non-allowlist tint", () => {
    const base = currentBodyBackdropClaim();
    for (const bad of [1, 0, "true", null, undefined, []]) {
      expect(validateBodyBackdropClaim({ ...base, enabled: bad }).ok).toBe(false);
    }
    for (const bad of ["#ffffff", "navy", "#0B1E3A", "", 0x0b1e3a, null]) {
      expect(validateBodyBackdropClaim({ ...base, tint: bad }).ok).toBe(false);
    }
  });

  it("rejects facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentBodyBackdropClaim();
    for (const patch of [
      { facade_ready: true }, { facade_ready: 1 }, { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateBodyBackdropClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentBodyBackdropClaim() };
    const missing = { ...base };
    delete missing.layers;
    expect(validateBodyBackdropClaim(missing).ok).toBe(false);
    expect(validateBodyBackdropClaim({ ...base, presented: false }).ok).toBe(false);
    expect(validateBodyBackdropClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateBodyBackdropClaim(homo).ok).toBe(false);
    expect(validateBodyBackdropClaim({ ...base, "layers​": 4 }).ok).toBe(false);
    expect(validateBodyBackdropClaim({ ...base, "ｌayers": 4 }).ok).toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "backdrop", true, [], [currentBodyBackdropClaim()]]) {
      const v = validateBodyBackdropClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("stack layers rotate position and decay alpha; invalid/disabled empty", () => {
    const stack = bodyBackdropStack(currentBodyBackdropClaim());
    const parts = stack.split("radial-gradient(").filter(Boolean);
    expect(parts).toHaveLength(4);
    expect(stack).toContain("circle at 20% 30%");
    expect(stack).toContain("rgba(11,30,58,0.9000)");
    expect(stack).toContain("rgba(11,30,58,0.6300)");
    expect(bodyBackdropStack({ ...currentBodyBackdropClaim(), enabled: false })).toBe("");
    expect(bodyBackdropStack({ ...currentBodyBackdropClaim(), opacity: 0 })).toBe("");
    expect(bodyBackdropStack({ ...currentBodyBackdropClaim(), layers: 99 })).toBe("");
    expect(bodyBackdropStack(null)).toBe("");
  });

  it("plan strict: defaults, reducedMotion, bad opts rejected", () => {
    const plan = planCockpitBodyBackdropStrict();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
      expect(plan.stack).toContain("radial-gradient(");
    }
    const still = planCockpitBodyBackdropStrict({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.stack).toBe("");
    for (const bad of [
      { layers: 0 }, { layers: 2.5 }, { blurPx: 100 },
      { saturation: "1" }, { tint: "#000000" },
      { reducedMotion: "yes" }, { facade_ready: true },
      { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitBodyBackdropStrict(bad).ok).toBe(false);
    }
    expect(planCockpitBodyBackdropStrict(null as never).ok).toBe(false);
  });
});
