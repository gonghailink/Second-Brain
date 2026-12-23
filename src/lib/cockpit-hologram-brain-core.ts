// Hologram brain center (全息大脑中心 2026-12-23): the
// cockpit main visual — holographic brain at dead center,
// skeleton organs orbiting as glowing nodes, cyan links with
// light pulses brain<->bus/panel/membership/organ, satellite
// knowledge nodes on two rings. Background and frame are
// hologram too (starfield + luxury frame faces). Pure config
// core; canvas client renders only. price=null, not deployed.
export type BrainDensity = "basic" | "luxury";
const SATELLITES: Record<BrainDensity, number> = { basic: 14, luxury: 36 };
// Five-skeleton organs (大脑/总线/面板/会员/器官): brain
// center, four organs on the inner orbit.
const ORGANS = [
  { id: "bus", label_zh: "总线", angle: -90, ring: 0.30, r: 13, tint: "#22d3ee" },
  { id: "panel", label_zh: "面板", angle: 0, ring: 0.34, r: 11, tint: "#38bdf8" },
  { id: "membership", label_zh: "会员", angle: 90, ring: 0.30, r: 11, tint: "#f0abfc" },
  { id: "organ", label_zh: "器官", angle: 180, ring: 0.34, r: 12, tint: "#34d399" },
] as const;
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
  id: string; label_zh: string; kind: "brain" | "organ" | "satellite";
  x: number; y: number; r: number; tint: string; pulse: number; phase: number;
}
export interface BrainEdge { from: string; to: string; strength: number; pulse_speed: number }

export function planCockpitHologramBrain(opts: {
  density?: BrainDensity; motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const rand = rng(opts.seed || "nexus-hologram-brain");
  const nodes: BrainNode[] = [{
    id: "brain", label_zh: "大脑", kind: "brain",
    x: 0.5, y: 0.5, r: 34, tint: "#22d3ee", pulse: 1, phase: 0,
  }];
  const edges: BrainEdge[] = [];
  for (const o of ORGANS) {
    const a = (o.angle * Math.PI) / 180;
    nodes.push({
      id: o.id, label_zh: o.label_zh, kind: "organ",
      x: 0.5 + Math.cos(a) * o.ring, y: 0.5 + Math.sin(a) * o.ring * 0.82,
      r: o.r, tint: o.tint, pulse: 0.6 + rand() * 0.8, phase: rand() * Math.PI * 2,
    });
    edges.push({ from: "brain", to: o.id, strength: 1, pulse_speed: 0.5 + rand() * 0.5 });
  }
  // organ ring links (bus routes between organs)
  for (let i = 0; i < ORGANS.length; i++)
    edges.push({
      from: ORGANS[i].id, to: ORGANS[(i + 1) % ORGANS.length].id,
      strength: 0.45, pulse_speed: 0.3 + rand() * 0.4,
    });
  const satCount = SATELLITES[density];
  for (let i = 0; i < satCount; i++) {
    const ring = i % 2 === 0 ? 0.44 : 0.52;
    const a = rand() * Math.PI * 2;
    const id = `sat-${i}`;
    nodes.push({
      id, label_zh: "", kind: "satellite",
      x: Math.min(0.97, Math.max(0.03, 0.5 + Math.cos(a) * ring)),
      y: Math.min(0.95, Math.max(0.05, 0.5 + Math.sin(a) * ring * 0.8)),
      r: 2 + rand() * 2.6, tint: SAT_TINTS[i % SAT_TINTS.length],
      pulse: 0.4 + rand() * 1.4, phase: rand() * Math.PI * 2,
    });
    const anchor = ORGANS[i % ORGANS.length].id;
    edges.push({ from: anchor, to: id, strength: 0.3, pulse_speed: 0.4 + rand() * 0.8 });
  }
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  return {
    ok: true as const, density,
    center: { x: 0.5, y: 0.5 },
    nodes, node_count: nodes.length,
    edges, edge_count: edges.length,
    rings: [0.30, 0.44, 0.52],
    motion_enabled: motionEnabled,
    summary_zh: `全息大脑中心 · 大脑居中 · 四器官环绕 · 节点 ${nodes.length} · 连线 ${edges.length}` +
      (motionEnabled ? " · 光脉流动" : " · 静止（减少动态）"),
    price: null, purchasable: false,
  };
}
