// Cockpit nebula core — 全息星云背景层 + 严格校验 (2026-12-24
// 最新界面: 星云/光流堆叠, 深蓝玻璃底). Pure logic, no bindings.
// Facade NOT finished: facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
export const NEBULA_PALETTES = [
  "deep-blue", "violet", "aurora", "crimson", "mono",
] as const;
export type NebulaPalette = (typeof NEBULA_PALETTES)[number];

export const NEBULA_BLENDS = [
  "screen", "overlay", "soft-light", "normal",
] as const;

export const NEBULA_LIMITS = {
  layers_min: 1, layers_max: 6,
  hue_start_min: 0, hue_start_max: 360,
  hue_span_min: 0, hue_span_max: 180,
  opacity_min: 0, opacity_max: 1,
  saturation_min: 0, saturation_max: 100,
  lightness_min: 0, lightness_max: 100,
  drift_period_ms_min: 0, drift_period_ms_max: 120000,
} as const;

export interface NebulaClaim {
  enabled: boolean;
  palette: string;
  blend: string;
  layers: number;
  hue_start: number;
  hue_span: number;
  opacity: number;
  saturation: number;
  lightness: number;
  drift_period_ms: number;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface NebulaVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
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
  "enabled", "palette", "blend", "layers", "hue_start", "hue_span",
  "opacity", "saturation", "lightness", "drift_period_ms",
  "facade_ready", "accepted", "price",
]);

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent, accessors never invoked,
// ghost/hidden/symbol keys named bad. Read once, no flip.
function ownFields(input: object): { fields: Map<string, unknown>; bad: string[] } {
  const fields = new Map<string, unknown>(); const bad: string[] = [];
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") { bad.push("bad-key:symbol"); continue; }
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) { bad.push(`bad-key:${k}`); continue; }
    fields.set(k, d.value);
  }
  return { fields, bad };
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验: 精确键集 (多余/缺失/同形字/零宽/全角伪装键拒);
 *  enabled 严格 boolean; palette/blend 白名单; layers 整数 1..6;
 *  hue_start 0..360; hue_span 0..180; opacity 0..1;
 *  saturation/lightness 0..100; drift_period_ms 整数 0..120000
 *  (字符串数/NaN/Infinity/boolean 冒充拒); mono 调色板不许冒充
 *  彩色星云 (saturation 恒 0); facade_ready/accepted 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateNebulaClaim(input: unknown): NebulaVerdict {
  const defects: string[] = [];
  const done = (): NebulaVerdict => ({
    ok: defects.length === 0, facade_ready: false, defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const { fields, bad } = ownFields(input);
  defects.push(...bad);
  const rec = Object.fromEntries(fields) as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of fields.keys()) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k)) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!fields.has(k)) defects.push(`missing:${k}`);
  }
  if (fields.has("enabled") && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if (fields.has("palette") &&
      !(NEBULA_PALETTES as readonly string[]).includes(rec.palette as string)) {
    defects.push("palette-not-allowed");
  }
  if (fields.has("blend") &&
      !(NEBULA_BLENDS as readonly string[]).includes(rec.blend as string)) {
    defects.push("blend-not-allowed");
  }
  const intRanged: Array<[string, number, number]> = [
    ["layers", NEBULA_LIMITS.layers_min, NEBULA_LIMITS.layers_max],
    ["drift_period_ms", NEBULA_LIMITS.drift_period_ms_min, NEBULA_LIMITS.drift_period_ms_max],
  ];
  for (const [k, lo, hi] of intRanged) {
    if (fields.has(k)) {
      const v = rec[k];
      if (!isFiniteNumber(v) || !Number.isInteger(v) || v < lo || v > hi) {
        defects.push(`${k}-out-of-range`);
      }
    }
  }
  const ranged: Array<[string, number, number]> = [
    ["hue_start", NEBULA_LIMITS.hue_start_min, NEBULA_LIMITS.hue_start_max],
    ["hue_span", NEBULA_LIMITS.hue_span_min, NEBULA_LIMITS.hue_span_max],
    ["opacity", NEBULA_LIMITS.opacity_min, NEBULA_LIMITS.opacity_max],
    ["saturation", NEBULA_LIMITS.saturation_min, NEBULA_LIMITS.saturation_max],
    ["lightness", NEBULA_LIMITS.lightness_min, NEBULA_LIMITS.lightness_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (fields.has(k) && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if (rec.palette === "mono" && fields.has("saturation") && rec.saturation !== 0) {
    defects.push("mono-saturation-not-zero");
  }
  if (fields.has("facade_ready") && rec.facade_ready !== false) defects.push("facade-claimed-ready");
  if (fields.has("accepted") && rec.accepted !== false) defects.push("accepted-claimed");
  if (fields.has("price") && rec.price !== null) defects.push("price-claimed");
  return done();
}

export function currentNebulaClaim(): NebulaClaim {
  return {
    enabled: true, palette: "deep-blue", blend: "screen",
    layers: 4, hue_start: 222, hue_span: 68, opacity: 0.55,
    saturation: 82, lightness: 46, drift_period_ms: 36000,
    facade_ready: false, accepted: false, price: null,
  };
}

// 确定性层位置 (百分比), 堆叠不靠随机 — 同声明同画面.
const LAYER_POS: Array<[number, number]> = [
  [22, 30], [74, 24], [58, 72], [30, 82], [86, 62], [12, 58],
];

/** 星云背景 CSS: 多层径向渐变堆叠, 色相在 hue_start..+hue_span
 *  内均布 (越 360 回绕), 透明度逐层衰减. 非法/disabled/
 *  opacity0 返回空串 (fail-closed, 不假装有星云). */
export function nebulaCss(claim: unknown): string {
  if (!validateNebulaClaim(claim).ok) return "";
  const c = Object.fromEntries(ownFields(claim as object).fields) as unknown as NebulaClaim;
  if (!c.enabled || c.opacity === 0) return "";
  const parts: string[] = [];
  for (let i = 0; i < c.layers; i++) {
    const t = c.layers === 1 ? 0 : i / (c.layers - 1);
    const hue = Math.round((c.hue_start + c.hue_span * t) % 360);
    const alpha = c.opacity * Math.pow(0.72, i);
    const [x, y] = LAYER_POS[i];
    parts.push(
      `radial-gradient(circle at ${x}% ${y}%, ` +
      `hsla(${hue},${c.saturation}%,${c.lightness}%,${alpha.toFixed(4)}) 0%, ` +
      `transparent 62%)`,
    );
  }
  return `background:${parts.join(",")};mix-blend-mode:${c.blend}`;
}

export function planCockpitNebula(opts: {
  palette?: string; blend?: string; layers?: number;
  hueStart?: number; hueSpan?: number; opacity?: number;
  saturation?: number; lightness?: number; driftPeriodMs?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "palette", "blend", "layers", "hueStart", "hueSpan", "opacity",
    "saturation", "lightness", "driftPeriodMs", "reducedMotion",
  ]);
  const { fields, bad } = ownFields(opts);
  if (bad.length) return fail("invalid_nebula_input");
  for (const k of fields.keys()) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) return fail(`bad-key:${k}`);
  }
  const o = Object.fromEntries(fields) as typeof opts;
  if (o.reducedMotion !== undefined && typeof o.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: NebulaClaim = {
    ...currentNebulaClaim(),
    ...(o.palette !== undefined ? { palette: o.palette } : {}),
    ...(o.blend !== undefined ? { blend: o.blend } : {}),
    ...(o.layers !== undefined ? { layers: o.layers } : {}),
    ...(o.hueStart !== undefined ? { hue_start: o.hueStart } : {}),
    ...(o.hueSpan !== undefined ? { hue_span: o.hueSpan } : {}),
    ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
    ...(o.saturation !== undefined ? { saturation: o.saturation } : {}),
    ...(o.lightness !== undefined ? { lightness: o.lightness } : {}),
    ...(o.driftPeriodMs !== undefined ? { drift_period_ms: o.driftPeriodMs } : {}),
    // reducedMotion 关漂移, 星云静止保留.
    ...(o.reducedMotion ? { drift_period_ms: 0 } : {}),
  };
  const verdict = validateNebulaClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, css: nebulaCss(claim),
    facade_ready: false as const, accepted: false as const,
    price: null, purchasable: false,
    summary_zh: `星云 ${claim.palette} · ${claim.layers} 层 · 色相 ${claim.hue_start}+${claim.hue_span} · 漂移 ${claim.drift_period_ms}ms`,
  };
}
