// Cursor stardust (光标星尘 2026-12-23): stardust trail behind
// the pointer + magnetic hover lift on cockpit cards. Pure
// physics/geometry core; canvas client renders only. Touch
// pointers (no fine pointer) get neither effect, reduced-motion
// disables both. price=null, sellable=0, not deployed.

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent, accessors never invoked,
// ghost/hidden/symbol keys reject the whole input.
type OwnSnap = { ok: true; fields: Map<string, unknown> } | { ok: false; badKey?: string };
function ownSnapshot(input: unknown, allowed: ReadonlySet<string>): OwnSnap {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false };
  const fields = new Map<string, unknown>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") return { ok: false };
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) return { ok: false };
    if (!allowed.has(k)) return { ok: false, badKey: k };
    fields.set(k, d.value);
  }
  return { ok: true, fields };
}
const deny = (reason: string) =>
  ({ ok: false as const, reason, price: null, sellable: 0 as const, purchasable: false as const });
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
export type StardustDensity = "basic" | "luxury";
const PARAMS: Record<StardustDensity, {
  max_particles: number; emit_per_move: number; life_ms: number;
  size_min: number; size_max: number; magnet_radius_px: number;
  magnet_strength: number; max_tilt_deg: number; lift_px: number;
}> = {
  basic: { max_particles: 40, emit_per_move: 2, life_ms: 700,
    size_min: 1, size_max: 2.4, magnet_radius_px: 90,
    magnet_strength: 0.18, max_tilt_deg: 4, lift_px: 4 },
  luxury: { max_particles: 90, emit_per_move: 4, life_ms: 1100,
    size_min: 1.2, size_max: 3.6, magnet_radius_px: 140,
    magnet_strength: 0.3, max_tilt_deg: 7, lift_px: 8 },
};
export const STARDUST_TINTS = ["#22d3ee", "#67e8f9", "#a5f3fc", "#fbbf24"] as const;

export interface StardustParticle {
  x: number; y: number; vx: number; vy: number;
  born_ms: number; life_ms: number; size: number; tint: string;
}
// Deterministic spawn: same seed+index+pointer => same particle,
// so tests pin the physics without a live cursor.
function hash01(seed: string, i: number, salt: number): number {
  let h = 2166136261 ^ Math.imul(i + 1, 16777619) ^ Math.imul(salt + 1, 31);
  for (let k = 0; k < seed.length; k++) { h ^= seed.charCodeAt(k); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
export function spawnParticles(seed: string, index: number,
  px: number, py: number, pvx: number, pvy: number,
  count: number, lifeMs: number, sizeMin: number, sizeMax: number,
  nowMs: number): StardustParticle[] {
  const out: StardustParticle[] = [];
  for (let i = 0; i < count; i++) {
    const a = hash01(seed, index, i * 4) * Math.PI * 2;
    const spread = 6 + hash01(seed, index, i * 4 + 1) * 22;
    out.push({
      x: px + (hash01(seed, index, i * 4 + 2) - 0.5) * 6,
      y: py + (hash01(seed, index, i * 4 + 3) - 0.5) * 6,
      // inherit a slice of pointer velocity, scatter the rest
      vx: pvx * 0.12 + Math.cos(a) * spread,
      vy: pvy * 0.12 + Math.sin(a) * spread - 14,
      born_ms: nowMs,
      life_ms: lifeMs * (0.6 + hash01(seed, index, i * 4 + 1) * 0.7),
      size: sizeMin + hash01(seed, index, i * 4 + 2) * (sizeMax - sizeMin),
      tint: STARDUST_TINTS[Math.floor(hash01(seed, index, i * 4 + 3) * STARDUST_TINTS.length)],
    });
  }
  return out;
}
// One physics step: drag + gentle upward drift (stardust floats
// up as it fades). Returns null once the particle has expired.
export function stepParticle(p: StardustParticle, nowMs: number, dtMs: number) {
  const age = nowMs - p.born_ms;
  if (age >= p.life_ms) return null;
  const dt = Math.min(dtMs, 50) / 1000, drag = Math.pow(0.12, dt);
  const vx = p.vx * drag, vy = p.vy * drag - 26 * dt;
  return { ...p, x: p.x + vx * dt, y: p.y + vy * dt, vx, vy,
    alpha: Math.sin(Math.PI * Math.min(1, age / p.life_ms)) };
}
// Faster pointer => denser trail, capped; still pointer emits 0.
export function emitCount(speedPxPerSec: number, perMove: number): number {
  if (!Number.isFinite(speedPxPerSec) || speedPxPerSec < 30) return 0;
  return Math.min(perMove * 3, Math.max(1, Math.round(perMove * speedPxPerSec / 600)));
}
export interface CardRect { left: number; top: number; width: number; height: number }
// Magnetic hover: card leans toward the pointer inside the
// magnet radius, tilts on both axes, lifts; outside = identity.
// All outputs clamped so a card can never fly off its slot.
export function magneticTransform(rect: CardRect, px: number, py: number,
  radiusPx: number, strength: number, maxTiltDeg: number, liftPx: number) {
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  const dx = px - cx, dy = py - cy;
  const dist = Math.hypot(dx, dy);
  const reach = Math.max(rect.width, rect.height) / 2 + radiusPx;
  if (dist >= reach) return { active: false, tx: 0, ty: 0, rx: 0, ry: 0, scale: 1, glow: 0 };
  const pull = 1 - dist / reach; // 1 at centre, 0 at reach edge
  const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  return {
    active: true,
    tx: clamp(dx * strength * pull, 14),
    ty: clamp(dy * strength * pull, 14) - liftPx * pull,
    rx: clamp(-(dy / Math.max(1, rect.height / 2)) * maxTiltDeg * pull, maxTiltDeg),
    ry: clamp((dx / Math.max(1, rect.width / 2)) * maxTiltDeg * pull, maxTiltDeg),
    scale: 1 + 0.03 * pull, glow: pull,
  };
}
const OPT_KEYS = new Set(["density", "motion", "reducedMotion", "pointerFine", "seed"]);
export function planCockpitCursorStardust(opts: {
  density?: StardustDensity; motion?: boolean;
  reducedMotion?: boolean; pointerFine?: boolean; seed?: string;
} = {}) {
  // 严格校验 opts: 自有可枚举快照只读一次 (继承不冒充, 隐藏/
  // accessor/symbol 整单拒, 多余/同形字伪装键拒), seed 严字符串.
  // Fail-closed, 不静默修复.
  const snap = ownSnapshot(opts, OPT_KEYS);
  if (!snap.ok) {
    if (snap.badKey !== undefined && cleanKey(snap.badKey))
      return deny(`unknown_field:${snap.badKey}`);
    return deny("invalid_cursor_stardust_input");
  }
  const f = snap.fields;
  const seed = f.get("seed");
  if (seed !== undefined && (typeof seed !== "string"
    || seed.length === 0 || seed.length > 64
    || seed !== seed.trim() || !cleanKey(seed)))
    return deny("bad_seed");
  const density = (f.get("density") ?? "luxury") as StardustDensity;
  if (density !== "basic" && density !== "luxury")
    return deny("unknown_density");
  for (const k of ["motion", "reducedMotion", "pointerFine"] as const) {
    const v = f.get(k);
    if (v !== undefined && typeof v !== "boolean")
      return deny(`${k}_must_be_boolean`);
  }
  const p = PARAMS[density];
  const motionEnabled = ((f.get("motion") as boolean | undefined) ?? true)
    && !((f.get("reducedMotion") as boolean | undefined) ?? false);
  const pointerFine = (f.get("pointerFine") as boolean | undefined) ?? true;
  const enabled = motionEnabled && pointerFine;
  return {
    ok: true as const, density, ...p, tints: [...STARDUST_TINTS],
    seed: (seed as string | undefined) || "nexus-cursor-stardust",
    motion_enabled: motionEnabled, pointer_fine: pointerFine,
    trail_enabled: enabled, magnet_enabled: enabled,
    card_selector: ".panel, [data-cockpit-card]",
    summary_zh: enabled
      ? `光标星尘拖尾 · 上限 ${p.max_particles} 粒 · 卡片磁吸悬浮（半径 ${p.magnet_radius_px}px）`
      : pointerFine ? "星尘静止（减少动态）" : "触摸指针无星尘拖尾与磁吸",
    price: null, sellable: 0 as const, purchasable: false,
  };
}

// ---- 严格校验 (2026-12-24 入仓施工 liudi-inrepo-s3l-1224) ----
// 同形字折叠: 西里尔/希腊/全角/零宽伪装键名规范化后比对.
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
export interface CursorStardustClaim {
  enabled: boolean; density: StardustDensity;
  max_particles: number; emit_per_move: number; life_ms: number;
  size_min: number; size_max: number; magnet_radius_px: number;
  magnet_strength: number; max_tilt_deg: number; lift_px: number;
  trail_enabled: boolean; magnet_enabled: boolean;
  facade_ready: boolean; accepted: boolean;
  purchasable: boolean; price: number | null; sellable: 0;
}
export function currentCursorStardustClaim(): CursorStardustClaim {
  return {
    enabled: true, density: "luxury", ...PARAMS.luxury,
    trail_enabled: true, magnet_enabled: true,
    facade_ready: false, accepted: false, purchasable: false, price: null,
    sellable: 0,
  };
}
const CLAIM_KEYS = new Set([
  "enabled", "density", "max_particles", "emit_per_move", "life_ms",
  "size_min", "size_max", "magnet_radius_px", "magnet_strength",
  "max_tilt_deg", "lift_px", "trail_enabled", "magnet_enabled",
  "facade_ready", "accepted", "purchasable", "price", "sellable",
]);
/** 严格校验光标星尘声明: 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键拒, 折叠查重); enabled/trail/magnet 严
 *  boolean 且关时两效恒关; density 两档白名单; 物理参数须与该档
 *  PARAMS 重算全等 (篡改拒), 字符串数/NaN/Infinity/boolean 冒充
 *  数拒; facade_ready/accepted/purchasable 恒严格 false, price
 *  恒 null — 未完成/未开卖不冒充. Fail-closed 不抛错. */
export function validateCursorStardustClaim(input: unknown):
  { ok: boolean; facade_ready: false; defects: string[] } {
  const defects: string[] = [];
  const done = () => ({ ok: defects.length === 0, facade_ready: false as const, defects });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object"); return done();
  }
  // 自有可枚举快照只读一次: 继承声明不冒充, 隐藏/accessor/symbol
  // 整单拒且 getter 永不调用; 脏键只报类名不回显.
  const seen = new Set<string>();
  const rec: Record<string, unknown> = {};
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") { defects.push("invalid-claim-input"); continue; }
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) {
      defects.push("invalid-claim-input"); continue;
    }
    const f = foldKey(k);
    if (seen.has(f)) defects.push(cleanKey(k) ? `duplicate-folded-key:${k}` : "duplicate-folded-key");
    seen.add(f);
    if (!CLAIM_KEYS.has(k) || f !== k)
      defects.push(cleanKey(k) ? `unknown-field:${k}` : "unknown-field");
    else rec[k] = d.value;
  }
  for (const k of CLAIM_KEYS) if (!(k in rec)) defects.push(`missing-field:${k}`);
  if (defects.length) return done();
  for (const k of ["enabled", "trail_enabled", "magnet_enabled"] as const)
    if (typeof rec[k] !== "boolean") defects.push(`${k}-must-be-boolean`);
  if (rec.density !== "basic" && rec.density !== "luxury")
    defects.push("unknown-density");
  const numKeys = ["max_particles", "emit_per_move", "life_ms", "size_min",
    "size_max", "magnet_radius_px", "magnet_strength", "max_tilt_deg",
    "lift_px"] as const;
  for (const k of numKeys)
    if (typeof rec[k] !== "number" || !Number.isFinite(rec[k] as number))
      defects.push(`${k}-must-be-finite-number`);
  if (defects.length) return done();
  // 参数与档位重算全等: 篡改任一物理量即拒.
  const p = PARAMS[rec.density as StardustDensity];
  for (const k of numKeys)
    if (rec[k] !== p[k]) defects.push(`${k}-param-mismatch`);
  if (rec.enabled === false
    && (rec.trail_enabled !== false || rec.magnet_enabled !== false))
    defects.push("disabled-but-effect-on");
  if (rec.facade_ready !== false) defects.push("facade_ready-must-be-false");
  if (rec.accepted !== false) defects.push("accepted-must-be-false");
  if (rec.purchasable !== false) defects.push("purchasable-must-be-false");
  if (rec.price !== null) defects.push("price-must-be-null");
  if (rec.sellable !== 0) defects.push("sellable-must-be-0");
  return done();
}
