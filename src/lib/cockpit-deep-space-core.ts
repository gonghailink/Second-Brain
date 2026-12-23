// Deep-space imagery layer (深空影像面 2026-12-23):
// CMD072 construction order step 1 second half (星场主视觉+
// 深空影像). NASA-style deep-space backdrop rendered fully
// procedurally — seeded nebula gas clusters (multi-octave
// puffs), dark dust lanes, glowing cores, galactic band,
// vignette — zero external assets, zero licence risk, no
// logos. Sits behind starfield/hologram as the background
// layer (参考图口径: 背景换成全息深空). Pure config core;
// canvas client renders only. price=null.
export type DeepSpaceDensity = "basic" | "luxury";
const SPEC: Record<DeepSpaceDensity, { clusters: number; puffs: number; dust: number }> = {
  basic: { clusters: 6, puffs: 22, dust: 5 },
  luxury: { clusters: 10, puffs: 40, dust: 8 },
};
// Gas palette 绚丽多彩 (掌舵人2026-12-23: 全息背景是绚丽多彩的):
// cyan / violet / magenta / emerald / gold / rose / teal /
// indigo / coral / azure — saturated holographic hues.
export const NEBULA_GAS = [
  [34, 211, 238], [167, 139, 250], [232, 121, 249],
  [52, 211, 153], [251, 191, 36], [251, 113, 133],
  [45, 212, 191], [129, 140, 248], [251, 146, 60],
  [56, 189, 248],
] as const;
const GAS = NEBULA_GAS;
// Aurora ribbon hue stops: emerald->cyan->violet->magenta.
export const AURORA_STOPS = [
  [52, 211, 153], [34, 211, 238], [129, 140, 248],
  [232, 121, 249], [251, 113, 133],
] as const;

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
export interface NebulaPuff {
  x: number; y: number; radius: number; alpha: number;
  rgb: readonly [number, number, number]; octave: 0 | 1 | 2; drift: number;
}
export interface DustLane {
  x: number; y: number; length: number; width: number; angle: number; alpha: number;
}
export function generateDeepSpace(seed: string, density: DeepSpaceDensity) {
  const rand = rng(seed);
  const spec = SPEC[density];
  const puffs: NebulaPuff[] = [];
  const cores: { x: number; y: number; radius: number; rgb: readonly [number, number, number] }[] = [];
  for (let c = 0; c < spec.clusters; c++) {
    const cx = 0.08 + rand() * 0.84, cy = 0.08 + rand() * 0.84;
    const rgb = GAS[c % GAS.length];
    cores.push({ x: cx, y: cy, radius: 0.05 + rand() * 0.05, rgb });
    for (let p = 0; p < spec.puffs; p++) {
      // Octaves: wide faint wash -> mid body -> tight bright knot.
      const octave = (p < spec.puffs * 0.4 ? 0 : p < spec.puffs * 0.75 ? 1 : 2) as 0 | 1 | 2;
      const spread = [0.3, 0.17, 0.08][octave];
      const ang = rand() * Math.PI * 2, dist = Math.pow(rand(), 1.6) * spread;
      puffs.push({
        x: Math.min(0.99, Math.max(0.01, cx + Math.cos(ang) * dist)),
        y: Math.min(0.99, Math.max(0.01, cy + Math.sin(ang) * dist * 0.72)),
        radius: [0.34, 0.2, 0.1][octave] * (0.6 + rand() * 0.8),
        alpha: Math.min(0.16, [0.16, 0.26, 0.42][octave] * (0.6 + rand() * 0.7) * 0.35),
        rgb, octave, drift: 0.2 + rand() * 0.8,
      });
    }
  }
  const dust: DustLane[] = [];
  for (let d = 0; d < spec.dust; d++) {
    dust.push({
      x: rand(), y: rand(), length: 0.35 + rand() * 0.5,
      width: 0.03 + rand() * 0.06, angle: -0.6 + rand() * 1.2,
      alpha: 0.25 + rand() * 0.3,
    });
  }
  // Aurora ribbons: flowing multi-hue bands across the sky.
  const ribbonCount = density === "luxury" ? 3 : 2;
  const aurora = Array.from({ length: ribbonCount }, (_, i) => ({
    y: 0.16 + i * 0.24 + rand() * 0.08,
    amplitude: 0.05 + rand() * 0.05,
    width: 0.1 + rand() * 0.08,
    alpha: density === "luxury" ? 0.22 : 0.15,
    phase: rand() * Math.PI * 2,
    stops: AURORA_STOPS.map((rgb, k) => ({
      at: k / (AURORA_STOPS.length - 1), rgb,
    })),
  }));
  return { puffs, cores, dust, aurora };
}

// 绚丽多彩 multi-hue holographic glow wash (single source,
// shared by deep-space face + body backdrop layer 1).
export const COLORFUL_BACKGROUND =
  "radial-gradient(70% 55% at 18% 12%, rgba(167,139,250,0.38) 0%, rgba(167,139,250,0) 60%)," +
  "radial-gradient(65% 50% at 85% 18%, rgba(232,121,249,0.32) 0%, rgba(232,121,249,0) 60%)," +
  "radial-gradient(80% 60% at 50% 42%, rgba(34,211,238,0.28) 0%, rgba(34,211,238,0) 62%)," +
  "radial-gradient(60% 45% at 12% 88%, rgba(52,211,153,0.28) 0%, rgba(52,211,153,0) 60%)," +
  "radial-gradient(55% 42% at 90% 90%, rgba(251,191,36,0.22) 0%, rgba(251,191,36,0) 60%)," +
  "radial-gradient(130% 100% at 50% 0%, #0d1230 0%, #060818 55%, #02030c 100%)";

// Deep exposure background: quartered wash alphas over a
// darker base. Mobile proved deep-space with this; desktop
// full-strength COLORFUL (0.38) + 400 undamped puffs washed
// near-white (2026-12-24 desktop reshot), so both use it.
export const DEEP_BACKGROUND =
  "radial-gradient(70% 55% at 18% 12%, rgba(167,139,250,0.16) 0%, rgba(167,139,250,0) 60%)," +
  "radial-gradient(65% 50% at 85% 18%, rgba(232,121,249,0.14) 0%, rgba(232,121,249,0) 60%)," +
  "radial-gradient(80% 60% at 50% 42%, rgba(34,211,238,0.12) 0%, rgba(34,211,238,0) 62%)," +
  "radial-gradient(60% 45% at 12% 88%, rgba(52,211,153,0.12) 0%, rgba(52,211,153,0) 60%)," +
  "radial-gradient(55% 42% at 90% 90%, rgba(251,191,36,0.1) 0%, rgba(251,191,36,0) 60%)," +
  "radial-gradient(130% 100% at 50% 0%, #0a0f28 0%, #04061a 55%, #01020a 100%)";

export function planCockpitDeepSpace(opts: {
  density?: DeepSpaceDensity; motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  if (opts.seed !== undefined && typeof opts.seed !== "string")
    return { ok: false as const, reason: "seed_must_be_string", price: null };
  const { puffs, cores, dust, aurora } = generateDeepSpace(opts.seed || "nexus-deep-space", density);
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  return {
    ok: true as const, density,
    puffs, puff_count: puffs.length,
    cores, core_count: cores.length,
    dust, dust_count: dust.length,
    aurora, aurora_count: aurora.length,
    palette: NEBULA_GAS.map((rgb) => [...rgb]),
    band: { angle: -0.42, width: 0.34, alpha: density === "luxury" ? 0.05 : 0.03 },
    vignette: 0.55,
    background: DEEP_BACKGROUND,
    // Mobile portrait exposure (手机粉彩洗白 2026-12-24):
    // narrow screen concentrates 400 screen-blended puffs
    // whose radius was based on height, stacking to pastel.
    // Portrait scales alpha down and bases radius on the
    // geometric mean; CSS wash likewise darkened. Color
    // stays saturated deep-space, never pastel white.
    // Desktop landscape exposure: same damping mobile got.
    // 400 screen puffs at alpha<=0.16, radius on max edge,
    // undamped = desktop-only wash (mobile was deep).
    desktop_exposure: {
      landscape_alpha_scale: 0.38,
      landscape_core_alpha_scale: 0.5,
      landscape_band_alpha_scale: 0.5,
      landscape_radius_basis: "geometric_mean" as const,
      pastel_wash: false as const, deep_space: true as const,
    },
    mobile_exposure: {
      portrait_alpha_scale: 0.42,
      portrait_core_alpha_scale: 0.5,
      portrait_band_alpha_scale: 0.5,
      portrait_radius_basis: "geometric_mean" as const,
      pastel_wash: false as const, deep_space: true as const,
    },
    mobile_background: DEEP_BACKGROUND,
    asset_source: "procedural" as const, external_assets: [] as string[],
    motion_enabled: motionEnabled,
    summary_zh: `深空影像 · 绚丽多彩星云 ${cores.length} 团 ${puffs.length} 气团 · 极光带 ${aurora.length} 条 · 尘埃带 ${dust.length} 条 · 无外部素材` +
      (motionEnabled ? " · 缓慢漂移" : " · 静止（减少动态）"),
    price: null, purchasable: false,
  };
}
