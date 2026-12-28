// Hologram brain center (全息大脑中心 2026-12-23): the
// cockpit main visual — holographic brain at dead center,
// skeleton organs orbiting as glowing nodes, cyan links with
// light pulses brain<->bus/panel/membership/organ, satellite
// knowledge nodes on two rings. Background and frame are
// hologram too (starfield + luxury frame faces). Pure config
// core; canvas client renders only. price=null, not deployed.
export type BrainDensity = "basic" | "luxury";
// No extra decorative stars: knowledge-graph points are
// the stars (helmsman 2026-12-24 02:30). Satellites and
// stardust layers deleted; knowledge starmap twinkles.
const SATELLITES: Record<BrainDensity, number> = { basic: 0, luxury: 0 };
const STARDUST: Record<BrainDensity, number> = { basic: 0, luxury: 0 };
// Organ big dots + straight links deleted (helmsman
// 2026-12-24 02:28: peripheral big dots with straight
// lines all removed; brain + satellite stars only).
const SAT_TINTS = ["#67e8f9", "#a5b4fc", "#f0abfc", "#6ee7b7"] as const;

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

export interface BrainNode {
  id: string; label_zh: string; label_en: string; kind: "brain" | "organ" | "satellite";
  x: number; y: number; r: number; tint: string; pulse: number; phase: number;
}
export interface BrainEdge { from: string; to: string; strength: number; pulse_speed: number }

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
function cleanSeed(v: unknown): string | null {
  if (v === undefined) return "nexus-hologram-brain";
  if (typeof v !== "string" || v.length > 128) return null;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c === 0xfffd || c < 0x20 || c === 0x7f) return null;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = v.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return null;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return null;
  }
  return v || "nexus-hologram-brain";
}

export function planCockpitHologramBrain(opts: {
  density?: BrainDensity; motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const snap = ownSnapshot(opts,
    new Set(["density", "motion", "reducedMotion", "seed"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_hologram_brain_input", price: null };
  const density = snap.fields.get("density") ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  const motion = snap.fields.get("motion");
  if (motion !== undefined && typeof motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  const reducedMotion = snap.fields.get("reducedMotion");
  if (reducedMotion !== undefined && typeof reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const seed = cleanSeed(snap.fields.get("seed"));
  if (seed === null)
    return { ok: false as const, reason: "invalid_seed", price: null };
  const rand = rng(seed);
  const nodes: BrainNode[] = [{
    id: "brain", label_zh: "大脑", label_en: "Brain", kind: "brain",
    x: 0.5, y: 0.5, r: 16, tint: "#22d3ee", pulse: 1, phase: 0,
  }];
  const edges: BrainEdge[] = [];
  // Satellite knowledge stars, no straight link lines.
  const satCount = SATELLITES[density];
  const SAT_RINGS = [0.36, 0.42, 0.47];
  for (let i = 0; i < satCount; i++) {
    const ring = SAT_RINGS[i % SAT_RINGS.length];
    const a = i * 2.399963229728653 + (rand() - 0.5) * 0.08;
    nodes.push({
      id: `sat-${i}`, label_zh: "", label_en: "", kind: "satellite",
      x: 0.5 + Math.cos(a) * ring,
      y: 0.5 + Math.sin(a) * ring * 0.8,
      r: 1.8 + rand() * 2.4, tint: SAT_TINTS[i % SAT_TINTS.length],
      pulse: 0.4 + rand() * 1.4, phase: rand() * Math.PI * 2,
    });
  }
  // Stardust field: fine golden-spiral dust filling the disc
  // between brain and satellites so the center reads dense,
  // not five sparse nodes on black.
  const dustCount = STARDUST[density];
  const stardust = Array.from({ length: dustCount }, (_, i) => {
    const frac = (i + 0.5) / dustCount;
    const radius = 0.10 + 0.38 * Math.sqrt(frac);
    const a = i * 2.399963229728653 + 0.7;
    return {
      x: 0.5 + Math.cos(a) * radius,
      y: 0.5 + Math.sin(a) * radius * 0.8,
      r: 0.7 + rand() * 1.3,
      tint: SAT_TINTS[i % SAT_TINTS.length],
      alpha: 0.25 + rand() * 0.55,
      phase: rand() * Math.PI * 2,
    };
  });
  const motionEnabled = (motion ?? true) && !(reducedMotion ?? false);
  return {
    ok: true as const, density,
    center: { x: 0.5, y: 0.5 },
    center_locked: true,
    // Central Brain node must not cover the particle brain:
    // r16 solid disc scaled by min(w,h)/520 still grew to a
    // ~31px cyan disc on desktop, burying the brain center.
    // Client renders it as a hollow ring + small core and
    // caps node scale at 1 so desktop never inflates nodes.
    brain_node_clear: {
      clear_of_brain: true as const, node_r_max: 16,
      halo_alpha_cap: 0.18, label_above: true as const,
      render: "ring" as const, solid_core: false as const,
      core_r_max: 6, scale_cap: 1,
    },
    satellite_count: satCount,
    stardust, stardust_count: stardust.length,
    nodes, node_count: nodes.length,
    edges, edge_count: edges.length,
    rings: [] as number[], // no outer dashed circles (helmsman 2026-12-24 02:21: both removed)
    motion_enabled: motionEnabled,
    summary_zh: `全息大脑中心 · 大脑居中 · 周边大圆点与直线已删 · 节点 ${nodes.length} · 连线 ${edges.length}` +
      (motionEnabled ? " · 光脉流动" : " · 静止（减少动态）"),
    price: null, purchasable: false,
  };
}
