// Control-room three-column layout (三栏版式整合 2026-12-23):
// reference layout kept — left status / center hologram brain
// starmap / right market+shop — only background and frame turn
// hologram (starfield+nebula+grid behind, cyan circuit veins
// as frame, no solid border). Center stars = user's knowledge
// graph. Pure layout config; client applies grid + hologram
// layers to the three existing sections. price=null.
export type LayoutDensity = "basic" | "luxury";
export type LayoutMode = "three_column" | "center_stack" | "single_stack";

const COLUMNS = [
  { id: "left_status", section_id: "cockpit-left-column", label_zh: "左栏状态", ratio: 0.22 },
  { id: "center_brain", section_id: "cockpit-hologram-brain", label_zh: "中央大脑星图", ratio: 0.56 },
  { id: "right_market", section_id: "cockpit-right-market", label_zh: "右栏市场商店", ratio: 0.22 },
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
  // Wide: true three columns. Medium: center full width on top,
  // sides side-by-side below. Narrow: single stack, center first
  // (brain is the main visual, never buried under side columns).
  const mode: LayoutMode = w >= 1200 ? "three_column" : w >= 768 ? "center_stack" : "single_stack";
  const order = mode === "single_stack"
    ? ["center_brain", "left_status", "right_market"]
    : ["left_status", "center_brain", "right_market"];
  const gap = density === "luxury" ? 18 : 12;
  return {
    ok: true as const,
    price: null,
    purchasable: false,
    mode,
    viewport_width: w,
    columns: COLUMNS.map((c) => ({ ...c, order: order.indexOf(c.id) })),
    column_count: COLUMNS.length,
    ratio_sum: COLUMNS.reduce((s, c) => s + c.ratio, 0),
    grid_template_columns: mode === "three_column"
      ? "minmax(220px,22fr) minmax(420px,56fr) minmax(220px,22fr)"
      : mode === "center_stack" ? "1fr 1fr" : "1fr",
    gap_px: gap,
    // Background hologram: layered, behind all three columns.
    background: {
      hologram: true,
      layers: density === "luxury"
        ? ["starfield", "nebula", "hologram_grid", "vignette"]
        : ["starfield", "vignette"],
      solid_fill: false,
    },
    // Frame hologram: cyan circuit veins + corner anchors,
    // no solid border (整屏无实边).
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
