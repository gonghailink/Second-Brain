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
  basic: { clusters: 4, puffs: 14, dust: 3 },
  luxury: { clusters: 7, puffs: 26, dust: 5 },
};
// Gas palette: deep blue / violet / teal / magenta / ember.
const GAS = [
  [56, 89, 199], [124, 58, 237], [14, 116, 144],
  [190, 24, 93], [217, 119, 6], [34, 211, 238], [99, 102, 241],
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
        alpha: [0.05, 0.09, 0.16][octave] * (0.6 + rand() * 0.7),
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
  return { puffs, cores, dust };
}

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
  const { puffs, cores, dust } = generateDeepSpace(opts.seed || "nexus-deep-space", density);
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  return {
    ok: true as const, density,
    puffs, puff_count: puffs.length,
    cores, core_count: cores.length,
    dust, dust_count: dust.length,
    band: { angle: -0.42, width: 0.34, alpha: density === "luxury" ? 0.1 : 0.06 },
    vignette: 0.55,
    background: "radial-gradient(130% 100% at 50% 0%, #0a1024 0%, #04060f 55%, #010208 100%)",
    asset_source: "procedural" as const, external_assets: [] as string[],
    motion_enabled: motionEnabled,
    summary_zh: `深空影像 · 程序化星云 ${cores.length} 团 ${puffs.length} 气团 · 尘埃带 ${dust.length} 条 · 无外部素材` +
      (motionEnabled ? " · 缓慢漂移" : " · 静止（减少动态）"),
    price: null, purchasable: false,
  };
}
