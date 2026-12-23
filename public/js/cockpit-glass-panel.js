// Chamfered glass HUD panel client (切角玻璃面板):
// cut-corner glass button overlays inside the single-
// face control room, HUD scan line sweeps on open.
// Backend config only (cockpit_glass_panel); tampered
// payloads rejected whole. Reduced-motion = static
// glass. price=null prototype.
(function () {
  "use strict";
  function validGlass(r) {
    return !!r && r.ok === true && r.price === null && r.purchasable === false &&
      r.layer_name === "glass_panel" && r.mode === "single_face" &&
      r.side_columns === 0 && r.target_id === "cockpit-control-room" &&
      typeof r.panel_selector === "string" &&
      r.panel_selector.indexOf("cockpit-button-panel") >= 0 &&
      r.chamfer_px >= 6 && r.chamfer_px <= 32 &&
      typeof r.clip_path === "string" && r.clip_path.indexOf("polygon(") === 0 &&
      Array.isArray(r.cut_corners) && r.cut_corners.length === 2 &&
      r.glass && r.glass.solid_fill === false &&
      r.glass.blur_px >= 4 && r.glass.blur_px <= 24 &&
      typeof r.glass.tint_rgba === "string" &&
      r.scan && typeof r.scan.enabled === "boolean" &&
      r.scan.max_alpha > 0 && r.scan.max_alpha <= 0.9 &&
      r.scan.open_sweep_ms >= 300 && r.scan.open_sweep_ms <= 2000 &&
      r.touch_target_min_px >= 44 &&
      typeof r.motion_enabled === "boolean";
  }
  function stylePanel(el, cfg) {
    el.style.clipPath = cfg.clip_path;
    el.style.background = cfg.glass.tint_rgba;
    el.style.backdropFilter = "blur(" + cfg.glass.blur_px + "px) saturate(" +
      cfg.glass.saturate + ")";
    el.style.webkitBackdropFilter = el.style.backdropFilter;
    el.style.border = cfg.glass.edge_px + "px solid " + cfg.glass.edge_rgba;
    el.style.boxShadow = "inset 0 0 24px " + cfg.glass.inner_glow_rgba +
      ", 0 0 18px rgba(34,211,238,0.22)";
    el.style.position = "relative";
    el.style.overflow = "hidden";
    el.dataset.glassPanel = "chamfered";
  }
  function scanOnce(doc, el, cfg) {
    if (!cfg.scan.enabled || el.hidden) return;
    var old = el.querySelector(":scope > .cockpit-glass-scan");
    if (old) old.remove();
    var line = doc.createElement("div");
    line.className = "cockpit-glass-scan";
    line.style.cssText = "position:absolute;left:0;right:0;top:-" +
      cfg.scan.trail_px + "px;height:" + cfg.scan.trail_px + "px;" +
      "pointer-events:none;background:linear-gradient(to bottom,transparent," +
      cfg.scan.trail_rgba + " 78%," + cfg.scan.line_rgba + " 100%);" +
      "opacity:" + cfg.scan.max_alpha;
    el.appendChild(line);
    var start = null, dur = cfg.scan.open_sweep_ms;
    function step(ts) {
      if (!line.isConnected) return;
      if (start === null) start = ts;
      var u = Math.min(1, (ts - start) / dur);
      var h = el.clientHeight + cfg.scan.trail_px;
      line.style.transform = "translateY(" + (u * h) + "px)";
      if (u < 1) requestAnimationFrame(step);
      else line.remove();
    }
    step(performance.now()); // static first frame sync; rAF continues in step
  }
  function mount(doc, cfg) {
    if (!validGlass(cfg)) return null;
    var panels = Array.prototype.slice.call(
      doc.querySelectorAll(cfg.panel_selector));
    if (!panels.length) return null;
    panels.forEach(function (el) {
      stylePanel(el, cfg);
      // Scan when the panel opens (hidden -> shown).
      var wasHidden = el.hidden;
      new MutationObserver(function () {
        if (wasHidden && !el.hidden) scanOnce(doc, el, cfg);
        wasHidden = el.hidden;
      }).observe(el, { attributes: true, attributeFilter: ["hidden"] });
      if (!el.hidden) scanOnce(doc, el, cfg);
    });
    // Buttons get the same cut-corner glass, >=44px.
    Array.prototype.forEach.call(
      doc.querySelectorAll(cfg.button_selector), function (btn) {
        btn.style.clipPath = cfg.clip_path;
        btn.style.minHeight = cfg.touch_target_min_px + "px";
        btn.style.background = cfg.glass.tint_rgba;
        btn.style.border = cfg.glass.edge_px + "px solid " + cfg.glass.edge_rgba;
      });
    return panels.length;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { validGlass: validGlass, mount: mount };
    return;
  }
  function boot() {
    var reduced = window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    fetch("/cockpit/api/call", { method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch",
        method: "cockpit_glass_panel", args: ["luxury", true, reduced] }) })
      .then(function (r) { return r.json(); })
      .then(function (r) { mount(document, r && r.result ? r.result : r); })
      .catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("glass_panel", false, e && e.message); });
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
