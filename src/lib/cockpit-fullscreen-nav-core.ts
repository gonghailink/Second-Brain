// Fullscreen hologram + floating navigation (整屏加导航
// 2026-12-23, 掌舵人令: 就是整屏，然后在上面添加导航):
// the hologram main face IS the whole screen — edge to edge,
// no radius/padding/margin frame, no topbar eating height.
// Navigation floats ON TOP of the hologram: top glass bar
// (brand + screens) and bottom panel-button row overlay the
// brain, pointer-events only on the nav itself. Pure config
// core. price=null, sellable=0, not deployed.

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent, accessors never invoked,
// ghost/hidden/symbol keys reject the whole input.
type OwnSnap = { ok: true; fields: Map<string, unknown> } | { ok: false };
function ownSnapshot(input: unknown, allowed: ReadonlySet<string>): OwnSnap {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false };
  const fields = new Map<string, unknown>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string" || !allowed.has(k)) return { ok: false };
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) return { ok: false };
    fields.set(k, d.value);
  }
  return { ok: true, fields };
}
const deny = (reason: string) =>
  ({ ok: false as const, reason, price: null, sellable: 0 as const, purchasable: false as const });
export function planCockpitFullscreenNav(opts: {
  density?: "luxury" | "basic"; motion?: boolean; reducedMotion?: boolean;
} = {}) {
  const snap = ownSnapshot(opts,
    new Set(["density", "motion", "reducedMotion"]));
  if (!snap.ok) return deny("invalid_fullscreen_nav_input");
  const density = (snap.fields.get("density") ?? "luxury") as "luxury" | "basic";
  if (density !== "luxury" && density !== "basic")
    return deny("unknown_density");
  const motion = snap.fields.get("motion");
  if (motion !== undefined && typeof motion !== "boolean")
    return deny("motion_must_be_boolean");
  const reducedMotion = snap.fields.get("reducedMotion");
  if (reducedMotion !== undefined && typeof reducedMotion !== "boolean")
    return deny("reduced_motion_must_be_boolean");
  const luxury = density === "luxury";
  const motionEnabled = ((motion as boolean | undefined) ?? true)
    && !((reducedMotion as boolean | undefined) ?? false);
  return {
    ok: true as const,
    layer_name: "fullscreen_nav" as const,
    target_id: "cockpit-control-room",
    mode: "single_face" as const, side_columns: 0,
    density,
    // Whole screen: viewport units edge to edge, breakout of
    // any container padding, zero frame chrome.
    fullscreen: {
      width: "100dvw", height: "100dvh",
      breakout_margin: "calc(50% - 50dvw)",
      border_radius_px: 0, padding_px: 0, margin_bottom_px: 0,
      gap_px: 0, grid_template_rows: "minmax(0,1fr)",
      brain_inset: 0, edge_to_edge: true, inset_px: 0,
      // Desktop edge-to-edge from first paint: CSS is NOT
      // gated on the async config mount, container inset is
      // zero, no card frame/shadow ring leaves a black border.
      first_paint_edge_to_edge: true, mount_gate: false,
      container_padding_px: 0, top_inset_px: 0,
      frame_shadow: false,
    },
    // Navigation floats above the hologram, never in layout:
    // top glass bar + bottom panel row, safe-area aware.
    nav: {
      position: "fixed" as const,
      topbar_id: "topbar",
      panel_buttons_class: "cockpit-panel-buttons",
      glass_blur_px: luxury ? 14 : 8,
      glass_alpha: luxury ? 0.42 : 0.55,
      z_index: 60,
      // Topbar floats visible from first paint: CSS is NOT
      // gated on the async config mount (body class), so a
      // slow/failed config fetch can never push it off-screen
      // into layout above the fullscreen hologram.
      topbar_visible: true, topbar_visibility: "always" as const,
      topbar_top_px: 0, topbar_mount_gate: false,
      pointer_events_container: "none" as const,
      pointer_events_nav: "auto" as const,
      min_touch_px: 44,
      // Topbar hologram texture （顶栏导航全息质感）: same
      // family as the search capsule — layered glass fill
      // (bright top, deep bottom) + faint scanlines,
      // gradient bottom edge cyan -> indigo -> purple with
      // glow (matching the wings), gradient brand name,
      // gradient-border glass tabs, active tab lit, slow
      // sheen sweep (static under reduced motion). Flat
      // solid bar / plain tabs = fail. First-paint CSS,
      // never gated on this config mount.
      topbar_holo: {
        gradient_edge: true, edge_from: "#22d3ee",
        edge_via: "#818cf8", edge_to: "#c084fc",
        edge_glow_px: luxury ? 12 : 8,
        glass_fill: true, fill_top_alpha: luxury ? 0.18 : 0.12,
        fill_bottom_alpha: 0.42, inner_highlight: true,
        scanlines: true, scanline_alpha: 0.05,
        backdrop_blur_px: luxury ? 14 : 8, saturate_pct: 160,
        brand_gradient: true, brand_from: "#e0f2fe",
        brand_to: "#c084fc",
        tab_gradient_border: true, tab_glass_fill: true,
        active_tab_glow_px: luxury ? 16 : 10,
        sheen_sweep: true, sheen_period_s: 9,
        reduced_motion_static: true,
        pseudo_pointer_events: "none" as const,
      },
      // Chat bar hologram texture （聊天栏全息质感）: the
      // filter + input bars under the room join the same
      // family as topbar/capsule — dark layered glass with
      // scanlines (low alpha, wash budget), gradient-border
      // glass filter/input pills cyan -> indigo -> purple,
      // focus glow stronger than resting glow, gradient
      // send button, slow sheen sweep on the input pill
      // (static under reduced motion). Flat solid bars /
      // plain pills = fail. First-paint CSS, never gated
      // on this config mount; bar heights untouched so the
      // six-button docking math does not move.
      chatbar_holo: {
        gradient_border: true, edge_from: "#22d3ee",
        edge_via: "#818cf8", edge_to: "#c084fc",
        glass_fill: true, fill_top_alpha: luxury ? 0.14 : 0.1,
        fill_bottom_alpha: 0.42, inner_highlight: true,
        scanlines: true, scanline_alpha: 0.04,
        backdrop_blur_px: luxury ? 14 : 8, saturate_pct: 160,
        resting_glow_px: luxury ? 18 : 10,
        focus_glow_px: luxury ? 30 : 18,
        filter_glass: true, send_gradient: true,
        send_from: "#22d3ee", send_to: "#c084fc",
        sheen_sweep: true, sheen_period_s: 7,
        reduced_motion_static: true,
        pseudo_pointer_events: "none" as const,
        heights_unchanged: true,
      },
      safe_area: true,
      items: ["home", "memories", "projects", "team"],
      panel_buttons: ["Status", "Market", "Medals", "Theme", "Nebula", "Control"],
      // Bottom row: all six buttons fully exposed, never
      // covered — above glass columns (z40), canvases and
      // frame; container height is auto (no max-height cap)
      // so wrapped rows grow UP from the bottom anchor
      // instead of spilling down under the bottom nav.
      bottom_buttons: {
        count: 6, fully_visible: true, covered_by: "none" as const,
        z_index: 70, above_glass_z_index: 40, above_canvas: true,
        height: "auto" as const, max_height: "none" as const,
        overflow: "visible" as const, flex_wrap: true,
        flex_shrink: 0, visibility: "visible" as const, opacity: 1,
        pointer_events: "auto" as const, min_touch_px: 44,
        desktop_bottom: "calc(14px + env(safe-area-inset-bottom))",
        mobile_bottom: "calc(76px + env(safe-area-inset-bottom))",
        first_paint_visible: true, mount_gate: false,
        // Bottom six hologram texture （底行六钮全息质感）:
        // same family as topbar/capsule — gradient border
        // cyan -> indigo -> purple (hue walks across the row
        // like the wings), layered glass fill + faint
        // scanlines, inner highlight, label glow, hover lit,
        // expanded (aria-expanded) brightest, slow sheen
        // sweep (static under reduced motion). Flat solid
        // pill / single-color border = fail. First-paint
        // CSS, never gated on this config mount; paint only,
        // height/layout untouched.
        holo: {
          gradient_border: true, border_from: "#22d3ee",
          border_via: "#818cf8", border_to: "#c084fc",
          row_hue_walk: true,
          glass_fill: true, fill_top_alpha: luxury ? 0.18 : 0.12,
          fill_bottom_alpha: 0.42, inner_highlight: true,
          scanlines: true, scanline_alpha: 0.05,
          backdrop_blur_px: luxury ? 14 : 8, saturate_pct: 160,
          label_glow: true,
          hover_glow_px: luxury ? 12 : 8,
          expanded_glow_px: luxury ? 16 : 10,
          sheen_sweep: true, sheen_period_s: 9,
          reduced_motion_static: true,
          pseudo_pointer_events: "none" as const,
        },
      },
    },
    // Mobile parity: same hologram, same chrome, phone
    // layout only — title/search below floating topbar,
    // glass columns above panel buttons, brain full-bleed.
    mobile: {
      breakpoint_px: 767, same_hologram: true,
      width: "100dvw", height: "100dvh", edge_to_edge: true,
      // Edge-to-edge from first paint: CSS is NOT gated on
      // the async config mount, container inset is zero.
      first_paint_edge_to_edge: true, mount_gate: false,
      container_padding_px: 0, top_inset_px: 0, border_radius_px: 0,
      // Phone top chrome breathes: slim 52px topbar (brand
      // name only — status line and date/weather strip hide
      // on phones), title/search starts 20px below it at
      // 72px, 15px title, search inset 16px per side. Same
      // bottom edge as before, air redistributed, no crowd.
      topbar_height_px: 52, topbar_status_hidden: true,
      topbar_header_hidden: true,
      title_top: "calc(72px + env(safe-area-inset-top))",
      title_font_px: 15, title_letter_spacing_em: 0.1,
      search_width: "calc(100% - 32px)", search_pill_gap_px: 8,
      title_search_gap_below_topbar_px: 20,
      glass_columns: "above_panel_buttons",
      // Six buttons wrap to two 44px rows on phones: reserve
      // the full 96px band (76 bottom + 96 + 16 gap = 188)
      // so glass columns never cover the button row.
      panel_buttons_rows: 2, panel_buttons_height_px: 96,
      column_button_gap_px: 16, buttons_clear_of_columns: true,
      glass_bottom: "calc(188px + env(safe-area-inset-bottom))",
      glass_width: "calc(50% - 14px)", glass_max_height: "28dvh",
      panel_buttons_bottom: "calc(76px + env(safe-area-inset-bottom))",
      panel_buttons_z_index: 70, glass_column_z_index: 40,
      min_touch_px: 44, horizontal_overflow: false,
    },
    motion_enabled: motionEnabled,
    solid_fill: false, solid_border: false,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh: `整屏全息 · 导航浮层 · ${luxury ? "奢侈" : "基础"} 玻璃${luxury ? 14 : 8}px · 顶栏+底钮浮在全息上`,
    price: null, sellable: 0 as const, purchasable: false as const,
  };
}
