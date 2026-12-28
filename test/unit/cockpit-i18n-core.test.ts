import { describe, expect, it } from "vitest";
import {
  I18N_DEFAULT_LOCALE,
  I18N_LOCALES,
  currentI18nClaim,
  planCockpitI18n,
  resolveI18nLocale,
  validateI18nClaim,
} from "../../src/lib/cockpit-i18n-core";
import { LANGUAGE_PREF_CODES } from "../../src/lib/language-pref-core";

describe("cockpit i18n strict validation", () => {
  it("current claim passes, default en, facade_ready strictly false", () => {
    const v = validateI18nClaim(currentI18nClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentI18nClaim().default_locale).toBe("en");
    expect(currentI18nClaim().accepted).toBe(false);
    expect(currentI18nClaim().price).toBeNull();
    // 图纸十二语与用户级语言存储正本逐码对齐, pt/pl 不许再漏
    expect(I18N_LOCALES).toEqual(LANGUAGE_PREF_CODES);
    expect(currentI18nClaim().available_locales).toHaveLength(12);
  });

  it("every whitelisted locale passes as active", () => {
    for (const locale of I18N_LOCALES) {
      const claim = { ...currentI18nClaim(), active_locale: locale };
      expect(validateI18nClaim(claim).ok).toBe(true);
    }
    expect(I18N_DEFAULT_LOCALE).toBe("en");
  });

  it("default locale pinned en, fallback must equal default", () => {
    expect(validateI18nClaim({
      ...currentI18nClaim(), default_locale: "zh", fallback_locale: "zh",
    }).ok).toBe(false);
    expect(validateI18nClaim({
      ...currentI18nClaim(), fallback_locale: "zh",
    }).ok).toBe(false);
  });

  it("locale whitelist is case/region sensitive, no coercion", () => {
    for (const bad of ["EN", "en-US", "zh-CN", "ar", "", 1, null, true]) {
      expect(validateI18nClaim({
        ...currentI18nClaim(), active_locale: bad,
      }).ok).toBe(false);
    }
  });

  it("available locales: shape, whitelist, dup, contains default+active", () => {
    const base = currentI18nClaim();
    for (const bad of [
      [], "en", ["en", "en"], ["en", "xx"], ["zh", "ja"],
      [...I18N_LOCALES, "en"],
    ]) {
      expect(validateI18nClaim({
        ...base, available_locales: bad,
      }).ok).toBe(false);
    }
    // active not in available
    expect(validateI18nClaim({
      ...base, active_locale: "ja", available_locales: ["en", "zh"],
    }).ok).toBe(false);
    // single-locale claim is legal only with switcher hidden
    expect(validateI18nClaim({
      ...base, available_locales: ["en"], switcher_visible: false,
    }).ok).toBe(true);
  });

  it("switcher visibility must match multi-locale reality", () => {
    expect(validateI18nClaim({
      ...currentI18nClaim(), switcher_visible: false,
    }).ok).toBe(false);
    expect(validateI18nClaim({
      ...currentI18nClaim(),
      available_locales: ["en"], switcher_visible: true,
    }).ok).toBe(false);
  });

  it("booleans strict, facade/accepted/price impersonation rejected", () => {
    const base = currentI18nClaim();
    for (const patch of [
      { enabled: 1 }, { switcher_visible: "true" }, { persist_choice: 0 },
      { facade_ready: true }, { facade_ready: 0 },
      { accepted: true }, { price: 0 }, { price: "null" },
    ]) {
      expect(validateI18nClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const base = currentI18nClaim() as unknown as Record<string, unknown>;
    const { price: _dropped, ...missing } = base;
    expect(validateI18nClaim(missing).ok).toBe(false);
    expect(validateI18nClaim({ ...base, purchasable: true }).ok).toBe(false);
    // Cyrillic т in active_locale key
    expect(validateI18nClaim({
      ...base, "acтive_locale": "en",
    }).ok).toBe(false);
    expect(validateI18nClaim({
      ...base, "active_locale​": "en",
    }).ok).toBe(false);
    expect(validateI18nClaim({
      ...base, "ａctive_locale": "en",
    }).ok).toBe(false);
  });

  it("non-object input fail-closed without throwing", () => {
    for (const bad of [null, undefined, 42, "en", [], true]) {
      const v = validateI18nClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("resolve: supported request wins, unsupported falls back, bad claim empty", () => {
    const claim = currentI18nClaim();
    expect(resolveI18nLocale(claim, "ja")).toBe("ja");
    expect(resolveI18nLocale(claim, "pt")).toBe("pt");
    expect(resolveI18nLocale(claim, "pl")).toBe("pl");
    expect(resolveI18nLocale(claim, "ar")).toBe("en");
    expect(resolveI18nLocale(claim, "EN")).toBe("en");
    expect(resolveI18nLocale({ ...claim, enabled: false }, "ja")).toBe("");
    expect(resolveI18nLocale({ ...claim, facade_ready: true }, "ja")).toBe("");
    expect(resolveI18nLocale(null, "ja")).toBe("");
  });

  it("plan strict: opts keys, active locale, defaults", () => {
    const p = planCockpitI18n();
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.active_locale).toBe("en");
      expect(p.resolved_locale).toBe("en");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    const zh = planCockpitI18n({ activeLocale: "zh" });
    expect(zh.ok).toBe(true);
    if (zh.ok) expect(zh.resolved_locale).toBe("zh");
    expect(planCockpitI18n({ activeLocale: "ar" }).ok).toBe(false);
    expect(planCockpitI18n(
      { activeLocale: "zh", extra: 1 } as never,
    ).ok).toBe(false);
    expect(planCockpitI18n(
      { reducedMotion: "yes" } as never,
    ).ok).toBe(false);
  });
});
