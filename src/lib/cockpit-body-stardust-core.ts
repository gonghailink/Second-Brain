// Body stardust layer 6 (光标星尘卡片磁吸入本体
// 2026-12-23): cursor stardust trail + magnetic card hover
// wired INTO the single-face main interface
// (#cockpit-control-room) — trail canvas lives inside the
// face (absolute, pointer-events none, above backdrop/
// frame, below nothing interactive), magnet acts only on
// in-face button-panel cards/buttons, never the whole page.
// Physics from existing cursor-stardust core (single
// source). Touch pointer / reduced-motion = both off.
// price=null, not deployed.
import { planCockpitCursorStardust } from "./cockpit-cursor-stardust-core";
import { BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";

export const BODY_STARDUST_CARD_SELECTOR =
  ".cockpit-button-panel, .cockpit-panel-buttons button, [data-cockpit-card]";

export function planCockpitBodyStardust(opts: {
  density?: "basic" | "luxury"; motion?: boolean;
  reducedMotion?: boolean; pointerFine?: boolean; seed?: string;
} = {}) {
  const base = planCockpitCursorStardust(opts);
  if (!base.ok) return base;
  return {
    ...base,
    // Extra star layer deleted: no cursor stardust trail;
    // knowledge-graph points are the stars (2026-12-24 02:30).
    trail_enabled: false,
    layer: 6 as const, layer_name: "body_stardust" as const,
    target_id: BACKDROP_TARGET_ID,
    layout_mode: "single_face" as const, side_columns: 0,
    // Scoped to the single face: no global .panel magnet,
    // no fixed full-page canvas.
    card_selector: BODY_STARDUST_CARD_SELECTOR,
    canvas_position: "absolute" as const, inset: 0,
    z_index: 3, pointer_events: "none" as const,
    organ: "CockpitCursorStardust" as const,
    asset_source: "procedural" as const,
    external_assets: [] as string[],
    summary_zh:
      `本体第六层 · 光标星尘+卡片磁吸接单面主界面 · ` +
      `上限 ${base.max_particles} 粒 · 磁吸半径 ${base.magnet_radius_px}px` +
      (base.trail_enabled ? "" : " · 触摸/减少动态静止"),
  };
}
