import { describe, expect, it } from "vitest";
import {
  BODY_FRAME_LIMITS,
  BODY_FRAME_STYLES,
  BODY_FRAME_TINTS,
  bodyFrameCss,
  currentBodyFrameClaim,
  planCockpitBodyFrameStrict,
  validateBodyFrameClaim,
} from "../../src/lib/cockpit-body-frame-core";

describe("cockpit body frame strict validation", () => {
  it("current claim passes, facade_ready strictly false", () => {
    const v = validateBodyFrameClaim(currentBodyFrameClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentBodyFrameClaim().accepted).toBe(false);
    expect(currentBodyFrameClaim().price).toBeNull();
  });

  it("boundary values pass", () => {
    const base = currentBodyFrameClaim();
    for (const patch of [
      { border_px: BODY_FRAME_LIMITS.border_px_min },
      { border_px: BODY_FRAME_LIMITS.border_px_max },
      { corner_radius_px: 0 }, { corner_radius_px: 64 },
      { inset_px: 0 }, { inset_px: 48 },
      { opacity: 0 }, { opacity: 1 },
      { enabled: false },
      ...BODY_FRAME_TINTS.map((tint) => ({ tint })),
      ...BODY_FRAME_STYLES.map((style) => ({ style })),
    ]) {
      expect(validateBodyFrameClaim({ ...base, ...patch }).ok).toBe(true);
    }
  });

  it("rejects out-of-range / non-finite numbers", () => {
    const base = currentBodyFrameClaim();
    for (const patch of [
      { border_px: -0.5 }, { border_px: 9 }, { border_px: "1.5" },
      { border_px: true }, { border_px: NaN }, { border_px: Infinity },
      { corner_radius_px: -1 }, { corner_radius_px: 65 },
      { corner_radius_px: "24" }, { corner_radius_px: null },
      { inset_px: -1 }, { inset_px: 49 }, { inset_px: false },
      { opacity: -0.1 }, { opacity: 1.1 }, { opacity: "0.5" },
    ]) {
      expect(validateBodyFrameClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects non-boolean enabled and non-allowlist tint/style", () => {
    const base = currentBodyFrameClaim();
    for (const bad of [1, 0, "true", null, undefined, []]) {
      expect(validateBodyFrameClaim({ ...base, enabled: bad }).ok).toBe(false);
    }
    for (const bad of ["#ffffff", "red", "#22D3EE", "", 0x22d3ee, null]) {
      expect(validateBodyFrameClaim({ ...base, tint: bad }).ok).toBe(false);
    }
    for (const bad of ["neon", "SOLID", "", 1, null]) {
      expect(validateBodyFrameClaim({ ...base, style: bad }).ok).toBe(false);
    }
  });

  it("rejects facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentBodyFrameClaim();
    for (const patch of [
      { facade_ready: true }, { facade_ready: 1 }, { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateBodyFrameClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentBodyFrameClaim() };
    const missing = { ...base };
    delete missing.border_px;
    expect(validateBodyFrameClaim(missing).ok).toBe(false);
    expect(validateBodyFrameClaim({ ...base, presented: false }).ok).toBe(false);
    expect(validateBodyFrameClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateBodyFrameClaim(homo).ok).toBe(false);
    expect(validateBodyFrameClaim({ ...base, "border_px​": 1 }).ok).toBe(false);
    expect(validateBodyFrameClaim({ ...base, "ｂorder_px": 1 }).ok).toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "frame", true, [], [currentBodyFrameClaim()]]) {
      const v = validateBodyFrameClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("css stacks border, radius, inset shadows; invalid/disabled empty", () => {
    const css = bodyFrameCss(currentBodyFrameClaim());
    expect(css).toContain("border:1.5px solid rgba(34,211,238,0.5500)");
    expect(css).toContain("border-radius:24px");
    expect(css).toContain("inset 0 0 16px rgba(34,211,238,0.5500)");
    expect(css).toContain("inset 0 0 40px rgba(34,211,238,0.2475)");
    expect(bodyFrameCss({ ...currentBodyFrameClaim(), style: "circuit" }))
      .toContain("dashed");
    expect(bodyFrameCss({ ...currentBodyFrameClaim(), enabled: false })).toBe("");
    expect(bodyFrameCss({ ...currentBodyFrameClaim(), opacity: 0 })).toBe("");
    expect(bodyFrameCss({ ...currentBodyFrameClaim(), border_px: 99 })).toBe("");
    expect(bodyFrameCss(null)).toBe("");
  });

  it("plan strict: defaults, reducedMotion, bad opts rejected", () => {
    const plan = planCockpitBodyFrameStrict();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
      expect(plan.css).toContain("border:");
    }
    const still = planCockpitBodyFrameStrict({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.css).toBe("");
    for (const bad of [
      { borderPx: 9 }, { cornerRadiusPx: 100 }, { insetPx: -1 },
      { opacity: "1" }, { tint: "#000000" }, { style: "neon" },
      { reducedMotion: "yes" }, { facade_ready: true },
      { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitBodyFrameStrict(bad).ok).toBe(false);
    }
    expect(planCockpitBodyFrameStrict(null as never).ok).toBe(false);
  });
});
