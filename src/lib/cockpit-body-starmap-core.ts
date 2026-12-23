// Body starmap layer 3 (奢侈层入本体第三层 2026-12-23):
// mounted in the control-room CENTER column
// (#cockpit-hologram-brain). Fan lines deleted (helmsman
// 2026-12-24 03:11: 扇线和金圈知识点也删) — the skeleton
// organs + 120 satellite dots + brain-fan links are gone.
// What remains is the user's own knowledge graph (helmsman
// 03:14): knowledge points (stars) auto-connected by
// association lines (shared-tag edges + proximity web),
// thin holographic lines that never steal the brain.
// Single source: points/lines/twinkle/touch all come from
// cockpit_knowledge_starmap; this layer only mounts it on
// the facade. No decorative nodes, no rings, no labels.
// price=null, not deployed.
import { BACKDROP_COLUMN_IDS, BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";

export type BodyStarmapDensity = "basic" | "luxury";
export const BODY_STARMAP_CENTER_ID = "cockpit-hologram-brain";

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
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  return {
    ok: true as const, density,
    layer: 3 as const, layer_name: "body_starmap" as const,
    target_id: BACKDROP_TARGET_ID,
    center_id: BODY_STARMAP_CENTER_ID,
    column_ids: [...BACKDROP_COLUMN_IDS],
    z_index: 1, backdrop_z_index: 0, column_z_index: 1, frame_z_index: 2,
    pointer_events: "auto" as const, touch_action: "manipulation" as const,
    position: "absolute" as const, inset: 0, overflow: "hidden" as const,
    solid_fill: false, solid_border: false,
    // Fan layer deleted: no skeleton organs, no satellite
    // dots, no fan links, no node labels on the facade.
    nodes: [] as never[], node_count: 0,
    skeleton_count: 0, satellite_count: 0,
    links: [] as never[], link_count: 0,
    fan: false as const, rings: false as const, labels: false as const,
    // Knowledge graph points auto-connect (03:14): stars are
    // the user's knowledge entries; association lines join
    // point to point (shared tags first, proximity web for
    // the rest), thin and holographic under the brain.
    knowledge_graph: {
      source: "cockpit_knowledge_starmap" as const,
      points: "user_knowledge" as const,
      auto_connect: true as const,
      edge_kinds: ["tag", "web"] as const,
      line: "thin_hologram" as const,
      twinkle: true as const,
      touch_open: true as const,
    },
    brain_center: { x: 0.5, y: 0.5 },
    motion_enabled: motionEnabled,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      "本体第三层 · 扇线已删 · 用户知识图谱点自动关联连线（细线全息，不抢大脑）" +
      (motionEnabled ? "" : " · 静止（减少动态）"),
    summary_en:
      "Body layer 3 · fan lines deleted · user knowledge points auto-connected by thin holographic association lines" +
      (motionEnabled ? "" : " · still (reduced motion)"),
    price: null, purchasable: false,
  };
}
