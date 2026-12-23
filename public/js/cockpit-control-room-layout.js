// Control-room three-column layout client: wraps left status /
// center hologram brain / right market sections into one grid,
// background + frame hologram (no solid border). Renders backend
// config only (cockpit_control_room_layout); tampered payloads
// rejected whole. price=null prototype, not deployed.
(function () {
  "use strict";
  var SECTION_IDS = ["cockpit-left-column", "cockpit-hologram-brain", "cockpit-right-market"];
  function validControlRoomLayout(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (["three_column", "center_stack", "single_stack"].indexOf(r.mode) < 0) return false;
    if (!Array.isArray(r.columns) || r.column_count !== 3 || r.columns.length !== 3) return false;
    if (Math.abs(r.ratio_sum - 1) > 1e-9) return false;
    var seen = {}, orders = {};
    for (var i = 0; i < r.columns.length; i++) {
      var c = r.columns[i];
      if (!c || SECTION_IDS.indexOf(c.section_id) < 0 || seen[c.section_id]) return false;
      if (!(c.ratio > 0 && c.ratio < 1) || orders[c.order]) return false;
      seen[c.section_id] = true; orders[c.order] = true;
    }
    var center = r.columns.filter(function (c) { return c.id === "center_brain"; })[0];
    if (!center || center.ratio <= 0.5) return false;
    if (!r.background || r.background.hologram !== true || r.background.solid_fill !== false) return false;
    if (!r.frame || r.frame.hologram !== true || r.frame.solid_border !== false) return false;
    if (r.frame.pointer_events !== "none" || r.center_stars_are_knowledge_graph !== true) return false;
    if (typeof r.motion_enabled !== "boolean" || typeof r.grid_template_columns !== "string") return false;
    return true;
  }
  function mount(doc, cfg) {
    var wrap = doc.getElementById("cockpit-control-room");
    if (!wrap) return null;
    wrap.style.display = "grid";
    wrap.style.gridTemplateColumns = cfg.grid_template_columns;
    wrap.style.gap = cfg.gap_px + "px";
    wrap.style.position = "relative";
    wrap.style.border = "none";
    wrap.style.borderRadius = "20px";
    wrap.style.padding = cfg.gap_px + "px";
    wrap.style.background =
      "radial-gradient(90% 70% at 50% 38%, rgba(34,211,238,0.10) 0%, rgba(11,18,38,0) 55%)," +
      "radial-gradient(120% 90% at 50% 0%, var(--holo-navy) 0%, var(--holo-void) 55%, var(--holo-deep) 100%)";
    wrap.style.boxShadow = "inset 0 0 0 1px rgba(34,211,238,0.35), inset 0 0 42px rgba(34,211,238,0.12)";
    cfg.columns.forEach(function (c) {
      var el = doc.getElementById(c.section_id);
      if (!el) return;
      el.style.order = String(c.order);
      if (cfg.mode === "center_stack" && c.id === "center_brain") el.style.gridColumn = "1 / -1";
      else el.style.gridColumn = "";
      el.style.position = "relative"; el.style.zIndex = "1";
      el.style.width = "100%"; el.style.maxWidth = "100%";
      el.style.boxSizing = "border-box"; el.style.minWidth = "0";
      if (cfg.mode === "single_stack")
        el.style.minHeight = c.id === "center_brain" ? "340px" : "180px";
      el.style.border = "none";
      el.style.boxShadow = "inset 0 0 0 1px rgba(34,211,238,0.22)";
    });
    if (cfg.mode === "single_stack") { wrap.style.minHeight = "0"; wrap.style.height = "auto"; }
    Array.prototype.forEach.call(wrap.querySelectorAll(":scope > canvas"), function (cv) {
      cv.style.position = "absolute"; cv.style.inset = "0";
      cv.style.pointerEvents = "none"; cv.style.zIndex = "0";
    });
    wrap.setAttribute("data-layout-mode", cfg.mode);
    return wrap;
  }
  async function load(doc) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/api/cockpit-ui", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_control_room_layout",
        args: [window.innerWidth || 1440, "luxury", true, reduced] }),
    });
    var result = await res.json();
    if (!res.ok || !validControlRoomLayout(result)) throw new Error("bad_control_room_layout_response");
    return mount(doc, result);
  }
  var api = { validControlRoomLayout: validControlRoomLayout, mount: mount, load: load };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitControlRoomLayout = api;
    document.addEventListener("DOMContentLoaded", function () {
      load(document).catch(function () { /* honest: stacked sections stay usable */ });
    });
  }
})();
