import { describe, expect, it } from "vitest";
import {
  CARD_MAGNETIC_EASINGS,
  cardMagneticCss,
  cardMagneticOffset,
  currentCardMagneticClaim,
  planCockpitCardMagnetic,
  validateCardMagneticClaim,
} from "../../src/lib/cockpit-card-magnetic-core";

const good = () => ({ ...currentCardMagneticClaim() });

describe("cockpit-card-magnetic-core", () => {
  it("当前声明过校验且 CSS 出回弹串", () => {
    expect(validateCardMagneticClaim(good()).ok).toBe(true);
    expect(cardMagneticCss(good()).transition).toContain("320ms");
  });

  it("边界值全过, 五 easing 逐一过", () => {
    for (const easing of CARD_MAGNETIC_EASINGS) {
      expect(validateCardMagneticClaim({ ...good(), easing }).ok).toBe(true);
    }
    expect(validateCardMagneticClaim({
      ...good(), radius_px: 480, pull_px: 24, strength: 1,
      scale: 1.08, return_ms: 1200,
    }).ok).toBe(true);
    expect(validateCardMagneticClaim({
      ...good(), enabled: false, radius_px: 0, pull_px: 0,
      strength: 0, scale: 1, return_ms: 0,
    }).ok).toBe(true);
  });

  it("越界/非整数/非有限一律拒", () => {
    for (const patch of [
      { radius_px: 481 }, { radius_px: -1 }, { pull_px: 25 },
      { strength: 1.01 }, { strength: -0.1 }, { scale: 0.99 },
      { scale: 1.09 }, { return_ms: 1201 }, { return_ms: 1.5 },
      { radius_px: Number.NaN }, { pull_px: Number.POSITIVE_INFINITY },
    ]) {
      expect(validateCardMagneticClaim({ ...good(), ...patch }).ok).toBe(false);
    }
  });

  it("字符串数/boolean 冒充数拒, enabled 严 boolean", () => {
    for (const patch of [
      { radius_px: "160" }, { strength: true }, { scale: "1.02" },
      { return_ms: false }, { enabled: 1 }, { enabled: "true" },
    ]) {
      expect(validateCardMagneticClaim({ ...good(), ...patch }).ok).toBe(false);
    }
  });

  it("easing 白名单大小写敏感", () => {
    expect(validateCardMagneticClaim({ ...good(), easing: "EASE" }).ok).toBe(false);
    expect(validateCardMagneticClaim({ ...good(), easing: "bounce" }).ok).toBe(false);
  });

  it("静止冒充磁吸拒, 关着/零强度不误杀", () => {
    expect(validateCardMagneticClaim({ ...good(), radius_px: 0 }).ok).toBe(false);
    expect(validateCardMagneticClaim({ ...good(), pull_px: 0 }).ok).toBe(false);
    expect(validateCardMagneticClaim({
      ...good(), enabled: false, radius_px: 0, pull_px: 0,
    }).ok).toBe(true);
    expect(validateCardMagneticClaim({
      ...good(), strength: 0, radius_px: 0, pull_px: 0,
    }).ok).toBe(true);
  });

  it("facade/accepted/price 冒充拒", () => {
    for (const patch of [
      { facade_ready: true }, { accepted: true }, { price: 0 },
      { price: "null" }, { facade_ready: 0 },
    ]) {
      expect(validateCardMagneticClaim({ ...good(), ...patch }).ok).toBe(false);
    }
  });

  it("缺失/多余/同形字/零宽/全角键拒", () => {
    const { strength: _s, ...missing } = good();
    expect(validateCardMagneticClaim(missing).ok).toBe(false);
    expect(validateCardMagneticClaim({ ...good(), extra: 1 }).ok).toBe(false);
    // 西里尔 т (U+0442) / ԁ (U+0501) 伪装键
    expect(validateCardMagneticClaim({ ...good(), "sтrength": 0.3 }).ok).toBe(false);
    expect(validateCardMagneticClaim({ ...good(), "enableԁ": true }).ok).toBe(false);
    expect(validateCardMagneticClaim({ ...good(), "strength​": 0.3 }).ok).toBe(false);
    expect(validateCardMagneticClaim({ ...good(), "ｓtrength": 0.3 }).ok).toBe(false);
  });

  it("非对象 fail-closed 不抛错, CSS 静止回退", () => {
    for (const bad of [null, 42, "x", [], undefined]) {
      expect(validateCardMagneticClaim(bad).ok).toBe(false);
      expect(cardMagneticCss(bad).transition).toBe("none");
    }
    expect(cardMagneticCss({ ...good(), enabled: false }).transition).toBe("none");
    expect(cardMagneticCss({ ...good(), strength: 0 }).transition).toBe("none");
  });

  it("磁吸位移: 半径内衰减拉向指针且封顶, 半径外零位移", () => {
    const near = cardMagneticOffset(good(), 80, 0);
    expect(near.x).toBeGreaterThan(0);
    expect(near.x).toBeLessThanOrEqual(8);
    expect(near.y).toBe(0);
    expect(near.scale).toBeGreaterThan(1);
    // 更近拉力更强 (衰减更小)
    expect(cardMagneticOffset(good(), 40, 0).x).toBeGreaterThan(near.x - 8);
    expect(cardMagneticOffset(good(), 160, 0)).toEqual({ x: 0, y: 0, scale: 1 });
    expect(cardMagneticOffset(good(), 999, 0)).toEqual({ x: 0, y: 0, scale: 1 });
    expect(cardMagneticOffset(good(), 0, 0)).toEqual({ x: 0, y: 0, scale: 1 });
    expect(cardMagneticOffset({ ...good(), enabled: false }, 40, 0).x).toBe(0);
    expect(cardMagneticOffset(good(), Number.NaN, 0).x).toBe(0);
  });

  it("plan 严格与 reducedMotion 关磁吸", () => {
    const p = planCockpitCardMagnetic({ radiusPx: 200, pullPx: 10 });
    expect(p.ok).toBe(true);
    const rm = planCockpitCardMagnetic({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.claim.enabled).toBe(false);
    expect(planCockpitCardMagnetic({ radiusPx: 9999 }).ok).toBe(false);
    expect(planCockpitCardMagnetic({ easing: "bounce" }).ok).toBe(false);
    // @ts-expect-error 多余键运行时拒
    expect(planCockpitCardMagnetic({ bogus: 1 }).ok).toBe(false);
    // @ts-expect-error 同形字键运行时拒
    expect(planCockpitCardMagnetic({ "radiusPx​": 200 }).ok).toBe(false);
  });
});
