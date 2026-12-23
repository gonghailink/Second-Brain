// Bloom glow layer (Bloom辉光层 2026-12-23, 素材融合序:
// Bloom辉光): Unreal-style bloom post-process over the
// glowing brain — bright-pass soft-knee threshold, mip
// downsample blur pyramid, additive composite back. Pure
// config core; canvas client captures the glow-brain canvas
// and composites. No earth, price=null, not deployed.
export type BloomDensity = "basic" | "luxury";
export interface BloomPass {
  level: number; scale: number; radius_px: number; weight: number;
}
const PASSES: Record<BloomDensity, number> = { basic: 3, luxury: 5 };
export function planCockpitBloomGlow(opts: {
  density?: BloomDensity; motion?: boolean; reducedMotion?: boolean;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const levels = PASSES[density];
  // Mip pyramid: each level half resolution, blur radius
  // doubles, weight decays — wide soft halo + tight core glow.
  const passes: BloomPass[] = Array.from({ length: levels }, (_, i) => ({
    level: i,
    scale: Math.round(Math.pow(0.5, i + 1) * 10000) / 10000,
    radius_px: 6 * Math.pow(2, i),
    weight: Math.round(Math.pow(0.72, i) * 1000) / 1000,
  }));
  const motionOn = opts.motion !== false && !opts.reducedMotion;
  // Soft-knee bright pass: luminance below threshold-knee
  // contributes 0, above threshold+knee full, smooth between
  // (no hard clipping halo edge). Curve sampled for client.
  const threshold = density === "luxury" ? 0.62 : 0.68;
  const knee = 0.18;
  const curve = Array.from({ length: 9 }, (_, i) => {
    const lum = i / 8;
    const x = Math.min(1, Math.max(0, (lum - (threshold - knee)) / (2 * knee)));
    const soft = x * x * (3 - 2 * x);
    return { lum, factor: Math.round(soft * 1000) / 1000 };
  });
  return {
    ok: true as const, price: null, density,
    model: "bloom_glow" as const,
    source: "cockpit-glow-brain" as const, earth: false as const,
    bright_pass: { threshold, knee, curve },
    passes, pass_count: passes.length,
    composite: {
      mode: "lighter" as const,
      strength: density === "luxury" ? 0.55 : 0.4,
      // breathing sync with glow brain 4200ms: bloom swells
      // with the brain, never strobes. Reduced motion static.
      breathing: { period_ms: 4200, strength_amp: motionOn ? 0.1 : 0 },
      max_alpha: 0.6,
      // Mobile bloom cap: additive passes over a small
      // portrait frame wash white; phones composite at
      // most half desktop strength/alpha.
      mobile: {
        max_width_px: 640, no_washout: true as const,
        strength_cap: 0.3, max_alpha_cap: 0.35,
      },
    },
    tints: ["#67e8f9", "#22d3ee", "#a78bfa", "#fbbf24", "#f0abfc"],
    motion: motionOn,
  };
}
