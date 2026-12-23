// Hologram background + border client: floating colorful
// nebula layers + glowing frame with corner brackets and
// perimeter light over the whole single-face screen.
// Backend config only (cockpit_holo_frame_bg); tampered
// payloads rejected whole. Reduced motion: static glow.
// price=null, not deployed.
(function () {
  "use strict";
  function holoVar(name){try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}catch(e){return "";}}
  function validHoloFrameBg(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer_name !== "holo_frame_bg" || r.target_id !== "cockpit-control-room") return false;
    if (r.mode !== "single_face" || r.side_columns !== 0) return false;
    if (!r.background || r.background.holographic !== true || r.background.colorful !== true) return false;
    if (r.background.monochrome !== false || r.background.solid_fill !== false) return false;
    if (!(r.background.visible_alpha >= 0.03 && r.background.visible_alpha <= 0.07)) return false; // deep-space cap: >0.18 screen-stacks to wash
    var ex = r.background.exposure;
    if (!ex || ex.deep_space !== true || ex.washed_white !== false) return false;
    if (!(ex.stacked_alpha_cap > 0 && ex.stacked_alpha_cap <= 0.5)) return false;
    if (!(ex.falloff_stop > 0 && ex.falloff_stop <= 0.4)) return false;
    if (!Array.isArray(r.background.palette) || r.background.palette.length < 5) return false;
    if (!(r.background.nebula_layers >= 3 && r.background.nebula_layers <= 10)) return false;
    var bx = r.background.bottom_row_exposure;
    if (!bx || bx.fade !== true || bx.white_band !== false) return false;
    if (!(bx.zone_px >= 64 && bx.zone_px <= 160)) return false;
    if (!(bx.alpha_cap > 0 && bx.alpha_cap <= 0.4)) return false;
    if (!r.border || r.border.holographic !== true || r.border.solid_border !== false) return false;
    if (r.border.corner_brackets !== true) return false;
    if (!(r.border.glow_px >= 8 && r.border.glow_px <= 48)) return false;
    if (!(r.border.perimeter_alpha > 0 && r.border.perimeter_alpha <= 1)) return false;
    if (r.border.visible_in_frame !== true || r.border.multicolor !== true) return false;
    if (!(r.border.rim_width_px >= 3)) return false;
    if (!(r.border.glow_passes >= 2 && r.border.glow_passes <= 5)) return false;
    if (!(r.border.comet_trail_px >= 120)) return false;
    if (!(r.border.perimeter_radius_px >= 60)) return false;
    if (r.z_index !== 0) return false; // border bottom layer only, never above content/buttons
    if (r.color_var !== "--stage-color" || r.pointer_events !== "none") return false;
    if (r.solid_fill !== false || r.solid_border !== false) return false;
    if (!r.mount || r.mount.fallback_on_config_failure !== true) return false;
    if (r.mount.first_frame_static !== true || r.mount.patrol_in_frame !== true) return false;
    return Array.isArray(r.external_assets) && r.external_assets.length === 0;
  }
  // Mirrored fallback: config failure must not leave the
  // frame dark — patrol glow mounts anyway (named colors,
  // no hex literals in client).
  function fallbackCfg(reduced) {
    return {
      ok: true, layer_name: "holo_frame_bg", target_id: "cockpit-control-room",
      mode: "single_face", side_columns: 0, density: "luxury",
      background: { holographic: true, nebula_layers: 6,
        palette: ["darkturquoise", "mediumpurple", "orchid", "mediumseagreen", "slateblue", "dodgerblue"],
        colorful: true, monochrome: false, visible_alpha: 0.06, float_amplitude_px: 26,
        exposure: { deep_space: true, washed_white: false, stacked_alpha_cap: 0.3, falloff_stop: 0.3 },
        float_period_ms: 9000, depth_parallax: true,
        grid: { enabled: true, gap_px: 120, alpha: 0.025, perspective: true },
        vignette: true,
        bottom_row_exposure: { zone_px: 110, alpha_cap: 0.3, fade: true, white_band: false },
        solid_fill: false },
      border: { holographic: true, inset_px: 4, radius_px: 22, rim_width_px: 3.5,
        multicolor: true, glow_px: 42, glow_passes: 3, corner_brackets: true, bracket_len_px: 54,
        bracket_width_px: 4.5, breathing: !reduced, breathing_period_ms: 4200,
        perimeter_light: !reduced, perimeter_period_ms: 8000, perimeter_alpha: 0.95,
        perimeter_radius_px: 110, comet_trail_px: 420, visible_in_frame: true,
        solid_border: false },
      color_var: "--stage-color", color_fallback: "cyan", blend: "screen",
      pointer_events: "none", z_index: 0, motion_enabled: !reduced,
      mount: { fallback_on_config_failure: true, first_frame_static: true, patrol_in_frame: true },
      solid_fill: false, solid_border: false, external_assets: [],
      price: null, purchasable: false,
    };
  }
  function mount(doc, cfg) {
    if (!validHoloFrameBg(cfg)) return null;
    var room = doc.getElementById(cfg.target_id);
    if (!room || room.querySelector("[data-cockpit-holo-frame-bg]")) return null;
    var canvas = doc.createElement("canvas");
    canvas.setAttribute("data-cockpit-holo-frame-bg", cfg.density);
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;" +
      "pointer-events:none;z-index:" + cfg.z_index + ";mix-blend-mode:" + cfg.blend;
    if (getComputedStyle(room).position === "static") room.style.position = "relative";
    room.insertBefore(canvas, room.firstChild);
    var ctx = canvas.getContext("2d");
    var raf = 0, start = 0;
    // Deterministic nebula anchors (seeded, stable frame).
    var anchors = [];
    for (var i = 0; i < cfg.background.nebula_layers; i++) {
      var s = Math.sin((i + 1) * 127.1) * 43758.5453;
      var s2 = Math.sin((i + 1) * 311.7) * 12543.123;
      anchors.push({ x: 0.12 + 0.76 * (s - Math.floor(s)), y: 0.1 + 0.8 * (s2 - Math.floor(s2)),
        r: 0.34 + 0.1 * (i % 3), depth: 0.4 + 0.6 * (i / Math.max(1, cfg.background.nebula_layers - 1)) });
    }
    function stageColor() {
      var v = getComputedStyle(room).getPropertyValue(cfg.color_var).trim();
      return v || cfg.color_fallback;
    }
    function roundedRect(x, y, w, h, rad) {
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }
    function draw(now) {
      var w = room.clientWidth, h = room.clientHeight;
      if (!w || !h) { raf = requestAnimationFrame(draw); return; }
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (!start) start = now;
      var t = cfg.motion_enabled ? (now - start) : 0;
      ctx.clearRect(0, 0, w, h);
      // Floating colorful nebula background layers.
      for (var i = 0; i < anchors.length; i++) {
        var a = anchors[i];
        var ph = (t / cfg.background.float_period_ms) * Math.PI * 2 + i * 1.7;
        var dx = Math.sin(ph) * cfg.background.float_amplitude_px * a.depth;
        var dy = Math.cos(ph * 0.83) * cfg.background.float_amplitude_px * 0.7 * a.depth;
        var cx = a.x * w + dx, cy = a.y * h + dy, rad = a.r * Math.max(w, h);
        var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        var col = cfg.background.palette[i % cfg.background.palette.length];
        g.addColorStop(0, col); g.addColorStop(cfg.background.exposure.falloff_stop, col); g.addColorStop(1, "transparent"); // early falloff, no plateau wash
        ctx.globalAlpha = cfg.background.visible_alpha;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      // Perspective hologram grid.
      if (cfg.background.grid.enabled) {
        ctx.globalAlpha = cfg.background.grid.alpha;
        ctx.strokeStyle = stageColor(); ctx.lineWidth = 1;
        var gap = cfg.background.grid.gap_px;
        ctx.beginPath();
        for (var gx = gap; gx < w; gx += gap) { ctx.moveTo(gx, 0); ctx.lineTo(gx, h); }
        for (var gy = gap; gy < h; gy += gap) { ctx.moveTo(0, gy); ctx.lineTo(w, gy); }
        ctx.stroke();
      }
      // Deep-space vignette: darken corners back to void so
      // nebula color floats on darkness, never a pale field.
      var vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
      vg.addColorStop(0, "transparent");
      vg.addColorStop(1, holoVar("--holo-void") || "black");
      ctx.globalAlpha = 0.55; ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
      // Bottom-row exposure cap: erase nebula wash across the
      // bottom zone (destination-out) so stacked screen layers
      // cannot wash to a white band behind the button row.
      // Border glow below draws after, stays in frame.
      var bx = cfg.background.bottom_row_exposure;
      var zone = Math.min(bx.zone_px, h);
      var fade = ctx.createLinearGradient(0, h - zone, 0, h);
      fade.addColorStop(0, "transparent");
      fade.addColorStop(1, holoVar("--holo-void") || "black");
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1 - bx.alpha_cap; ctx.fillStyle = fade;
      ctx.fillRect(0, h - zone, w, zone);
      ctx.globalCompositeOperation = "source-over";
      // Glowing border frame + breathing + corner brackets.
      var b = cfg.border, inset = b.inset_px;
      var breath = b.breathing ? 0.75 + 0.25 * Math.sin((t / b.breathing_period_ms) * Math.PI * 2) : 0.9;
      ctx.globalAlpha = 0.95 * breath;
      var rimGrad = ctx.createLinearGradient(0, 0, w, h);
      cfg.background.palette.forEach(function (col, pi) {
        rimGrad.addColorStop(pi / Math.max(1, cfg.background.palette.length - 1), col);
      });
      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = b.rim_width_px;
      ctx.shadowColor = stageColor();
      ctx.shadowBlur = b.glow_px * breath;
      for (var gp = 0; gp < b.glow_passes; gp++) {
        ctx.shadowBlur = b.glow_px * breath * (1 - gp * 0.22);
        roundedRect(inset, inset, w - inset * 2, h - inset * 2, b.radius_px);
        ctx.stroke();
      }
      // Corner brackets (Jarvis HUD signature).
      ctx.lineWidth = b.bracket_width_px;
      var L = b.bracket_len_px, x0 = inset, y0 = inset, x1 = w - inset, y1 = h - inset;
      ctx.beginPath();
      ctx.moveTo(x0, y0 + L); ctx.lineTo(x0, y0); ctx.lineTo(x0 + L, y0);
      ctx.moveTo(x1 - L, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + L);
      ctx.moveTo(x1, y1 - L); ctx.lineTo(x1, y1); ctx.lineTo(x1 - L, y1);
      ctx.moveTo(x0 + L, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, y1 - L);
      ctx.stroke();
      // Perimeter light run.
      if (b.perimeter_light) {
        var per = 2 * ((w - inset * 2) + (h - inset * 2));
        var d = ((t % b.perimeter_period_ms) / b.perimeter_period_ms) * per;
        var px, py, ww = w - inset * 2, hh = h - inset * 2;
        if (d < ww) { px = inset + d; py = inset; }
        else if (d < ww + hh) { px = inset + ww; py = inset + (d - ww); }
        else if (d < 2 * ww + hh) { px = inset + ww - (d - ww - hh); py = inset + hh; }
        else { px = inset; py = inset + hh - (d - 2 * ww - hh); }
        // Comet trail: fading light segment travelling the
        // perimeter behind the head, visible in any still.
        function perPoint(dd) {
          dd = ((dd % per) + per) % per;
          if (dd < ww) return [inset + dd, inset];
          if (dd < ww + hh) return [inset + ww, inset + (dd - ww)];
          if (dd < 2 * ww + hh) return [inset + ww - (dd - ww - hh), inset + hh];
          return [inset, inset + hh - (dd - 2 * ww - hh)];
        }
        ctx.lineCap = "round";
        for (var ti = 0; ti < 28; ti++) {
          var f0 = ti / 28, f1 = (ti + 1) / 28;
          var pa = perPoint(d - b.comet_trail_px * f0);
          var pb = perPoint(d - b.comet_trail_px * f1);
          ctx.globalAlpha = b.perimeter_alpha * (1 - f0) * 0.9;
          ctx.strokeStyle = stageColor();
          ctx.lineWidth = b.rim_width_px + 3.5 * (1 - f0);
          ctx.shadowBlur = b.glow_px * (1 - f0);
          ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
        }
        var R = b.perimeter_radius_px;
        var pg = ctx.createRadialGradient(px, py, 0, px, py, R);
        pg.addColorStop(0, holoVar("--holo-white") || "white"); pg.addColorStop(0.35, stageColor()); pg.addColorStop(1, "transparent");
        ctx.globalAlpha = b.perimeter_alpha;
        ctx.fillStyle = pg;
        ctx.fillRect(px - R, py - R, R * 2, R * 2);
      }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      if (cfg.motion_enabled && !doc.hidden) raf = requestAnimationFrame(draw);
    }
    // Static first frame painted synchronously: patrol glow
    // in frame on first paint / still capture, rAF continues.
    draw(typeof performance !== "undefined" ? performance.now() : 0);
    doc.addEventListener("visibilitychange", function () {
      if (!doc.hidden && cfg.motion_enabled) { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
    });
    return canvas;
  }
  function load() {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Authed face wraps {result}; raw mount(cfg) never mounted
    // logged-in. cockpitCall unwraps; fallback unwraps too.
    var call = typeof window.cockpitCall === "function"
      ? window.cockpitCall("cockpit_holo_frame_bg", ["luxury", true, !!reduced])
      : fetch("/cockpit/api/call", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ column: "membership-switch", method: "cockpit_holo_frame_bg",
            args: ["luxury", true, !!reduced] }),
        }).then(function (r) { return r.json(); })
          .then(function (j) { return j && typeof j === "object" && "result" in j ? j.result : j; });
    call.then(function (cfg) {
        var el = mount(document, cfg);
        if (!el) el = mount(document, fallbackCfg(!!reduced));
        if (window.CockpitMountGuard) window.CockpitMountGuard.report("holo_frame_bg", !!el, el ? "" : "mount_rejected");
      })
      .catch(function () {
        var el = mount(document, fallbackCfg(!!reduced));
        if (window.CockpitMountGuard) window.CockpitMountGuard.report("holo_frame_bg", !!el, el ? "fallback_mounted" : "mount_rejected");
      });
  }
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load);
    else load();
  }
  if (typeof module !== "undefined") module.exports = { validHoloFrameBg: validHoloFrameBg, mount: mount, fallbackCfg: fallbackCfg };
})();
