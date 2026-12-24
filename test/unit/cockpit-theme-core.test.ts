import { describe, expect, it } from "vitest";
import {
  THEME_ACCENTS, THEME_MODES, currentThemeClaim, planCockpitTheme,
  themeCssVars, validateThemeClaim,
} from "../../src/lib/cockpit-theme-core";

const good = () => currentThemeClaim();

describe("cockpit-theme-core", () => {
  it("当前声明过 + CSS 变量三色", () => {
    expect(validateThemeClaim(good()).ok).toBe(true);
    const css = themeCssVars(good());
    expect(css).toContain("--cockpit-bg:hsl(222 72% 14%)");
    expect(css).toContain("--cockpit-fg:");
    expect(css).toContain("--cockpit-accent:");
  });
  it("三 mode / 五 accent 逐一合法 (明暗对版)", () => {
    for (const mode of THEME_MODES) {
      const c = { ...good(), mode, lightness: mode === "light" ? 88 : 14 };
      expect(validateThemeClaim(c).ok, mode).toBe(true);
    }
    for (const accent of THEME_ACCENTS) {
      const c = { ...good(), accent, saturation: accent === "mono" ? 0 : 72 };
      expect(validateThemeClaim(c).ok, accent).toBe(true);
    }
  });
  it("边界值过, 越界/非整数/非有限拒", () => {
    expect(validateThemeClaim({ ...good(), hue: 0 }).ok).toBe(true);
    expect(validateThemeClaim({ ...good(), hue: 360 }).ok).toBe(true);
    for (const bad of [
      { hue: -1 }, { hue: 361 }, { hue: "222" }, { hue: NaN },
      { saturation: 101 }, { saturation: 72.5 }, { lightness: -1 },
      { contrast: Infinity }, { contrast: true }, { saturation: "72" },
    ]) {
      expect(validateThemeClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });
  it("非 boolean / 未知 mode-accent / 大小写拒", () => {
    for (const bad of [
      { enabled: 1 }, { enabled: "true" }, { mode: "Dark" },
      { mode: "auto" }, { accent: "blue" }, { accent: "DEEP-BLUE" },
    ]) {
      expect(validateThemeClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });
  it("mono 冒充彩色 / 明暗冒充拒", () => {
    expect(validateThemeClaim({ ...good(), accent: "mono" }).ok).toBe(false);
    expect(validateThemeClaim({ ...good(), mode: "light" }).ok).toBe(false);
    expect(validateThemeClaim({ ...good(), lightness: 88 }).ok).toBe(false);
  });
  it("facade/accepted/price 冒充拒", () => {
    for (const bad of [
      { facade_ready: true }, { facade_ready: 0 }, { accepted: true },
      { price: 0 }, { price: "null" }, { price: undefined },
    ]) {
      expect(validateThemeClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });
  it("缺失/多余/同形字/零宽/全角键拒", () => {
    const { hue: _h, ...missing } = good();
    expect(validateThemeClaim(missing).ok).toBe(false);
    expect(validateThemeClaim({ ...good(), purchasable: true }).ok).toBe(false);
    expect(validateThemeClaim({ ...good(), ["mоde"]: "dark" }).ok).toBe(false);
    expect(validateThemeClaim({ ...good(), ["mo​de"]: "dark" }).ok).toBe(false);
    expect(validateThemeClaim({ ...good(), ["ｍｏｄｅ"]: "dark" }).ok).toBe(false);
    expect(validateThemeClaim({ ...good(), ["accenт"]: "deep-blue" }).ok).toBe(false);
  });
  it("非对象 fail-closed 不抛错, disabled CSS 空串", () => {
    for (const bad of [null, undefined, 42, "dark", [], true]) {
      expect(validateThemeClaim(bad).ok).toBe(false);
      expect(themeCssVars(bad)).toBe("");
    }
    expect(themeCssVars({ ...good(), enabled: false })).toBe("");
  });
  it("plan 严格: 合法出声明, 坏键/坏值/非 boolean reducedMotion 拒", () => {
    const p = planCockpitTheme({ mode: "light", lightness: 88 });
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.claim.mode).toBe("light");
    expect(planCockpitTheme({ mode: "Dark" }).ok).toBe(false);
    expect(planCockpitTheme({ hue: 999 }).ok).toBe(false);
    expect(planCockpitTheme({ ["mоde"]: "dark" } as never).ok).toBe(false);
    expect(planCockpitTheme({ reducedMotion: 1 } as never).ok).toBe(false);
    expect(planCockpitTheme(null as never).ok).toBe(false);
  });
});
