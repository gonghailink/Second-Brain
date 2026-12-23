// Chamfered glass HUD panel client (切角玻璃面板):
// cut-corner glass button overlays inside the single-
// face control room, HUD scan line sweeps on open.
// Backend config only (cockpit_glass_panel); tampered
// payloads rejected whole. Reduced-motion = static
// glass. price=null prototype.
(function () {
  "use strict";
  function rgba(rgb, a) { return "rgba(" + rgb.join(",") + "," + a + ")"; }
  function holoHex(rgb) { return "#" + rgb.map(function (n) { return ("0" + n.toString(16)).slice(-2); }).join(""); }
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
      typeof r.motion_enabled === "boolean" &&
      r.holo && r.holo.gradient_edge === true &&
      r.holo.flat_edge === false &&
      typeof r.holo.edge_gradient === "string" &&
      r.holo.edge_gradient.indexOf(holoHex([34,211,238])) >= 0 &&
      r.holo.edge_gradient.indexOf(holoHex([129,140,248])) >= 0 &&
      r.holo.edge_gradient.indexOf(holoHex([192,132,252])) >= 0 &&
      r.holo.layered_glass === true &&
      r.holo.scanlines === true &&
      r.holo.inner_highlight === true &&
      r.holo.sheen === true &&
      r.holo.heading_glow === true &&
      r.holo.inner_buttons_gradient_border === true;
  }
  function stylePanel(el, cfg) {
    el.style.clipPath = cfg.clip_path;
    // Gradient edge via padding/border-box layers over
    // layered glass + scanlines (topbar/capsule family);
    // chamfer clip-path still cuts the corners.
    el.style.background =
      "repeating-linear-gradient(0deg," + rgba([165,243,252], .05) + " 0 1px,transparent 1px 3px) padding-box," +
      "linear-gradient(180deg," + rgba([56,189,248], .16) + "," + rgba([99,102,241], .10) + " 55%," +
      cfg.glass.tint_rgba + ") padding-box," +
      cfg.holo.edge_gradient + " border-box";
    el.style.backdropFilter = "blur(" + cfg.glass.blur_px + "px) saturate(" +
      cfg.glass.saturate + ")";
    el.style.webkitBackdropFilter = el.style.backdropFilter;
    el.style.border = cfg.glass.edge_px + "px solid transparent";
    el.style.boxShadow = "inset 0 1px 0 " + rgba([224,242,254], .35) + "," +
      "inset 0 0 24px " + cfg.glass.inner_glow_rgba +
      ", 0 0 18px " + rgba([129,140,248], 0.35) + "";
    el.style.position = "relative";
    el.style.overflow = "hidden";
    el.dataset.glassPanel = "chamfered_holo";
    el.dataset.panelHolo = "gradient_edge";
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
        // Paint stays with the bottom-six hologram CSS
        // (gradient border); no flat tint/edge override.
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
