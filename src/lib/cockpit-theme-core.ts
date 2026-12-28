// Cockpit theme core — 主题层 + 严格校验 (2026-12-24 最新界面:
// 设置显示 主题/星云/光流, 深蓝玻璃默认深色). Pure logic, no bindings.
// Facade NOT finished: facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
export const THEME_MODES = ["dark", "light", "system"] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
export const THEME_ACCENTS = [
  "deep-blue", "violet", "aurora", "crimson", "mono",
] as const;
export type ThemeAccent = (typeof THEME_ACCENTS)[number];

export const THEME_LIMITS = {
  hue_min: 0, hue_max: 360,
  saturation_min: 0, saturation_max: 100,
  lightness_min: 0, lightness_max: 100,
  contrast_min: 0, contrast_max: 100,
} as const;

export interface ThemeClaim {
  enabled: boolean;
  mode: string;
  accent: string;
  hue: number;
  saturation: number;
  lightness: number;
  contrast: number;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface ThemeVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
  sellable: 0;
  purchasable: false;
}

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent (no impersonated mode /
// accent / enabled / facade claim), accessors never invoked,
// symbol/hidden/accessor keys reject the whole input.
type OwnSnap = { fields: Map<string, unknown>; bad: boolean };
function ownSnapshot(input: object): OwnSnap {
  const fields = new Map<string, unknown>();
  let bad = false;
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") { bad = true; continue; }
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) { bad = true; continue; }
    fields.set(k, d.value);
  }
  return { fields, bad };
}
function cleanKey(k: string): boolean {
  for (let i = 0; i < k.length; i++) {
    const c = k.charCodeAt(i);
    if (c === 0xfffd || c < 0x20 || c === 0x7f) return false;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = k.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return false;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}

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
  "enabled", "mode", "accent", "hue", "saturation", "lightness",
  "contrast", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验: 精确键集 (多余/缺失/同形字含西里尔т·ԁ/零宽/全角
 *  伪装键拒, 折叠查重); enabled 严格 boolean; mode 三值白名单
 *  (大小写敏感); accent 五值白名单; hue 0..360; saturation/
 *  lightness/contrast 整数 0..100 (字符串数/NaN/Infinity/boolean/
 *  小数冒充拒); mono accent saturation 恒 0 不冒充彩色;
 *  light mode lightness 须 >=50、dark 须 <=50 (明暗不冒充);
 *  facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateThemeClaim(input: unknown): ThemeVerdict {
  const defects: string[] = [];
  const done = (): ThemeVerdict => ({
    ok: defects.length === 0, facade_ready: false, defects,
    sellable: 0, purchasable: false,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const snap = ownSnapshot(input);
  if (snap.bad) defects.push("invalid-claim-input");
  const rec = snap.fields;
  const seen = new Set<string>();
  for (const k of rec.keys()) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k))
      defects.push(cleanKey(k) ? `bad-key:${k}` : "bad-key");
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!rec.has(k)) defects.push(`missing:${k}`);
  }
  if (rec.has("enabled") && typeof rec.get("enabled") !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if (rec.has("mode") &&
      !(THEME_MODES as readonly string[]).includes(rec.get("mode") as string)) {
    defects.push("mode-not-allowed");
  }
  if (rec.has("accent") &&
      !(THEME_ACCENTS as readonly string[]).includes(rec.get("accent") as string)) {
    defects.push("accent-not-allowed");
  }
  const hue = rec.get("hue");
  if (rec.has("hue") &&
      (!isFiniteNumber(hue) || hue < THEME_LIMITS.hue_min ||
       hue > THEME_LIMITS.hue_max)) {
    defects.push("hue-out-of-range");
  }
  const intRanged: Array<[string, number, number]> = [
    ["saturation", THEME_LIMITS.saturation_min, THEME_LIMITS.saturation_max],
    ["lightness", THEME_LIMITS.lightness_min, THEME_LIMITS.lightness_max],
    ["contrast", THEME_LIMITS.contrast_min, THEME_LIMITS.contrast_max],
  ];
  for (const [k, lo, hi] of intRanged) {
    const v = rec.get(k);
    if (rec.has(k) && (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < lo || v > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  const saturation = rec.get("saturation");
  if (rec.get("accent") === "mono" && isFiniteNumber(saturation) &&
      saturation !== 0) {
    defects.push("mono-saturation-must-be-zero");
  }
  const lightness = rec.get("lightness");
  if (isFiniteNumber(lightness)) {
    if (rec.get("mode") === "light" && lightness < 50) {
      defects.push("light-lightness-too-dark");
    }
    if (rec.get("mode") === "dark" && lightness > 50) {
      defects.push("dark-lightness-too-light");
    }
  }
  if (rec.has("facade_ready") && rec.get("facade_ready") !== false)
    defects.push("facade-claimed-ready");
  if (rec.has("accepted") && rec.get("accepted") !== false)
    defects.push("accepted-claimed");
  if (rec.has("price") && rec.get("price") !== null)
    defects.push("price-claimed");
  return done();
}

export function currentThemeClaim(): ThemeClaim {
  return {
    enabled: true, mode: "dark", accent: "deep-blue",
    hue: 222, saturation: 72, lightness: 14, contrast: 80,
    facade_ready: false, accepted: false, price: null,
  };
}

/** 主题 CSS 变量: 背景/前景/强调三色 hsl. 非法/disabled 返回空串. */
export function themeCssVars(claim: unknown): string {
  if (!validateThemeClaim(claim).ok) return "";
  const f = ownSnapshot(claim as object).fields;
  const c = Object.fromEntries(f) as unknown as ThemeClaim;
  if (!c.enabled) return "";
  const fgLight = c.mode === "light"
    ? Math.max(0, c.lightness - c.contrast)
    : Math.min(100, c.lightness + c.contrast);
  return `--cockpit-bg:hsl(${c.hue} ${c.saturation}% ${c.lightness}%);` +
    `--cockpit-fg:hsl(${c.hue} ${c.saturation}% ${fgLight}%);` +
    `--cockpit-accent:hsl(${c.hue} ${c.saturation}% ${Math.min(90, c.lightness + 45)}%)`;
}

export function planCockpitTheme(opts: {
  mode?: string; accent?: string; hue?: number; saturation?: number;
  lightness?: number; contrast?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
      price: null, sellable: 0 as const, purchasable: false as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const snap = ownSnapshot(opts);
  if (snap.bad) return fail("invalid_theme_input");
  const allowed = new Set([
    "mode", "accent", "hue", "saturation", "lightness", "contrast",
    "reducedMotion",
  ]);
  for (const k of snap.fields.keys()) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k))
      return fail(cleanKey(k) ? `bad-key:${k}` : "bad-key");
  }
  const reducedMotion = snap.fields.get("reducedMotion");
  if (reducedMotion !== undefined && typeof reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const pick = <T,>(k: string) => snap.fields.get(k) as T | undefined;
  const claim: ThemeClaim = {
    ...currentThemeClaim(),
    ...(pick("mode") !== undefined ? { mode: pick<string>("mode")! } : {}),
    ...(pick("accent") !== undefined ? { accent: pick<string>("accent")! } : {}),
    ...(pick("hue") !== undefined ? { hue: pick<number>("hue")! } : {}),
    ...(pick("saturation") !== undefined
      ? { saturation: pick<number>("saturation")! } : {}),
    ...(pick("lightness") !== undefined
      ? { lightness: pick<number>("lightness")! } : {}),
    ...(pick("contrast") !== undefined
      ? { contrast: pick<number>("contrast")! } : {}),
  };
  const verdict = validateThemeClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, css: themeCssVars(claim),
    facade_ready: false as const, accepted: false as const,
    price: null, sellable: 0 as const, purchasable: false,
    summary_zh: `主题 ${claim.mode} · ${claim.accent} · 色相 ${claim.hue}`,
  };
}
