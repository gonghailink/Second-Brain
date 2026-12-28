// Control-room single-face client: one main face (hologram
// brain full width); status + market + fleet medals live in
// button panels inside the face, closed by default, one open
// at a time. Renders backend config only
// (cockpit_control_room_layout); tampered payloads rejected
// whole. price=null, sellable=0, not deployed.
(function () {
  "use strict";
  var PANEL_SECTIONS = ["cockpit-left-column", "cockpit-right-market", "cockpit-theme-skin", "cockpit-fleet-medal-rank", "cockpit-empty-nebula", "cockpit-evolution-interface"];
  function validControlRoomLayout(r) {
    if (!r || r.ok !== true || r.price !== null || r.sellable !== 0 || r.purchasable !== false) return false;
    if (r.mode !== "single_face" || r.side_columns !== 0) return false;
    if (!r.outer_sidebar || r.outer_sidebar.collapsed !== true || r.outer_sidebar.width_px !== 0 || r.outer_sidebar.nav_location !== "in_face_topbar") return false;
    if (!r.center || r.center.section_id !== "cockpit-hologram-brain" || r.center.ratio !== 1) return false;
    if (!Array.isArray(r.button_panels) || r.panel_count !== 6 || r.button_panels.length !== 6) return false;
    if (r.max_open_panels !== 1 || !(r.button_min_touch_px >= 44)) return false;
    var seen = {};
    for (var i = 0; i < r.button_panels.length; i++) {
      var p = r.button_panels[i];
      if (!p || PANEL_SECTIONS.indexOf(p.section_id) < 0 || seen[p.section_id]) return false;
      if (p.default_open !== false || typeof p.button_id !== "string" || !p.button_id) return false;
      seen[p.section_id] = true;
    }
    if (!r.background || r.background.hologram !== true || r.background.solid_fill !== false) return false;
    if (!r.frame || r.frame.hologram !== true || r.frame.solid_border !== false) return false;
    if (r.frame.pointer_events !== "none" || r.center_stars_are_knowledge_graph !== true) return false;
    if (typeof r.motion_enabled !== "boolean" || r.grid_template_columns !== "minmax(0,1fr)") return false;
    if (r.grid_template_rows !== "minmax(0,1fr) auto") return false;
    if (!r.center_fill || r.center_fill.height_ratio !== 1 || r.center_fill.empty_black !== false) return false;
    if (!(r.center_fill.brain_width_ratio >= 0.55 && r.center_fill.brain_width_ratio <= 0.65)) return false;
    if (!(r.center_fill.brain_height_ratio >= 0.55 && r.center_fill.brain_height_ratio <= 0.65)) return false;
    if (!(r.center_fill.vertical_anchor >= 0.54 && r.center_fill.vertical_anchor <= 0.6)) return false;
    if (r.center_fill.title_clear !== true) return false;
    return true;
  }
  function mount(doc, cfg) {
    var wrap = doc.getElementById("cockpit-control-room");
    if (!wrap) return null;
    wrap.style.display = "grid";
    wrap.style.gridTemplateColumns = cfg.grid_template_columns;
    wrap.style.gridTemplateRows = cfg.grid_template_rows;
    wrap.style.alignContent = "stretch";
    wrap.style.gap = cfg.gap_px + "px";
    wrap.style.position = "relative";
    wrap.style.border = "none";
    wrap.style.borderRadius = "20px";
    wrap.style.padding = cfg.gap_px + "px";
    wrap.style.background =
      "radial-gradient(90% 70% at 50% 38%, var(--cockpit-glow,rgba(34,211,238,0.12)) 0%, transparent 55%)," +
      "radial-gradient(120% 90% at 50% 0%, var(--holo-navy) 0%, var(--holo-void) 55%, var(--holo-deep) 100%)";
    wrap.style.boxShadow = "inset 0 0 0 1px var(--cockpit-border,var(--holo-border-deep)), inset 0 0 42px var(--cockpit-glow,rgba(34,211,238,0.12))";
    var center = doc.getElementById(cfg.center.section_id);
    if (center) {
      center.style.position = "relative"; center.style.zIndex = "1";
      center.style.width = "100%"; center.style.maxWidth = "100%";
      center.style.height = "100%"; center.style.minHeight = "0";
      center.style.boxSizing = "border-box"; center.style.minWidth = "0";
      center.style.border = "none";
      center.style.boxShadow = "inset 0 0 0 1px var(--cockpit-border,var(--holo-border-deep))";
    }
    // Button panels: closed by default; a button toggles its
    // panel and closes the other (max one open).
    function setOpen(panel, open) {
      var el = doc.getElementById(panel.section_id);
      var btn = doc.getElementById(panel.button_id);
      if (el) el.hidden = !open;
      if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
    }
    cfg.button_panels.forEach(function (panel) {
      setOpen(panel, false);
      var btn = doc.getElementById(panel.button_id);
      if (!btn || btn.dataset.panelWired) return;
      btn.dataset.panelWired = "1";
      btn.style.minWidth = cfg.button_min_touch_px + "px";
      btn.style.minHeight = cfg.button_min_touch_px + "px";
      btn.addEventListener("click", function () {
        var el = doc.getElementById(panel.section_id);
        var willOpen = !el || el.hidden;
        cfg.button_panels.forEach(function (p) { setOpen(p, p === panel && willOpen); });
      });
    });
    Array.prototype.forEach.call(wrap.querySelectorAll(":scope > canvas"), function (cv) {
      cv.style.position = "absolute"; cv.style.inset = "0";
      cv.style.pointerEvents = "none"; cv.style.zIndex = "0";
    });
    var legacy = doc.getElementById("sidebar");
    if (legacy) { legacy.style.display = "none"; legacy.setAttribute("aria-hidden", "true"); }
    wrap.setAttribute("data-layout-mode", cfg.mode);
    return wrap;
  }
  async function load(doc) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_control_room_layout",
        args: [window.innerWidth || 1440, "luxury", true, reduced] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validControlRoomLayout(result)) throw new Error("bad_control_room_layout_response");
    return mount(doc, result);
  }
  var api = { validControlRoomLayout: validControlRoomLayout, mount: mount, load: load };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitControlRoomLayout = api;
    document.addEventListener("DOMContentLoaded", function () {
      load(document).catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("control_room_layout", false, e && e.message); });
    });
  }
})();
