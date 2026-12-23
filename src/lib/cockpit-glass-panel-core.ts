// Chamfered glass HUD panels (切角玻璃面板 2026-12-23):
// Jarvis element — cut-corner glass button overlays with
// a HUD scan line sweeping the panel when it opens.
// Applies to the single-face button panels inside
// #cockpit-control-room (Status/Market/Theme/Medals/
// Nebula). Glass = translucent tint + backdrop blur +
// 1px light edge; chamfer = clip-path cut corners
// (top-right + bottom-left, Jarvis signature); scan =
// one bright line + trailing glow sweeping top->bottom
// on open, then a slow idle re-scan. No solid fill,
// touch targets stay >=44px, reduced-motion = static
// glass, no scan. price=null, not deployed.
import { BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";

export type GlassPanelDensity = "basic" | "luxury";

export const GLASS_PANEL_SELECTOR =
  "#cockpit-control-room .cockpit-button-panel";
export const GLASS_BUTTON_SELECTOR =
  "#cockpit-control-room .cockpit-panel-buttons button";

export function planCockpitGlassPanel(opts: {
  density?: GlassPanelDensity; motion?: boolean;
  reducedMotion?: boolean; chamferPx?: number;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const chamfer = opts.chamferPx ?? (density === "luxury" ? 18 : 12);
  if (typeof chamfer !== "number" || !Number.isFinite(chamfer) ||
      chamfer < 6 || chamfer > 32)
    return { ok: false as const, reason: "chamfer_out_of_band", price: null };
  const motionEnabled = opts.motion !== false && opts.reducedMotion !== true;
  const lux = density === "luxury";
  return {
    ok: true as const, density,
    layer_name: "glass_panel" as const,
    mode: "single_face" as const, side_columns: 0,
    target_id: BACKDROP_TARGET_ID,
    panel_selector: GLASS_PANEL_SELECTOR,
    button_selector: GLASS_BUTTON_SELECTOR,
    // Cut corners: top-right + bottom-left (Jarvis).
    chamfer_px: chamfer,
    cut_corners: ["top_right", "bottom_left"] as const,
    clip_path:
      `polygon(0 0, calc(100% - ${chamfer}px) 0, 100% ${chamfer}px, ` +
      `100% 100%, ${chamfer}px 100%, 0 calc(100% - ${chamfer}px))`,
    glass: {
      tint_rgba: lux ? "rgba(10,32,48,0.42)" : "rgba(10,32,48,0.55)",
      blur_px: lux ? 14 : 8,
      saturate: lux ? 1.5 : 1.2,
      edge_rgba: "rgba(34,211,238,0.55)",
      edge_px: 1,
      inner_glow_rgba: "rgba(34,211,238,0.18)",
      solid_fill: false,
    },
    scan: {
      enabled: motionEnabled,
      // Bright line + trailing glow, top -> bottom.
      line_rgba: "rgba(165,243,252,0.9)",
      trail_rgba: "rgba(34,211,238,0.28)",
      line_px: lux ? 2 : 1,
      trail_px: lux ? 46 : 28,
      open_sweep_ms: lux ? 900 : 700,
      idle_rescan_ms: lux ? 6000 : 9000,
      // Anti-strobe: alpha capped, sweep is a glide.
      max_alpha: 0.9,
    },
    // Hologram texture, same family as topbar/capsule/
    // bottom six: gradient edge cyan -> indigo -> purple
    // (never the old flat single-cyan edge), layered
    // glass fill + faint scanlines, inner highlight,
    // slow sheen sweep, glowing headings, gradient-
    // border inner buttons. Paint only; chamfer/scan/
    // layout untouched.
    holo: {
      gradient_edge: true,
      edge_gradient:
        "linear-gradient(135deg,#22d3ee,#818cf8,#c084fc)",
      flat_edge: false,
      layered_glass: true,
      scanlines: true,
      inner_highlight: true,
      sheen: true,
      sheen_ms: lux ? 9000 : 12000,
      heading_glow: true,
      inner_buttons_gradient_border: true,
      first_paint_css: true,
      mount_gate: false,
    },
    corner_ticks: {
      enabled: true,
      length_px: lux ? 14 : 10,
      rgba: "rgba(251,191,36,0.8)",
      corners: ["top_left", "bottom_right"] as const,
    },
    touch_target_min_px: 44,
    motion_enabled: motionEnabled,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      `切角玻璃HUD面板 · 切角${chamfer}px · 玻璃模糊${lux ? 14 : 8}px` +
      (motionEnabled ? " · 开面板扫描线扫过" : " · 静止玻璃（减少动态）"),
    price: null, purchasable: false,
  };
}
