import { describe, expect, it } from "vitest";
import {
  brainGlowCss,
  currentBrainGlowClaim,
  planCockpitBrainGlow,
  validateBrainGlowClaim,
} from "../../src/lib/cockpit-brain-glow-core";

describe("cockpit-brain-glow-core 严格校验", () => {
  it("当前声明过校验且 CSS 出中心光晕+三圈", () => {
    const c = currentBrainGlowClaim();
    expect(validateBrainGlowClaim(c)).toEqual({
      ok: true, facade_ready: false, defects: [],
    });
    const css = brainGlowCss(c);
    expect(css).toContain("radial-gradient(circle 160px");
    expect(css.split("radial-gradient")).toHaveLength(5); // 中心+3圈
  });

  it("边界值过: 半径0/320 强度0/1 脉冲0/4 色相0/360 圈0/8", () => {
    const base = currentBrainGlowClaim();
    expect(validateBrainGlowClaim({
      ...base, radius_px: 0, intensity: 0, pulse_hz: 0, hue: 0, rings: 0,
    }).ok).toBe(true);
    expect(validateBrainGlowClaim({
      ...base, radius_px: 320, intensity: 1, pulse_hz: 4, hue: 360, rings: 8,
    }).ok).toBe(true);
  });

  it("越界/非整数/非有限全拒", () => {
    const base = currentBrainGlowClaim();
    for (const patch of [
      { radius_px: -1 }, { radius_px: 321 }, { intensity: 1.01 },
      { intensity: -0.1 }, { pulse_hz: 4.1 }, { hue: 361 }, { hue: -1 },
      { rings: 9 }, { rings: 2.5 }, { rings: -1 },
      { intensity: Number.NaN }, { radius_px: Number.POSITIVE_INFINITY },
    ]) {
      expect(validateBrainGlowClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("字符串数/boolean 冒充数拒, enabled/exposed 非 boolean 拒", () => {
    const base = currentBrainGlowClaim();
    for (const patch of [
      { intensity: "0.85" }, { rings: true }, { radius_px: "160" },
      { enabled: 1 }, { exposed: "yes" },
    ]) {
      expect(validateBrainGlowClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("大脑被遮住冒充发光拒; 关着或零强度不误杀", () => {
    const base = currentBrainGlowClaim();
    const occluded = validateBrainGlowClaim({ ...base, exposed: false });
    expect(occluded.ok).toBe(false);
    expect(occluded.defects).toContain("brain-occluded-glow-claimed");
    expect(validateBrainGlowClaim({
      ...base, exposed: false, enabled: false,
    }).ok).toBe(true);
    expect(validateBrainGlowClaim({
      ...base, exposed: false, intensity: 0,
    }).ok).toBe(true);
  });

  it("facade/accepted/price 冒充全拒", () => {
    const base = currentBrainGlowClaim();
    for (const patch of [
      { facade_ready: true }, { accepted: true }, { price: 0 },
      { price: "null" }, { facade_ready: "false" },
    ]) {
      expect(validateBrainGlowClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("缺失/多余/同形字/零宽/全角键全拒", () => {
    const base = currentBrainGlowClaim();
    const { rings: _drop, ...missing } = base;
    expect(validateBrainGlowClaim(missing).ok).toBe(false);
    expect(validateBrainGlowClaim({ ...base, extra: 1 }).ok).toBe(false);
    // 西里尔 т (U+0442) 伪装 intensity 的 t
    expect(validateBrainGlowClaim({
      ...base, ["inтensity"]: 0.5,
    }).ok).toBe(false);
    // 零宽伪装
    expect(validateBrainGlowClaim({
      ...base, ["inten​sity"]: 0.5,
    }).ok).toBe(false);
    // 全角伪装
    expect(validateBrainGlowClaim({
      ...base, ["ｉntensity"]: 0.5,
    }).ok).toBe(false);
  });

  it("非对象 fail-closed 不抛错, CSS 空串回退", () => {
    for (const bad of [null, undefined, 42, "glow", []]) {
      expect(validateBrainGlowClaim(bad).ok).toBe(false);
      expect(brainGlowCss(bad)).toBe("");
    }
    const base = currentBrainGlowClaim();
    expect(brainGlowCss({ ...base, enabled: false })).toBe("");
    expect(brainGlowCss({ ...base, intensity: 0 })).toBe("");
    expect(brainGlowCss({ ...base, radius_px: 0 })).toBe("");
    expect(brainGlowCss({ ...base, exposed: false })).toBe("");
  });

  it("plan 严格: opts 键集/类型/reducedMotion 关脉冲", () => {
    const p = planCockpitBrainGlow({ intensity: 0.5, reducedMotion: true });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.pulse_hz).toBe(0);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitBrainGlow({ intensity: 2 }).ok).toBe(false);
    expect(planCockpitBrainGlow(
      { reducedMotion: "yes" } as never,
    ).ok).toBe(false);
    expect(planCockpitBrainGlow({ bogus: 1 } as never).ok).toBe(false);
  });
});
