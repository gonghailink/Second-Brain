import { describe, expect, it } from "vitest";
import {
  BODY_STARDUST_LIMITS,
  BODY_STARDUST_TINTS,
  bodyStardustField,
  currentBodyStardustClaim,
  planCockpitBodyStardustStrict,
  validateBodyStardustClaim,
} from "../../src/lib/cockpit-body-stardust-core";

describe("cockpit body stardust strict validation", () => {
  it("current claim passes, facade_ready strictly false", () => {
    const v = validateBodyStardustClaim(currentBodyStardustClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentBodyStardustClaim().accepted).toBe(false);
    expect(currentBodyStardustClaim().price).toBeNull();
  });

  it("boundary values pass", () => {
    const base = currentBodyStardustClaim();
    for (const patch of [
      { count: BODY_STARDUST_LIMITS.count_min },
      { count: BODY_STARDUST_LIMITS.count_max },
      { size_px: 0.5 }, { size_px: 4 },
      { twinkle_ms: 800 }, { twinkle_ms: 6000 },
      { opacity: 0 }, { opacity: 1 },
      { enabled: false },
      ...BODY_STARDUST_TINTS.map((tint) => ({ tint })),
    ]) {
      expect(validateBodyStardustClaim({ ...base, ...patch }).ok).toBe(true);
    }
  });

  it("rejects out-of-range / non-integer / non-finite numbers", () => {
    const base = currentBodyStardustClaim();
    for (const patch of [
      { count: -1 }, { count: 601 }, { count: 2.5 }, { count: "180" },
      { count: true }, { count: NaN }, { count: Infinity },
      { twinkle_ms: 799 }, { twinkle_ms: 6001 }, { twinkle_ms: 3200.5 },
      { twinkle_ms: "3200" }, { twinkle_ms: null },
      { size_px: 0.4 }, { size_px: 4.1 }, { size_px: "1.6" },
      { size_px: NaN }, { size_px: false },
      { opacity: -0.1 }, { opacity: 1.1 }, { opacity: "0.85" },
      { opacity: Infinity },
    ]) {
      expect(validateBodyStardustClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects non-boolean enabled and non-allowlist tint", () => {
    const base = currentBodyStardustClaim();
    for (const bad of [1, 0, "true", null, undefined, []]) {
      expect(validateBodyStardustClaim({ ...base, enabled: bad }).ok).toBe(false);
    }
    for (const bad of ["#ffffff", "cyan", "#A5F3FC", "", 0xa5f3fc, null]) {
      expect(validateBodyStardustClaim({ ...base, tint: bad }).ok).toBe(false);
    }
  });

  it("rejects facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentBodyStardustClaim();
    for (const patch of [
      { facade_ready: true }, { facade_ready: 1 }, { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateBodyStardustClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentBodyStardustClaim() };
    const missing = { ...base };
    delete missing.count;
    expect(validateBodyStardustClaim(missing).ok).toBe(false);
    expect(validateBodyStardustClaim({ ...base, presented: false }).ok).toBe(false);
    expect(validateBodyStardustClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateBodyStardustClaim(homo).ok).toBe(false);
    expect(validateBodyStardustClaim({ ...base, "count​": 180 }).ok).toBe(false);
    expect(validateBodyStardustClaim({ ...base, "ｃount": 180 }).ok).toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "stardust", true, [], [currentBodyStardustClaim()]]) {
      const v = validateBodyStardustClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("field is deterministic, bounded, tint-allowlisted; invalid/disabled empty", () => {
    const claim = { ...currentBodyStardustClaim(), count: 10 };
    const a = bodyStardustField(claim);
    const b = bodyStardustField(claim);
    expect(a).toEqual(b);
    expect(a).toHaveLength(10);
    for (const p of a) {
      expect(p.x_pct).toBeGreaterThanOrEqual(0);
      expect(p.x_pct).toBeLessThan(100);
      expect(p.y_pct).toBeGreaterThanOrEqual(0);
      expect(p.y_pct).toBeLessThan(100);
      expect(p.size_px).toBeGreaterThanOrEqual(claim.size_px * 0.5);
      expect(p.size_px).toBeLessThan(claim.size_px * 1.5);
      expect(p.phase).toBeGreaterThanOrEqual(0);
      expect(p.phase).toBeLessThan(1);
      expect(BODY_STARDUST_TINTS).toContain(p.tint);
    }
    expect(bodyStardustField(claim, "other-seed")).not.toEqual(a);
    expect(bodyStardustField({ ...claim, enabled: false })).toEqual([]);
    expect(bodyStardustField({ ...claim, count: 0 })).toEqual([]);
    expect(bodyStardustField({ ...claim, opacity: 0 })).toEqual([]);
    expect(bodyStardustField({ ...claim, count: 9999 })).toEqual([]);
    expect(bodyStardustField(null)).toEqual([]);
    expect(bodyStardustField(claim, "")).toEqual([]);
    expect(bodyStardustField(claim, 42 as never)).toEqual([]);
  });

  it("plan strict: defaults, reducedMotion, bad opts rejected", () => {
    const plan = planCockpitBodyStardustStrict();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
      expect(plan.particles).toHaveLength(currentBodyStardustClaim().count);
    }
    const still = planCockpitBodyStardustStrict({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.particles).toEqual([]);
    for (const bad of [
      { count: -1 }, { count: 2.5 }, { sizePx: 10 },
      { twinkleMs: 100 }, { opacity: "1" }, { tint: "#000000" },
      { reducedMotion: "yes" }, { facade_ready: true },
      { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitBodyStardustStrict(bad).ok).toBe(false);
    }
    expect(planCockpitBodyStardustStrict(null as never).ok).toBe(false);
  });
});
