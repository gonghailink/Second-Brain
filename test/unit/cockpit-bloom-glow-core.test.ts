import { describe, expect, it } from "vitest";
import {
  BLOOM_GLOW_LIMITS,
  BLOOM_GLOW_TINTS,
  bloomGlowStack,
  currentBloomGlowClaim,
  planCockpitBloomGlowStrict,
  validateBloomGlowClaim,
} from "../../src/lib/cockpit-bloom-glow-core";

describe("cockpit bloom glow strict validation", () => {
  it("current claim passes, facade_ready strictly false", () => {
    const v = validateBloomGlowClaim(currentBloomGlowClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentBloomGlowClaim().accepted).toBe(false);
    expect(currentBloomGlowClaim().price).toBeNull();
  });

  it("boundary values pass", () => {
    const base = currentBloomGlowClaim();
    for (const patch of [
      { layers: BLOOM_GLOW_LIMITS.layers_min },
      { layers: BLOOM_GLOW_LIMITS.layers_max },
      { radius_px: 0 }, { radius_px: 64 },
      { intensity: 0 }, { intensity: 1 },
      { opacity: 0 }, { opacity: 1 },
      { enabled: false },
      ...BLOOM_GLOW_TINTS.map((tint) => ({ tint })),
    ]) {
      expect(validateBloomGlowClaim({ ...base, ...patch }).ok).toBe(true);
    }
  });

  it("rejects out-of-range / non-integer / non-finite numbers", () => {
    const base = currentBloomGlowClaim();
    for (const patch of [
      { layers: 0 }, { layers: 6 }, { layers: 2.5 }, { layers: "3" },
      { layers: true }, { layers: NaN }, { layers: Infinity },
      { radius_px: -1 }, { radius_px: 65 }, { radius_px: "18" },
      { radius_px: NaN }, { radius_px: Infinity }, { radius_px: false },
      { intensity: -0.1 }, { intensity: 1.1 }, { intensity: "0.5" },
      { opacity: -1 }, { opacity: 2 }, { opacity: null },
    ]) {
      expect(validateBloomGlowClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects non-boolean enabled and non-allowlist tint", () => {
    const base = currentBloomGlowClaim();
    for (const bad of [1, 0, "true", null, undefined, []]) {
      expect(validateBloomGlowClaim({ ...base, enabled: bad }).ok).toBe(false);
    }
    for (const bad of ["#ffffff", "red", "#22D3EE", "", 0x22d3ee, null]) {
      expect(validateBloomGlowClaim({ ...base, tint: bad }).ok).toBe(false);
    }
  });

  it("rejects facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentBloomGlowClaim();
    for (const patch of [
      { facade_ready: true }, { facade_ready: 1 }, { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateBloomGlowClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentBloomGlowClaim() };
    const missing = { ...base };
    delete missing.layers;
    expect(validateBloomGlowClaim(missing).ok).toBe(false);
    expect(validateBloomGlowClaim({ ...base, presented: false }).ok).toBe(false);
    expect(validateBloomGlowClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateBloomGlowClaim(homo).ok).toBe(false);
    expect(validateBloomGlowClaim({ ...base, "layers​": 3 }).ok).toBe(false);
    expect(validateBloomGlowClaim({ ...base, "ｌayers": 3 }).ok).toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "glow", true, [], [currentBloomGlowClaim()]]) {
      const v = validateBloomGlowClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("stack layers double radius and decay alpha; invalid/disabled empty", () => {
    const stack = bloomGlowStack(currentBloomGlowClaim());
    const parts = stack.split("drop-shadow(").filter(Boolean);
    expect(parts).toHaveLength(3);
    expect(stack).toContain("0 0 18px");
    expect(stack).toContain("0 0 36px");
    expect(stack).toContain("0 0 72px");
    expect(stack).toContain("rgba(34,211,238,0.5200)");
    expect(bloomGlowStack({ ...currentBloomGlowClaim(), enabled: false })).toBe("");
    expect(bloomGlowStack({ ...currentBloomGlowClaim(), intensity: 0 })).toBe("");
    expect(bloomGlowStack({ ...currentBloomGlowClaim(), layers: 99 })).toBe("");
    expect(bloomGlowStack(null)).toBe("");
  });

  it("plan strict: defaults, reducedMotion, bad opts rejected", () => {
    const plan = planCockpitBloomGlowStrict();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
      expect(plan.stack).toContain("drop-shadow(");
    }
    const still = planCockpitBloomGlowStrict({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.stack).toBe("");
    for (const bad of [
      { layers: 0 }, { layers: 2.5 }, { radiusPx: 100 },
      { intensity: "1" }, { tint: "#000000" },
      { reducedMotion: "yes" }, { facade_ready: true },
      { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitBloomGlowStrict(bad).ok).toBe(false);
    }
    expect(planCockpitBloomGlowStrict(null as never).ok).toBe(false);
  });
});
