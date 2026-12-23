// Luxury cockpit starfield (奢侈驾驶舱星场 2026-12-23):
// deep-space main visual, construction order step 1
// (CMD072: 星场主视觉+深空影像). Deterministic seeded stars
// in three depth layers (far/mid/near parallax + twinkle),
// nebula gradient blobs, density tiers, reduced-motion
// honoured. Pure config core; canvas client renders only.
// No external assets (no licence risk). price=null.
export type StarDensity = "basic" | "luxury";
const DENSITY_COUNT: Record<StarDensity, number> = { basic: 380, luxury: 900 };
const LAYER = [
  { share: 0.55, rMin: 0.4, rMax: 0.9, parallax: 0.15, alpha: 0.55 },
  { share: 0.32, rMin: 0.8, rMax: 1.5, parallax: 0.4, alpha: 0.8 },
  { share: 0.13, rMin: 1.4, rMax: 2.4, parallax: 0.85, alpha: 1 },
] as const;
const TINTS = ["#ffffff", "#cfe4ff", "#ffe9c4", "#d9ccff"] as const;

function seedHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: string) {
  let s = seedHash(seed) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
export interface Star {
  x: number; y: number; r: number; layer: 0 | 1 | 2;
  parallax: number; alpha: number; twinkle: number; phase: number; tint: string;
}
export function generateStars(seed: string, count: number): Star[] {
  const rand = rng(seed);
  const stars: Star[] = [];
  for (let i = 0; i < count; i++) {
    const roll = rand();
    const layer = (roll < LAYER[0].share ? 0
      : roll < LAYER[0].share + LAYER[1].share ? 1 : 2) as 0 | 1 | 2;
    const spec = LAYER[layer];
    stars.push({
      x: rand(), y: rand(),
      r: spec.rMin + rand() * (spec.rMax - spec.rMin),
      layer, parallax: spec.parallax,
      alpha: spec.alpha * (0.6 + rand() * 0.4),
      twinkle: 0.4 + rand() * 1.6,
      phase: rand() * Math.PI * 2,
      tint: TINTS[Math.floor(rand() * TINTS.length)],
    });
  }
  return stars;
}
const NEBULA = [
  { x: 0.22, y: 0.28, radius: 0.55, color: "rgba(56,89,199,0.20)" },
  { x: 0.78, y: 0.18, radius: 0.45, color: "rgba(124,58,237,0.16)" },
  { x: 0.62, y: 0.82, radius: 0.5, color: "rgba(14,116,144,0.18)" },
  { x: 0.12, y: 0.85, radius: 0.38, color: "rgba(190,24,93,0.10)" },
] as const;

export function planCockpitStarfield(opts: {
  density?: StarDensity; motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const stars = generateStars(opts.seed || "nexus-cockpit", DENSITY_COUNT[density]);
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  return {
    ok: true as const, density, stars, star_count: stars.length,
    layers: 3, nebula: NEBULA.map(n => ({ ...n })),
    background: "radial-gradient(120% 90% at 50% 0%, #0b1226 0%, #05070f 55%, #02030a 100%)",
    motion_enabled: motionEnabled,
    summary_zh: `深空星场 · ${density === "luxury" ? "奢侈" : "基础"}密度 ${stars.length} 星 · 三层景深 · 星云 ${NEBULA.length} 团` +
      (motionEnabled ? " · 微光闪烁" : " · 静止（减少动态）"),
    price: null, purchasable: false,
  };
}
