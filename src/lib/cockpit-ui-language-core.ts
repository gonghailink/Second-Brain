// UI language face (界面语言切换 2026-12-23): main
// interface defaults to English; settings switch to
// Chinese and developed-country languages. Core dictionary
// per language, missing keys fall back to English (never
// blank). Stored choice wins; no stored choice = English,
// browser language never overrides the default. price=null.
export const UI_LANGUAGE_DEFAULT = "en";
export const UI_LANGUAGES = [
  { code: "en", label: "English", tag: "en-US" },
  { code: "zh", label: "中文", tag: "zh-CN" },
  { code: "ja", label: "日本語", tag: "ja-JP" },
  { code: "ko", label: "한국어", tag: "ko-KR" },
  { code: "de", label: "Deutsch", tag: "de-DE" },
  { code: "fr", label: "Français", tag: "fr-FR" },
  { code: "es", label: "Español", tag: "es-ES" },
  { code: "it", label: "Italiano", tag: "it-IT" },
  { code: "pt", label: "Português", tag: "pt-PT" },
  { code: "nl", label: "Nederlands", tag: "nl-NL" },
  { code: "sv", label: "Svenska", tag: "sv-SE" },
  { code: "pl", label: "Polski", tag: "pl-PL" },
] as const;
export type UiLanguageCode =
  (typeof UI_LANGUAGES)[number]["code"];
const CODES = new Set<string>(UI_LANGUAGES.map((l) => l.code));
export function isUiLanguage(v: unknown): v is UiLanguageCode {
  return typeof v === "string" && CODES.has(v);
}
// Stored choice wins; anything else (incl. browser language)
// resolves to the English default.
export function resolveUiLanguage(stored: unknown): UiLanguageCode {
  return isUiLanguage(stored) ? stored : UI_LANGUAGE_DEFAULT;
}
export function planCockpitUiLanguageFace(stored?: unknown) {
  const current = resolveUiLanguage(stored);
  return {
    ok: true as const,
    default_language: UI_LANGUAGE_DEFAULT,
    current_language: current,
    languages: UI_LANGUAGES.map((l) => ({ ...l })),
    language_count: UI_LANGUAGES.length,
    switch_in_settings: true,
    fallback_language: "en",
    summary_zh: "界面默认英文 · 设置可切中文及发达国家多语言 · 缺键回退英文",
    price: null, purchasable: false,
  };
}
