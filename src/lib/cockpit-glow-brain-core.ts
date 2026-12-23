// Glow brain center (发光大脑中心 2026-12-23, 掌舵人令:
// 不用地球,我们用发光的大脑): dead-center glowing brain —
// two-hemisphere silhouette, breathing halo, internal neural
// nodes + synapse links with light pulses, colorful cyan/gold/
// violet glow. No earth/globe anywhere. Pure config core;
// canvas client renders only. price=null, not deployed.
export type GlowDensity = "basic" | "luxury";
const NEURONS: Record<GlowDensity, number> = { basic: 42, luxury: 96 };
const TINTS = ["#22d3ee", "#fbbf24", "#a78bfa", "#34d399", "#f0abfc"] as const;
function seedHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: string) {
  let s = seedHash(seed) || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}
export interface Neuron { id: number; x: number; y: number; r: number; tint: string; phase: number; hemi: "left" | "right" }
export interface Synapse { from: number; to: number; strength: number; pulse_speed: number }
export function planCockpitGlowBrain(opts: {
  density?: GlowDensity; motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const rand = rng(opts.seed || "nexus-glow-brain");
  const count = NEURONS[density];
  const neurons: Neuron[] = [];
  // Neurons inside a brain-shaped ellipse pair: two hemispheres
  // split by a center fissure at x=0.5, wider than tall.
  for (let i = 0; i < count; i++) {
    const hemi = i % 2 === 0 ? "left" : "right";
    const cx = hemi === "left" ? 0.40 : 0.60;
    const a = rand() * Math.PI * 2, rr = Math.sqrt(rand());
    neurons.push({
      id: i, hemi,
      x: cx + Math.cos(a) * rr * 0.16,
      y: 0.5 + Math.sin(a) * rr * 0.20,
      r: 1.6 + rand() * 2.6,
      tint: TINTS[i % TINTS.length],
      phase: rand() * Math.PI * 2,
    });
  }
  // Synapses: each neuron links to its 2 nearest neighbours
  // (cross-hemisphere links included = corpus callosum glow).
  const synapses: Synapse[] = [];
  const seen = new Set<string>();
  for (const n of neurons) {
    const near = neurons.filter((m) => m.id !== n.id)
      .map((m) => ({ m, d: (m.x - n.x) ** 2 + (m.y - n.y) ** 2 }))
      .sort((a, b) => a.d - b.d).slice(0, 2);
    for (const { m } of near) {
      const key = Math.min(n.id, m.id) + "-" + Math.max(n.id, m.id);
      if (seen.has(key)) continue;
      seen.add(key);
      synapses.push({ from: n.id, to: m.id, strength: 0.35 + rand() * 0.65, pulse_speed: 0.4 + rand() * 0.9 });
    }
  }
  const motionOn = opts.motion !== false && !opts.reducedMotion;
  return {
    ok: true as const, price: null, density,
    center: { x: 0.5, y: 0.5, kind: "glowing_brain" as const, earth: false as const },
    brain: {
      hemispheres: 2, fissure_x: 0.5,
      width: 0.52, height: 0.46,
      breathing: { period_ms: 4200, scale_amp: motionOn ? 0.035 : 0, glow_amp: motionOn ? 0.3 : 0 },
      halo: { layers: density === "luxury" ? 4 : 2, tints: [...TINTS] },
      folds: density === "luxury" ? 14 : 8,
      // Fresnel rim (贾维斯元素): grazing-angle edge glow —
      // silhouette brightest, face-on center transparent.
      // 2D approx factor = pow(normalized_radius, exponent).
      fresnel: (() => {
        const exponent = density === "luxury" ? 2.6 : 2.2;
        return {
          model: "fresnel_rim" as const,
          exponent,
          intensity: density === "luxury" ? 0.95 : 0.7,
          rim_width: density === "luxury" ? 0.16 : 0.12,
          layers: density === "luxury" ? 4 : 3,
          tints: ["#67e8f9", "#22d3ee", "#a78bfa", "#fbbf24"],
          curve: Array.from({ length: 9 }, (_, i) => {
            const r = i / 8;
            return { r, factor: Math.round(Math.pow(r, exponent) * 1000) / 1000 };
          }),
        };
      })(),
    },
    neurons, synapses,
    neuron_count: neurons.length, synapse_count: synapses.length,
    motion: motionOn,
  };
}
