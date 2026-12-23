// Control-room single-face layout (主界面单面化 2026-12-23,
// 掌舵人令): desktop browser main interface is ONE face — the
// hologram brain starmap fills the whole main screen; no left
// column, no right column. Former left status + right market
// merge into in-face button panels (按钮栏目): tap a button,
// its panel overlays inside the main face; tap again / other
// button closes. Same on phone. Center stars = user's
// knowledge graph. price=null.
export type LayoutDensity = "basic" | "luxury";

const PANELS = [
  { id: "status_panel", section_id: "cockpit-left-column", button_id: "cockpit-panel-btn-status", label_en: "Status", label_zh: "状态" },
  { id: "market_panel", section_id: "cockpit-right-market", button_id: "cockpit-panel-btn-market", label_en: "Market", label_zh: "市场" },
  { id: "theme_panel", section_id: "cockpit-theme-skin", button_id: "cockpit-panel-btn-theme", label_en: "Theme", label_zh: "主题皮肤" },
  { id: "medal_panel", section_id: "cockpit-fleet-medal-rank", button_id: "cockpit-panel-btn-medals", label_en: "Medals", label_zh: "勋章军衔" },
  { id: "nebula_panel", section_id: "cockpit-empty-nebula", button_id: "cockpit-panel-btn-nebula", label_en: "Nebula", label_zh: "空状态星云" },
  { id: "control_panel", section_id: "cockpit-evolution-interface", button_id: "cockpit-panel-btn-control", label_en: "Control", label_zh: "全息控制" },
] as const;

export function planCockpitControlRoomLayout(opts: {
  viewportWidth?: number; density?: LayoutDensity;
  motion?: boolean; reducedMotion?: boolean;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const w = opts.viewportWidth ?? 1440;
  if (typeof w !== "number" || !Number.isFinite(w) || w < 280 || w > 7680)
    return { ok: false as const, reason: "viewport_width_out_of_range", price: null };
  return {
    ok: true as const,
    price: null,
    purchasable: false,
    mode: "single_face" as const,
    viewport_width: w,
    // One main face only: center brain takes the full width at
    // every breakpoint; there are no side columns to bury it.
    center: { id: "center_brain", section_id: "cockpit-hologram-brain", ratio: 1 },
    side_columns: 0,
    // Old outer sidebar collapsed: single face is full-screen,
    // navigation lives in the in-face topbar, no legacy rail.
    outer_sidebar: { collapsed: true, width_px: 0, nav_location: "in_face_topbar" },
    grid_template_columns: "minmax(0,1fr)",
    // Fill the face: brain row takes all leftover height,
    // buttons hug the bottom — no empty-black lower third.
    grid_template_rows: "minmax(0,1fr) auto",
    center_fill: {
      height_ratio: 1, brain_width_ratio: 0.6,
      brain_height_ratio: 0.62, vertical_anchor: 0.56,
      title_clear: true, empty_black: false,
    },
    gap_px: density === "luxury" ? 18 : 12,
    // Left status + right market + fleet medal rank (8 ranks,
    // 10 medals) merged into button panels
    // inside the main face; closed by default, one open at a
    // time, touch targets >=44px (holo button face styles them).
    button_panels: PANELS.map((p) => ({ ...p, default_open: false })),
    panel_count: PANELS.length,
    max_open_panels: 1,
    button_min_touch_px: 44,
    background: {
      hologram: true,
      layers: density === "luxury"
        ? ["starfield", "nebula", "hologram_grid", "vignette"]
        : ["starfield", "vignette"],
      solid_fill: false,
    },
    frame: {
      hologram: true,
      solid_border: false,
      vein_count: density === "luxury" ? 30 : 14,
      corner_anchors: 4,
      tint: "#22d3ee",
      pointer_events: "none" as const,
    },
    center_stars_are_knowledge_graph: true,
    motion_enabled: opts.motion !== false && opts.reducedMotion !== true,
  };
}
