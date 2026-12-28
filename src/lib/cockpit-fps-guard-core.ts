// Facade FPS guard (门面性能帧率 2026-12-23, 掌舵人: 门面
// 必须达效): 7000-particle glowing brain must never jank the
// facade. Five degradation tiers cut particle budget / DPR /
// bloom passes together; hysteresis + cooldown stop tier
// flapping. Pure config + decision core; client samples real
// rAF frame times (EMA) and applies the tier. The brain shape
// survives every tier (stride sampling, never a smaller brain).
// price=null, sellable=0, not deployed.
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
// Own-enumerable snapshot, read once: prototype-inherited
// density/motion/reducedMotion (or fps/tier/sinceChangeMs) used
// to impersonate settings/samples nobody declared, flipping
// getters were judged as one value and applied as another, and
// hidden/symbol ghost keys were swallowed. Only own enumerable
// data descriptors count; accessors are never invoked.
function ownField(obj: unknown, key: string): { present: boolean; value?: unknown } {
  if (!obj || typeof obj !== "object") return { present: false };
  const d = Object.getOwnPropertyDescriptor(obj, key);
  if (!d || !d.enumerable || !("value" in d)) return { present: false };
  return { present: true, value: d.value };
}
function ghostKeys(obj: unknown, allowed: string[]): boolean {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return true;
  return Reflect.ownKeys(obj).some((k) => {
    if (typeof k !== "string" || !allowed.includes(k)) return true;
    const d = Object.getOwnPropertyDescriptor(obj, k);
    return !d?.enumerable;
  });
}
const CAP_TIER: Record<FpsDensity, number> = { luxury: 0, basic: 2 };
export function planCockpitFpsGuard(opts: {
  density?: FpsDensity; motion?: boolean; reducedMotion?: boolean;
} = {}) {
  if (ghostKeys(opts, ["density", "motion", "reducedMotion"]))
    return { ok: false as const, reason: "invalid_fps_guard_input", price: null, sellable: 0 as const, purchasable: false as const };
  const densityF = ownField(opts, "density");
  const motionF = ownField(opts, "motion");
  const reducedF = ownField(opts, "reducedMotion");
  // Present-but-accessor/hidden declared fields are corrupt
  // shapes, not absent defaults (accessor never invoked).
  for (const [key, f, reason] of [
    ["density", densityF, "unknown_density"],
    ["motion", motionF, "motion_must_be_boolean"],
    ["reducedMotion", reducedF, "reduced_motion_must_be_boolean"],
  ] as const) {
    if (!f.present && Object.getOwnPropertyDescriptor(opts, key))
      return { ok: false as const, reason, price: null, sellable: 0 as const, purchasable: false as const };
  }
  const density = densityF.present && densityF.value !== undefined ? densityF.value : "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null, sellable: 0 as const, purchasable: false as const };
  if (motionF.present && motionF.value !== undefined && typeof motionF.value !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null, sellable: 0 as const, purchasable: false as const };
  if (reducedF.present && reducedF.value !== undefined && typeof reducedF.value !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null, sellable: 0 as const, purchasable: false as const };
  const motionOn = motionF.value !== false && !reducedF.value;
  // Reduced motion / motion off: one static frame, cheapest
  // tier that still shows the whole brain shape.
  const startTier = motionOn ? CAP_TIER[density] : FPS_TIERS.length - 1;
  return {
    ok: true as const, price: null, sellable: 0 as const, purchasable: false as const, density,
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
  const densityF = ownField(input, "density");
  const cap = CAP_TIER[densityF.value === "basic" ? "basic" : "luxury"];
  const tierF = ownField(input, "tier");
  const fpsF = ownField(input, "fps");
  const sinceF = ownField(input, "sinceChangeMs");
  const tierN = typeof tierF.value === "number" ? tierF.value : NaN;
  const cur = Math.min(FPS_TIERS.length - 1, Math.max(cap, Math.floor(tierN) || 0));
  const fps = typeof fpsF.value === "number" && Number.isFinite(fpsF.value) ? fpsF.value : 0;
  const since = typeof sinceF.value === "number" && Number.isFinite(sinceF.value) ? sinceF.value : 0;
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
