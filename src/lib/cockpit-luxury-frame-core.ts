// Luxury cockpit frame (奢侈边框光纹 2026-12-23): deep-space
// porthole border with cyan circuit light-traces. Deterministic
// seeded traces run the inset perimeter with 45-degree inward
// jogs and via nodes, corner brackets anchor the frame, light
// pulses travel the perimeter. Pure geometry core; SVG client
// renders only. Reduced-motion honoured. price=null.
export type FrameDensity = "basic" | "luxury";
// Brain-first prominence budget (2026-12-24): frame circuit
// stays dimmer than the brain particle alpha floor (0.45) so
// the border never steals the centre. Caps are hard: client
// rejects any payload brighter than these.
export const FRAME_ALPHA_CAP = 0.42;
export const FRAME_WIDTH_CAP = 1.4;
const TRACE_COUNT: Record<FrameDensity, number> = { basic: 10, luxury: 20 };
export const FRAME_INSET = 0.004; // ~4-6px edge, breathing gap to corner boxes
const CYAN = ["#22d3ee", "#67e8f9", "#0ea5e9", "#a5f3fc"] as const;

function seedHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: string) {
  let s = seedHash(seed) || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}
// Point at perimeter parameter u in [0,1) on the inset rect,
// clockwise from top-left. Aspect-free: client scales to box.
export function perimeterPoint(u: number, inset = FRAME_INSET) {
  const t = ((u % 1) + 1) % 1, lo = inset, hi = 1 - inset, side = hi - lo;
  const d = t * side * 4;
  if (d < side) return { x: lo + d, y: lo, edge: 0 };
  if (d < side * 2) return { x: hi, y: lo + (d - side), edge: 1 };
  if (d < side * 3) return { x: hi - (d - side * 2), y: hi, edge: 2 };
  return { x: lo, y: hi - (d - side * 3), edge: 3 };
}
const INWARD = [{ x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0 }] as const;
export interface FrameTrace {
  points: { x: number; y: number }[]; vias: { x: number; y: number }[];
  width: number; alpha: number; tint: string; pulse_phase: number;
}
export function generateTraces(seed: string, count: number): FrameTrace[] {
  const rand = rng(seed), out: FrameTrace[] = [];
  for (let i = 0; i < count; i++) {
    const start = rand(), span = 0.03 + rand() * 0.1, jog = 0.006 + rand() * 0.016;
    const a = perimeterPoint(start), b = perimeterPoint(start + span * 0.45);
    const c = perimeterPoint(start + span);
    const inw = INWARD[a.edge];
    // 45-degree jog inward mid-run, then back to the rail: circuit look.
    const mid = { x: b.x + inw.x * jog, y: b.y + inw.y * jog };
    const clamp = (v: number) => Math.min(0.985, Math.max(0.015, v));
    const pts = [a, b, { x: clamp(mid.x), y: clamp(mid.y) },
      { x: clamp(c.x + inw.x * jog), y: clamp(c.y + inw.y * jog) }, c]
      .map(p => ({ x: p.x, y: p.y }));
    out.push({
      points: pts, vias: [pts[0], pts[2], pts[4]],
      width: 0.6 + rand() * 0.8, alpha: 0.16 + rand() * 0.26,
      tint: CYAN[Math.floor(rand() * CYAN.length)], pulse_phase: rand(),
    });
  }
  return out;
}
const CORNERS = [
  { x: FRAME_INSET, y: FRAME_INSET, dx: 1, dy: 1 },
  { x: 1 - FRAME_INSET, y: FRAME_INSET, dx: -1, dy: 1 },
  { x: 1 - FRAME_INSET, y: 1 - FRAME_INSET, dx: -1, dy: -1 },
  { x: FRAME_INSET, y: 1 - FRAME_INSET, dx: 1, dy: -1 },
] as const;
// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent (no impersonated density /
// motion / reduced-motion / seed), accessors never invoked,
// ghost/hidden/symbol/accessor keys reject the whole input.
type OwnSnap = { fields: Map<string, unknown>; bad: boolean };
function ownSnapshot(input: object): OwnSnap {
  const fields = new Map<string, unknown>();
  let bad = false;
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") { bad = true; continue; }
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) { bad = true; continue; }
    fields.set(k, d.value);
  }
  return { fields, bad };
}
const FRAME_KEYS = new Set(["density", "motion", "reducedMotion", "seed"]);
function cleanSeed(seed: string): boolean {
  if (seed.length > 128) return false;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    if (c === 0xfffd || c < 0x20 || c === 0x7f) return false;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = seed.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return false;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}
export function planCockpitLuxuryFrame(opts: {
  density?: FrameDensity; motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const reject = (reason: string) =>
    ({ ok: false as const, reason, price: null, sellable: 0 as const, purchasable: false as const });
  if (!opts || typeof opts !== "object" || Array.isArray(opts))
    return reject("invalid_luxury_frame_input");
  const snap = ownSnapshot(opts);
  if (snap.bad || [...snap.fields.keys()].some(k => !FRAME_KEYS.has(k)))
    return reject("invalid_luxury_frame_input");
  const density = snap.fields.get("density") ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return reject("unknown_density");
  const motion = snap.fields.get("motion");
  if (motion !== undefined && typeof motion !== "boolean")
    return reject("motion_must_be_boolean");
  const reducedMotion = snap.fields.get("reducedMotion");
  if (reducedMotion !== undefined && typeof reducedMotion !== "boolean")
    return reject("reduced_motion_must_be_boolean");
  const seed = snap.fields.get("seed");
  if (seed !== undefined && typeof seed !== "string")
    return reject("seed_must_be_string");
  if (typeof seed === "string" && seed !== "" && !cleanSeed(seed))
    return reject("invalid_seed");
  const traces = generateTraces(seed || "nexus-luxury-frame", TRACE_COUNT[density]);
  const motionEnabled = (motion ?? true) && !(reducedMotion ?? false);
  return {
    ok: true as const, density, traces, trace_count: traces.length,
    via_count: traces.reduce((n, t) => n + t.vias.length, 0),
    corners: CORNERS.map(c => ({ ...c, arm: 0.055 })),
    inset: FRAME_INSET, rail: "rgba(34,211,238,0.3)",
    glow: "drop-shadow(0 0 3px rgba(34,211,238,0.32))",
    prominence: { brain_first: true, trace_alpha_cap: FRAME_ALPHA_CAP,
      trace_width_cap: FRAME_WIDTH_CAP, glow_px: 3, corner_alpha: 0.62 },
    pulse_ms: 5200, motion_enabled: motionEnabled,
    summary_zh: `深空舱窗边框 · 青色电路光纹 ${traces.length} 条 · 焊点 ${traces.length * 3} · 四角锚框` +
      (motionEnabled ? " · 光脉巡行" : " · 静止（减少动态）"),
    price: null, sellable: 0 as const, purchasable: false,
  };
}
