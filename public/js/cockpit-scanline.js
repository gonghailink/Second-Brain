// Hologram scanline client: fine lines + slow sweep band
// over the single-face control room. Backend config only
// (cockpit_scanline); tampered payloads rejected whole.
// Color reads --stage-color each frame. Reduced motion:
// static faint lines, no sweep. price=null, not deployed.
(function () {
  "use strict";
  function validScanline(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer_name !== "scanline" || r.target_id !== "cockpit-control-room") return false;
    if (r.mode !== "single_face" || r.side_columns !== 0) return false;
    if (!(r.line_gap_px >= 2 && r.line_gap_px <= 8)) return false;
    if (!(r.line_alpha > 0 && r.line_alpha <= 0.12)) return false;
    if (!(r.sweep_alpha > 0 && r.sweep_alpha <= 0.25)) return false;
    if (!(r.sweep_period_ms >= 4000)) return false;
    if (r.color_var !== "--stage-color" || r.pointer_events !== "none") return false;
    if (r.solid_fill !== false || r.solid_border !== false) return false;
    return Array.isArray(r.external_assets) && r.external_assets.length === 0;
  }
  function mount(doc, cfg) {
    if (!validScanline(cfg)) return null;
    var room = doc.getElementById(cfg.target_id);
    if (!room || room.querySelector("[data-cockpit-scanline]")) return null;
    var canvas = doc.createElement("canvas");
    canvas.setAttribute("data-cockpit-scanline", cfg.density);
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;" +
      "pointer-events:none;z-index:" + cfg.z_index + ";mix-blend-mode:" + cfg.blend;
    if (getComputedStyle(room).position === "static") room.style.position = "relative";
    room.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var raf = 0, start = 0;
    function color() {
      var v = getComputedStyle(room).getPropertyValue(cfg.color_var).trim();
      return v || cfg.color_fallback;
    }
    function draw(now) {
      var w = room.clientWidth, h = room.clientHeight;
      if (!w || !h) { raf = requestAnimationFrame(draw); return; }
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = color();
      ctx.globalAlpha = cfg.line_alpha;
      for (var y = 0; y < h; y += cfg.line_gap_px) ctx.fillRect(0, y, w, 1);
      if (cfg.sweep_enabled) {
        if (!start) start = now;
        var t = ((now - start) % cfg.sweep_period_ms) / cfg.sweep_period_ms;
        var cy = t * (h + cfg.sweep_band_px * 2) - cfg.sweep_band_px;
        var g = ctx.createLinearGradient(0, cy - cfg.sweep_band_px, 0, cy + cfg.sweep_band_px);
        g.addColorStop(0, "transparent");
        g.addColorStop(0.5, color());
        g.addColorStop(1, "transparent");
        ctx.globalAlpha = cfg.sweep_alpha;
        ctx.fillStyle = g;
        ctx.fillRect(0, cy - cfg.sweep_band_px, w, cfg.sweep_band_px * 2);
      }
      ctx.globalAlpha = 1;
      if (cfg.sweep_enabled && !doc.hidden) raf = requestAnimationFrame(draw);
    }
    draw(performance.now()); // static first frame sync; rAF continues in draw
    doc.addEventListener("visibilitychange", function () {
      if (!doc.hidden && cfg.sweep_enabled) { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
    });
    return canvas;
  }
  function load() {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_scanline",
        args: ["luxury", true, !!reduced] }),
    }).then(function (r) { return r.json(); })
      .then(function (cfg) { cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg; mount(document, cfg); })
      .catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("scanline", false, e && e.message); });
  }
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load);
    else load();
  }
  if (typeof module !== "undefined") module.exports = { validScanline: validScanline, mount: mount };
})();
