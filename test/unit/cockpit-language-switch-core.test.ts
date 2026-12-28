import { describe, expect, it } from "vitest";
import {
  currentLanguageSwitchClaim,
  languageSwitchLayout,
  languageSwitchSummary,
  planCockpitLanguageSwitch,
  validateLanguageSwitchClaim,
  type LanguageSwitchClaim,
} from "../../src/lib/cockpit-language-switch-core";

const base = (): LanguageSwitchClaim => currentLanguageSwitchClaim();
const bad = (patch: Record<string, unknown>) =>
  validateLanguageSwitchClaim({ ...base(), ...patch });

describe("cockpit-language-switch-core", () => {
  it("当前声明合法, 一个按钮十二语布局两列六行, 摘要对版", () => {
    expect(validateLanguageSwitchClaim(base()).ok).toBe(true);
    expect(base().style).toBe("button-menu");
    expect(base().options.map((o) => o.locale)).toEqual([
      "en", "zh", "ja", "ko", "de", "fr",
      "es", "it", "pt", "nl", "sv", "pl",
    ]);
    expect(base().options.find((o) => o.locale === "pt")?.label_native)
      .toBe("Português");
    expect(base().options.find((o) => o.locale === "pl")?.label_native)
      .toBe("Polski");
    const rows = languageSwitchLayout(base());
    expect(rows.length).toBe(6);
    expect(rows[0].map((o) => o.locale)).toEqual(["en", "zh"]);
    expect(languageSwitchSummary(base()))
      .toBe("语言按钮·设置·当前 en·可选 12 语");
  });

  it("只认一个按钮点开菜单, 下拉/分段/列表与未知样式拒", () => {
    expect(bad({ style: "button-menu" }).ok).toBe(true);
    for (const style of ["dropdown", "segmented", "list", "Button-Menu", "tabs"]) {
      expect(bad({ style }).defects).toContain("style-not-allowed");
    }
  });

  it("position 恒 settings, 主界面冒充拒", () => {
    expect(bad({ position: "main" }).defects)
      .toContain("position-not-settings");
    expect(bad({ position: "header" }).ok).toBe(false);
  });

  it("边界与越界非整数非有限", () => {
    expect(bad({ badge_count: 999, columns: 5 }).ok).toBe(true);
    expect(bad({ badge_count: 1000 }).ok).toBe(false);
    expect(bad({ columns: 0 }).ok).toBe(false);
    expect(bad({ columns: 6 }).ok).toBe(false);
    expect(bad({ badge_count: 1.5 }).ok).toBe(false);
    expect(bad({ columns: Number.NaN }).ok).toBe(false);
    expect(bad({ badge_count: Number.POSITIVE_INFINITY }).ok).toBe(false);
  });

  it("冒充数与非 boolean 拒", () => {
    expect(bad({ badge_count: "0" }).ok).toBe(false);
    expect(bad({ columns: true }).ok).toBe(false);
    expect(bad({ enabled: 1 }).ok).toBe(false);
    expect(bad({ switching: "false" }).ok).toBe(false);
    expect(bad({ persist_choice: 0 }).ok).toBe(false);
  });

  it("选中态对版: 恰一选/等于当前/选中恒可用/当前在选项里", () => {
    const two = base();
    two.options = two.options.map((o) =>
      o.locale === "zh" ? { ...o, selected: true } : o);
    expect(validateLanguageSwitchClaim(two).defects)
      .toContain("selected-count-not-one");
    const mismatch = base();
    mismatch.current_locale = "zh";
    expect(validateLanguageSwitchClaim(mismatch).defects)
      .toContain("selected-locale-mismatch");
    const unavail = base();
    unavail.options = unavail.options.map((o) =>
      o.locale === "en" ? { ...o, available: false } : o);
    expect(validateLanguageSwitchClaim(unavail).defects)
      .toContain("selected-option-unavailable");
    const missing = base();
    missing.options = missing.options.filter((o) => o.locale !== "en");
    missing.options[0] = { ...missing.options[0], selected: true };
    expect(validateLanguageSwitchClaim(missing).defects)
      .toContain("options-missing-current");
  });

  it("母语标签钉死与选项重复/条数拒", () => {
    const label = base();
    label.options = label.options.map((o) =>
      o.locale === "zh" ? { ...o, label_native: "Chinese" } : o);
    expect(validateLanguageSwitchClaim(label).defects)
      .toContain("option-label-mismatch");
    const dup = base();
    dup.options = [...dup.options.slice(0, 9), dup.options[0]];
    expect(validateLanguageSwitchClaim(dup).ok).toBe(false);
    expect(bad({ options: base().options.slice(0, 1) }).ok).toBe(false);
    expect(bad({ options: "en" }).ok).toBe(false);
  });

  it("switching 关着冒充拒, 当前语言白名单大小写敏感", () => {
    expect(bad({ enabled: false, switching: true }).defects)
      .toContain("switching-while-disabled");
    expect(bad({ switching: true }).ok).toBe(true);
    expect(bad({ current_locale: "EN" }).ok).toBe(false);
    expect(bad({ current_locale: "en-US" }).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price 冒充拒", () => {
    expect(bad({ facade_ready: true }).ok).toBe(false);
    expect(bad({ accepted: true }).ok).toBe(false);
    expect(bad({ purchasable: true }).ok).toBe(false);
    expect(bad({ price: 0 }).ok).toBe(false);
    expect(bad({ price: 9.9 }).ok).toBe(false);
  });

  it("缺失多余同形字零宽全角键拒", () => {
    const missing: Record<string, unknown> = { ...base() };
    delete missing.style;
    expect(validateLanguageSwitchClaim(missing).ok).toBe(false);
    expect(bad({ extra: 1 }).ok).toBe(false);
    // 西里尔 т (U+0442) 伪装 style 的 t
    expect(bad({ ["sтyle"]: "button-menu" }).ok).toBe(false);
    // 零宽伪装
    expect(bad({ ["sty​le"]: "button-menu" }).ok).toBe(false);
    // 全角伪装
    expect(bad({ ["ｓtyle"]: "button-menu" }).ok).toBe(false);
    // 选项级同形字键
    const opt = base();
    opt.options = opt.options.map((o, i) =>
      i === 0 ? { ...o, ["selecтed"]: true } as never : o);
    expect(validateLanguageSwitchClaim(opt).ok).toBe(false);
  });

  it("非对象 fail-closed 与 disabled 空布局空摘要", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateLanguageSwitchClaim(v).ok).toBe(false);
    }
    const off = { ...base(), enabled: false };
    expect(validateLanguageSwitchClaim(off).ok).toBe(true);
    expect(languageSwitchLayout(off)).toEqual([]);
    expect(languageSwitchSummary(off)).toBe("");
    expect(languageSwitchLayout(null)).toEqual([]);
  });

  it("plan 严格与 reducedMotion", () => {
    const p = planCockpitLanguageSwitch({ currentLocale: "zh" });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.current_locale).toBe("zh");
      expect(p.claim.options.find((o) => o.selected)?.locale).toBe("zh");
      expect(p.summary_zh).toContain("当前 zh");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    for (const currentLocale of ["pt", "pl"]) {
      const planned = planCockpitLanguageSwitch({ currentLocale });
      expect(planned.ok).toBe(true);
      if (planned.ok) {
        expect(planned.claim.style).toBe("button-menu");
        expect(planned.claim.options.find((o) => o.selected)?.locale)
          .toBe(currentLocale);
      }
    }
    expect(planCockpitLanguageSwitch({ style: "dropdown" }).ok).toBe(false);
    expect(planCockpitLanguageSwitch({ currentLocale: "xx" }).ok)
      .toBe(false);
    expect(planCockpitLanguageSwitch({ style: "tabs" }).ok).toBe(false);
    expect(planCockpitLanguageSwitch(
      { reducedMotion: "yes" as never }).ok).toBe(false);
    expect(planCockpitLanguageSwitch(
      { ["currenтLocale"]: "zh" } as never).ok).toBe(false);
    const rm = planCockpitLanguageSwitch({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.claim.reload_on_switch).toBe(false);
  });

  it("原型继承/抛错 getter/坏键回显面 fail-closed", () => {
    // Inherited fields are not the exact JSON claim shape.
    expect(validateLanguageSwitchClaim(Object.create(base())).ok)
      .toBe(false);
    expect(languageSwitchLayout(Object.create(base()))).toEqual([]);
    const inheritedOption = base();
    inheritedOption.options = inheritedOption.options.map((o, i) =>
      i === 0 ? Object.create(o) : o);
    expect(validateLanguageSwitchClaim(inheritedOption).ok).toBe(false);
    // Throwing getters refuse, never crash the validator/planner.
    const evil: Record<string, unknown> = { ...base() };
    Object.defineProperty(evil, "style", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(validateLanguageSwitchClaim(evil).defects)
      .toContain("claim-unreadable");
    const evilOpts: Record<string, unknown> = {};
    Object.defineProperty(evilOpts, "currentLocale", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(planCockpitLanguageSwitch(evilOpts as never).ok).toBe(false);
    // Inherited planner opts are not the caller's choice.
    const inheritedOpts = Object.create({ currentLocale: "zh" });
    const planned = planCockpitLanguageSwitch(inheritedOpts);
    expect(planned.ok).toBe(true);
    if (planned.ok) expect(planned.claim.current_locale).toBe("en");
    // Unbounded / lone-surrogate bad keys refused without echo;
    // a bounded clean astral key is still named for diagnosis.
    const longKey = "x".repeat(500);
    const v1 = bad({ [longKey]: 1 });
    expect(v1.ok).toBe(false);
    expect(v1.defects.join(" ")).not.toContain(longKey);
    const v2 = bad({ ["\ud800"]: 1 });
    expect(v2.ok).toBe(false);
    expect(v2.defects.join(" ")).not.toContain("\ud800");
    expect(bad({ ["😀"]: 1 }).defects).toContain("bad-key:😀");
    // Genuine claim still validates and lays out.
    expect(validateLanguageSwitchClaim(base()).ok).toBe(true);
    expect(languageSwitchLayout(base()).length).toBe(6);
  });
});
