// Fullscreen hologram + floating navigation client: whole
// screen hologram, nav floats on top. Backend config only
// (cockpit_fullscreen_nav); tampered payloads rejected
// whole. price=null, not deployed.
(function () {
  "use strict";
  function validNav(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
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
    var b = n.bottom_buttons;
    if (!b || b.count !== 6 || !Array.isArray(n.panel_buttons) || n.panel_buttons.length !== 6) return false;
    if (b.fully_visible !== true || b.covered_by !== "none" || b.above_canvas !== true) return false;
    if (!(b.z_index >= 70) || !(b.z_index > b.above_glass_z_index)) return false;
    if (b.height !== "auto" || b.max_height !== "none" || b.overflow !== "visible") return false;
    if (b.flex_wrap !== true || b.flex_shrink !== 0 || b.visibility !== "visible" || b.opacity !== 1) return false;
    if (b.pointer_events !== "auto" || b.min_touch_px < 44) return false;
    if (b.first_paint_visible !== true || b.mount_gate !== false) return false;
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
  function mount(doc, cfg) {
    if (!validNav(cfg)) return null;
    var room = doc.getElementById(cfg.target_id);
    if (!room || room.getAttribute("data-fullscreen-nav")) return null;
    room.setAttribute("data-fullscreen-nav", cfg.density);
    doc.body.classList.add("cockpit-fullscreen-nav");
    var topbar = doc.getElementById(cfg.nav.topbar_id);
    if (topbar) topbar.setAttribute("data-floating-nav", "top");
    var buttons = room.querySelector("." + cfg.nav.panel_buttons_class);
    if (buttons) {
      buttons.setAttribute("data-floating-nav", "bottom");
      buttons.setAttribute("data-bottom-buttons", "6-visible");
    }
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
    module.exports = { validNav: validNav, mount: mount };
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else boot();
})();
