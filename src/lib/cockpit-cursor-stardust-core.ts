// Cursor stardust (光标星尘 2026-12-23): stardust trail behind
// the pointer + magnetic hover lift on cockpit cards. Pure
// physics/geometry core; canvas client renders only. Touch
// pointers (no fine pointer) get neither effect, reduced-motion
// disables both. price=null, not deployed.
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
export function planCockpitCursorStardust(opts: {
  density?: StardustDensity; motion?: boolean;
  reducedMotion?: boolean; pointerFine?: boolean; seed?: string;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  for (const [k, v] of [["motion", opts.motion],
    ["reducedMotion", opts.reducedMotion], ["pointerFine", opts.pointerFine]] as const)
    if (v !== undefined && typeof v !== "boolean")
      return { ok: false as const, reason: `${k}_must_be_boolean`, price: null };
  const p = PARAMS[density];
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  const pointerFine = opts.pointerFine ?? true;
  const enabled = motionEnabled && pointerFine;
  return {
    ok: true as const, density, ...p, tints: [...STARDUST_TINTS],
    seed: opts.seed || "nexus-cursor-stardust",
    motion_enabled: motionEnabled, pointer_fine: pointerFine,
    trail_enabled: enabled, magnet_enabled: enabled,
    card_selector: ".panel, [data-cockpit-card]",
    summary_zh: enabled
      ? `光标星尘拖尾 · 上限 ${p.max_particles} 粒 · 卡片磁吸悬浮（半径 ${p.magnet_radius_px}px）`
      : pointerFine ? "星尘静止（减少动态）" : "触摸指针无星尘拖尾与磁吸",
    price: null, purchasable: false,
  };
}
