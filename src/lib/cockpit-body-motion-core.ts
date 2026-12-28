// Body motion layer 7 (光流动效入本体 2026-12-23):
// circuit light pulses travel ALONG the single-face
// border frame traces inside #cockpit-control-room —
// no longer a fixed full-screen demo overlay. Reuses
// the body-frame traces as light paths and the motion-
// light anti-dizzy caps (single source, no duplicate
// organs). Whole screen no solid edge, pointer-events
// none, visible toggle, reduced-motion static glow.
// price=null, not deployed.
import { planCockpitBodyFrame } from "./cockpit-body-frame-core";
import { MOTION_LIGHT_CAPS } from "./cockpit-motion-light-core";
import { BACKDROP_COLUMN_IDS, BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";


// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent, accessors never invoked,
// ghost/hidden/symbol keys reject the whole input.
type OwnSnap = { ok: true; fields: Map<string, unknown> } | { ok: false };
function ownSnapshot(input: unknown, allowed: ReadonlySet<string>): OwnSnap {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false };
  const fields = new Map<string, unknown>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string" || !allowed.has(k)) return { ok: false };
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) return { ok: false };
    fields.set(k, d.value);
  }
  return { ok: true, fields };
}
function cleanSeed(v: unknown): v is string {
  return typeof v === "string" && v.length <= 128 &&
    !/[\uD800-\uDFFF\uFFFD\u0000-\u001F\u007F]/.test(
      v.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ""));
}
export type BodyMotionDensity = "basic" | "luxury";

export function planCockpitBodyMotion(opts: {
  density?: BodyMotionDensity; motion?: boolean;
  reducedMotion?: boolean; seed?: string;
} = {}) {
  const snap = ownSnapshot(opts,
    new Set(["density", "motion", "reducedMotion", "seed"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_body_motion_input", price: null };
  const density = snap.fields.get("density") ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  const motionIn = snap.fields.get("motion");
  if (motionIn !== undefined && typeof motionIn !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  const reducedIn = snap.fields.get("reducedMotion");
  if (reducedIn !== undefined && typeof reducedIn !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const seedIn = snap.fields.get("seed");
  if (seedIn !== undefined && typeof seedIn !== "string")
    return { ok: false as const, reason: "seed_must_be_string", price: null };
  if (typeof seedIn === "string" && seedIn !== "" && !cleanSeed(seedIn))
    return { ok: false as const, reason: "invalid_seed", price: null };
  const frame = planCockpitBodyFrame({
    density, motion: motionIn as boolean | undefined,
    reducedMotion: reducedIn as boolean | undefined,
    seed: (seedIn as string) || "nexus-body-frame",
  });
  if (!frame.ok) return { ok: false as const, reason: frame.reason, price: null };
  // Frame traces become the light paths: pulses run the
  // border circuit itself, vias glow as nodes.
  const paths = frame.traces.map((t) => {
    let length = 0;
    for (let i = 1; i < t.points.length; i++)
      length += Math.hypot(t.points[i].x - t.points[i - 1].x,
        t.points[i].y - t.points[i - 1].y);
    return {
      points: t.points, vias: t.vias, tint: t.tint,
      width: t.width, alpha: t.alpha, phase: t.pulse_phase,
      length: Math.round(length * 10000) / 10000,
    };
  });
  const pulsesPerPath = density === "luxury" ? 1 : 1;
  const pulsesTotal = Math.min(paths.length * pulsesPerPath,
    MOTION_LIGHT_CAPS.max_pulses_total);
  const motionEnabled = frame.motion_enabled;
  return {
    ok: true as const, density,
    layer: 7 as const, layer_name: "body_motion" as const,
    mode: "single_face" as const, side_columns: 0,
    target_id: BACKDROP_TARGET_ID,
    column_ids: [...BACKDROP_COLUMN_IDS],
    // Rides with the frame (z2) above columns (z1);
    // touch passes straight through.
    z_index: 2, frame_z_index: 0, column_z_index: 1, backdrop_z_index: 0,
    pointer_events: "none" as const,
    position: "absolute" as const, inset: 0, overflow: "hidden" as const,
    solid_fill: false, solid_border: false,
    paths, path_count: paths.length, via_count: frame.via_count,
    pulses_per_path: pulsesPerPath, pulses_total: pulsesTotal,
    speed: Math.min(density === "luxury" ? 0.08 : 0.05,
      MOTION_LIGHT_CAPS.max_speed),
    pulse_size: density === "luxury" ? 3.2 : 2.2,
    trail: density === "luxury" ? 0.16 : 0.1,
    node_glow: density === "luxury" ? 0.55 : 0.35,
    caps: { ...MOTION_LIGHT_CAPS },
    motion_enabled: motionEnabled, flow_enabled: motionEnabled,
    toggle_label: "光流",
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      `本体第七层 · 光流接单面边框 · ${paths.length} 条边框光路 · ${pulsesTotal} 颗光脉（防晕限速）` +
      (motionEnabled ? "" : " · 静止微光（减少动态）"),
    price: null, purchasable: false,
  };
}

// ---- merged increment (liudi-merge-push2-1224): strict-validation core appended, origin implementation above preserved ----
// Cockpit body motion core — 全息动感 + 严格校验 (James 2026-12-23
// 奢侈又强大/全息触摸动感; 2026-12-24 指挥官: 全息是堆砌出来的).
// Pure logic, no bindings: transition/parallax/tilt/pulse parameters the
// client renders on the cockpit body. Facade is NOT finished:
// facade_ready pinned strictly false, any claim otherwise rejected —
// 未完成不冒充. accepted=false, price=null until Commander acceptance /
// James pricing. Not deployed.
export const BODY_MOTION_EASINGS = [
  "ease", "ease-in-out", "cubic-bezier(0.22,1,0.36,1)",
  "cubic-bezier(0.34,1.56,0.64,1)", "linear",
] as const;
export type BodyMotionEasing = (typeof BODY_MOTION_EASINGS)[number];

export const BODY_MOTION_LIMITS = {
  duration_ms_min: 0, duration_ms_max: 2000,
  delay_ms_min: 0, delay_ms_max: 1000,
  parallax_px_min: 0, parallax_px_max: 40,
  tilt_deg_min: 0, tilt_deg_max: 12,
  pulse_hz_min: 0, pulse_hz_max: 2,
} as const;

export interface BodyMotionClaim {
  enabled: boolean;
  duration_ms: number;
  delay_ms: number;
  easing: string;
  parallax_px: number;
  tilt_deg: number;
  pulse_hz: number;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface BodyMotionVerdict {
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
  "enabled", "duration_ms", "delay_ms", "easing", "parallax_px",
  "tilt_deg", "pulse_hz", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份动效声明. 精确键集 (多余/缺失/同形字/零宽/全角伪装
 *  键一律拒); enabled 严格 boolean; duration_ms/delay_ms 整数且在限内;
 *  parallax_px/tilt_deg/pulse_hz 有限数且在限内 (字符串数/NaN/
 *  Infinity/boolean 冒充数一律拒); easing 须在白名单; facade_ready/
 *  accepted 恒严格 false; price 恒 null. Fail-closed, 不抛错. */
export function validateBodyMotionClaim(input: unknown): BodyMotionVerdict {
  const defects: string[] = [];
  const done = (): BodyMotionVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const snap = ownSnapshot(input, ALLOWED_KEYS);
  const rec: Record<string, unknown> = Object.create(null);
  if (snap.ok) for (const [k, v] of snap.fields) rec[k] = v;
  else {
    for (const k of Reflect.ownKeys(input)) {
      if (typeof k !== "string" || !ALLOWED_KEYS.has(k))
        defects.push(`bad-key:${String(k)}`);
    }
  }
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
  const intRanged: Array<[string, number, number]> = [
    ["duration_ms", BODY_MOTION_LIMITS.duration_ms_min, BODY_MOTION_LIMITS.duration_ms_max],
    ["delay_ms", BODY_MOTION_LIMITS.delay_ms_min, BODY_MOTION_LIMITS.delay_ms_max],
  ];
  for (const [k, lo, hi] of intRanged) {
    if (k in rec) {
      const v = rec[k];
      if (!isFiniteNumber(v) || !Number.isInteger(v) || v < lo || v > hi) {
        defects.push(`${k}-out-of-range`);
      }
    }
  }
  const ranged: Array<[string, number, number]> = [
    ["parallax_px", BODY_MOTION_LIMITS.parallax_px_min, BODY_MOTION_LIMITS.parallax_px_max],
    ["tilt_deg", BODY_MOTION_LIMITS.tilt_deg_min, BODY_MOTION_LIMITS.tilt_deg_max],
    ["pulse_hz", BODY_MOTION_LIMITS.pulse_hz_min, BODY_MOTION_LIMITS.pulse_hz_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("easing" in rec &&
      !(BODY_MOTION_EASINGS as readonly string[]).includes(rec.easing as string)) {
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

/** 当前实盘默认声明: 唯一合法形状, 供组装后过 validateBodyMotionClaim. */
export function currentBodyMotionClaim(): BodyMotionClaim {
  return {
    enabled: true,
    duration_ms: 420,
    delay_ms: 0,
    easing: BODY_MOTION_EASINGS[2],
    parallax_px: 14,
    tilt_deg: 4,
    pulse_hz: 0.5,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 动效 CSS: transition 串 + 视差/倾斜上限 + 脉冲周期. 输入先过严格
 *  校验, 不合法或 enabled=false 返回静止值 (fail-closed). */
export function bodyMotionCss(claim: unknown): {
  transition: string; parallax_px: number; tilt_deg: number;
  pulse_period_ms: number;
} {
  const still = { transition: "none", parallax_px: 0, tilt_deg: 0, pulse_period_ms: 0 };
  if (!validateBodyMotionClaim(claim).ok) return still;
  const snap = ownSnapshot(claim, ALLOWED_KEYS);
  if (!snap.ok) return still;
  const c = Object.fromEntries(snap.fields) as unknown as BodyMotionClaim;
  if (!c.enabled || c.duration_ms === 0) return still;
  return {
    transition: `transform ${c.duration_ms}ms ${c.easing} ${c.delay_ms}ms, ` +
      `opacity ${c.duration_ms}ms ${c.easing} ${c.delay_ms}ms`,
    parallax_px: c.parallax_px,
    tilt_deg: c.tilt_deg,
    pulse_period_ms: c.pulse_hz === 0 ? 0 : Math.round(1000 / c.pulse_hz),
  };
}

/** 规划动效: opts 精确键集严格校验, reducedMotion 关全部动效.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitBodyMotionStrict(opts: {
  durationMs?: number; delayMs?: number; easing?: string;
  parallaxPx?: number; tiltDeg?: number; pulseHz?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "durationMs", "delayMs", "easing", "parallaxPx", "tiltDeg",
    "pulseHz", "reducedMotion",
  ]);
  const snap = ownSnapshot(opts, allowed);
  if (!snap.ok) return fail("invalid_body_motion_input");
  const get = (k: string) => snap.fields.get(k);
  if (get("reducedMotion") !== undefined &&
      typeof get("reducedMotion") !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: BodyMotionClaim = {
    ...currentBodyMotionClaim(),
    enabled: !((get("reducedMotion") as boolean | undefined) ?? false),
    ...(get("durationMs") !== undefined ? { duration_ms: get("durationMs") as number } : {}),
    ...(get("delayMs") !== undefined ? { delay_ms: get("delayMs") as number } : {}),
    ...(get("easing") !== undefined ? { easing: get("easing") as string } : {}),
    ...(get("parallaxPx") !== undefined ? { parallax_px: get("parallaxPx") as number } : {}),
    ...(get("tiltDeg") !== undefined ? { tilt_deg: get("tiltDeg") as number } : {}),
    ...(get("pulseHz") !== undefined ? { pulse_hz: get("pulseHz") as number } : {}),
  };
  const verdict = validateBodyMotionClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    css: bodyMotionCss(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `全息动感 ${claim.duration_ms}ms · 视差 ${claim.parallax_px}px · 倾斜 ${claim.tilt_deg}°`
      : "动效静止（减少动态）",
  };
}
