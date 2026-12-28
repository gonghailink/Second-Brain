// Motion light （动效光感 2026-12-23): light pulses flow along
// circuit paths between the five skeleton constellations
// （大脑/总线/面板/会员/器官）. Pure geometry core; canvas client
// renders only. Anti-dizzy by construction: pulse speed, pulse
// count and alpha are hard-capped, motion switch + reduced-motion
// both stop the flow (static node glow only). price=null,
// sellable=0, not deployed.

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
const deny = (reason: string) =>
  ({ ok: false as const, reason, price: null, sellable: 0 as const, purchasable: false as const });
function cleanSeed(v: unknown): string | null {
  if (v === undefined) return "nexus-motion-light";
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
  return v || "nexus-motion-light";
}
export type MotionLightDensity = "basic" | "luxury";
const PARAMS: Record<MotionLightDensity, {
  pulses_per_path: number; speed: number; pulse_size: number;
  trail: number; node_glow: number;
}> = {
  basic: { pulses_per_path: 1, speed: 0.05, pulse_size: 2.2, trail: 0.1, node_glow: 0.35 },
  luxury: { pulses_per_path: 2, speed: 0.08, pulse_size: 3.2, trail: 0.16, node_glow: 0.55 },
};
// Anti-dizzy hard caps: no config may exceed these, ever.
export const MOTION_LIGHT_CAPS = {
  max_speed: 0.12, // path-lengths per second
  max_pulses_total: 16,
  max_alpha: 0.85,
  min_period_ms: 6000,
} as const;
export const MOTION_LIGHT_TINTS = ["#22d3ee", "#67e8f9", "#fbbf24"] as const;

// Five skeleton nodes in unit space, brain centred.
export const MOTION_LIGHT_NODES = [
  { id: "brain", x: 0.5, y: 0.5 },
  { id: "bus", x: 0.5, y: 0.16 },
  { id: "panel", x: 0.84, y: 0.38 },
  { id: "membership", x: 0.72, y: 0.82 },
  { id: "organ", x: 0.28, y: 0.82 },
  { id: "knowledge", x: 0.16, y: 0.38 },
] as const;

export interface LightPath {
  from: string; to: string;
  points: { x: number; y: number }[];
  length: number; tint: string;
}
function hash01(seed: string, i: number, salt: number): number {
  let h = 2166136261 ^ Math.imul(i + 1, 16777619) ^ Math.imul(salt + 1, 31);
  for (let k = 0; k < seed.length; k++) { h ^= seed.charCodeAt(k); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
// Circuit-style paths: brain spokes to every node plus the outer
// ring, each routed through one deterministic 45-degree bend so
// light visibly travels a path instead of a straight chord.
export function buildLightPaths(seed = "nexus-motion-light"): LightPath[] {
  const nodes = MOTION_LIGHT_NODES;
  const pairs: [number, number][] = [];
  for (let i = 1; i < nodes.length; i++) pairs.push([0, i]);
  for (let i = 1; i < nodes.length; i++) pairs.push([i, i === nodes.length - 1 ? 1 : i + 1]);
  return pairs.map(([a, b], idx) => {
    const A = nodes[a], B = nodes[b];
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
    const bend = (hash01(seed, idx, 1) - 0.5) * 0.12;
    const dx = B.x - A.x, dy = B.y - A.y;
    const bendPt = { x: mx - dy * bend, y: my + dx * bend };
    const points = [{ x: A.x, y: A.y }, bendPt, { x: B.x, y: B.y }];
    let length = 0;
    for (let i = 1; i < points.length; i++)
      length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    return {
      from: A.id, to: B.id, points,
      length: Math.round(length * 10000) / 10000,
      tint: MOTION_LIGHT_TINTS[idx % MOTION_LIGHT_TINTS.length],
    };
  });
}
// Pulse position at time t: constant arc-length speed with a
// sine alpha envelope (fade in/out at the ends, never strobing).
export function pulseAt(path: LightPath, tMs: number, speed: number, phase: number) {
  const capped = Math.min(Math.max(speed, 0), MOTION_LIGHT_CAPS.max_speed);
  const u = ((tMs / 1000) * capped + phase) % 1;
  const target = u * path.length;
  let walked = 0;
  for (let i = 1; i < path.points.length; i++) {
    const seg = Math.hypot(
      path.points[i].x - path.points[i - 1].x,
      path.points[i].y - path.points[i - 1].y);
    if (walked + seg >= target || i === path.points.length - 1) {
      const f = seg === 0 ? 0 : Math.min(1, Math.max(0, (target - walked) / seg));
      return {
        x: path.points[i - 1].x + (path.points[i].x - path.points[i - 1].x) * f,
        y: path.points[i - 1].y + (path.points[i].y - path.points[i - 1].y) * f,
        u,
        alpha: Math.min(MOTION_LIGHT_CAPS.max_alpha,
          Math.sin(Math.PI * u) * MOTION_LIGHT_CAPS.max_alpha),
      };
    }
    walked += seg;
  }
  return { x: path.points[0].x, y: path.points[0].y, u, alpha: 0 };
}
export function planCockpitMotionLight(opts: {
  density?: MotionLightDensity; motion?: boolean;
  reducedMotion?: boolean; seed?: string;
} = {}) {
  const snap = ownSnapshot(opts,
    new Set(["density", "motion", "reducedMotion", "seed"]));
  if (!snap.ok) return deny("invalid_motion_light_input");
  const density = (snap.fields.get("density") ?? "luxury") as MotionLightDensity;
  if (density !== "basic" && density !== "luxury")
    return deny("unknown_density");
  const motion = snap.fields.get("motion");
  if (motion !== undefined && typeof motion !== "boolean")
    return deny("motion_must_be_boolean");
  const reducedMotion = snap.fields.get("reducedMotion");
  if (reducedMotion !== undefined && typeof reducedMotion !== "boolean")
    return deny("reducedMotion_must_be_boolean");
  const seed = cleanSeed(snap.fields.get("seed"));
  if (seed === null) return deny("invalid_seed");
  const p = PARAMS[density];
  const paths = buildLightPaths(seed);
  const pulsesTotal = Math.min(
    paths.length * p.pulses_per_path, MOTION_LIGHT_CAPS.max_pulses_total);
  const motionEnabled = motion !== false && reducedMotion !== true;
  return {
    ok: true as const, density,
    nodes: MOTION_LIGHT_NODES.map((n) => ({ ...n })),
    paths, path_count: paths.length,
    pulses_per_path: p.pulses_per_path, pulses_total: pulsesTotal,
    speed: Math.min(p.speed, MOTION_LIGHT_CAPS.max_speed),
    pulse_size: p.pulse_size, trail: p.trail, node_glow: p.node_glow,
    caps: { ...MOTION_LIGHT_CAPS }, tints: [...MOTION_LIGHT_TINTS],
    motion_enabled: motionEnabled,
    flow_enabled: motionEnabled,
    summary_zh: motionEnabled
      ? `光沿路径流动 · ${paths.length} 条光路 · ${pulsesTotal} 颗光脉（防晕限速）`
      : "光流静止（动效已关，只留节点微光）",
    price: null, sellable: 0 as const, purchasable: false,
  };
}
