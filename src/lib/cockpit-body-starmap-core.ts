// Body starmap layer 3 (奢侈层入本体第三层 2026-12-23):
// hologram starmap TOUCH layer mounted in the control-room
// CENTER column (#cockpit-hologram-brain) — brain at exact
// center, skeleton organs around it, satellite knowledge
// stars on a ring; drag pans, pinch/wheel zooms at the
// touch point, tap drops a ripple and light travels hop by
// hop. Unlike backdrop (z0) and frame (z2, pointer-events
// none) this layer TAKES touch (pointer-events auto) inside
// the center column only. Pure config core; the existing
// CockpitHologramStarmap client renders/touches (single
// source, no duplicate organ). price=null, not deployed.
import { BACKDROP_COLUMN_IDS, BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";

export type BodyStarmapDensity = "basic" | "luxury";
export const BODY_STARMAP_CENTER_ID = "cockpit-hologram-brain";

const SKELETON = [
  { id: "brain", label: "Brain", label_en: "Brain", label_zh: "大脑", x: 0.66, y: 0.18 },
  { id: "bus", label: "Bus", label_en: "Bus", label_zh: "总线", x: 0.5, y: 0.78 },
  { id: "panel", label: "Panel", label_en: "Panel", label_zh: "面板", x: 0.16, y: 0.72 },
  { id: "membership", label: "Membership", label_en: "Membership", label_zh: "会员", x: 0.84, y: 0.72 },
  { id: "organ", label: "Organs", label_en: "Organs", label_zh: "器官", x: 0.84, y: 0.26 },
];
const SKELETON_LINKS: [string, string][] = [
  ["brain", "bus"], ["bus", "panel"], ["bus", "membership"],
  ["bus", "organ"], ["brain", "organ"], ["brain", "panel"],
  ["brain", "membership"],
];

export function planCockpitBodyStarmap(opts: {
  density?: BodyStarmapDensity; motion?: boolean;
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
  // Deterministic satellite knowledge stars on a ring around
  // the brain (golden-angle spread, no RNG drift).
  const satelliteCount = density === "luxury" ? 120 : 48;
  const satellites = Array.from({ length: satelliteCount }, (_, i) => {
    const a = i * 2.399963;
    const r = 0.3 + 0.13 * ((i * 7) % 5) / 4;
    return {
      id: `star-${i}`, label: "·", label_en: "·", label_zh: "·",
      x: Math.min(0.97, Math.max(0.03, 0.5 + r * Math.cos(a))),
      y: Math.min(0.95, Math.max(0.05, 0.5 + r * 0.82 * Math.sin(a))),
    };
  });
  const nodes = [...SKELETON, ...satellites];
  const links: [string, string][] = [
    ...SKELETON_LINKS,
    ...satellites.map((s): [string, string] => ["brain", s.id]),
  ];
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  return {
    ok: true as const, density,
    layer: 3 as const, layer_name: "body_starmap" as const,
    target_id: BACKDROP_TARGET_ID,
    center_id: BODY_STARMAP_CENTER_ID,
    column_ids: [...BACKDROP_COLUMN_IDS],
    // Touch layer sits above backdrop/columns inside the
    // center column; frame light (z2) still floats over it
    // without blocking touch.
    z_index: 1, backdrop_z_index: 0, column_z_index: 1, frame_z_index: 2,
    pointer_events: "auto" as const, touch_action: "none" as const,
    position: "absolute" as const, inset: 0, overflow: "hidden" as const,
    solid_fill: false, solid_border: false,
    nodes, node_count: nodes.length,
    skeleton_count: SKELETON.length, satellite_count: satelliteCount,
    links, link_count: links.length,
    brain_center: { x: 0.5, y: 0.5 },
    // Central Brain node clear of the particle brain
    // (中央Brain节点不盖大脑): the skeleton Brain marker
    // sat dead-center (0.5,0.5) as a filled disc + label
    // over the glowing particle brain. It now anchors
    // upper-right (0.66,0.18) — outside the desktop brain
    // ellipse (center .5/.52, span ~.35-.65 x .23-.81) and
    // above the mobile brain top (~.26) below the search
    // capsule — while brain_center stays the satellite
    // ring geometry center. Links still fan from the node.
    brain_node_clear: {
      clear_of_brain: true as const, anchor: "upper_right" as const,
      node_x: 0.66, node_y: 0.18, max_y: 0.2, min_x: 0.6,
    },
    touch: {
      drag_pan: true, pinch_zoom: true, wheel_zoom: true,
      tap_ripple: true, tap_light_wave: true,
      min_scale: 0.5, max_scale: 3, hit_radius_px: 44,
      ripple_ms: 700, hop_ms: 220, lit_ms: 1600,
    },
    motion_enabled: motionEnabled,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      `本体第三层 · 全息星图触摸层接控制室中央 · Brain节点右上不盖大脑 · 节点 ${nodes.length}` +
      `（骨架 ${SKELETON.length} + 知识卫星 ${satelliteCount}）· 拖动/双指缩放/点星传光` +
      (motionEnabled ? "" : " · 静止（减少动态）"),
    price: null, purchasable: false,
  };
}
