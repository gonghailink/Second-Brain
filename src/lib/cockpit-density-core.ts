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
  sellable: 0;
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

// Own-face snapshot: only own enumerable data descriptors count,
// read once. Inherited fields read absent (never impersonate a
// declared density claim), accessors are never invoked, and
// hidden/symbol/ghost keys reject by name.
type OwnSnap = {
  fields: Map<string, unknown>;
  defects: string[];
};
function ownSnapshot(
  input: unknown, allowed: ReadonlySet<string>,
  exactCase = true,
): OwnSnap | null {
  if (typeof input !== "object" || input === null ||
      Array.isArray(input)) return null;
  const fields = new Map<string, unknown>();
  const defects: string[] = [];
  const seen = new Set<string>();
  let keys: PropertyKey[];
  try {
    keys = Reflect.ownKeys(input);
  } catch {
    return { fields, defects: ["snapshot-failed"] };
  }
  for (const k of keys) {
    if (typeof k !== "string") {
      defects.push(`bad-key:${String(k)}`);
      continue;
    }
    const folded = foldKey(k);
    const canonical = exactCase ? k === folded
      : k.toLowerCase() === folded;
    if (!canonical || !allowed.has(k)) {
      defects.push(`bad-key:${k}`);
    }
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
    let d: PropertyDescriptor | undefined;
    try {
      d = Object.getOwnPropertyDescriptor(input, k);
    } catch {
      defects.push(`bad-key:${k}`);
      continue;
    }
    if (!d || !d.enumerable) {
      defects.push(`bad-key:${k}`);
      continue;
    }
    if (!("value" in d)) {
      defects.push(`accessor:${k}`);
      continue;
    }
    if (allowed.has(k) && canonical) fields.set(k, d.value);
  }
  return { fields, defects };
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份密度声明. 精确键集 (多余/缺失/同形字/零宽/全角伪装
 *  键一律拒); enabled 严格 boolean; mode 三档白名单; spacing/gap/
 *  padding/row_height 有限数限内; font_scale 有限数 0.8..1.4 (字符串
 *  数/NaN/Infinity/boolean 冒充数一律拒); 档位数值须与该档预设对版
 *  (compact 不许配 spacious 数值); facade_ready/accepted 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
function validateWithFields(input: unknown): {
  verdict: DensityVerdict;
  fields: Map<string, unknown>;
} {
  const snap = ownSnapshot(input, ALLOWED_KEYS);
  if (!snap) {
    return {
      verdict: {
        ok: false, facade_ready: false, sellable: 0,
        defects: ["not-object"],
      },
      fields: new Map(),
    };
  }
  const defects = [...snap.defects];
  const rec = snap.fields;
  const done = () => ({
    verdict: {
      ok: defects.length === 0,
      facade_ready: false as const,
      sellable: 0 as const,
      defects,
    },
    fields: rec,
  });
  for (const k of ALLOWED_KEYS) {
    if (!rec.has(k) && !defects.includes(`accessor:${k}`)) {
      defects.push(`missing:${k}`);
    }
  }
  if (rec.has("enabled") && typeof rec.get("enabled") !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const modeOk = rec.has("mode") &&
    typeof rec.get("mode") === "string" &&
    (DENSITY_MODES as readonly string[]).includes(
      rec.get("mode") as string);
  if (rec.has("mode") && !modeOk) {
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
    const v = rec.get(k);
    if (rec.has(k) && (!isFiniteNumber(v) || v < lo || v > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if (modeOk) {
    const preset = DENSITY_PRESETS[rec.get("mode") as DensityMode];
    for (const k of Object.keys(preset) as Array<keyof typeof preset>) {
      const v = rec.get(k);
      if (rec.has(k) && isFiniteNumber(v) && v !== preset[k]) {
        defects.push(`${k}-preset-mismatch`);
      }
    }
  }
  if (rec.has("facade_ready") && rec.get("facade_ready") !== false) {
    defects.push("facade-claimed-ready");
  }
  if (rec.has("accepted") && rec.get("accepted") !== false) {
    defects.push("accepted-claimed");
  }
  if (rec.has("price") && rec.get("price") !== null) {
    defects.push("price-claimed");
  }
  return done();
}

export function validateDensityClaim(input: unknown): DensityVerdict {
  return validateWithFields(input).verdict;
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
 *  空串 (fail-closed, 不假装已调密度). 只吃校验同一快照, 不再
 *  回读原对象. */
export function densityCssVars(claim: unknown): string {
  const { verdict, fields } = validateWithFields(claim);
  if (!verdict.ok) return "";
  if (fields.get("enabled") !== true) return "";
  return [
    `--density-spacing:${fields.get("spacing_px")}px`,
    `--density-gap:${fields.get("gap_px")}px`,
    `--density-padding:${fields.get("padding_px")}px`,
    `--density-row-height:${fields.get("row_height_px")}px`,
    `--density-font-scale:${fields.get("font_scale")}`,
  ].join(";");
}

/** 规划密度: opts 精确键集严格校验, mode 决定整套预设数值.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitDensity(opts: {
  mode?: string; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({
      ok: false as const, reason, facade_ready: false as const,
      sellable: 0 as const, price: null,
    });
  const allowed = new Set(["mode", "reducedMotion"]);
  // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡;
  // 继承字段读缺席, accessor/hidden/symbol/ghost 整单拒.
  const snap = ownSnapshot(opts, allowed, false);
  if (!snap) return fail("opts-not-object");
  if (snap.defects.length > 0) return fail(snap.defects[0]);
  const reducedMotion = snap.fields.get("reducedMotion");
  if (reducedMotion !== undefined &&
      typeof reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const mode: unknown = snap.fields.get("mode") ?? "comfortable";
  if (typeof mode !== "string" ||
      !(DENSITY_MODES as readonly string[]).includes(mode)) {
    return fail("mode-not-allowed");
  }
  const claim: DensityClaim = {
    enabled: true,
    mode: mode as DensityMode,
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
    sellable: 0 as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: `界面密度 ${mode} · 行高 ${claim.row_height_px}px · 字号倍率 ${claim.font_scale}`,
  };
}
