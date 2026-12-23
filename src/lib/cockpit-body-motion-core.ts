// Body motion layer 7 (光流动效入本体 2026-12-23):
// circuit light pulses travel ALONG the single-face
// border frame traces inside #cockpit-control-room —
// no longer a fixed full-screen demo overlay. Reuses
// the body-frame traces as light paths and the motion-
// light anti-dizzy caps (single source, no duplicate
// organs). Whole screen no solid edge, pointer-events
// none, visible toggle, reduced-motion static glow.
// price=null, not deployed.
import { planCockpitBodyFrame } from "./cockpit-body-frame-core";
import { MOTION_LIGHT_CAPS } from "./cockpit-motion-light-core";
import { BACKDROP_COLUMN_IDS, BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";

export type BodyMotionDensity = "basic" | "luxury";

export function planCockpitBodyMotion(opts: {
  density?: BodyMotionDensity; motion?: boolean;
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
  const frame = planCockpitBodyFrame({
    density, motion: opts.motion, reducedMotion: opts.reducedMotion,
    seed: opts.seed || "nexus-body-frame",
  });
  if (!frame.ok) return { ok: false as const, reason: frame.reason, price: null };
  // Frame traces become the light paths: pulses run the
  // border circuit itself, vias glow as nodes.
  const paths = frame.traces.map((t) => {
    let length = 0;
    for (let i = 1; i < t.points.length; i++)
      length += Math.hypot(t.points[i].x - t.points[i - 1].x,
        t.points[i].y - t.points[i - 1].y);
    return {
      points: t.points, vias: t.vias, tint: t.tint,
      width: t.width, alpha: t.alpha, phase: t.pulse_phase,
      length: Math.round(length * 10000) / 10000,
    };
  });
  const pulsesPerPath = density === "luxury" ? 1 : 1;
  const pulsesTotal = Math.min(paths.length * pulsesPerPath,
    MOTION_LIGHT_CAPS.max_pulses_total);
  const motionEnabled = frame.motion_enabled;
  return {
    ok: true as const, density,
    layer: 7 as const, layer_name: "body_motion" as const,
    mode: "single_face" as const, side_columns: 0,
    target_id: BACKDROP_TARGET_ID,
    column_ids: [...BACKDROP_COLUMN_IDS],
    // Rides with the frame (z2) above columns (z1);
    // touch passes straight through.
    z_index: 2, frame_z_index: 2, column_z_index: 1, backdrop_z_index: 0,
    pointer_events: "none" as const,
    position: "absolute" as const, inset: 0, overflow: "hidden" as const,
    solid_fill: false, solid_border: false,
    paths, path_count: paths.length, via_count: frame.via_count,
    pulses_per_path: pulsesPerPath, pulses_total: pulsesTotal,
    speed: Math.min(density === "luxury" ? 0.08 : 0.05,
      MOTION_LIGHT_CAPS.max_speed),
    pulse_size: density === "luxury" ? 3.2 : 2.2,
    trail: density === "luxury" ? 0.16 : 0.1,
    node_glow: density === "luxury" ? 0.55 : 0.35,
    caps: { ...MOTION_LIGHT_CAPS },
    motion_enabled: motionEnabled, flow_enabled: motionEnabled,
    toggle_label: "光流",
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      `本体第七层 · 光流接单面边框 · ${paths.length} 条边框光路 · ${pulsesTotal} 颗光脉（防晕限速）` +
      (motionEnabled ? "" : " · 静止微光（减少动态）"),
    price: null, purchasable: false,
  };
}
