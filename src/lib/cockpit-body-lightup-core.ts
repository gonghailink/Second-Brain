// Body lightup layer 4 (点亮时刻入本体 2026-12-23):
// switch-on / tier-upgrade glow ceremony mounted INSIDE
// the control-room main interface (#cockpit-control-room)
// above backdrop/columns/frame — expanding rings from the
// brain center, switch cyan / tier gold, pointer-events
// none, never blocks touch. Moments come from the existing
// lightup ledger face (single source, no duplicate organ);
// this core only plans the in-body ceremony geometry.
// Sound off by default; reduced-motion static glow.
// price=null, not deployed.
import { lightupGlow } from "./membership-lightup-moment-core";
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
export type BodyLightupDensity = "basic" | "luxury";
export type BodyLightupKind = "switch_on" | "tier_upgrade";

export function planCockpitBodyLightup(opts: {
  density?: BodyLightupDensity; kind?: BodyLightupKind;
  motion?: boolean; reducedMotion?: boolean;
} = {}) {
  const snap = ownSnapshot(opts,
    new Set(["density", "kind", "motion", "reducedMotion"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_body_lightup_input", price: null };
  const density = snap.fields.get("density") ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  const kind = snap.fields.get("kind") ?? "switch_on";
  if (kind !== "switch_on" && kind !== "tier_upgrade")
    return { ok: false as const, reason: "unknown_kind", price: null };
  const motionIn = snap.fields.get("motion");
  if (motionIn !== undefined && typeof motionIn !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  const reducedIn = snap.fields.get("reducedMotion");
  if (reducedIn !== undefined && typeof reducedIn !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const glow = lightupGlow(kind);
  const motionEnabled = motionIn !== false && reducedIn !== true;
  const rings = density === "luxury" ? glow.rings : Math.max(2, glow.rings - 1);
  return {
    ok: true as const, density, kind,
    layer: 4 as const, layer_name: "body_lightup" as const,
    target_id: BACKDROP_TARGET_ID,
    column_ids: [...BACKDROP_COLUMN_IDS],
    center: { x: 0.5, y: 0.5 },
    z_index: 3, frame_z_index: 0, column_z_index: 1, backdrop_z_index: 0,
    pointer_events: "none" as const,
    position: "absolute" as const, inset: 0, overflow: "hidden" as const,
    solid_fill: false, solid_border: false,
    color: glow.color, duration_ms: glow.duration_ms,
    ring_count: rings,
    ring_delay_ms: motionEnabled ? 220 : 0,
    pulse: motionEnabled ? glow.pulse : "static_glow",
    motion_enabled: motionEnabled,
    sound: false as const,
    // Ceremony plays once per pending moment from the
    // lightup ledger face, then marks seen via existing
    // lightup_moment_seen — never replayed, never invented.
    moment_source: "lightup_moment_face" as const,
    seen_action: "lightup_moment_seen" as const,
    plays_once_per_moment: true,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      `本体第四层 · 点亮时刻接控制室 · ${kind === "tier_upgrade" ? "升档金光" : "开关青光"}` +
      ` · ${rings} 圈扩散` + (motionEnabled ? "" : " · 静止光晕（减少动态）"),
    price: null, purchasable: false,
  };
}

// ---- merged increment (liudi-merge-push2-1224): strict-validation core appended, origin implementation above preserved ----
// Cockpit body lightup core — 发光大脑/知识星点点亮 + 严格校验
// (James 2026-12-23 奢侈又强大: 中间发光大脑、闪光点是用户知识库图谱;
// 2026-12-24 指挥官: 全息是堆砌出来的). Pure logic, no bindings:
// deterministic star-point glow field the canvas/CSS client renders over
// the cockpit body. Facade is NOT finished: facade_ready pinned strictly
// false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const BODY_LIGHTUP_HUES = [
  "#7dd3fc", "#a78bfa", "#f0abfc", "#5eead4", "#fda4af",
] as const;
export type BodyLightupHue = (typeof BODY_LIGHTUP_HUES)[number];

export const BODY_LIGHTUP_LIMITS = {
  stars_min: 0, stars_max: 240,
  glow_radius_px_min: 0, glow_radius_px_max: 64,
  intensity_min: 0, intensity_max: 1,
  twinkle_hz_min: 0, twinkle_hz_max: 4,
} as const;

export interface BodyLightupClaim {
  enabled: boolean;
  stars: number;
  glow_radius_px: number;
  intensity: number;
  twinkle_hz: number;
  hue: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface BodyLightupVerdict {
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
  "enabled", "stars", "glow_radius_px", "intensity", "twinkle_hz",
  "hue", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份点亮声明. 精确键集 (多余/缺失/同形字/零宽/全角伪装
 *  键一律拒); enabled 严格 boolean; stars 整数 0..240; glow_radius_px
 *  有限数 0..64; intensity 有限数 0..1; twinkle_hz 有限数 0..4
 *  (字符串数/NaN/Infinity/boolean 冒充数一律拒); hue 须在白名单;
 *  facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateBodyLightupClaim(input: unknown): BodyLightupVerdict {
  const defects: string[] = [];
  const done = (): BodyLightupVerdict => ({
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
  if (!snap.ok) {
    for (const k of Reflect.ownKeys(input as object)) {
      if (typeof k !== "string" || !ALLOWED_KEYS.has(k))
        defects.push(`bad-key:${String(k)}`);
    }
    for (const k of ALLOWED_KEYS) defects.push(`missing:${k}`);
    return done();
  }
  for (const [k, v] of snap.fields) rec[k] = v;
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
  if ("stars" in rec) {
    const v = rec.stars;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < BODY_LIGHTUP_LIMITS.stars_min ||
        v > BODY_LIGHTUP_LIMITS.stars_max) {
      defects.push("stars-out-of-range");
    }
  }
  const ranged: Array<[string, number, number]> = [
    ["glow_radius_px", BODY_LIGHTUP_LIMITS.glow_radius_px_min, BODY_LIGHTUP_LIMITS.glow_radius_px_max],
    ["intensity", BODY_LIGHTUP_LIMITS.intensity_min, BODY_LIGHTUP_LIMITS.intensity_max],
    ["twinkle_hz", BODY_LIGHTUP_LIMITS.twinkle_hz_min, BODY_LIGHTUP_LIMITS.twinkle_hz_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("hue" in rec &&
      !(BODY_LIGHTUP_HUES as readonly string[]).includes(rec.hue as string)) {
    defects.push("hue-not-allowed");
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

/** 当前实盘默认声明: 唯一合法形状, 供组装后过 validateBodyLightupClaim. */
export function currentBodyLightupClaim(): BodyLightupClaim {
  return {
    enabled: true,
    stars: 120,
    glow_radius_px: 18,
    intensity: 0.85,
    twinkle_hz: 1.2,
    hue: BODY_LIGHTUP_HUES[0],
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

/** 点亮星场: 确定性伪随机 (固定种子 LCG, 同声明同星图) 生成 CSS
 *  box-shadow 串, 每颗星一个光晕点, 透明度随序号衰减. 输入先过
 *  严格校验, 不合法或 enabled=false 或 stars/intensity 为 0 返回
 *  空串 (fail-closed). */
export function bodyLightupField(claim: unknown): string {
  if (!validateBodyLightupClaim(claim).ok) return "";
  const snap = ownSnapshot(claim, ALLOWED_KEYS);
  if (!snap.ok) return "";
  const c = Object.fromEntries(snap.fields) as unknown as BodyLightupClaim;
  if (!c.enabled || c.stars === 0 || c.intensity === 0) return "";
  const [r, g, b] = hexToRgb(c.hue);
  let seed = 0x9e3779b9;
  const next = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const parts: string[] = [];
  for (let i = 0; i < c.stars; i++) {
    const x = Math.floor(next() * 1000);
    const y = Math.floor(next() * 600);
    const alpha = c.intensity * (1 - 0.5 * (i / c.stars));
    parts.push(
      `${x}px ${y}px ${c.glow_radius_px}px 0 rgba(${r},${g},${b},${alpha.toFixed(4)})`,
    );
  }
  return parts.join(", ");
}

/** 规划点亮: opts 精确键集严格校验, reducedMotion 停闪烁 (星点静止
 *  保留). 非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitBodyLightupStrict(opts: {
  stars?: number; glowRadiusPx?: number; intensity?: number;
  twinkleHz?: number; hue?: string; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  const allowed = new Set([
    "stars", "glowRadiusPx", "intensity", "twinkleHz", "hue", "reducedMotion",
  ]);
  const snap = ownSnapshot(opts, allowed);
  if (!snap.ok) return fail("invalid_body_lightup_input");
  const get = (k: string) => snap.fields.get(k);
  const reducedIn = get("reducedMotion");
  if (reducedIn !== undefined && typeof reducedIn !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: BodyLightupClaim = {
    ...currentBodyLightupClaim(),
    ...(get("stars") !== undefined ? { stars: get("stars") as number } : {}),
    ...(get("glowRadiusPx") !== undefined ? { glow_radius_px: get("glowRadiusPx") as number } : {}),
    ...(get("intensity") !== undefined ? { intensity: get("intensity") as number } : {}),
    ...(get("twinkleHz") !== undefined ? { twinkle_hz: get("twinkleHz") as number } : {}),
    ...(get("hue") !== undefined ? { hue: get("hue") as string } : {}),
    ...(reducedIn ? { twinkle_hz: 0 } : {}),
  };
  const verdict = validateBodyLightupClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    field: bodyLightupField(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.twinkle_hz > 0
      ? `知识星点点亮 ${claim.stars} 颗 · 光晕 ${claim.glow_radius_px}px · 闪烁 ${claim.twinkle_hz}Hz`
      : `知识星点点亮 ${claim.stars} 颗 · 静止（减少动态）`,
  };
}
