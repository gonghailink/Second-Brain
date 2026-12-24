// Body frame layer 2 (奢侈层入本体第二层 2026-12-23):
// cyan circuit light-vein frame mounted INSIDE the
// control-room main interface (#cockpit-control-room),
// at the background layer (z0, above nebula by DOM order,
// below columns/panels/brain/buttons) as a holographic underlay — whole screen no solid edge,
// pointer-events none, never blocks touch. Reuses the
// luxury-frame generator (single source, no duplicate
// organs). Pure config core; SVG client renders only.
// price=null, not deployed.
import { planCockpitLuxuryFrame } from "./cockpit-luxury-frame-core";
import { BACKDROP_COLUMN_IDS, BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";

export type BodyFrameDensity = "basic" | "luxury";

export function planCockpitBodyFrame(opts: {
  density?: BodyFrameDensity; motion?: boolean;
  reducedMotion?: boolean; seed?: string;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  if (opts.seed !== undefined && typeof opts.seed !== "string")
    return { ok: false as const, reason: "seed_must_be_string", price: null };
  const frame = planCockpitLuxuryFrame({
    density, motion: opts.motion, reducedMotion: opts.reducedMotion,
    seed: opts.seed || "nexus-body-frame",
  });
  if (!frame.ok) return { ok: false as const, reason: frame.reason, price: null };
  return {
    ok: true as const, density,
    layer: 2 as const, layer_name: "body_frame" as const,
    target_id: BACKDROP_TARGET_ID,
    column_ids: [...BACKDROP_COLUMN_IDS],
    // Border line at the BOTTOM layer (掌舵人令): z0 with
    // backdrop, DOM order above nebula, below columns (z1)
    // and every panel/brain/button -- never presses content.
    z_index: 0, backdrop_z_index: 0, column_z_index: 1,
    pointer_events: "none" as const,
    position: "absolute" as const, inset: 0, overflow: "hidden" as const,
    solid_fill: false, solid_border: false,
    traces: frame.traces, trace_count: frame.trace_count,
    via_count: frame.via_count, corners: frame.corners,
    frame_inset: frame.inset, rail: frame.rail, glow: frame.glow,
    prominence: frame.prominence,
    pulse_ms: frame.pulse_ms, motion_enabled: frame.motion_enabled,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      `本体第二层 · 青光纹边框接控制室 · 光纹 ${frame.trace_count} 条 · 焊点 ${frame.via_count} · 四角锚` +
      (frame.motion_enabled ? " · 光脉巡行" : " · 静止（减少动态）"),
    price: null, purchasable: false,
  };
}

// ---- merged increment (liudi-merge-push2-1224): strict-validation core appended, origin implementation above preserved ----
// Cockpit body frame core — 本体边框堆叠 + 严格校验 (James 2026-12-23
// 奢侈又强大; 2026-12-24 指挥官: 全息是堆砌出来的). Pure logic, no
// bindings: border + corner radius + inset shadow stack the CSS client
// renders around the cockpit body. Facade is NOT finished: facade_ready
// pinned strictly false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const BODY_FRAME_TINTS = [
  "#22d3ee", "#67e8f9", "#a5f3fc", "#818cf8", "#fbbf24",
] as const;
export type BodyFrameTint = (typeof BODY_FRAME_TINTS)[number];

export const BODY_FRAME_STYLES = ["solid", "circuit", "porthole"] as const;
export type BodyFrameStyle = (typeof BODY_FRAME_STYLES)[number];

export const BODY_FRAME_LIMITS = {
  border_px_min: 0, border_px_max: 8,
  corner_radius_px_min: 0, corner_radius_px_max: 64,
  inset_px_min: 0, inset_px_max: 48,
  opacity_min: 0, opacity_max: 1,
} as const;

export interface BodyFrameClaim {
  enabled: boolean;
  border_px: number;
  corner_radius_px: number;
  inset_px: number;
  opacity: number;
  tint: string;
  style: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface BodyFrameVerdict {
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
  "enabled", "border_px", "corner_radius_px", "inset_px", "opacity",
  "tint", "style", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份本体边框声明. 精确键集 (多余/缺失/同形字/零宽/全角
 *  伪装键一律拒); enabled 严格 boolean; border_px 有限数 0..8;
 *  corner_radius_px 0..64; inset_px 0..48; opacity 0..1 (字符串数/
 *  NaN/Infinity/boolean 冒充数一律拒); tint/style 须在白名单;
 *  facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateBodyFrameClaim(input: unknown): BodyFrameVerdict {
  const defects: string[] = [];
  const done = (): BodyFrameVerdict => ({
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
    ["border_px", BODY_FRAME_LIMITS.border_px_min, BODY_FRAME_LIMITS.border_px_max],
    ["corner_radius_px", BODY_FRAME_LIMITS.corner_radius_px_min, BODY_FRAME_LIMITS.corner_radius_px_max],
    ["inset_px", BODY_FRAME_LIMITS.inset_px_min, BODY_FRAME_LIMITS.inset_px_max],
    ["opacity", BODY_FRAME_LIMITS.opacity_min, BODY_FRAME_LIMITS.opacity_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("tint" in rec &&
      !(BODY_FRAME_TINTS as readonly string[]).includes(rec.tint as string)) {
    defects.push("tint-not-allowed");
  }
  if ("style" in rec &&
      !(BODY_FRAME_STYLES as readonly string[]).includes(rec.style as string)) {
    defects.push("style-not-allowed");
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

/** 当前实盘默认声明: 唯一合法形状, 供组装后过 validateBodyFrameClaim. */
export function currentBodyFrameClaim(): BodyFrameClaim {
  return {
    enabled: true,
    border_px: 1.5,
    corner_radius_px: 24,
    inset_px: 16,
    opacity: 0.55,
    tint: BODY_FRAME_TINTS[0],
    style: "porthole",
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

/** 堆叠边框 CSS: border + 圆角 + 内嵌阴影两层 (近层实、远层衰减).
 *  输入先过严格校验, 不合法或 enabled=false 返回空串 (fail-closed). */
export function bodyFrameCss(claim: unknown): string {
  if (!validateBodyFrameClaim(claim).ok) return "";
  const c = claim as BodyFrameClaim;
  if (!c.enabled || c.opacity === 0) return "";
  const [r, g, b] = hexToRgb(c.tint);
  const line = c.style === "circuit" ? "dashed" : "solid";
  const near = (c.opacity).toFixed(4);
  const far = (c.opacity * 0.45).toFixed(4);
  return [
    `border:${c.border_px}px ${line} rgba(${r},${g},${b},${near})`,
    `border-radius:${c.corner_radius_px}px`,
    `box-shadow:inset 0 0 ${c.inset_px}px rgba(${r},${g},${b},${near}),` +
      `inset 0 0 ${c.inset_px * 2.5}px rgba(${r},${g},${b},${far})`,
  ].join(";");
}

/** 规划边框: opts 精确键集严格校验, reducedMotion 关边框辉光.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitBodyFrameStrict(opts: {
  borderPx?: number; cornerRadiusPx?: number; insetPx?: number;
  opacity?: number; tint?: string; style?: string; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "borderPx", "cornerRadiusPx", "insetPx", "opacity", "tint", "style",
    "reducedMotion",
  ]);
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
  const claim: BodyFrameClaim = {
    ...currentBodyFrameClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.borderPx !== undefined ? { border_px: opts.borderPx } : {}),
    ...(opts.cornerRadiusPx !== undefined
      ? { corner_radius_px: opts.cornerRadiusPx } : {}),
    ...(opts.insetPx !== undefined ? { inset_px: opts.insetPx } : {}),
    ...(opts.opacity !== undefined ? { opacity: opts.opacity } : {}),
    ...(opts.tint !== undefined ? { tint: opts.tint } : {}),
    ...(opts.style !== undefined ? { style: opts.style } : {}),
  };
  const verdict = validateBodyFrameClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css: bodyFrameCss(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `本体边框 ${claim.style} · 线宽 ${claim.border_px}px · 圆角 ${claim.corner_radius_px}px · 内嵌 ${claim.inset_px}px`
      : "边框静止（减少动态）",
  };
}
