import { describe, expect, it } from "vitest";
import {
  COLOR_FLOW_DIRECTIONS,
  COLOR_FLOW_LIMITS,
  colorFlowGradient,
  currentColorFlowClaim,
  planCockpitColorFlow,
  validateColorFlowClaim,
} from "../../src/lib/cockpit-color-flow-core";

describe("cockpit color flow strict validation", () => {
  it("current claim passes, facade_ready strictly false", () => {
    const v = validateColorFlowClaim(currentColorFlowClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentColorFlowClaim().accepted).toBe(false);
    expect(currentColorFlowClaim().price).toBeNull();
  });

  it("boundary values pass", () => {
    const base = currentColorFlowClaim();
    for (const patch of [
      { hue_start: COLOR_FLOW_LIMITS.hue_start_min },
      { hue_start: COLOR_FLOW_LIMITS.hue_start_max },
      { hue_span: 0 }, { hue_span: 180 },
      { period_ms: 1000 }, { period_ms: 30000 },
      { stops: 2 }, { stops: 8 },
      { opacity: 0 }, { opacity: 1 },
      { saturation: 0 }, { saturation: 100 },
      { lightness: 0 }, { lightness: 100 },
      { enabled: false },
      ...COLOR_FLOW_DIRECTIONS.map((direction) => ({ direction })),
    ]) {
      expect(validateColorFlowClaim({ ...base, ...patch }).ok).toBe(true);
    }
  });

  it("rejects out-of-range / non-finite / non-integer numbers", () => {
    const base = currentColorFlowClaim();
    for (const patch of [
      { hue_start: -1 }, { hue_start: 361 }, { hue_start: "230" },
      { hue_start: true }, { hue_start: NaN }, { hue_start: Infinity },
      { hue_span: -1 }, { hue_span: 181 },
      { period_ms: 999 }, { period_ms: 30001 }, { period_ms: 12000.5 },
      { period_ms: "12000" }, { period_ms: null },
      { stops: 1 }, { stops: 9 }, { stops: 2.5 }, { stops: false },
      { opacity: -0.01 }, { opacity: 1.01 },
      { saturation: -1 }, { saturation: 101 },
      { lightness: -1 }, { lightness: 101 },
    ]) {
      expect(validateColorFlowClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects non-boolean enabled and non-allowlist direction", () => {
    const base = currentColorFlowClaim();
    for (const bad of [1, 0, "true", null, undefined, []]) {
      expect(validateColorFlowClaim({ ...base, enabled: bad }).ok).toBe(false);
    }
    for (const bad of ["CW", "diagonal", "", 1, null]) {
      expect(validateColorFlowClaim({ ...base, direction: bad }).ok)
        .toBe(false);
    }
  });

  it("rejects facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentColorFlowClaim();
    for (const patch of [
      { facade_ready: true }, { facade_ready: 1 }, { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateColorFlowClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentColorFlowClaim() };
    const missing = { ...base };
    delete missing.opacity;
    expect(validateColorFlowClaim(missing).ok).toBe(false);
    expect(validateColorFlowClaim({ ...base, presented: false }).ok)
      .toBe(false);
    expect(validateColorFlowClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateColorFlowClaim(homo).ok).toBe(false);
    expect(validateColorFlowClaim({ ...base, "opacity​": 0.5 }).ok)
      .toBe(false);
    expect(validateColorFlowClaim({ ...base, "ｏpacity": 0.5 }).ok)
      .toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "flow", true, [],
      [currentColorFlowClaim()]]) {
      const v = validateColorFlowClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("gradient: conic/linear shapes, hue wrap, off/invalid empty", () => {
    const base = currentColorFlowClaim();
    const g = colorFlowGradient(base);
    expect(g.startsWith("conic-gradient(from 0deg, hsla(230,")).toBe(true);
    expect(g).toContain("hsla(320,");
    expect(g.match(/hsla\(/g)).toHaveLength(base.stops);
    expect(colorFlowGradient({ ...base, direction: "linear-x" }))
      .toContain("linear-gradient(90deg,");
    expect(colorFlowGradient({ ...base, direction: "linear-y" }))
      .toContain("linear-gradient(180deg,");
    // ccw from 230 span 90 wraps below zero -> 140 at the far stop
    expect(colorFlowGradient({ ...base, direction: "ccw" }))
      .toContain("hsla(140,");
    // hue wrap past 360 normalizes
    expect(colorFlowGradient({ ...base, hue_start: 350, hue_span: 90 }))
      .toContain("hsla(80,");
    expect(colorFlowGradient({ ...base, enabled: false })).toBe("");
    expect(colorFlowGradient({ ...base, opacity: 0 })).toBe("");
    expect(colorFlowGradient({ ...base, stops: 99 })).toBe("");
    expect(colorFlowGradient(null)).toBe("");
  });

  it("plan strict: defaults, reducedMotion stops flow, bad opts rejected", () => {
    const plan = planCockpitColorFlow();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.gradient).toContain("conic-gradient");
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
    }
    const still = planCockpitColorFlow({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) {
      expect(still.claim.enabled).toBe(false);
      expect(still.gradient).toBe("");
    }
    for (const bad of [
      { hueStart: 361 }, { hueSpan: 181 }, { periodMs: 500 },
      { stops: 1 }, { opacity: 2 }, { saturation: 101 },
      { direction: "spiral" }, { enabled: "yes" },
      { reducedMotion: "yes" }, { facade_ready: true },
      { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitColorFlow(bad).ok).toBe(false);
    }
    expect(planCockpitColorFlow(null as never).ok).toBe(false);
  });
});
