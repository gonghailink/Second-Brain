import { describe, expect, it } from "vitest";
import {
  SETTINGS_DISPLAY_SECTIONS,
  SETTINGS_DISPLAY_TEMPLATES,
  SETTINGS_DISPLAY_THEMES,
  currentSettingsDisplayClaim,
  planCockpitSettingsDisplay,
  settingsDisplayCssVars,
  validateSettingsDisplayClaim,
} from "../../src/lib/cockpit-settings-display-core";

const good = () => currentSettingsDisplayClaim();

describe("cockpit-settings-display-core", () => {
  it("当前声明过校验: 四节齐/Crystal/浓度100", () => {
    const v = validateSettingsDisplayClaim(good());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(good().sections).toEqual([...SETTINGS_DISPLAY_SECTIONS]);
    expect(good().template).toBe("crystal");
    expect(good().concentration).toBe(100);
  });

  it("三主题/六模板逐一合法, 大小写变体拒", () => {
    for (const theme of SETTINGS_DISPLAY_THEMES) {
      expect(validateSettingsDisplayClaim({ ...good(), theme }).ok)
        .toBe(true);
    }
    for (const template of SETTINGS_DISPLAY_TEMPLATES) {
      expect(validateSettingsDisplayClaim({ ...good(), template }).ok)
        .toBe(true);
    }
    for (const bad of ["Nebula-Dark", "dark", "Crystal", "CRYSTAL", ""]) {
      expect(validateSettingsDisplayClaim({ ...good(), theme: bad }).ok)
        .toBe(false);
      expect(validateSettingsDisplayClaim({ ...good(), template: bad }).ok)
        .toBe(false);
    }
  });

  it("sections 四节顺序钉死: 少节/乱序/改名/非数组拒", () => {
    const s = [...SETTINGS_DISPLAY_SECTIONS];
    for (const bad of [
      s.slice(0, 3),
      [...s, "extra"],
      [s[1], s[0], s[2], s[3]],
      ["theme", "nebula", "light-flow", "settings"],
      "theme,nebula,light-flow,control",
      null,
    ]) {
      const v = validateSettingsDisplayClaim({ ...good(), sections: bad });
      expect(v.ok).toBe(false);
      expect(v.defects).toContain("sections-not-pinned");
    }
  });

  it("concentration 整数0..100, 冒充数与启用零浓度拒", () => {
    for (const ok of [1, 50, 100]) {
      expect(validateSettingsDisplayClaim(
        { ...good(), concentration: ok }).ok).toBe(true);
    }
    expect(validateSettingsDisplayClaim(
      { ...good(), enabled: false, concentration: 0 }).ok).toBe(true);
    for (const bad of [-1, 101, 50.5, "100", NaN, Infinity, true, null]) {
      expect(validateSettingsDisplayClaim(
        { ...good(), concentration: bad }).ok).toBe(false);
    }
    const zero = validateSettingsDisplayClaim(
      { ...good(), concentration: 0 });
    expect(zero.defects).toContain("concentration-zero-while-enabled");
  });

  it("开关严 boolean, 光流依星云底, 减动效关光流", () => {
    for (const k of [
      "enabled", "nebula_enabled", "light_flow_enabled",
      "self_setting_enabled", "reduced_motion",
    ]) {
      for (const bad of [1, 0, "true", null]) {
        expect(validateSettingsDisplayClaim({ ...good(), [k]: bad }).ok)
          .toBe(false);
      }
    }
    const noNebula = validateSettingsDisplayClaim(
      { ...good(), nebula_enabled: false });
    expect(noNebula.defects).toContain("light-flow-without-nebula");
    expect(validateSettingsDisplayClaim({
      ...good(), nebula_enabled: false, light_flow_enabled: false,
    }).ok).toBe(true);
    const reduced = validateSettingsDisplayClaim(
      { ...good(), reduced_motion: true });
    expect(reduced.defects)
      .toContain("light-flow-while-reduced-motion");
  });

  it("facade/accepted/price 冒充全拒", () => {
    for (const patch of [
      { facade_ready: true }, { facade_ready: 0 },
      { accepted: true }, { accepted: "false" },
      { price: 0 }, { price: 99 }, { price: "null" },
      { price: undefined },
    ]) {
      expect(validateSettingsDisplayClaim({ ...good(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("缺失/多余/同形字/零宽/全角键拒", () => {
    const { theme: _drop, ...missing } = good();
    expect(validateSettingsDisplayClaim(missing).ok).toBe(false);
    expect(validateSettingsDisplayClaim({ ...good(), extra: 1 }).ok)
      .toBe(false);
    // 西里尔 т (U+0442) / ԁ (U+0501) 伪装键
    expect(validateSettingsDisplayClaim(
      { ...good(), "тheme": "nebula-dark" }).ok).toBe(false);
    expect(validateSettingsDisplayClaim(
      { ...good(), "enableԁ": true }).ok).toBe(false);
    // 零宽伪装键
    expect(validateSettingsDisplayClaim(
      { ...good(), "theme​": "nebula-dark" }).ok).toBe(false);
    // 全角伪装键
    expect(validateSettingsDisplayClaim(
      { ...good(), "ｔheme": "nebula-dark" }).ok).toBe(false);
  });

  it("非对象 fail-closed 不抛错", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateSettingsDisplayClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("CSS 变量: 合法出变量, 非法/disabled 空串", () => {
    const css = settingsDisplayCssVars(good());
    expect(css).toContain("--settings-template:crystal");
    expect(css).toContain("--settings-concentration:100%");
    expect(css).toContain("--settings-glass-alpha:1.00");
    expect(settingsDisplayCssVars({ ...good(), concentration: 50 }))
      .toContain("--settings-glass-alpha:0.50");
    expect(settingsDisplayCssVars({ ...good(), enabled: false }))
      .toBe("");
    expect(settingsDisplayCssVars({ ...good(), price: 1 })).toBe("");
    expect(settingsDisplayCssVars(null)).toBe("");
  });

  it("plan 严格: 默认/指定模板浓度/reducedMotion/坏 opts", () => {
    const d = planCockpitSettingsDisplay();
    expect(d.ok).toBe(true);
    if (d.ok) {
      expect(d.claim.template).toBe("crystal");
      expect(d.price).toBeNull();
      expect(d.purchasable).toBe(false);
    }
    const p = planCockpitSettingsDisplay(
      { template: "aurora", concentration: 60 });
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.css_vars).toContain("--settings-template:aurora");
    const r = planCockpitSettingsDisplay({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.claim.light_flow_enabled).toBe(false);
    expect(planCockpitSettingsDisplay({ template: "Crystal" }).ok)
      .toBe(false);
    expect(planCockpitSettingsDisplay({ concentration: 0 }).ok)
      .toBe(false);
    expect(planCockpitSettingsDisplay({ concentration: 101 }).ok)
      .toBe(false);
    expect(planCockpitSettingsDisplay(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitSettingsDisplay(
      { extra: 1 } as never).ok).toBe(false);
    // 同形字 opts 键 (西里尔 т)
    expect(planCockpitSettingsDisplay(
      { "тemplate": "crystal" } as never).ok).toBe(false);
  });
});
