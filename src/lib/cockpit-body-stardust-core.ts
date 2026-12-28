// Body stardust layer 6 (光标星尘卡片磁吸入本体
// 2026-12-23): cursor stardust trail + magnetic card hover
// wired INTO the single-face main interface
// (#cockpit-control-room) — trail canvas lives inside the
// face (absolute, pointer-events none, above backdrop/
// frame, below nothing interactive), magnet acts only on
// in-face button-panel cards/buttons, never the whole page.
// Physics from existing cursor-stardust core (single
// source). Touch pointer / reduced-motion = both off.
// price=null, not deployed.
import { planCockpitCursorStardust } from "./cockpit-cursor-stardust-core";
import { BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";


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
  if (typeof v !== "string" || v.length === 0 || v.length > 128) return false;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c < 0x20 || c === 0x7f || c === 0xfffd) return false;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = v.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return false;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}

export const BODY_STARDUST_CARD_SELECTOR =
  ".cockpit-button-panel, .cockpit-panel-buttons button, [data-cockpit-card]";

export function planCockpitBodyStardust(opts: {
  density?: "basic" | "luxury"; motion?: boolean;
  reducedMotion?: boolean; pointerFine?: boolean; seed?: string;
} = {}) {
  const snap = ownSnapshot(opts, new Set(
    ["density", "motion", "reducedMotion", "pointerFine", "seed"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_body_stardust_input", price: null };
  const seed = snap.fields.get("seed");
  if (seed !== undefined && !cleanSeed(seed))
    return { ok: false as const, reason: "invalid_seed", price: null };
  const base = planCockpitCursorStardust({
    density: snap.fields.get("density") as never,
    motion: snap.fields.get("motion") as never,
    reducedMotion: snap.fields.get("reducedMotion") as never,
    pointerFine: snap.fields.get("pointerFine") as never,
    seed: seed as never,
  });
  if (!base.ok) return base;
  return {
    ...base,
    // Extra star layer deleted: no cursor stardust trail;
    // knowledge-graph points are the stars (2026-12-24 02:30).
    trail_enabled: false,
    layer: 6 as const, layer_name: "body_stardust" as const,
    target_id: BACKDROP_TARGET_ID,
    layout_mode: "single_face" as const, side_columns: 0,
    // Scoped to the single face: no global .panel magnet,
    // no fixed full-page canvas.
    card_selector: BODY_STARDUST_CARD_SELECTOR,
    canvas_position: "absolute" as const, inset: 0,
    z_index: 3, pointer_events: "none" as const,
    organ: "CockpitCursorStardust" as const,
    asset_source: "procedural" as const,
    external_assets: [] as string[],
    summary_zh:
      `本体第六层 · 光标星尘+卡片磁吸接单面主界面 · ` +
      `上限 ${base.max_particles} 粒 · 磁吸半径 ${base.magnet_radius_px}px` +
      (base.trail_enabled ? "" : " · 触摸/减少动态静止"),
  };
}

// ---- merged increment (liudi-merge-push2-1224): strict-validation core appended, origin implementation above preserved ----
// Cockpit body stardust core — 本体星尘层 + 严格校验 (James 2026-12-23
// 奢侈又强大; 2026-12-24 指挥官: 全息是堆砌出来的). Pure logic, no
// bindings: ambient twinkling stardust layer stacked over the cockpit
// body (distinct from the cursor trail). Facade is NOT finished:
// facade_ready pinned strictly false, any claim otherwise rejected —
// 未完成不冒充. accepted=false, price=null until Commander acceptance /
// James pricing. Not deployed.
export const BODY_STARDUST_TINTS = [
  "#a5f3fc", "#67e8f9", "#e0e7ff", "#fde68a", "#fbcfe8",
] as const;
export type BodyStardustTint = (typeof BODY_STARDUST_TINTS)[number];

export const BODY_STARDUST_LIMITS = {
  count_min: 0, count_max: 600,
  size_px_min: 0.5, size_px_max: 4,
  twinkle_ms_min: 800, twinkle_ms_max: 6000,
  opacity_min: 0, opacity_max: 1,
} as const;

export interface BodyStardustClaim {
  enabled: boolean;
  count: number;
  size_px: number;
  twinkle_ms: number;
  opacity: number;
  tint: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface BodyStardustVerdict {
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
  "enabled", "count", "size_px", "twinkle_ms", "opacity", "tint",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份星尘声明. 精确键集 (多余/缺失/同形字/零宽/全角伪装
 *  键一律拒); enabled 严格 boolean; count 整数 0..600; twinkle_ms
 *  整数 800..6000; size_px 有限数 0.5..4; opacity 有限数 0..1
 *  (字符串数/NaN/Infinity/boolean 冒充数一律拒); tint 须在白名单;
 *  facade_ready/accepted 恒严格 false; price 恒 null. Fail-closed,
 *  不抛错. */
export function validateBodyStardustClaim(input: unknown): BodyStardustVerdict {
  const defects: string[] = [];
  const done = (): BodyStardustVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const snap = ownSnapshot(input, ALLOWED_KEYS);
  if (!snap.ok) {
    // Ghost/hidden/symbol/accessor/folded keys: named defects,
    // inherited fields never count as present.
    for (const k of Reflect.ownKeys(input)) {
      if (typeof k !== "string" || foldKey(k) !== k || !ALLOWED_KEYS.has(k))
        defects.push(`bad-key:${String(k)}`);
      else {
        const d = Object.getOwnPropertyDescriptor(input, k);
        if (!d || !d.enumerable || !("value" in d)) defects.push(`bad-key:${k}`);
      }
    }
    if (defects.length === 0) defects.push("bad-key:unknown");
    return done();
  }
  const rec: Record<string, unknown> = Object.create(null);
  for (const [k, v] of snap.fields) rec[k] = v;
  for (const k of ALLOWED_KEYS) {
    if (!snap.fields.has(k)) defects.push(`missing:${k}`);
  }
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const intRanged: Array<[string, number, number]> = [
    ["count", BODY_STARDUST_LIMITS.count_min, BODY_STARDUST_LIMITS.count_max],
    ["twinkle_ms", BODY_STARDUST_LIMITS.twinkle_ms_min, BODY_STARDUST_LIMITS.twinkle_ms_max],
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
    ["size_px", BODY_STARDUST_LIMITS.size_px_min, BODY_STARDUST_LIMITS.size_px_max],
    ["opacity", BODY_STARDUST_LIMITS.opacity_min, BODY_STARDUST_LIMITS.opacity_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("tint" in rec &&
      !(BODY_STARDUST_TINTS as readonly string[]).includes(rec.tint as string)) {
    defects.push("tint-not-allowed");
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

/** 当前实盘默认声明: 唯一合法形状, 供组装后过 validateBodyStardustClaim. */
export function currentBodyStardustClaim(): BodyStardustClaim {
  return {
    enabled: true,
    count: 180,
    size_px: 1.6,
    twinkle_ms: 3200,
    opacity: 0.85,
    tint: BODY_STARDUST_TINTS[0],
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

export interface BodyStardustParticle {
  x_pct: number;
  y_pct: number;
  size_px: number;
  phase: number;
  tint: string;
}

// Deterministic field: same seed+claim => same particles, so tests
// pin the layer without a live canvas.
function hash01(seed: string, i: number, salt: number): number {
  let h = 2166136261 ^ Math.imul(i + 1, 16777619) ^ Math.imul(salt + 1, 31);
  for (let k = 0; k < seed.length; k++) { h ^= seed.charCodeAt(k); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** 星尘粒子场: 位置/大小/闪烁相位由 seed 确定, tint 在白名单内轮转.
 *  输入先过严格校验, 不合法或 enabled=false/count=0 返回空数组
 *  (fail-closed). seed 非字符串或空串同样返回空数组. */
export function bodyStardustField(
  claim: unknown, seed = "nexus-body-stardust",
): BodyStardustParticle[] {
  if (!cleanSeed(seed)) return [];
  if (!validateBodyStardustClaim(claim).ok) return [];
  const snap = ownSnapshot(claim, ALLOWED_KEYS);
  if (!snap.ok) return [];
  const c = Object.fromEntries(snap.fields) as unknown as BodyStardustClaim;
  if (!c.enabled || c.count === 0 || c.opacity === 0) return [];
  const out: BodyStardustParticle[] = [];
  for (let i = 0; i < c.count; i++) {
    out.push({
      x_pct: hash01(seed, i, 0) * 100,
      y_pct: hash01(seed, i, 1) * 100,
      size_px: c.size_px * (0.5 + hash01(seed, i, 2)),
      phase: hash01(seed, i, 3),
      tint: BODY_STARDUST_TINTS[i % BODY_STARDUST_TINTS.length],
    });
  }
  return out;
}

/** 规划星尘层: opts 精确键集严格校验, reducedMotion 关星尘.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitBodyStardustStrict(opts: {
  count?: number; sizePx?: number; twinkleMs?: number;
  opacity?: number; tint?: string; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  const allowed = new Set([
    "count", "sizePx", "twinkleMs", "opacity", "tint", "reducedMotion",
  ]);
  const snap = ownSnapshot(opts, allowed);
  if (!snap.ok) return fail("invalid_body_stardust_input");
  const f = snap.fields;
  if (f.get("reducedMotion") !== undefined &&
      typeof f.get("reducedMotion") !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: BodyStardustClaim = {
    ...currentBodyStardustClaim(),
    enabled: !(f.get("reducedMotion") ?? false),
    ...(f.get("count") !== undefined ? { count: f.get("count") as number } : {}),
    ...(f.get("sizePx") !== undefined ? { size_px: f.get("sizePx") as number } : {}),
    ...(f.get("twinkleMs") !== undefined ? { twinkle_ms: f.get("twinkleMs") as number } : {}),
    ...(f.get("opacity") !== undefined ? { opacity: f.get("opacity") as number } : {}),
    ...(f.get("tint") !== undefined ? { tint: f.get("tint") as string } : {}),
  };
  const verdict = validateBodyStardustClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    particles: bodyStardustField(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `本体星尘 ${claim.count} 粒 · 闪烁 ${claim.twinkle_ms}ms · 不透明 ${claim.opacity}`
      : "星尘静止（减少动态）",
  };
}
