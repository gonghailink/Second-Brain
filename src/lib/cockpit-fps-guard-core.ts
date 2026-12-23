// Facade FPS guard (门面性能帧率 2026-12-23, 掌舵人: 门面
// 必须达效): 7000-particle glowing brain must never jank the
// facade. Five degradation tiers cut particle budget / DPR /
// bloom passes together; hysteresis + cooldown stop tier
// flapping. Pure config + decision core; client samples real
// rAF frame times (EMA) and applies the tier. The brain shape
// survives every tier (stride sampling, never a smaller brain).
// price=null, not deployed.
export type FpsDensity = "basic" | "luxury";
export interface FpsTier {
  tier: number; name: string;
  particle_budget: number; dpr_cap: number;
  bloom_passes: number; frame_skip: number;
}
// Tier 0 = full luxury facade. Each step down sheds the
// priciest work first: particles, then pixels, then bloom.
export const FPS_TIERS: FpsTier[] = [
  { tier: 0, name: "full", particle_budget: 7000, dpr_cap: 2, bloom_passes: 5, frame_skip: 0 },
  { tier: 1, name: "balanced", particle_budget: 4200, dpr_cap: 1.5, bloom_passes: 3, frame_skip: 0 },
  { tier: 2, name: "basic", particle_budget: 2800, dpr_cap: 1.25, bloom_passes: 2, frame_skip: 0 },
  { tier: 3, name: "lite", particle_budget: 1600, dpr_cap: 1, bloom_passes: 1, frame_skip: 0 },
  { tier: 4, name: "survival", particle_budget: 800, dpr_cap: 1, bloom_passes: 0, frame_skip: 1 },
];
export const FPS_GUARD = {
  target_fps: 60,
  // Hysteresis band: degrade below 45, recover only above 57 —
  // the 12fps dead zone is what stops oscillation.
  degrade_below_fps: 45,
  severe_below_fps: 30,
  recover_above_fps: 57,
  sample_window_ms: 1000,
  ema_alpha: 0.08,
  // A tier change must hold this long before the next one;
  // recovery waits longer (prove headroom, don't bounce).
  degrade_cooldown_ms: 2000,
  recover_cooldown_ms: 6000,
} as const;
const CAP_TIER: Record<FpsDensity, number> = { luxury: 0, basic: 2 };
export function planCockpitFpsGuard(opts: {
  density?: FpsDensity; motion?: boolean; reducedMotion?: boolean;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const motionOn = opts.motion !== false && !opts.reducedMotion;
  // Reduced motion / motion off: one static frame, cheapest
  // tier that still shows the whole brain shape.
  const startTier = motionOn ? CAP_TIER[density] : FPS_TIERS.length - 1;
  return {
    ok: true as const, price: null, density,
    model: "fps_guard" as const,
    source: "cockpit-glow-brain" as const, earth: false as const,
    tiers: FPS_TIERS.map((t) => ({ ...t })),
    tier_count: FPS_TIERS.length,
    cap_tier: CAP_TIER[density],
    start_tier: startTier,
    guard: { ...FPS_GUARD },
    motion: motionOn,
  };
}
// Pure tier decision. Client feeds EMA fps + ms since the last
// tier change; returns the tier to run now. Severe jank drops
// two tiers at once (facade first, pride later); recovery
// climbs one tier at a time and never above the density cap.
export function decideFpsTier(input: {
  fps: number; tier: number; sinceChangeMs: number;
  density?: FpsDensity;
}): { tier: number; action: "hold" | "degrade" | "degrade_severe" | "recover" } {
  const cap = CAP_TIER[input.density ?? "luxury"];
  const cur = Math.min(FPS_TIERS.length - 1, Math.max(cap, Math.floor(input.tier) || 0));
  const fps = Number.isFinite(input.fps) ? input.fps : 0;
  const since = Number.isFinite(input.sinceChangeMs) ? input.sinceChangeMs : 0;
  if (fps < FPS_GUARD.severe_below_fps && since >= FPS_GUARD.degrade_cooldown_ms / 2) {
    const next = Math.min(FPS_TIERS.length - 1, cur + 2);
    if (next !== cur) return { tier: next, action: "degrade_severe" };
  }
  if (fps < FPS_GUARD.degrade_below_fps && since >= FPS_GUARD.degrade_cooldown_ms) {
    const next = Math.min(FPS_TIERS.length - 1, cur + 1);
    if (next !== cur) return { tier: next, action: "degrade" };
  }
  if (fps > FPS_GUARD.recover_above_fps && since >= FPS_GUARD.recover_cooldown_ms) {
    const next = Math.max(cap, cur - 1);
    if (next !== cur) return { tier: next, action: "recover" };
  }
  return { tier: cur, action: "hold" };
}
