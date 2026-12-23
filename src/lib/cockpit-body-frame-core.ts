// Body frame layer 2 (奢侈层入本体第二层 2026-12-23):
// cyan circuit light-vein frame mounted INSIDE the
// control-room main interface (#cockpit-control-room),
// at the background layer (z0, above nebula by DOM order,
// below columns/panels/brain/buttons) as a holographic underlay — whole screen no solid edge,
// pointer-events none, never blocks touch. Reuses the
// luxury-frame generator (single source, no duplicate
// organs). Pure config core; SVG client renders only.
// price=null, not deployed.
import { planCockpitLuxuryFrame } from "./cockpit-luxury-frame-core";
import { BACKDROP_COLUMN_IDS, BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";

export type BodyFrameDensity = "basic" | "luxury";

export function planCockpitBodyFrame(opts: {
  density?: BodyFrameDensity; motion?: boolean;
  reducedMotion?: boolean; seed?: string;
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
  const frame = planCockpitLuxuryFrame({
    density, motion: opts.motion, reducedMotion: opts.reducedMotion,
    seed: opts.seed || "nexus-body-frame",
  });
  if (!frame.ok) return { ok: false as const, reason: frame.reason, price: null };
  return {
    ok: true as const, density,
    layer: 2 as const, layer_name: "body_frame" as const,
    target_id: BACKDROP_TARGET_ID,
    column_ids: [...BACKDROP_COLUMN_IDS],
    // Border line at the BOTTOM layer (掌舵人令): z0 with
    // backdrop, DOM order above nebula, below columns (z1)
    // and every panel/brain/button -- never presses content.
    z_index: 0, backdrop_z_index: 0, column_z_index: 1,
    pointer_events: "none" as const,
    position: "absolute" as const, inset: 0, overflow: "hidden" as const,
    solid_fill: false, solid_border: false,
    traces: frame.traces, trace_count: frame.trace_count,
    via_count: frame.via_count, corners: frame.corners,
    frame_inset: frame.inset, rail: frame.rail, glow: frame.glow,
    prominence: frame.prominence,
    pulse_ms: frame.pulse_ms, motion_enabled: frame.motion_enabled,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      `本体第二层 · 青光纹边框接控制室 · 光纹 ${frame.trace_count} 条 · 焊点 ${frame.via_count} · 四角锚` +
      (frame.motion_enabled ? " · 光脉巡行" : " · 静止（减少动态）"),
    price: null, purchasable: false,
  };
}
