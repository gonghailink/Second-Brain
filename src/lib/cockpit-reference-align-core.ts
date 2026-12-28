// Reference-image alignment （照电脑参考图对齐 2026-12-23,
// 掌舵人：这也不是像那张电脑图片里面的那样）: item-by-item
// spec of cockpit-main-screen.jpg mapped onto the single face —
// one curved-feel screen, top-center title + search pill,
// central glowing particle brain, cyan-left / purple-right
// knowledge constellation wings, left metrics + graph panels
// and right marketplace + stores panels as in-face button
// columns, dark glass thin-cyan-border panels, colorful
// hologram background (never monochrome). Pure config core.
// price=null, sellable=0, not deployed.

// Own-face snapshot: only own enumerable data properties count
// as declared options. Inherited/hidden density/motion/width
// read absent (never impersonate a declared option), accessors
// are never invoked, and ghost/symbol keys reject the whole
// input by name.
const ALIGN_OPTION_KEYS = new Set([
  "density", "motion", "reducedMotion", "viewportWidth",
]);
function snapshotAlignOpts(opts: unknown):
  | { ok: true; values: Record<string, unknown> }
  | { ok: false } {
  if (opts === undefined) return { ok: true, values: Object.create(null) };
  if (typeof opts !== "object" || opts === null || Array.isArray(opts))
    return { ok: false };
  const values: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(opts)) {
    if (typeof key !== "string" || !ALIGN_OPTION_KEYS.has(key))
      return { ok: false }; // ghost / symbol key
    const desc = Object.getOwnPropertyDescriptor(opts, key);
    if (!desc) continue;
    if (!desc.enumerable) continue; // hidden reads absent
    if (!("value" in desc)) return { ok: false }; // accessor
    if (desc.value !== undefined) values[key] = desc.value;
  }
  return { ok: true, values };
}

export function planCockpitReferenceAlign(opts: {
  density?: "luxury" | "basic"; motion?: boolean; reducedMotion?: boolean;
  viewportWidth?: number;
} = {}) {
  const snap = snapshotAlignOpts(opts);
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_reference_align_input",
      price: null, sellable: 0 as const };
  const o = snap.values;
  const density = o.density ?? "luxury";
  if (density !== "luxury" && density !== "basic")
    return { ok: false as const, reason: "unknown_density", price: null, sellable: 0 as const };
  if (o.motion !== undefined && typeof o.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null, sellable: 0 as const };
  if (o.reducedMotion !== undefined && typeof o.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null, sellable: 0 as const };
  const w = (o.viewportWidth as number | undefined) ?? 1440;
  if (typeof w !== "number" || !Number.isFinite(w) || w < 280 || w > 7680)
    return { ok: false as const, reason: "viewport_width_out_of_range", price: null, sellable: 0 as const };
  const luxury = density === "luxury";
  const motionEnabled = ((o.motion as boolean | undefined) ?? true) &&
    !((o.reducedMotion as boolean | undefined) ?? false);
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
    // Graph wings deleted (2026-12-24 02:57 helmsman:
    // wing material not needed): no left/right arc star
    // fans, no edges/pulses into the brain. Only the brain
    // plus the user's own knowledge-graph points twinkle
    // (knowledge starmap layer, untouched here).
    constellation: {
      visible: false as const,
      left: { color: "#22d3ee", nodes: 0, anchor: "left_wing" as const,
        palette: [] as string[] },
      right: { color: "#c084fc", accent: "#f472b6", nodes: 0, anchor: "right_wing" as const,
        palette: [] as string[] },
      edges_into_brain: false, deterministic_seed: 20261223,
      edge_style: "none" as const,
      pulses_into_brain: false, pulse_every: 0,
      neighbor_edges: 0, monochrome_wings: false,
      wing_shape: {
        fan: false, root_at_brain_side: false,
        density_taper: "none" as const,
        landing_spread: 0, outer_reach: 0,
        vertical_fan: 0, hub_every: 0,
        hub_radius_scale: 0, single_point_convergence: false,
        column_clearance: true, clearance_margin_px: 18,
        nodes_under_columns: 0,
        mobile_lift_above_columns: true,
      },
      mount: {
        fallback_on_config_failure: true,
        first_frame_static: true,
        edges_visible_in_frame: false,
        canvas_z_index: 3, edge_alpha_min: 0,
      },
    },
    // Reference left in-screen panels (button columns inside
    // the face, anchored left; narrow screens stack below).
    left_panels: [
      { id: "agent_metrics", header_en: "ACTIVE AI AGENT METRICS",
        rows_en: ["Knowledge Nodes", "Knowledge Links", "New (24h)", "Data Sources"],
        metric_keys: ["knowledge_nodes", "knowledge_links", "fresh_24h", "sources"],
        data_source: "cockpit_left_column" as const,
        anchor: "glass_sidebar", button_panel: "status_panel" },
      { id: "graph_connections", header_en: "KNOWLEDGE GRAPH CONNECTIONS",
        rows_en: ["Graph Nodes", "Graph Edges", "Skills Registered", "Work Orders"],
        metric_keys: ["mini_nodes", "mini_edges", "skills_registered", "erp_open_signals"],
        data_source: "cockpit_left_column" as const,
        anchor: "glass_sidebar", button_panel: "status_panel" },
    ],
    // Reference right in-screen panels.
    right_panels: [
      { id: "marketplace_districts", header_en: "VIRTUAL MARKETPLACE DISTRICTS",
        rows_en: ["Central Plaza", "Tech Hub", "Creator Zone"],
        hexagons: luxury ? 6 : 3, data_source: "cockpit_right_market" as const,
        anchor: "glass_sidebar", button_panel: "market_panel" },
      { id: "virtual_stores", header_en: "AI VIRTUAL STORES",
        rows_en: ["My Stores", "My Ads", "Open Shop", "Place Ad"],
        data_source: "cockpit_right_market" as const,
        anchor: "glass_sidebar", button_panel: "market_panel" },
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
        ? ["starfield", "nebula", "stardust", "vignette"]
        : ["starfield", "vignette"],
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
      // Glass Sidebar (2026-12-24 helmsman): content boxes
      // leave the four corners and live in one left glass
      // sidebar — collapsed narrow icon rail, click expands
      // to search + grouped menu + panels + bottom user.
      layout: "glass_sidebar" as const, corner_panels: false,
      columns_always_visible: false,
      column_sides: ["left"] as const,
      panels_per_side: 4, column_z_index: 40,
      column_display: "flex" as const,
      column_visibility: "visible" as const,
      column_opacity: 1, hidden_behind_buttons: false,
      width_px: narrow ? 272 : 300,
      narrow_mode: "glass_sidebar" as const,
      sidebar: {
        side: "left" as const, default_state: "collapsed" as const,
        collapsed_width_px: 64,
        expanded_width_px: narrow ? 272 : 300,
        toggle_on_click: true, smooth_transition: true,
        transition_ms: 450, search_in_sidebar: true,
        menu_groups: ["MAIN", "WORKSPACE"] as const,
        bottom_user: true, icon_rail: true,
        margin_px: narrow ? 12 : 14,
        bottom_clearance_px: narrow ? 188 : 76,
      },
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
      wings_visible_through: false, wing_occlusion: "none" as const,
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
    summary_zh: `照参考图对齐 · ${luxury ? "奢侈" : "基础"} · 顶中标题搜索 · 中央发光大脑 · 无图谱翼 · 玻璃侧边栏点击收张 · 绚丽多彩`,
    price: null, purchasable: false, sellable: 0 as const,
  };
}
