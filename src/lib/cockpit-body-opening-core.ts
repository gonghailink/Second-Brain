// Body opening layer 4 (开舱仪式入本体 2026-12-23): the
// login three-phase ceremony (starmap converge -> badge
// ignite -> hatch open) mounted as an overlay INSIDE the
// first-screen control room (#cockpit-control-room), above
// backdrop z0 / columns z1 / frame z2 / starmap touch z1.
// Hatch-open fades the overlay out and reveals the three
// columns; skip always allowed; reduced-motion reveals
// instantly; once per login session, replay allowed from
// the demo section. Ceremony config is the existing
// planCockpitOpeningCeremony single source (no duplicate
// organ). Pure config core; client renders only.
// price=null, not deployed.
import { BACKDROP_COLUMN_IDS, BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";
import {
  planCockpitOpeningCeremony, type CeremonyTier,
} from "./cockpit-opening-ceremony-core";
import { planCockpitFullscreenNav } from "./cockpit-fullscreen-nav-core";

export const BODY_OPENING_OVERLAY_CLASS = "cockpit-body-opening";

export function planCockpitBodyOpening(opts: {
  tier?: CeremonyTier; admin?: boolean; firstLogin?: boolean;
  motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const ceremony = planCockpitOpeningCeremony(opts);
  if (!ceremony.ok) return ceremony;
  const fullscreenNav = planCockpitFullscreenNav({
    motion: opts.motion, reducedMotion: opts.reducedMotion,
  });
  if (!fullscreenNav.ok) return fullscreenNav;
  return {
    ok: true as const,
    layer: 4 as const, layer_name: "body_opening" as const,
    target_id: BACKDROP_TARGET_ID,
    overlay_class: BODY_OPENING_OVERLAY_CLASS,
    column_ids: [...BACKDROP_COLUMN_IDS],
    // Fullscreen hologram ceremony (开舱仪式入整屏):
    // fixed over the whole viewport, above floating nav,
    // transparent hologram (brain starmap shows through),
    // hatch reveal uncovers the single-face fullscreen.
    fullscreen: true,
    width: fullscreenNav.fullscreen.width,
    height: fullscreenNav.fullscreen.height,
    edge_to_edge: fullscreenNav.fullscreen.edge_to_edge,
    nav_z_index: fullscreenNav.nav.z_index,
    z_index: fullscreenNav.nav.z_index + 20, // 80: above panel buttons 70, no tie
    backdrop_z_index: 0, column_z_index: 1,
    frame_z_index: 0, starmap_z_index: 1,
    position: "fixed" as const, inset: 0,
    hologram: {
      transparent: true, backdrop_blur_px: 6,
      stage_glow: true, colorful: true,
      hatch_doors: 2, safe_area: true,
    },
    greeting_en: opts.firstLogin ? "Welcome aboard" : "Welcome back",
    skip_label_en: "Skip",
    overflow: "hidden" as const,
    solid_fill: false, solid_border: false,
    pointer_events_during: "auto" as const,
    pointer_events_after: "none" as const,
    skip_target_px: 44,
    reveal: {
      on: "hatch_open" as const,
      fade_ms: ceremony.motion_enabled ? 700 : 0,
      scale_from: ceremony.motion_enabled ? 1.04 : 1,
      uncovers: "fullscreen_single_face" as const,
      remove_after: true,
    },
    // Mobile auto-disperse: on narrow screens the opening
    // layer must scatter away by itself at a hard cap, even
    // if rAF is throttled and the ceremony never reports
    // done -- no tap on Skip required to reach the cockpit.
    // Cap is 1800ms, NOT the full 3000ms ceremony: the trial
    // mobile screenshot still showed the mask because users
    // (and screenshots) had to wait out the whole ceremony
    // plus fade. Scatter starts at 1.8s, gone by 2.4s.
    mobile_auto_dismiss: {
      breakpoint_px: 767,
      auto: true,
      requires_tap: false,
      max_hold_ms: ceremony.motion_enabled
        ? Math.min(ceremony.total_ms, 1800) : 0,
      disperse_ms: ceremony.motion_enabled ? 600 : 0,
      disperse: "scale_blur_fade" as const,
    },
    once_per_session: true,
    session_key: "cockpit-opening-done",
    replay_allowed: true,
    ceremony,
    motion_enabled: ceremony.motion_enabled,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      `本体第四层 · 开舱仪式接主界面首屏 · ${ceremony.summary_zh}` +
      " · 舱门开启后显露整屏单面全息",
    price: null, purchasable: false,
  };
}

// ---- merged increment (liudi-merge-push2-1224): strict-validation core appended, origin implementation above preserved ----
// Cockpit body opening core — 本体光圈开启堆叠 + 严格校验 (James
// 2026-12-23 奢侈又强大; 2026-12-24 指挥官: 全息是堆砌出来的).
// Pure logic, no bindings: aperture reveal (iris/curtain/portal) +
// glow ring the CSS client stacks over the cockpit body on entry.
// Distinct from cockpit-opening-ceremony-core (badge ceremony).
// Facade is NOT finished: facade_ready pinned strictly false, any
// claim otherwise rejected — 未完成不冒充. accepted=false,
// price=null until Commander acceptance / James pricing. Not deployed.
export const BODY_OPENING_TINTS = [
  "#22d3ee", "#67e8f9", "#a5f3fc", "#818cf8", "#fbbf24",
] as const;
export type BodyOpeningTint = (typeof BODY_OPENING_TINTS)[number];

export const BODY_OPENING_SHAPES = ["iris", "curtain", "portal"] as const;
export type BodyOpeningShape = (typeof BODY_OPENING_SHAPES)[number];

export const BODY_OPENING_EASINGS = [
  "ease-out", "ease-in-out", "cubic-bezier(0.22,1,0.36,1)",
] as const;
export type BodyOpeningEasing = (typeof BODY_OPENING_EASINGS)[number];

export const BODY_OPENING_LIMITS = {
  aperture_pct_min: 0, aperture_pct_max: 100,
  duration_ms_min: 0, duration_ms_max: 4000,
  delay_ms_min: 0, delay_ms_max: 2000,
  glow_px_min: 0, glow_px_max: 64,
  opacity_min: 0, opacity_max: 1,
} as const;

export interface BodyOpeningClaim {
  enabled: boolean;
  aperture_pct: number;
  duration_ms: number;
  delay_ms: number;
  glow_px: number;
  opacity: number;
  tint: string;
  shape: string;
  easing: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface BodyOpeningVerdict {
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
  "enabled", "aperture_pct", "duration_ms", "delay_ms", "glow_px",
  "opacity", "tint", "shape", "easing", "facade_ready", "accepted",
  "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份本体光圈开启声明. 精确键集 (多余/缺失/同形字/零宽/
 *  全角伪装键一律拒); enabled 严格 boolean; aperture_pct 有限数
 *  0..100; duration_ms 0..4000; delay_ms 0..2000; glow_px 0..64;
 *  opacity 0..1 (字符串数/NaN/Infinity/boolean 冒充数一律拒);
 *  tint/shape/easing 须在白名单; facade_ready/accepted 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateBodyOpeningClaim(
  input: unknown,
): BodyOpeningVerdict {
  const defects: string[] = [];
  const done = (): BodyOpeningVerdict => ({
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
    ["aperture_pct", BODY_OPENING_LIMITS.aperture_pct_min,
      BODY_OPENING_LIMITS.aperture_pct_max],
    ["duration_ms", BODY_OPENING_LIMITS.duration_ms_min,
      BODY_OPENING_LIMITS.duration_ms_max],
    ["delay_ms", BODY_OPENING_LIMITS.delay_ms_min,
      BODY_OPENING_LIMITS.delay_ms_max],
    ["glow_px", BODY_OPENING_LIMITS.glow_px_min,
      BODY_OPENING_LIMITS.glow_px_max],
    ["opacity", BODY_OPENING_LIMITS.opacity_min,
      BODY_OPENING_LIMITS.opacity_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("tint" in rec &&
      !(BODY_OPENING_TINTS as readonly string[]).includes(rec.tint as string)) {
    defects.push("tint-not-allowed");
  }
  if ("shape" in rec &&
      !(BODY_OPENING_SHAPES as readonly string[]).includes(rec.shape as string)) {
    defects.push("shape-not-allowed");
  }
  if ("easing" in rec &&
      !(BODY_OPENING_EASINGS as readonly string[]).includes(
        rec.easing as string)) {
    defects.push("easing-not-allowed");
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

/** 当前实盘默认声明: 唯一合法形状, 供组装后过 validateBodyOpeningClaim. */
export function currentBodyOpeningClaim(): BodyOpeningClaim {
  return {
    enabled: true,
    aperture_pct: 72,
    duration_ms: 1200,
    delay_ms: 120,
    glow_px: 24,
    opacity: 0.6,
    tint: BODY_OPENING_TINTS[0],
    shape: "iris",
    easing: "cubic-bezier(0.22,1,0.36,1)",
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

/** 堆叠开启 CSS: clip-path 光圈 (iris 圆/portal 椭圆/curtain 左右
 *  内缩) + 光晕环两层 (近层实、远层衰减) + transition 时长/延迟/
 *  缓动. 输入先过严格校验, 不合法或 enabled=false 返回空串
 *  (fail-closed). */
export function bodyOpeningCss(claim: unknown): string {
  if (!validateBodyOpeningClaim(claim).ok) return "";
  const c = claim as BodyOpeningClaim;
  if (!c.enabled || c.opacity === 0 || c.aperture_pct === 0) return "";
  const [r, g, b] = hexToRgb(c.tint);
  const near = (c.opacity).toFixed(4);
  const far = (c.opacity * 0.45).toFixed(4);
  const clip = c.shape === "curtain"
    ? `inset(0 ${(100 - c.aperture_pct) / 2}% 0 ${(100 - c.aperture_pct) / 2}%)`
    : c.shape === "portal"
      ? `ellipse(${c.aperture_pct}% ${c.aperture_pct * 0.72}% at 50% 50%)`
      : `circle(${c.aperture_pct}% at 50% 50%)`;
  return [
    `clip-path:${clip}`,
    `box-shadow:0 0 ${c.glow_px}px rgba(${r},${g},${b},${near}),` +
      `0 0 ${c.glow_px * 2.5}px rgba(${r},${g},${b},${far})`,
    `transition:clip-path ${c.duration_ms}ms ${c.easing} ${c.delay_ms}ms`,
  ].join(";");
}

/** 规划开启: opts 精确键集严格校验, reducedMotion 关开启动画.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitBodyOpeningStrict(opts: {
  aperturePct?: number; durationMs?: number; delayMs?: number;
  glowPx?: number; opacity?: number; tint?: string; shape?: string;
  easing?: string; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "aperturePct", "durationMs", "delayMs", "glowPx", "opacity", "tint",
    "shape", "easing", "reducedMotion",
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
  const claim: BodyOpeningClaim = {
    ...currentBodyOpeningClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.aperturePct !== undefined
      ? { aperture_pct: opts.aperturePct } : {}),
    ...(opts.durationMs !== undefined ? { duration_ms: opts.durationMs } : {}),
    ...(opts.delayMs !== undefined ? { delay_ms: opts.delayMs } : {}),
    ...(opts.glowPx !== undefined ? { glow_px: opts.glowPx } : {}),
    ...(opts.opacity !== undefined ? { opacity: opts.opacity } : {}),
    ...(opts.tint !== undefined ? { tint: opts.tint } : {}),
    ...(opts.shape !== undefined ? { shape: opts.shape } : {}),
    ...(opts.easing !== undefined ? { easing: opts.easing } : {}),
  };
  const verdict = validateBodyOpeningClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css: bodyOpeningCss(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `本体开启 ${claim.shape} · 光圈 ${claim.aperture_pct}% · ${claim.duration_ms}ms`
      : "开启静止（减少动态）",
  };
}
