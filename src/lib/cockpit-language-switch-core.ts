// Cockpit language-switch core — 语言切换控件面 + 严格校验 (James
// 2026-12-23: 主界面默认英文, 设置里加发达国家多语言切换;
// 2026-12-27 定版: 一个按钮点开十二语言菜单, 不用下拉). 与
// cockpit-i18n-core 分工: 那核管语言声明 (默认/回退/可选集), 本核管
// 设置里的切换控件 (位置/样式/选项/选中态), 切换入口恒在设置里,
// 不许摆到主界面冒充已定版. Pure logic, no bindings. Facade is NOT
// finished: facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James
// pricing. Not deployed.
import { I18N_LOCALES, type I18nLocale } from "./cockpit-i18n-core";

export const LANGUAGE_SWITCH_STYLES = [
  "button-menu",
] as const;
export type LanguageSwitchStyle =
  (typeof LANGUAGE_SWITCH_STYLES)[number];

// 十二语母语标签钉死 (选项标签与语言对版, 不许张冠李戴).
export const LANGUAGE_NATIVE_LABELS: Record<I18nLocale, string> = {
  en: "English", zh: "中文", ja: "日本語", ko: "한국어",
  de: "Deutsch", fr: "Français", es: "Español", it: "Italiano",
  pt: "Português", nl: "Nederlands", sv: "Svenska", pl: "Polski",
};

export interface LanguageSwitchOption {
  locale: string;
  label_native: string;
  selected: boolean;
  available: boolean;
}

export interface LanguageSwitchClaim {
  enabled: boolean;
  position: string;
  style: string;
  current_locale: string;
  options: LanguageSwitchOption[];
  show_native_labels: boolean;
  persist_choice: boolean;
  reload_on_switch: boolean;
  switching: boolean;
  badge_count: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface LanguageSwitchVerdict {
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

function hasLoneSurrogate(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const d = s.charCodeAt(i + 1);
      if (!(d >= 0xdc00 && d <= 0xdfff)) return true;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return true;
  }
  return false;
}
// Defect echoes are diagnostics, never a raw-input channel: only a
// bounded clean key name is echoed; an unbounded or lone-surrogate
// key (UTF-8 encoding would silently rewrite it to U+FFFD) is
// refused without echo.
function keyEcho(k: string): string {
  return k.length <= 64 && !hasLoneSurrogate(k) ? `:${k}` : "";
}

/** Own-enumerable snapshot, read exactly once. A claim is a JSON
 *  shape: prototype-inherited fields must not masquerade as the
 *  exact key set (Object.create(claim) previously validated ok),
 *  and a throwing getter must fail closed, not crash a validator
 *  documented as never throwing. Null-prototype record so an own
 *  "__proto__" key cannot rewrite the snapshot's prototype. */
function snapshotOwn(
  input: object,
): { rec: Record<string, unknown>; keys: string[] } | null {
  try {
    const keys = Object.keys(input);
    if (keys.length > 64) return null;
    const rec: Record<string, unknown> = Object.create(null);
    for (const k of keys) {
      rec[k] = (input as Record<string, unknown>)[k];
    }
    return { rec, keys };
  } catch {
    return null;
  }
}

function checkKeys(
  snap: { rec: Record<string, unknown>; keys: string[] },
  allowed: Set<string>, defects: string[], prefix: string,
): void {
  const seen = new Set<string>();
  for (const k of snap.keys) {
    if (k.length > 64) {
      defects.push(`${prefix}bad-key`);
      continue;
    }
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) {
      defects.push(`${prefix}bad-key${keyEcho(k)}`);
    }
    if (seen.has(folded)) {
      defects.push(`${prefix}dup-key${keyEcho(folded)}`);
    }
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!Object.hasOwn(snap.rec, k)) {
      defects.push(`${prefix}missing:${k}`);
    }
  }
}

const ALLOWED_KEYS = new Set([
  "enabled", "position", "style", "current_locale", "options",
  "show_native_labels", "persist_choice", "reload_on_switch",
  "switching", "badge_count", "columns",
  "facade_ready", "accepted", "purchasable", "price",
]);
const OPTION_KEYS = new Set([
  "locale", "label_native", "selected", "available",
]);

function isLocale(v: unknown): v is I18nLocale {
  return typeof v === "string" &&
    (I18N_LOCALES as readonly string[]).includes(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return typeof v === "number" && Number.isInteger(v) &&
    v >= lo && v <= hi;
}

/** 严格校验一份语言切换控件声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ U+0501/零宽/全角伪装键一律拒, 折叠查重, 选项级
 *  同严); position 恒 "settings" (切换入口在设置里钉死); style
 *  恒 "button-menu" (一个按钮点开菜单, 下拉/分段/列表冒充拒);
 *  current_locale 十二语白名单; options
 *  2..12 项、locale 白名单无重复、母语标签与语言对版钉死、
 *  selected/available 严格 boolean、恰一项 selected 且恒等于
 *  current_locale、选中项恒 available (选了不可用语言冒充已切拒),
 *  当前语言必须在选项里; 开关严格 boolean, switching 时恒
 *  enabled (关着冒充正在切换拒); badge_count 整数 0..999、
 *  columns 整数 1..5 (字符串数/NaN/Infinity/boolean/小数冒充拒);
 *  facade_ready/accepted/purchasable 恒严格 false, price 恒
 *  null. Fail-closed, 不抛错. */
function validateSnapshot(input: unknown): {
  verdict: LanguageSwitchVerdict;
  claim: LanguageSwitchClaim | null;
} {
  const defects: string[] = [];
  const done = (claim: LanguageSwitchClaim | null = null) => ({
    verdict: {
      ok: defects.length === 0,
      facade_ready: false as const,
      defects,
    },
    claim: defects.length === 0 ? claim : null,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const snap = snapshotOwn(input);
  if (!snap) {
    defects.push("claim-unreadable");
    return done();
  }
  const rec = snap.rec;
  checkKeys(snap, ALLOWED_KEYS, defects, "");
  for (const k of [
    "enabled", "show_native_labels", "persist_choice",
    "reload_on_switch", "switching",
  ]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if ("position" in rec && rec.position !== "settings") {
    defects.push("position-not-settings");
  }
  if ("style" in rec &&
      !(LANGUAGE_SWITCH_STYLES as readonly string[])
        .includes(rec.style as string)) {
    defects.push("style-not-allowed");
  }
  if ("current_locale" in rec && !isLocale(rec.current_locale)) {
    defects.push("current-locale-not-allowed");
  }
  if (rec.switching === true && rec.enabled !== true) {
    defects.push("switching-while-disabled");
  }
  if ("badge_count" in rec && !isIntIn(rec.badge_count, 0, 999)) {
    defects.push("badge-count-out-of-range");
  }
  if ("columns" in rec && !isIntIn(rec.columns, 1, 5)) {
    defects.push("columns-out-of-range");
  }
  let cleanOptions: LanguageSwitchOption[] | null = null;
  if ("options" in rec) {
    const v = rec.options;
    // Snapshot the array itself once: a throwing length/index
    // getter, holes, or smuggled extra own properties are not the
    // JSON array shape the producer writes.
    let items: unknown[] | null = null;
    if (Array.isArray(v)) {
      try {
        if (v.length >= 2 && v.length <= I18N_LOCALES.length &&
            Object.keys(v).length === v.length) {
          items = [];
          for (let i = 0; i < v.length; i++) items.push(v[i]);
        }
      } catch {
        items = null;
      }
    }
    if (!items) {
      defects.push("options-bad-shape");
    } else {
      cleanOptions = [];
      const locales: string[] = [];
      let selectedCount = 0;
      let selectedLocale: unknown = null;
      for (const item of items) {
        if (typeof item !== "object" || item === null ||
            Array.isArray(item)) {
          defects.push("option-not-object");
          continue;
        }
        const oSnap = snapshotOwn(item);
        if (!oSnap) {
          defects.push("option-unreadable");
          continue;
        }
        const o = oSnap.rec;
        checkKeys(oSnap, OPTION_KEYS, defects, "option-");
        cleanOptions.push(o as unknown as LanguageSwitchOption);
        if ("locale" in o && !isLocale(o.locale)) {
          defects.push("option-locale-not-allowed");
        } else if (isLocale(o.locale)) {
          locales.push(o.locale);
          if ("label_native" in o &&
              o.label_native !== LANGUAGE_NATIVE_LABELS[o.locale]) {
            defects.push("option-label-mismatch");
          }
        }
        for (const k of ["selected", "available"]) {
          if (k in o && typeof o[k] !== "boolean") {
            defects.push(`option-${k}-not-boolean`);
          }
        }
        if (o.selected === true) {
          selectedCount += 1;
          selectedLocale = o.locale;
          if (o.available !== true) {
            defects.push("selected-option-unavailable");
          }
        }
      }
      if (new Set(locales).size !== locales.length) {
        defects.push("options-duplicated");
      }
      if (selectedCount !== 1) {
        defects.push("selected-count-not-one");
      } else if (selectedLocale !== rec.current_locale) {
        defects.push("selected-locale-mismatch");
      }
      if (isLocale(rec.current_locale) &&
          !locales.includes(rec.current_locale)) {
        defects.push("options-missing-current");
      }
    }
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("purchasable" in rec && rec.purchasable !== false) {
    defects.push("purchasable-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  // Rebuilt from the snapshot only: layout/summary consume this,
  // never a second read of the caller's object (getter TOCTOU).
  return done(cleanOptions
    ? { ...(rec as unknown as LanguageSwitchClaim),
        options: cleanOptions }
    : null);
}

export function validateLanguageSwitchClaim(
  input: unknown,
): LanguageSwitchVerdict {
  return validateSnapshot(input).verdict;
}

/** 当前实盘默认声明: 设置里一个按钮点开菜单、当前英文、十二语全可选母语
 *  标签、选择持久化、切换不重载, 唯一合法形状之一. */
export function currentLanguageSwitchClaim(): LanguageSwitchClaim {
  return {
    enabled: true,
    position: "settings",
    style: "button-menu",
    current_locale: "en",
    options: I18N_LOCALES.map((locale) => ({
      locale,
      label_native: LANGUAGE_NATIVE_LABELS[locale],
      selected: locale === "en",
      available: true,
    })),
    show_native_labels: true,
    persist_choice: true,
    reload_on_switch: false,
    switching: false,
    badge_count: 0,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 选项布局: 声明先过严格校验, 合法启用才按列切分出选项行
 *  (不可用项保留灰置标记, 不藏), 非法/disabled 返空数组. */
export function languageSwitchLayout(
  claim: unknown,
): LanguageSwitchOption[][] {
  const c = validateSnapshot(claim).claim;
  if (!c || !c.enabled) return [];
  const rows: LanguageSwitchOption[][] = [];
  for (let i = 0; i < c.options.length; i += c.columns) {
    rows.push(c.options.slice(i, i + c.columns));
  }
  return rows;
}

/** 切换摘要: 合法启用才出「语言按钮·设置·当前 X·可选 N 语」,
 *  非法/disabled 空串, 不冒充已切换. */
export function languageSwitchSummary(claim: unknown): string {
  const c = validateSnapshot(claim).claim;
  if (!c || !c.enabled) return "";
  const avail = c.options.filter((o) => o.available).length;
  return `语言按钮·设置·当前 ${c.current_locale}·可选 ${avail} 语`;
}

/** 规划语言切换控件: opts 精确键集严格校验, currentLocale 决定
 *  当前语言 (十二语白名单, 选中态随之对版), style 恒 button-menu.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitLanguageSwitch(opts: {
  currentLocale?: string; style?: string; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  // Own-enumerable snapshot once: inherited opts are not the
  // caller's choice, a throwing getter fails closed not crashes,
  // and a bad key is echoed only bounded/clean.
  const snap = snapshotOwn(opts);
  if (!snap) return fail("opts-unreadable");
  const o = snap.rec;
  const allowed = new Set(["currentLocale", "style", "reducedMotion"]);
  for (const k of snap.keys) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.length > 64 || k.toLowerCase() !== foldKey(k) ||
        !allowed.has(k)) {
      return fail(`bad-key${keyEcho(k)}`);
    }
  }
  if (o.reducedMotion !== undefined &&
      typeof o.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const current = o.currentLocale ?? "en";
  if (!isLocale(current)) return fail("current-locale-not-allowed");
  const style = (o.style ?? "button-menu") as string;
  if (!(LANGUAGE_SWITCH_STYLES as readonly string[]).includes(style)) {
    return fail("style-not-allowed");
  }
  const base = currentLanguageSwitchClaim();
  const claim: LanguageSwitchClaim = {
    ...base,
    style,
    current_locale: current,
    // reducedMotion 时切换恒不重载 (无动画直切), switching 恒 false
    reload_on_switch: o.reducedMotion ? false : base.reload_on_switch,
    options: base.options.map((o) => ({
      ...o,
      selected: o.locale === current,
    })),
  };
  const verdict = validateLanguageSwitchClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: languageSwitchLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: languageSwitchSummary(claim),
  };
}
