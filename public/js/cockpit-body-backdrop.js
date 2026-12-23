// Body backdrop layer 1 client: starfield + deep-space
// nebula canvas mounted INSIDE #cockpit-control-room behind
// the three columns (奢侈层入本体第一层). Renders backend
// config only (cockpit_body_backdrop); tampered payloads
// rejected whole. pointer-events none, never blocks touch.
// price=null prototype, not deployed.
(function () {
  "use strict";
  function holoVar(name){try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}catch(e){return "";}}
  function validBackdrop(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer !== 1 || r.target_id !== "cockpit-control-room") return false;
    if (r.pointer_events !== "none" || r.solid_fill !== false || r.solid_border !== false) return false;
    if (!(r.z_index < r.column_z_index)) return false;
    if (!Array.isArray(r.stars) || r.star_count !== r.stars.length) return false;
    if (!Array.isArray(r.stardust) || r.stardust_count !== r.stardust.length || r.stardust.length < 500) return false;
    var dustHues = {};
    r.stardust.forEach(function (d) { if (d && Array.isArray(d.rgb)) dustHues[d.rgb.join(",")] = 1; });
    if (Object.keys(dustHues).length < 6) return false;
    if (!Array.isArray(r.puffs) || r.puff_count !== r.puffs.length) return false;
    if (!Array.isArray(r.column_ids) || r.column_ids.length !== 3) return false;
    // 绚丽多彩: aurora ribbons + multi-hue puffs required.
    if (!Array.isArray(r.aurora) || r.aurora_count !== r.aurora.length || r.aurora.length < 2) return false;
    if (!r.aurora.every(function (a) { return a && Array.isArray(a.stops) && a.stops.length >= 4 && a.alpha > 0 && a.alpha <= 0.25; })) return false;
    var hues = {};
    r.puffs.forEach(function (p) { if (p && Array.isArray(p.rgb)) hues[p.rgb.join(",")] = 1; });
    if (Object.keys(hues).length < 5) return false;
    if (r.full_screen_nebula !== true || !(r.nebula_coverage >= 0.9)) return false;
    if (!Array.isArray(r.nebula_wash) || r.nebula_wash_count !== r.nebula_wash.length || r.nebula_wash.length < 6) return false;
    var washHues = {};
    if (!r.nebula_wash.every(function (w) { if (w && Array.isArray(w.rgb)) washHues[w.rgb.join(",")] = 1;
      return w && w.radius >= 0.35 && w.alpha >= 0.15 && w.alpha <= 0.35; })) return false;
    if (Object.keys(washHues).length < 6) return false;
    var nm = r.nebula_mount;
    if (!nm || nm.visible_in_frame !== true ||
        nm.brain_surface_transparent !== true || nm.opaque_cover !== false) return false;
    var bx = r.bottom_row_exposure;
    if (!bx || bx.fade !== true || bx.white_band !== false) return false;
    if (!(bx.zone_px >= 64 && bx.zone_px <= 160)) return false;
    if (!(bx.alpha_cap > 0 && bx.alpha_cap <= 0.4)) return false;
    if (typeof r.motion_enabled !== "boolean" || typeof r.background !== "string") return false;
    return true;
  }
  function draw(ctx, w, h, cfg, t, canvas) {
    ctx.clearRect(0, 0, w, h);
    // Aurora ribbons: flowing emerald-cyan-violet-magenta bands.
    ctx.globalCompositeOperation = "screen";
    (cfg.nebula_wash || []).forEach(function (wb) {
      var breathe = cfg.motion_enabled ? 0.85 + 0.15 * Math.sin(t / 6000 + wb.phase) : 1;
      var wr = wb.radius * Math.max(w, h);
      var wg = ctx.createRadialGradient(wb.x * w, wb.y * h, 0, wb.x * w, wb.y * h, wr);
      wg.addColorStop(0, "rgba(" + wb.rgb.join(",") + "," + (wb.alpha * breathe) + ")");
      wg.addColorStop(0.55, "rgba(" + wb.rgb.join(",") + "," + (wb.alpha * 0.45 * breathe) + ")");
      wg.addColorStop(1, "rgba(" + wb.rgb.join(",") + ",0)");
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.arc(wb.x * w, wb.y * h, wr, 0, 6.2832); ctx.fill();
    });
    (cfg.aurora || []).forEach(function (a) {
      var flow = cfg.motion_enabled ? Math.sin(t / 7000 + a.phase) * 0.02 : 0;
      var grad = ctx.createLinearGradient(0, 0, w, 0);
      a.stops.forEach(function (st) {
        grad.addColorStop(st.at, "rgba(" + st.rgb.join(",") + "," + a.alpha + ")");
      });
      ctx.fillStyle = grad;
      ctx.beginPath();
      for (var x = 0; x <= w; x += Math.max(8, w / 48)) {
        var y = (a.y + flow + Math.sin(x / w * 6.28 + a.phase +
          (cfg.motion_enabled ? t / 9000 : 0)) * a.amplitude) * h;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (var x2 = w; x2 >= 0; x2 -= Math.max(8, w / 48)) {
        var y2 = (a.y + a.width + flow + Math.sin(x2 / w * 6.28 + a.phase +
          (cfg.motion_enabled ? t / 9000 : 0)) * a.amplitude) * h;
        ctx.lineTo(x2, y2);
      }
      ctx.closePath(); ctx.fill();
    });
    cfg.puffs.forEach(function (p) {
      var drift = cfg.motion_enabled ? Math.sin(t / 9000 + p.drift * 6.28) * 0.006 : 0;
      var x = (p.x + drift) * w, y = p.y * h, rad = Math.max(8, p.radius * Math.max(w, h));
      var g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      var rgb = p.rgb.join(",");
      g.addColorStop(0, "rgba(" + rgb + "," + p.alpha + ")");
      g.addColorStop(1, "rgba(" + rgb + ",0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832); ctx.fill();
    });
    (cfg.cores || []).forEach(function (c) {
      var rad = Math.max(10, c.radius * Math.max(w, h) * 1.6);
      var cg = ctx.createRadialGradient(c.x * w, c.y * h, 0, c.x * w, c.y * h, rad);
      cg.addColorStop(0, "rgba(" + c.rgb.join(",") + ",0.4)");
      cg.addColorStop(0.45, "rgba(" + c.rgb.join(",") + ",0.14)");
      cg.addColorStop(1, "rgba(" + c.rgb.join(",") + ",0)");
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(c.x * w, c.y * h, rad, 0, 6.2832); ctx.fill();
    });
    // Bottom-row exposure cap: erase wash/aurora/puffs across
    // the bottom zone so screen stacking cannot wash to a
    // white band behind the button row. Stars draw after.
    var bx = cfg.bottom_row_exposure;
    var zone = Math.min(bx.zone_px * (canvas.width / Math.max(1, canvas.clientWidth || canvas.width)), h);
    var fade = ctx.createLinearGradient(0, h - zone, 0, h);
    fade.addColorStop(0, "transparent");
    fade.addColorStop(1, holoVar("--holo-void") || "black");
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = 1 - bx.alpha_cap; ctx.fillStyle = fade;
    ctx.fillRect(0, h - zone, w, zone);
    ctx.globalCompositeOperation = "source-over";
    cfg.stars.forEach(function (s, i) {
      var tw = cfg.motion_enabled ? 0.72 + 0.28 * Math.sin(t / 1400 + i * 1.7) : 1;
      ctx.globalAlpha = Math.min(1, (s.alpha || 0.8) * tw);
      ctx.fillStyle = s.tint || holoVar("--holo-peri");
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, Math.max(0.4, (s.r || 1) * (canvas.width / 900)), 0, 6.2832);
      ctx.fill();
    });
    ctx.globalCompositeOperation = "screen";
    (cfg.stardust || []).forEach(function (d, i) {
      var tw = cfg.motion_enabled ? 0.65 + 0.35 * Math.sin(t / 1100 * d.twinkle + d.phase) : 1;
      var dx = cfg.motion_enabled ? Math.sin(t / 12000 + d.phase) * d.drift : 0;
      ctx.globalAlpha = Math.min(1, d.alpha * tw);
      ctx.fillStyle = "rgb(" + d.rgb.join(",") + ")";
      ctx.beginPath();
      ctx.arc((d.x + dx) * w, d.y * h, Math.max(0.3, d.r * (canvas.width / 1100)), 0, 6.2832);
      ctx.fill();
    });
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }
  function mount(doc, cfg) {
    var wrap = doc.getElementById(cfg.target_id);
    if (!wrap) return null;
    if (getComputedStyle(wrap).position === "static") wrap.style.position = "relative";
    wrap.style.background = cfg.background;
    var old = wrap.querySelector(":scope > canvas.cockpit-body-backdrop");
    if (old) old.remove();
    var canvas = doc.createElement("canvas");
    canvas.className = "cockpit-body-backdrop";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;" +
      "pointer-events:none;z-index:" + cfg.z_index + ";border-radius:inherit";
    wrap.insertBefore(canvas, wrap.firstChild);
    cfg.column_ids.forEach(function (id) {
      var el = doc.getElementById(id);
      if (!el) return;
      el.style.position = "relative";
      el.style.zIndex = String(cfg.column_z_index);
      // Brain face spans the whole frame above the nebula
      // canvas; its opaque inline gradient hid the nebula.
      if (id === "cockpit-hologram-brain") el.style.background = "transparent";
    });
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    function resize() {
      canvas.width = Math.max(1, wrap.clientWidth * dpr);
      canvas.height = Math.max(1, wrap.clientHeight * dpr);
    }
    resize();
    var ctx = canvas.getContext("2d");
    var raf = 0;
    function frame(t) {
      draw(ctx, canvas.width, canvas.height, cfg, t || 0, canvas);
      if (cfg.motion_enabled && !doc.hidden) raf = requestAnimationFrame(frame);
    }
    frame(0);
    doc.addEventListener("visibilitychange", function () {
      if (!doc.hidden && cfg.motion_enabled) { cancelAnimationFrame(raf); frame(performance.now()); }
    });
    window.addEventListener("resize", function () { resize(); frame(performance.now()); });
    wrap.setAttribute("data-body-backdrop", cfg.density);
    return canvas;
  }
  async function load(doc) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_body_backdrop",
        args: ["luxury", true, reduced] }),
    });
    var cfg = await res.json();
    cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg;
    if (!validBackdrop(cfg)) return null;
    return mount(doc, cfg);
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", function () { load(document); });
    else load(document);
  }
  if (typeof module !== "undefined") module.exports = { validBackdrop, mount };
})();
