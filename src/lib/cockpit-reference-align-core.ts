// Reference-image alignment （照电脑参考图对齐 2026-12-23,
// 掌舵人：这也不是像那张电脑图片里面的那样）: item-by-item
// spec of cockpit-main-screen.jpg mapped onto the single face —
// one curved-feel screen, top-center title + search pill,
// central glowing particle brain, cyan-left / purple-right
// knowledge constellation wings, left metrics + graph panels
// and right marketplace + stores panels as in-face button
// columns, dark glass thin-cyan-border panels, colorful
// hologram background (never monochrome). Pure config core.
// price=null, not deployed.
export function planCockpitReferenceAlign(opts: {
  density?: "luxury" | "basic"; motion?: boolean; reducedMotion?: boolean;
  viewportWidth?: number;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "luxury" && density !== "basic")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const w = opts.viewportWidth ?? 1440;
  if (typeof w !== "number" || !Number.isFinite(w) || w < 280 || w > 7680)
    return { ok: false as const, reason: "viewport_width_out_of_range", price: null };
  const luxury = density === "luxury";
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  const narrow = w < 768;
  return {
    ok: true as const,
    layer_name: "reference_align" as const,
    target_id: "cockpit-control-room",
    mode: "single_face" as const, side_columns: 0,
    density, viewport_width: w,
    // Reference: one wide screen, thin glowing frame, slight
    // curved-monitor feel, dark starfield inside.
    screen: {
      one_face: true, corner_radius_px: luxury ? 22 : 14,
      frame_glow: "#22d3ee", frame_width_px: 1,
      solid_border: false, solid_fill: false,
    },
    // Reference top-center: title, then search pill with a
    // predictive-results box under it.
    title: { text_en: "Knowledge Brain AI", anchor: "top_center" as const,
      // 标题露出：顶中常显且永不被盖——独立顶层
      // (z30 高于辉光/边框/开舱，低于浮导航60)，
      // 下移避开浮导航带，不困在 z3 翼容器里。
      always_visible: true, never_covered: true,
      z_index: 30, top_offset_px: narrow ? 56 : 64 },
    search: {
      anchor: "top_center_below_title" as const, pill: true,
      // 搜索文案缩短：窄屏30字必截断，短文案15字
      // +胶囊加宽92%，手机不截断；宽屏保留长文案。
      placeholder_en: narrow ? "SEARCH BRAIN..." : "SEARCH THE KNOWLEDGE BRAIN...",
      placeholder_short_en: "SEARCH BRAIN...",
      mobile_no_truncate: true,
      placeholder_max_chars: narrow ? 18 : 32,
      head_width_pct: narrow ? 92 : 72,
      predictive_box: true, predictive_label_en: "Predictive results",
      // Predictive dropdown truly shows: opens on focus
      // and typing with an instant named state (hint /
      // searching / hits / no-hit / unavailable), real
      // results only, keyboard navigable, never covered.
      predictive_dropdown: {
        shows_on_focus: true, shows_on_typing: true,
        instant_state: true, real_results_only: true,
        keyboard_nav: true, close_on_escape: true,
        close_on_outside: true, max_height_px: 320,
        z_index: 65, role: "listbox" as const,
        hint_en: "Type to search your knowledge brain",
        searching_en: "Searching your knowledge…",
      },
      // Capsule hologram texture （标题搜索胶囊全息质感）:
      // title gradient-lit, pill gradient border (cyan ->
      // indigo -> purple, matching wings), layered glass
      // fill with inner top highlight + faint scanlines,
      // outer glow that intensifies on focus, slow sheen
      // sweep across the glass (static under reduced
      // motion). Flat solid pill / plain title = fail.
      capsule_holo: {
        title_gradient: true, title_from: "#e0f2fe",
        title_via: "#22d3ee", title_to: "#c084fc",
        title_glow_layers: 3,
        gradient_border: true, border_from: "#22d3ee",
        border_via: "#818cf8", border_to: "#c084fc",
        glass_fill: true, fill_top_alpha: luxury ? 0.16 : 0.1,
        fill_bottom_alpha: 0.55, inner_highlight: true,
        scanlines: true, scanline_alpha: 0.05,
        backdrop_blur_px: luxury ? 14 : 8, saturate_pct: 160,
        outer_glow_px: luxury ? 18 : 10,
        focus_glow_px: luxury ? 30 : 18,
        sheen_sweep: true, sheen_period_s: 7,
        reduced_motion_static: true,
      },
      // No fake results: box stays empty until real search.
      fake_results: false, always_visible: true, never_covered: true, z_index: 30,
    },
    corner_pill: { anchor: "top_left" as const },
    icon_row: { anchor: "top_right" as const, count: 5 },
    // Reference center: glowing side-profile particle brain,
    // knowledge constellation wings feeding into it — cyan
    // nodes on the left, purple/pink on the right.
    center_brain: {
      x: 0.5, y: 0.54, profile: "side" as const, earth: false,
      glow: "#22d3ee", particle_model: "glow_brain_core",
    },
    constellation: {
      // Wings in-frame （左右星座翼入镜）: each wing is
      // colorful in itself — cyan/blue/teal/gold left,
      // purple/pink/magenta/gold right — never one flat
      // color. Edges curve into the brain as gradients
      // (node tint -> brain glow) with light pulses
      // travelling inward; nearest-neighbour edges weave
      // each wing. Straight monochrome spokes are a fail.
      left: { color: "#22d3ee", nodes: luxury ? 46 : 22, anchor: "left_wing" as const,
        palette: ["#22d3ee", "#38bdf8", "#2dd4bf", "#818cf8", "#fbbf24"] },
      right: { color: "#c084fc", accent: "#f472b6", nodes: luxury ? 46 : 22, anchor: "right_wing" as const,
        palette: ["#c084fc", "#f472b6", "#e879f9", "#818cf8", "#fbbf24"] },
      edges_into_brain: true, deterministic_seed: 20261223,
      edge_style: "curved_gradient" as const,
      pulses_into_brain: true, pulse_every: 3,
      neighbor_edges: 2, monochrome_wings: false,
      // Wings mount guarantee （星座翼挂载）: config failure
      // falls back to the mirrored plan, first frame paints
      // synchronously (still capture / hidden tab never
      // blank), edges into the brain stay visible in-frame
      // above the brain layer at readable alpha.
      // Wing shape （大脑两侧图谱翼照参考图）: wings fan
      // out from the brain sides — dense near the brain,
      // tapering outward, vertical spread widening with
      // distance; edges land spread along the brain edge
      // (never one convergence point); hub nodes bigger.
      wing_shape: {
        fan: true, root_at_brain_side: true,
        density_taper: "near_brain" as const,
        landing_spread: 0.34, outer_reach: 0.42,
        vertical_fan: 0.38, hub_every: 9,
        hub_radius_scale: 1.9, single_point_convergence: false,
        // Fan never lands under the glass columns: desktop
        // outer reach stops at the column inner edge plus
        // margin (dynamic per width), mobile outer nodes
        // fold above the stacked column band.
        column_clearance: true, clearance_margin_px: 18,
        nodes_under_columns: 0,
        mobile_lift_above_columns: true,
      },
      mount: {
        fallback_on_config_failure: true,
        first_frame_static: true,
        edges_visible_in_frame: true,
        canvas_z_index: 3, edge_alpha_min: 0.3,
      },
    },
    // Reference left in-screen panels (button columns inside
    // the face, anchored left; narrow screens stack below).
    left_panels: [
      { id: "agent_metrics", header_en: "ACTIVE AI AGENT METRICS",
        rows_en: ["Knowledge Nodes", "Knowledge Links", "New (24h)", "Data Sources"],
        metric_keys: ["knowledge_nodes", "knowledge_links", "fresh_24h", "sources"],
        data_source: "cockpit_left_column" as const,
        anchor: narrow ? "stacked" : "left_top", button_panel: "status_panel" },
      { id: "graph_connections", header_en: "KNOWLEDGE GRAPH CONNECTIONS",
        rows_en: ["Graph Nodes", "Graph Edges", "Skills Registered", "Work Orders"],
        metric_keys: ["mini_nodes", "mini_edges", "skills_registered", "erp_open_signals"],
        data_source: "cockpit_left_column" as const,
        anchor: narrow ? "stacked" : "left_bottom", button_panel: "status_panel" },
    ],
    // Reference right in-screen panels.
    right_panels: [
      { id: "marketplace_districts", header_en: "VIRTUAL MARKETPLACE DISTRICTS",
        rows_en: ["Central Plaza", "Tech Hub", "Creator Zone"],
        hexagons: luxury ? 6 : 3, data_source: "cockpit_right_market" as const,
        anchor: narrow ? "stacked" : "right_top", button_panel: "market_panel" },
      { id: "virtual_stores", header_en: "AI VIRTUAL STORES",
        rows_en: ["My Stores", "My Ads", "Open Shop", "Place Ad"],
        data_source: "cockpit_right_market" as const,
        anchor: narrow ? "stacked" : "right_bottom", button_panel: "market_panel" },
    ],
    // Reference panel style: dark glass, thin cyan border,
    // rounded corners, small-caps header.
    panel_style: {
      glass: true, border_color: "#22d3ee", border_width_px: 1,
      corner_radius_px: 10, header_caps: true, solid_fill: false,
    },
    // Colorful hologram background — monochrome is a fail.
    background: {
      hologram: true, monochrome: false,
      palette: ["#22d3ee", "#818cf8", "#c084fc", "#f472b6", "#fbbf24", "#34d399"],
      layers: luxury
        ? ["starfield", "nebula", "stardust", "constellation", "vignette"]
        : ["starfield", "constellation", "vignette"],
      solid_fill: false,
    },
    // Glass panels carry REAL data into the frame （指标市场
    // 入镜）: left metrics/graph from cockpit_left_column,
    // right districts/stores from cockpit_right_market.
    // Always visible in-face (not hidden behind buttons);
    // unavailable/empty states are named, never fake numbers.
    glass_panels: {
      always_visible: true, real_data: true, fake_data: false,
      // Glass columns in frame （左右玻璃栏目常显）: both
      // columns mount on first paint above glow/bloom
      // layers (z 40 > bloom/neural 3), never display:none,
      // never opacity-faded, two panels per side; narrow
      // screens keep both columns compact above buttons.
      columns_always_visible: true,
      column_sides: ["left", "right"] as const,
      panels_per_side: 2, column_z_index: 40,
      column_display: "flex" as const,
      column_visibility: "visible" as const,
      column_opacity: 1, hidden_behind_buttons: false,
      width_px: narrow ? 0 : 232, narrow_mode: "stacked_compact" as const,
      unavailable_label_en: "Live data unavailable",
      empty_label_en: "No data yet",
      sources: ["cockpit_left_column", "cockpit_right_market"],
      // Four-column real-data contract （四栏目数据真显）:
      // every panel marks live/empty/unavailable, numbers
      // formatted, one retry on failure, English labels.
      data_state_marking: true, retry_once: true,
      // Wings shine through the glass （玻璃不挡大脑翼）:
      // panel tint capped translucent + light blur so the
      // constellation wings behind the four panels stay
      // readable; text carries its own shadow instead of
      // a heavy dark fill. Old .52 alpha + 10px blur
      // washed the outer wing nodes out.
      wings_visible_through: true, wing_occlusion: "none" as const,
      panel_bg_alpha: 0.26, panel_blur_px: 5,
      panel_text_shadow: true,
      // Column text never washes out （四栏目文字可读）:
      // translucent glass over bright nebula left 10px
      // soft headers + .8-opacity labels unreadable.
      // Backdrop brightness dims what is BEHIND the
      // glass (wings still show, darker) instead of a
      // heavier fill; text runs full opacity, header
      // >=11px semibold, dark halo shadow stack.
      text_contrast_guard: true,
      panel_backdrop_brightness: 0.72,
      text_opacity_floor: 1, header_min_px: 11,
      number_format: "grouped" as const, labels_en: true,
    },
    button_min_touch_px: 44,
    motion_enabled: motionEnabled,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh: `照参考图对齐 · ${luxury ? "奢侈" : "基础"} · 顶中标题搜索 · 中央发光大脑 · 左青右紫星座 · 左右屏内玻璃栏目 · 绚丽多彩`,
    price: null, purchasable: false,
  };
}
