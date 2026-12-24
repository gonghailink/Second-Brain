// Cockpit color flow core — 全息光流层 + 严格校验 (James 2026-12-23
// 奢侈又强大; 2026-12-24 全息是堆砌出来的: 星云/玻璃/光流/发光
// 大脑/星点分层, 本核只管光流一层: 色相沿渐变缓慢流动). Pure
// logic, no bindings, no external assets. Facade is NOT finished:
// facade_ready pinned strictly false, any claim otherwise rejected —
// 未完成不冒充. accepted=false, price=null until Commander
// acceptance / James pricing. Not deployed.
export const COLOR_FLOW_DIRECTIONS = [
  "cw", "ccw", "linear-x", "linear-y",
] as const;
export type ColorFlowDirection = (typeof COLOR_FLOW_DIRECTIONS)[number];

export const COLOR_FLOW_LIMITS = {
  hue_start_min: 0, hue_start_max: 360,
  hue_span_min: 0, hue_span_max: 180,
  period_ms_min: 1000, period_ms_max: 30000,
  stops_min: 2, stops_max: 8,
  opacity_min: 0, opacity_max: 1,
  saturation_min: 0, saturation_max: 100,
  lightness_min: 0, lightness_max: 100,
} as const;

export interface ColorFlowClaim {
  enabled: boolean;
  hue_start: number;
  hue_span: number;
  period_ms: number;
  stops: number;
  opacity: number;
  saturation: number;
  lightness: number;
  direction: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface ColorFlowVerdict {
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
  "enabled", "hue_start", "hue_span", "period_ms", "stops", "opacity",
  "saturation", "lightness", "direction",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份光流声明. 精确键集 (多余/缺失/同形字/零宽/全角
 *  伪装键一律拒, 折叠后查重); enabled 严格 boolean; hue_start
 *  0..360 / hue_span 0..180 / opacity 0..1 / saturation 与
 *  lightness 0..100 有限数; period_ms 整数 1000..30000; stops
 *  整数 2..8 (字符串数/NaN/Infinity/boolean/浮点冒充一律拒);
 *  direction 须在白名单; facade_ready/accepted 恒严格 false;
 *  price 恒 null. Fail-closed, 不抛错. */
export function validateColorFlowClaim(input: unknown): ColorFlowVerdict {
  const defects: string[] = [];
  const done = (): ColorFlowVerdict => ({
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
  const ranged: Array<[string, number, number]> = [
    ["hue_start", COLOR_FLOW_LIMITS.hue_start_min,
      COLOR_FLOW_LIMITS.hue_start_max],
    ["hue_span", COLOR_FLOW_LIMITS.hue_span_min,
      COLOR_FLOW_LIMITS.hue_span_max],
    ["opacity", COLOR_FLOW_LIMITS.opacity_min,
      COLOR_FLOW_LIMITS.opacity_max],
    ["saturation", COLOR_FLOW_LIMITS.saturation_min,
      COLOR_FLOW_LIMITS.saturation_max],
    ["lightness", COLOR_FLOW_LIMITS.lightness_min,
      COLOR_FLOW_LIMITS.lightness_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  const intRanged: Array<[string, number, number]> = [
    ["period_ms", COLOR_FLOW_LIMITS.period_ms_min,
      COLOR_FLOW_LIMITS.period_ms_max],
    ["stops", COLOR_FLOW_LIMITS.stops_min, COLOR_FLOW_LIMITS.stops_max],
  ];
  for (const [k, lo, hi] of intRanged) {
    if (k in rec && (!isFiniteNumber(rec[k]) ||
        !Number.isInteger(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("direction" in rec &&
      !(COLOR_FLOW_DIRECTIONS as readonly string[]).includes(
        rec.direction as string)) {
    defects.push("direction-not-allowed");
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

/** 当前默认声明: 深蓝紫光流缓流, 唯一合法形状. */
export function currentColorFlowClaim(): ColorFlowClaim {
  return {
    enabled: true,
    hue_start: 230,
    hue_span: 90,
    period_ms: 12000,
    stops: 5,
    opacity: 0.55,
    saturation: 85,
    lightness: 62,
    direction: "cw",
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 光流渐变串: 输入先过严格校验; 未启用/opacity=0/非法返回空串
 *  (fail-closed, 不假装有光). 色相自 hue_start 沿 hue_span 均布
 *  stops 个色标 (ccw 反向), 首尾同色闭环防跳变; cw/ccw 出
 *  conic-gradient, linear-x/y 出 linear-gradient. */
export function colorFlowGradient(claim: unknown): string {
  if (!validateColorFlowClaim(claim).ok) return "";
  const c = claim as ColorFlowClaim;
  if (!c.enabled || c.opacity === 0) return "";
  const sign = c.direction === "ccw" ? -1 : 1;
  const parts: string[] = [];
  for (let i = 0; i < c.stops; i++) {
    const t = c.stops === 1 ? 0 : i / (c.stops - 1);
    const hue = ((c.hue_start + sign * c.hue_span * t) % 360 + 360) % 360;
    const pct = Math.round(t * 10000) / 100;
    parts.push(
      `hsla(${Math.round(hue * 100) / 100}, ${c.saturation}%, ` +
      `${c.lightness}%, ${c.opacity}) ${pct}%`);
  }
  if (c.direction === "linear-x") {
    return `linear-gradient(90deg, ${parts.join(", ")})`;
  }
  if (c.direction === "linear-y") {
    return `linear-gradient(180deg, ${parts.join(", ")})`;
  }
  return `conic-gradient(from 0deg, ${parts.join(", ")})`;
}

/** 规划光流: opts 精确键集严格校验. reducedMotion=true 关流动
 *  (enabled 落 false, 不冒充静止也流动); 非法输入返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitColorFlow(opts: {
  enabled?: boolean; hueStart?: number; hueSpan?: number;
  periodMs?: number; stops?: number; opacity?: number;
  saturation?: number; lightness?: number; direction?: string;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "enabled", "hueStart", "hueSpan", "periodMs", "stops", "opacity",
    "saturation", "lightness", "direction", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.enabled !== undefined && typeof opts.enabled !== "boolean") {
    return fail("enabled-must-be-boolean");
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: ColorFlowClaim = {
    ...currentColorFlowClaim(),
    ...(opts.enabled !== undefined ? { enabled: opts.enabled } : {}),
    ...(opts.hueStart !== undefined ? { hue_start: opts.hueStart } : {}),
    ...(opts.hueSpan !== undefined ? { hue_span: opts.hueSpan } : {}),
    ...(opts.periodMs !== undefined ? { period_ms: opts.periodMs } : {}),
    ...(opts.stops !== undefined ? { stops: opts.stops } : {}),
    ...(opts.opacity !== undefined ? { opacity: opts.opacity } : {}),
    ...(opts.saturation !== undefined
      ? { saturation: opts.saturation } : {}),
    ...(opts.lightness !== undefined ? { lightness: opts.lightness } : {}),
    ...(opts.direction !== undefined ? { direction: opts.direction } : {}),
    ...(opts.reducedMotion === true ? { enabled: false } : {}),
  };
  const verdict = validateColorFlowClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    gradient: colorFlowGradient(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `光流开 · ${claim.direction} · 色相 ${claim.hue_start}+${claim.hue_span} · ${claim.period_ms}ms 一圈`
      : "光流关（静止，不冒充流动）",
  };
}
