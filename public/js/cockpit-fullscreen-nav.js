// Fullscreen hologram + floating navigation client: whole
// screen hologram, nav floats on top. Backend config only
// (cockpit_fullscreen_nav); tampered payloads rejected
// whole. price=null, sellable=0, not deployed.
(function () {
  "use strict";
  function validNav(r) {
    if (!r || r.ok !== true || r.price !== null || r.sellable !== 0 || r.purchasable !== false) return false;
    if (r.layer_name !== "fullscreen_nav" || r.target_id !== "cockpit-control-room") return false;
    if (r.mode !== "single_face" || r.side_columns !== 0) return false;
    var f = r.fullscreen, n = r.nav;
    if (!f || f.width !== "100dvw" || f.height !== "100dvh") return false;
    if (f.border_radius_px !== 0 || f.padding_px !== 0 || f.gap_px !== 0) return false;
    if (f.edge_to_edge !== true || f.inset_px !== 0 || f.brain_inset !== 0) return false;
    if (f.first_paint_edge_to_edge !== true || f.mount_gate !== false) return false;
    if (f.container_padding_px !== 0 || f.top_inset_px !== 0 || f.frame_shadow !== false) return false;
    if (!n || n.position !== "fixed" || n.min_touch_px < 44) return false;
    if (n.topbar_visible !== true || n.topbar_visibility !== "always") return false;
    if (n.topbar_top_px !== 0 || n.topbar_mount_gate !== false || n.z_index < 60) return false;
    if (n.pointer_events_container !== "none" || n.pointer_events_nav !== "auto") return false;
    if (!(n.glass_blur_px >= 4 && n.glass_blur_px <= 24)) return false;
    // Topbar hologram texture enforcement: gradient edge,
    // layered glass, gradient brand/tabs, sheen — flat
    // solid bar or plain tabs rejects whole.
    var th = n.topbar_holo;
    if (!th || th.gradient_edge !== true || th.glass_fill !== true) return false;
    if (th.inner_highlight !== true || th.scanlines !== true) return false;
    if (th.brand_gradient !== true || th.tab_gradient_border !== true) return false;
    if (th.tab_glass_fill !== true || th.sheen_sweep !== true) return false;
    if (th.reduced_motion_static !== true) return false;
    if (th.pseudo_pointer_events !== "none") return false;
    if (!th.edge_from || !th.edge_via || !th.edge_to) return false;
    if (th.edge_from === th.edge_to) return false;
    if (!th.brand_from || !th.brand_to || th.brand_from === th.brand_to) return false;
    if (!(th.edge_glow_px >= 6)) return false;
    if (!(th.fill_top_alpha > 0 && th.fill_top_alpha <= 0.3)) return false;
    if (!(th.fill_bottom_alpha >= 0.3 && th.fill_bottom_alpha <= 0.8)) return false;
    if (!(th.scanline_alpha > 0 && th.scanline_alpha <= 0.12)) return false;
    if (!(th.backdrop_blur_px >= 8) || !(th.saturate_pct >= 120)) return false;
    if (!(th.active_tab_glow_px > th.edge_glow_px)) return false;
    if (!(th.sheen_period_s >= 4 && th.sheen_period_s <= 14)) return false;
    // Chat bar hologram texture enforcement: gradient-border
    // glass filter/input pills, focus glow above resting,
    // gradient send, sheen — flat solid bars reject whole.
    var ch = n.chatbar_holo;
    if (!ch || ch.gradient_border !== true || ch.glass_fill !== true) return false;
    if (ch.inner_highlight !== true || ch.scanlines !== true) return false;
    if (ch.filter_glass !== true || ch.send_gradient !== true) return false;
    if (ch.sheen_sweep !== true || ch.reduced_motion_static !== true) return false;
    if (ch.pseudo_pointer_events !== "none" || ch.heights_unchanged !== true) return false;
    if (!ch.edge_from || !ch.edge_via || !ch.edge_to) return false;
    if (ch.edge_from === ch.edge_to) return false;
    if (!ch.send_from || !ch.send_to || ch.send_from === ch.send_to) return false;
    if (!(ch.fill_top_alpha > 0 && ch.fill_top_alpha <= 0.3)) return false;
    if (!(ch.fill_bottom_alpha >= 0.3 && ch.fill_bottom_alpha <= 0.8)) return false;
    if (!(ch.scanline_alpha > 0 && ch.scanline_alpha <= 0.12)) return false;
    if (!(ch.backdrop_blur_px >= 8) || !(ch.saturate_pct >= 120)) return false;
    if (!(ch.resting_glow_px >= 8)) return false;
    if (!(ch.focus_glow_px > ch.resting_glow_px)) return false;
    if (!(ch.sheen_period_s >= 4 && ch.sheen_period_s <= 14)) return false;
    var b = n.bottom_buttons;
    if (!b || b.count !== 6 || !Array.isArray(n.panel_buttons) || n.panel_buttons.length !== 6) return false;
    if (b.fully_visible !== true || b.covered_by !== "none" || b.above_canvas !== true) return false;
    if (!(b.z_index >= 70) || !(b.z_index > b.above_glass_z_index)) return false;
    if (b.height !== "auto" || b.max_height !== "none" || b.overflow !== "visible") return false;
    if (b.flex_wrap !== true || b.flex_shrink !== 0 || b.visibility !== "visible" || b.opacity !== 1) return false;
    if (b.pointer_events !== "auto" || b.min_touch_px < 44) return false;
    if (b.first_paint_visible !== true || b.mount_gate !== false) return false;
    // Bottom six hologram texture enforcement: gradient
    // border, layered glass, label glow, hover/expanded
    // lit, sheen — flat solid pill rejects whole.
    var bh = b.holo;
    if (!bh || bh.gradient_border !== true || bh.glass_fill !== true) return false;
    if (bh.inner_highlight !== true || bh.scanlines !== true) return false;
    if (bh.row_hue_walk !== true || bh.label_glow !== true) return false;
    if (bh.sheen_sweep !== true || bh.reduced_motion_static !== true) return false;
    if (bh.pseudo_pointer_events !== "none") return false;
    if (!bh.border_from || !bh.border_via || !bh.border_to) return false;
    if (bh.border_from === bh.border_to) return false;
    if (!(bh.fill_top_alpha > 0 && bh.fill_top_alpha <= 0.3)) return false;
    if (!(bh.fill_bottom_alpha >= 0.3 && bh.fill_bottom_alpha <= 0.8)) return false;
    if (!(bh.scanline_alpha > 0 && bh.scanline_alpha <= 0.12)) return false;
    if (!(bh.backdrop_blur_px >= 8) || !(bh.saturate_pct >= 120)) return false;
    if (!(bh.hover_glow_px >= 6)) return false;
    if (!(bh.expanded_glow_px > bh.hover_glow_px)) return false;
    if (!(bh.sheen_period_s >= 4 && bh.sheen_period_s <= 14)) return false;
    var m = r.mobile;
    if (!m || m.same_hologram !== true || m.edge_to_edge !== true) return false;
    if (m.width !== "100dvw" || m.height !== "100dvh" || m.min_touch_px < 44) return false;
    if (m.first_paint_edge_to_edge !== true || m.mount_gate !== false) return false;
    if (m.container_padding_px !== 0 || m.top_inset_px !== 0 || m.border_radius_px !== 0) return false;
    if (m.horizontal_overflow !== false || m.glass_columns !== "above_panel_buttons") return false;
    if (m.buttons_clear_of_columns !== true || m.panel_buttons_rows !== 2) return false;
    if (!(m.panel_buttons_height_px >= 96) || !(m.column_button_gap_px >= 12)) return false;
    if (!(m.panel_buttons_z_index > m.glass_column_z_index)) return false;
    if (r.solid_fill !== false || r.solid_border !== false) return false;
    return Array.isArray(r.external_assets) && r.external_assets.length === 0;
  }
  // Desktop chat bars (filter + input, in flow below the
  // 100dvh room) must never cover the six buttons: measure
  // the visible bars and anchor the row 14px above them.
  // Bars hidden (home state) or phone width: clear inline,
  // CSS anchors rule (14px desktop / 76px mobile).
  function dockButtons(doc, win) {
    var room = doc.getElementById("cockpit-control-room");
    var screen = doc.getElementById("screen-home");
    if (!room || !screen) return 0;
    var buttons = room.querySelector(".cockpit-panel-buttons");
    if (!buttons) return 0;
    var desktop = !win || !win.innerWidth || win.innerWidth >= 768;
    var bars = 0;
    if (desktop) {
      [".filter-bar", ".input-bar"].forEach(function (sel) {
        var bar = screen.querySelector(sel);
        if (!bar) return;
        var shown = !win || !win.getComputedStyle ||
          win.getComputedStyle(bar).display !== "none";
        if (shown) bars += bar.offsetHeight || 0;
      });
    }
    if (bars > 0) {
      buttons.style.bottom = 14 + bars + "px";
      buttons.setAttribute("data-chatbar-clear", "true");
      buttons.setAttribute("data-chatbar-px", String(bars));
    } else {
      buttons.style.bottom = "";
      buttons.removeAttribute("data-chatbar-clear");
      buttons.removeAttribute("data-chatbar-px");
    }
    return bars;
  }
  function watchChatBars(doc, win) {
    var screen = doc.getElementById("screen-home");
    if (!screen || screen.getAttribute("data-chatbar-watch")) return;
    screen.setAttribute("data-chatbar-watch", "1");
    var dock = function () { dockButtons(doc, win); };
    dock();
    if (win && win.addEventListener) win.addEventListener("resize", dock);
    if (typeof ResizeObserver !== "undefined") {
      var ro = new ResizeObserver(dock);
      [".filter-bar", ".input-bar"].forEach(function (sel) {
        var bar = screen.querySelector(sel);
        if (bar) ro.observe(bar);
      });
    }
    if (typeof MutationObserver !== "undefined") {
      new MutationObserver(dock).observe(screen,
        { attributes: true, attributeFilter: ["class"] });
    }
  }
  function mount(doc, cfg) {
    if (!validNav(cfg)) return null;
    var room = doc.getElementById(cfg.target_id);
    if (!room || room.getAttribute("data-fullscreen-nav")) return null;
    room.setAttribute("data-fullscreen-nav", cfg.density);
    doc.body.classList.add("cockpit-fullscreen-nav");
    var topbar = doc.getElementById(cfg.nav.topbar_id);
    if (topbar) {
      topbar.setAttribute("data-floating-nav", "top");
      topbar.setAttribute("data-topbar-holo", "gradient-edge");
    }
    var buttons = room.querySelector("." + cfg.nav.panel_buttons_class);
    if (buttons) {
      buttons.setAttribute("data-floating-nav", "bottom");
      buttons.setAttribute("data-bottom-buttons", "6-visible");
      buttons.setAttribute("data-bottom-holo", "gradient-border");
    }
    var home = doc.getElementById("screen-home");
    if (home) {
      [".filter-bar", ".input-bar"].forEach(function (sel) {
        var bar = home.querySelector(sel);
        if (bar) bar.setAttribute("data-chatbar-holo", "gradient-border");
      });
    }
    if (typeof window !== "undefined") watchChatBars(doc, window);
    return room;
  }
  function boot() {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_fullscreen_nav",
        args: ["luxury", true, !!reduced] }),
    }).then(function (r) { return r.json(); })
      .then(function (cfg) { cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg; mount(document, cfg); })
      .catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("fullscreen_nav", false, e && e.message); });
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { validNav: validNav, mount: mount, dockButtons: dockButtons };
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else boot();
})();
