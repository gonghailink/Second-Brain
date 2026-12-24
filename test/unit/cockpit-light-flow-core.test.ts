import { describe, expect, it } from "vitest";
import {
  currentLightFlowClaim,
  lightFlowCss,
  planCockpitLightFlow,
  validateLightFlowClaim,
} from "../../src/lib/cockpit-light-flow-core";

const good = () => ({ ...currentLightFlowClaim() });

describe("cockpit-light-flow-core 严格校验", () => {
  it("当前声明合法, CSS 出光束层", () => {
    expect(validateLightFlowClaim(good()).ok).toBe(true);
    const css = lightFlowCss(good());
    expect(css).toContain("linear-gradient(45deg");
    expect(css).toContain("blur(12px)");
    expect(css).toContain("--light-flow-path:frame");
  });

  it("边界值合法", () => {
    expect(validateLightFlowClaim({
      ...good(), streaks: 1, speed_px_s: 600, width_px: 24,
      blur_px: 48, trail_pct: 100, angle_deg: 360, opacity: 1,
    }).ok).toBe(true);
    expect(validateLightFlowClaim({
      ...good(), enabled: false, speed_px_s: 0, opacity: 0,
      streaks: 12, width_px: 1, blur_px: 0, trail_pct: 0, angle_deg: 0,
    }).ok).toBe(true);
  });

  it("越界/非整数/非有限拒", () => {
    for (const bad of [
      { streaks: 0 }, { streaks: 13 }, { streaks: 2.5 },
      { speed_px_s: -1 }, { speed_px_s: 601 },
      { width_px: 0 }, { width_px: 25 },
      { blur_px: -1 }, { blur_px: 49 },
      { trail_pct: 101 }, { angle_deg: 361 }, { angle_deg: -5 },
      { opacity: 1.1 }, { opacity: Number.NaN },
      { speed_px_s: Number.POSITIVE_INFINITY },
    ]) {
      expect(validateLightFlowClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });

  it("字符串数/boolean 冒充数拒, enabled 严 boolean", () => {
    expect(validateLightFlowClaim({ ...good(), streaks: "3" }).ok).toBe(false);
    expect(validateLightFlowClaim({ ...good(), opacity: true }).ok).toBe(false);
    expect(validateLightFlowClaim({ ...good(), enabled: 1 }).ok).toBe(false);
    expect(validateLightFlowClaim({ ...good(), enabled: "true" }).ok).toBe(false);
  });

  it("tint/path 白名单大小写敏感", () => {
    for (const tint of ["deep-blue", "violet", "aurora", "crimson", "mono"]) {
      expect(validateLightFlowClaim({ ...good(), tint }).ok).toBe(true);
    }
    expect(validateLightFlowClaim({ ...good(), tint: "Deep-Blue" }).ok).toBe(false);
    expect(validateLightFlowClaim({ ...good(), tint: "gold" }).ok).toBe(false);
    for (const path of ["frame", "diagonal", "horizontal", "vertical"]) {
      expect(validateLightFlowClaim({ ...good(), path }).ok).toBe(true);
    }
    expect(validateLightFlowClaim({ ...good(), path: "spiral" }).ok).toBe(false);
  });

  it("静止冒充流动拒, 关着零速不误杀", () => {
    const v = validateLightFlowClaim({ ...good(), speed_px_s: 0 });
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("static-claimed-flowing");
    expect(validateLightFlowClaim({
      ...good(), enabled: false, speed_px_s: 0,
    }).ok).toBe(true);
    expect(validateLightFlowClaim({
      ...good(), opacity: 0, speed_px_s: 0,
    }).ok).toBe(true);
  });

  it("facade/accepted/price 冒充拒", () => {
    expect(validateLightFlowClaim({ ...good(), facade_ready: true }).ok).toBe(false);
    expect(validateLightFlowClaim({ ...good(), accepted: true }).ok).toBe(false);
    expect(validateLightFlowClaim({ ...good(), price: 9 }).ok).toBe(false);
    expect(validateLightFlowClaim({ ...good(), price: 0 }).ok).toBe(false);
    expect(validateLightFlowClaim({ ...good(), price: "null" }).ok).toBe(false);
  });

  it("缺失/多余/同形字/零宽/全角键拒", () => {
    const missing = good() as Record<string, unknown>;
    delete missing.tint;
    expect(validateLightFlowClaim(missing).ok).toBe(false);
    expect(validateLightFlowClaim({ ...good(), purchasable: true }).ok).toBe(false);
    // 西里尔 т (U+0442) / ԁ (U+0501) 伪装键
    expect(validateLightFlowClaim({ ...good(), "тint": "mono" }).ok).toBe(false);
    expect(validateLightFlowClaim({ ...good(), "enableԁ": true }).ok).toBe(false);
    expect(validateLightFlowClaim({ ...good(), "​tint": "mono" }).ok).toBe(false);
    expect(validateLightFlowClaim({ ...good(), "ｔint": "mono" }).ok).toBe(false);
  });

  it("非对象 fail-closed, 禁用/零不透明 CSS 空串", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      expect(validateLightFlowClaim(bad).ok).toBe(false);
      expect(lightFlowCss(bad)).toBe("");
    }
    expect(lightFlowCss({ ...good(), enabled: false })).toBe("");
    expect(lightFlowCss({ ...good(), opacity: 0 })).toBe("");
  });

  it("plan 严格与 reducedMotion 关流动", () => {
    const p = planCockpitLightFlow({ streaks: 5, tint: "aurora" });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.streaks).toBe(5);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    const rm = planCockpitLightFlow({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) {
      expect(rm.claim.enabled).toBe(false);
      expect(rm.css).toBe("");
    }
    expect(planCockpitLightFlow({ streaks: 99 }).ok).toBe(false);
    expect(planCockpitLightFlow({ speedPxS: 0 }).ok).toBe(false);
    expect(planCockpitLightFlow(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitLightFlow(
      { "тint": "mono" } as never).ok).toBe(false);
  });
});
