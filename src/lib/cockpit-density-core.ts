// Cockpit density core — 界面密度 + 严格校验 (James 2026-12-23 奢侈又
// 强大; 2026-12-24 最新界面: 文字小而密为已知缺口, 密度档供用户自调).
// Pure logic, no bindings: density mode + spacing/font scale the CSS
// client applies as variables. Facade is NOT finished: facade_ready
// pinned strictly false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const DENSITY_MODES = ["compact", "comfortable", "spacious"] as const;
export type DensityMode = (typeof DENSITY_MODES)[number];

export const DENSITY_LIMITS = {
  spacing_px_min: 2, spacing_px_max: 24,
  gap_px_min: 0, gap_px_max: 32,
  padding_px_min: 4, padding_px_max: 32,
  row_height_px_min: 24, row_height_px_max: 72,
  font_scale_min: 0.8, font_scale_max: 1.4,
} as const;

// 每档默认几何: 档位与数值须对版, 不许 compact 档配 spacious 数值冒充.
export const DENSITY_PRESETS: Record<DensityMode, {
  spacing_px: number; gap_px: number; padding_px: number;
  row_height_px: number; font_scale: number;
}> = {
  compact: { spacing_px: 4, gap_px: 6, padding_px: 8, row_height_px: 32, font_scale: 0.9 },
  comfortable: { spacing_px: 8, gap_px: 12, padding_px: 14, row_height_px: 44, font_scale: 1 },
  spacious: { spacing_px: 14, gap_px: 20, padding_px: 22, row_height_px: 56, font_scale: 1.15 },
};

export interface DensityClaim {
  enabled: boolean;
  mode: string;
  spacing_px: number;
  gap_px: number;
  padding_px: number;
  row_height_px: number;
  font_scale: number;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface DensityVerdict {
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
  "enabled", "mode", "spacing_px", "gap_px", "padding_px",
  "row_height_px", "font_scale", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份密度声明. 精确键集 (多余/缺失/同形字/零宽/全角伪装
 *  键一律拒); enabled 严格 boolean; mode 三档白名单; spacing/gap/
 *  padding/row_height 有限数限内; font_scale 有限数 0.8..1.4 (字符串
 *  数/NaN/Infinity/boolean 冒充数一律拒); 档位数值须与该档预设对版
 *  (compact 不许配 spacious 数值); facade_ready/accepted 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateDensityClaim(input: unknown): DensityVerdict {
  const defects: string[] = [];
  const done = (): DensityVerdict => ({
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
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const modeOk = "mode" in rec &&
    (DENSITY_MODES as readonly string[]).includes(rec.mode as string);
  if ("mode" in rec && !modeOk) {
    defects.push("mode-not-allowed");
  }
  const ranged: Array<[string, number, number]> = [
    ["spacing_px", DENSITY_LIMITS.spacing_px_min, DENSITY_LIMITS.spacing_px_max],
    ["gap_px", DENSITY_LIMITS.gap_px_min, DENSITY_LIMITS.gap_px_max],
    ["padding_px", DENSITY_LIMITS.padding_px_min, DENSITY_LIMITS.padding_px_max],
    ["row_height_px", DENSITY_LIMITS.row_height_px_min, DENSITY_LIMITS.row_height_px_max],
    ["font_scale", DENSITY_LIMITS.font_scale_min, DENSITY_LIMITS.font_scale_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if (modeOk) {
    const preset = DENSITY_PRESETS[rec.mode as DensityMode];
    for (const k of Object.keys(preset) as Array<keyof typeof preset>) {
      if (k in rec && isFiniteNumber(rec[k]) && rec[k] !== preset[k]) {
        defects.push(`${k}-preset-mismatch`);
      }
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

/** 当前实盘默认声明: comfortable 档, 唯一合法形状之一, 供组装后过
 *  validateDensityClaim. */
export function currentDensityClaim(): DensityClaim {
  return {
    enabled: true,
    mode: "comfortable",
    ...DENSITY_PRESETS.comfortable,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 密度 CSS 变量串: 输入先过严格校验, 不合法或 enabled=false 返回
 *  空串 (fail-closed, 不假装已调密度). */
export function densityCssVars(claim: unknown): string {
  if (!validateDensityClaim(claim).ok) return "";
  const c = claim as DensityClaim;
  if (!c.enabled) return "";
  return [
    `--density-spacing:${c.spacing_px}px`,
    `--density-gap:${c.gap_px}px`,
    `--density-padding:${c.padding_px}px`,
    `--density-row-height:${c.row_height_px}px`,
    `--density-font-scale:${c.font_scale}`,
  ].join(";");
}

/** 规划密度: opts 精确键集严格校验, mode 决定整套预设数值.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitDensity(opts: {
  mode?: string; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["mode", "reducedMotion"]);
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
  const mode = opts.mode ?? "comfortable";
  if (!(DENSITY_MODES as readonly string[]).includes(mode)) {
    return fail("mode-not-allowed");
  }
  const claim: DensityClaim = {
    enabled: true,
    mode,
    ...DENSITY_PRESETS[mode as DensityMode],
    facade_ready: false,
    accepted: false,
    price: null,
  };
  const verdict = validateDensityClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css_vars: densityCssVars(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: `界面密度 ${mode} · 行高 ${claim.row_height_px}px · 字号倍率 ${claim.font_scale}`,
  };
}
