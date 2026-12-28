// Cockpit i18n core — 界面语言 + 严格校验 (James 2026-12-23: 主界面
// 默认英文, 设置里加发达国家多语言切换; 2026-12-27 图纸定版:
// 一个按钮点开十二语言菜单, 与 language-pref-core 十二码正本对齐,
// 语言须成套切换不许半套冒充). Pure logic, no bindings:
// locale claim the settings client applies. Facade is NOT finished:
// facade_ready pinned strictly false, any claim otherwise rejected —
// 未完成不冒充. accepted=false, price=null until Commander
// acceptance / James pricing. Not deployed.
export const I18N_LOCALES = [
  "en", "zh", "ja", "ko", "de", "fr",
  "es", "it", "pt", "nl", "sv", "pl",
] as const;
export type I18nLocale = (typeof I18N_LOCALES)[number];

// 默认语言钉死英文 (James 定版), 回退语言恒等于默认语言.
export const I18N_DEFAULT_LOCALE: I18nLocale = "en";

export interface I18nClaim {
  enabled: boolean;
  default_locale: string;
  active_locale: string;
  available_locales: string[];
  fallback_locale: string;
  switcher_visible: boolean;
  persist_choice: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface I18nVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
}

// 同形字折叠: 西里尔/希腊/全角/零宽伪装键名一律规范化后比对.
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function foldKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "default_locale", "active_locale", "available_locales",
  "fallback_locale", "switcher_visible", "persist_choice",
  "facade_ready", "accepted", "price",
]);

function isLocale(v: unknown): v is I18nLocale {
  return typeof v === "string" &&
    (I18N_LOCALES as readonly string[]).includes(v);
}

/** 严格校验一份界面语言声明. 精确键集 (多余/缺失/同形字/零宽/全角
 *  伪装键一律拒); enabled/switcher_visible/persist_choice 严格
 *  boolean; default_locale 恒 "en" (默认英文钉死); active/fallback
 *  须白名单语言 (大小写敏感, "EN"/"en-US" 不冒充); fallback 恒等于
 *  default; available_locales 须 1..12 项白名单数组、无重复、含
 *  default 与 active; 多语言时切换器必须可见 (不许藏开关冒充已支持),
 *  单语言时切换器必须隐藏; facade_ready/accepted 恒严格 false;
 *  price 恒 null. Fail-closed, 不抛错. */
export function validateI18nClaim(input: unknown): I18nVerdict {
  const defects: string[] = [];
  const done = (): I18nVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k)) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!(k in rec)) defects.push(`missing:${k}`);
  }
  for (const k of ["enabled", "switcher_visible", "persist_choice"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if ("default_locale" in rec && rec.default_locale !== I18N_DEFAULT_LOCALE) {
    defects.push("default-locale-not-en");
  }
  if ("active_locale" in rec && !isLocale(rec.active_locale)) {
    defects.push("active-locale-not-allowed");
  }
  if ("fallback_locale" in rec &&
      (!isLocale(rec.fallback_locale) ||
       rec.fallback_locale !== rec.default_locale)) {
    defects.push("fallback-locale-mismatch");
  }
  let available: string[] | null = null;
  if ("available_locales" in rec) {
    const v = rec.available_locales;
    if (!Array.isArray(v) || v.length < 1 ||
        v.length > I18N_LOCALES.length) {
      defects.push("available-locales-bad-shape");
    } else if (!v.every(isLocale)) {
      defects.push("available-locales-not-allowed");
    } else if (new Set(v).size !== v.length) {
      defects.push("available-locales-duplicated");
    } else {
      available = v as string[];
    }
  }
  if (available !== null) {
    if (isLocale(rec.default_locale) &&
        !available.includes(rec.default_locale)) {
      defects.push("available-missing-default");
    }
    if (isLocale(rec.active_locale) &&
        !available.includes(rec.active_locale)) {
      defects.push("available-missing-active");
    }
    if (typeof rec.switcher_visible === "boolean" &&
        rec.switcher_visible !== (available.length > 1)) {
      defects.push("switcher-visibility-mismatch");
    }
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前实盘默认声明: 默认英文、十二语可选、切换器可见、选择持久化,
 *  唯一合法形状之一, 供组装后过 validateI18nClaim. */
export function currentI18nClaim(): I18nClaim {
  return {
    enabled: true,
    default_locale: I18N_DEFAULT_LOCALE,
    active_locale: I18N_DEFAULT_LOCALE,
    available_locales: [...I18N_LOCALES],
    fallback_locale: I18N_DEFAULT_LOCALE,
    switcher_visible: true,
    persist_choice: true,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 解析请求语言: 声明先过严格校验, 不合法/disabled 返回空串
 *  (fail-closed, 不假装已切语言); 请求语言在可选集内用它, 否则
 *  回退默认语言, 不静默接受未支持语言冒充已本地化. */
export function resolveI18nLocale(
  claim: unknown, requested: unknown,
): string {
  if (!validateI18nClaim(claim).ok) return "";
  const c = claim as I18nClaim;
  if (!c.enabled) return "";
  if (isLocale(requested) && c.available_locales.includes(requested)) {
    return requested;
  }
  return c.fallback_locale;
}

/** 规划界面语言: opts 精确键集严格校验, activeLocale 决定当前
 *  语言 (须在十二语白名单内). 非法输入返回 ok=false + reason,
 *  不抛错, price 恒 null. */
export function planCockpitI18n(opts: {
  activeLocale?: string; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["activeLocale", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const active = opts.activeLocale ?? I18N_DEFAULT_LOCALE;
  if (!isLocale(active)) return fail("active-locale-not-allowed");
  const claim: I18nClaim = {
    ...currentI18nClaim(),
    active_locale: active,
  };
  const verdict = validateI18nClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    resolved_locale: resolveI18nLocale(claim, active),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: `界面语言 默认 en · 当前 ${active} · 可选 ${claim.available_locales.length} 语`,
  };
}
