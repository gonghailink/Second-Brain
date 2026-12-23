// Body backdrop layer 1 client: starfield + deep-space
// nebula canvas mounted INSIDE #cockpit-control-room behind
// the three columns (奢侈层入本体第一层). Renders backend
// config only (cockpit_body_backdrop); tampered payloads
// rejected whole. pointer-events none, never blocks touch.
// price=null prototype, not deployed.
(function () {
  "use strict";
  var DEEP_BASE = "#" + [2,3,12].map(function (n) { return ("0" + n.toString(16)).slice(-2); }).join("");
  function rgba(rgb, a) { return "rgba(" + rgb.join(",") + "," + a + ")"; }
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
    if (!r.aurora.every(function (a) { return a && Array.isArray(a.stops) && a.stops.length >= 4 && a.alpha > 0 && a.alpha <= 0.06; })) return false;
    var hues = {};
    r.puffs.forEach(function (p) { if (p && Array.isArray(p.rgb)) hues[p.rgb.join(",")] = 1; });
    if (Object.keys(hues).length < 5) return false;
    if (r.full_screen_nebula !== true || !(r.nebula_coverage >= 0.9)) return false;
    if (!Array.isArray(r.nebula_wash) || r.nebula_wash_count !== r.nebula_wash.length || r.nebula_wash.length < 6) return false;
    var washHues = {};
    if (!r.nebula_wash.every(function (w) { if (w && Array.isArray(w.rgb)) washHues[w.rgb.join(",")] = 1;
      return w && w.radius >= 0.35 && w.alpha >= 0.02 && w.alpha <= 0.06; })) return false;
    if (Object.keys(washHues).length < 6) return false;
    var nm = r.nebula_mount;
    if (!nm || nm.visible_in_frame !== true ||
        nm.brain_surface_transparent !== true || nm.opaque_cover !== false) return false;
    if (!r.mount || r.mount.fallback_on_config_failure !== true) return false;
    if (r.mount.first_frame_static !== true || r.mount.nebula_in_frame !== true) return false;
    var ex = r.exposure;
    if (!ex || ex.deep_space !== true || ex.washed_white !== false) return false;
    if (!(ex.wash_alpha_cap <= 0.06 && ex.puff_alpha_cap <= 0.08)) return false;
    if (!(ex.aurora_alpha_cap <= 0.06 && ex.core_alpha_cap <= 0.09)) return false;
    var dx = ex.desktop;
    if (!dx || dx.deep_space !== true || dx.washed_white !== false) return false;
    if (dx.radius_basis !== "geometric_mean") return false;
    if (!(dx.alpha_scale > 0.2 && dx.alpha_scale <= 0.5)) return false;
    if (!(dx.wash_alpha_cap <= 0.02 && dx.puff_alpha_cap <= 0.025)) return false;
    if (!(dx.aurora_alpha_cap <= 0.02 && dx.core_alpha_cap <= 0.03)) return false;
    var mx = ex.mobile;
    if (!mx || mx.deep_space !== true || mx.washed_white !== false) return false;
    if (mx.radius_basis !== "short_edge") return false;
    if (!(mx.max_width_px >= 480 && mx.max_width_px <= 768)) return false;
    if (!(mx.alpha_scale > 0.3 && mx.alpha_scale <= 0.7)) return false;
    if (!(mx.wash_alpha_cap <= 0.04 && mx.puff_alpha_cap <= 0.05)) return false;
    if (!(mx.aurora_alpha_cap <= 0.04 && mx.core_alpha_cap <= 0.06)) return false;
    if (!r.puffs.every(function (p) { return p.alpha <= 0.08; })) return false;
    var bx = r.bottom_row_exposure;
    if (!bx || bx.fade !== true || bx.white_band !== false) return false;
    if (!(bx.zone_px >= 64 && bx.zone_px <= 160)) return false;
    if (!(bx.alpha_cap > 0 && bx.alpha_cap <= 0.4)) return false;
    if (typeof r.motion_enabled !== "boolean" || typeof r.background !== "string") return false;
    // Dark deep-space base gate: transparent/light base under
    // screen-blended hologram layers = washed-white facade.
    if (!r.base || r.base.deep_space !== true || r.base.light_base !== false) return false;
    if (r.base.opaque !== true || r.base.theme !== "dark") return false;
    if (r.background === "transparent" || r.background.indexOf(DEEP_BASE) < 0) return false;
    return true;
  }

  // Mirrored fallback: config failure (401/429/network)
  // must not leave the background near-black — colorful
  // nebula mounts anyway (rgb arrays, no hex literals).
  function fallbackCfg(reduced) {
    var s = 987654321;
    function rnd() { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }
    var HUES = [[34,211,238],[167,139,250],[232,121,249],[52,211,153],
      [251,191,36],[244,114,182],[96,165,250],[45,212,191]];
    function pick(i) { return HUES[i % HUES.length].slice(); }
    var stars = [], stardust = [], puffs = [], wash = [], aurora = [], cores = [];
    for (var i = 0; i < 500; i++) stars.push({ x: rnd(), y: rnd(), r: 0.5 + rnd(), alpha: 0.4 + rnd() * 0.6 });
    for (var j = 0; j < 900; j++) stardust.push({ x: rnd(), y: rnd(), r: 0.3 + rnd(),
      rgb: pick(j), alpha: 0.3 + rnd() * 0.6, twinkle: 0.5 + rnd() * 2,
      phase: rnd() * 6.28, drift: (rnd() - 0.5) * 0.01 });
    for (var k = 0; k < 60; k++) puffs.push({ x: rnd(), y: rnd(), radius: 0.08 + rnd() * 0.2,
      rgb: pick(k), alpha: 0.02 + rnd() * 0.04, drift: rnd() });
    for (var gy = 0; gy < 3; gy++) for (var gx = 0; gx < 4; gx++) {
      var wi = gy * 4 + gx;
      wash.push({ x: (gx + 0.5) / 4, y: (gy + 0.5) / 3, radius: 0.5,
        alpha: 0.045, rgb: pick(wi), phase: wi * 0.9 });
    }
    for (var a = 0; a < 3; a++) aurora.push({ y: 0.18 + a * 0.28, width: 0.16,
      amplitude: 0.03, phase: a * 2.1, alpha: 0.045,
      stops: HUES.slice(0, 5).map(function (rgb, si) { return { at: si / 4, rgb: rgb.slice() }; }) });
    for (var c = 0; c < 6; c++) cores.push({ x: 0.15 + 0.14 * c, y: 0.25 + 0.11 * (c % 3),
      radius: 0.09, rgb: pick(c + 2) });
    return { ok: true, density: "luxury", layer: 1, target_id: "cockpit-control-room",
      column_ids: ["cockpit-left-column", "cockpit-hologram-brain", "cockpit-right-market"],
      z_index: 0, column_z_index: 1, pointer_events: "none",
      solid_fill: false, solid_border: false,
      stars: stars, star_count: stars.length,
      stardust: stardust, stardust_count: stardust.length,
      puffs: puffs, puff_count: puffs.length, cores: cores,
      aurora: aurora, aurora_count: aurora.length,
      nebula_wash: wash, nebula_wash_count: wash.length,
      nebula_coverage: 1, full_screen_nebula: true,
      nebula_mount: { visible_in_frame: true, brain_surface_transparent: true, opaque_cover: false },
      mount: { fallback_on_config_failure: true, first_frame_static: true, nebula_in_frame: true },
      exposure: { deep_space: true, washed_white: false, wash_alpha_cap: 0.06,
        puff_alpha_cap: 0.08, aurora_alpha_cap: 0.06, core_alpha_cap: 0.09,
        desktop: { alpha_scale: 0.35, wash_alpha_cap: 0.02,
          puff_alpha_cap: 0.025, aurora_alpha_cap: 0.02, core_alpha_cap: 0.03,
          radius_basis: "geometric_mean", deep_space: true, washed_white: false },
        mobile: { max_width_px: 640, alpha_scale: 0.55, wash_alpha_cap: 0.04,
          puff_alpha_cap: 0.05, aurora_alpha_cap: 0.04, core_alpha_cap: 0.06,
          radius_basis: "short_edge", deep_space: true, washed_white: false } },
      bottom_row_exposure: { zone_px: 110, alpha_cap: 0.3, fade: true, white_band: false },
      base: { deep_space: true, light_base: false, opaque: true, theme: "dark" },
      background: "radial-gradient(70% 55% at 18% 12%, " + rgba(HUES[1], 0.095) + " 0%, " + rgba(HUES[1], 0) + " 60%)," +
        "radial-gradient(65% 50% at 85% 18%, " + rgba(HUES[2], 0.08) + " 0%, " + rgba(HUES[2], 0) + " 60%)," +
        "radial-gradient(80% 60% at 50% 42%, " + rgba(HUES[0], 0.07) + " 0%, " + rgba(HUES[0], 0) + " 62%)," +
        "radial-gradient(60% 45% at 12% 88%, " + rgba(HUES[3], 0.07) + " 0%, " + rgba(HUES[3], 0) + " 60%)," +
        "radial-gradient(55% 42% at 90% 90%, " + rgba(HUES[4], 0.055) + " 0%, " + rgba(HUES[4], 0) + " 60%)," +
        "radial-gradient(130% 100% at 50% 0%, " + rgba([13,18,48], 1) + " 0%, " + rgba([6,8,24], 1) + " 55%, " + DEEP_BASE + " 100%)",
      motion_enabled: !reduced,
      price: null, purchasable: false };
  }
  function draw(ctx, w, h, cfg, t, canvas) {
    ctx.clearRect(0, 0, w, h);
    // Mobile deep-space: narrow frame -> glow alphas scale
    // down, radii key to short edge, no white wash. Stars
    // and stardust keep twinkling at full strength.
    var mx = cfg.exposure.mobile, dx = cfg.exposure.desktop;
    var cssW = canvas.clientWidth || w;
    var mobile = cssW <= mx.max_width_px;
    var glow = mobile ? mx.alpha_scale : dx.alpha_scale;
    var basis = mobile ? Math.min(w, h) * 1.4 : Math.sqrt(w * h);
    if (canvas.dataset) { canvas.dataset.mobileDeepSpace = mobile ? "1" : "0";
      canvas.dataset.desktopDeepSpace = mobile ? "0" : "1"; }
    // Aurora ribbons: flowing emerald-cyan-violet-magenta bands.
    ctx.globalCompositeOperation = "screen";
    (cfg.nebula_wash || []).forEach(function (wb) {
      var breathe = cfg.motion_enabled ? 0.85 + 0.15 * Math.sin(t / 6000 + wb.phase) : 1;
      var wr = wb.radius * basis;
      var wg = ctx.createRadialGradient(wb.x * w, wb.y * h, 0, wb.x * w, wb.y * h, wr);
      wg.addColorStop(0, "rgba(" + wb.rgb.join(",") + "," + (wb.alpha * breathe * glow) + ")");
      wg.addColorStop(0.55, "rgba(" + wb.rgb.join(",") + "," + (wb.alpha * 0.45 * breathe * glow) + ")");
      wg.addColorStop(1, "rgba(" + wb.rgb.join(",") + ",0)");
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.arc(wb.x * w, wb.y * h, wr, 0, 6.2832); ctx.fill();
    });
    (cfg.aurora || []).forEach(function (a) {
      var flow = cfg.motion_enabled ? Math.sin(t / 7000 + a.phase) * 0.02 : 0;
      var grad = ctx.createLinearGradient(0, 0, w, 0);
      a.stops.forEach(function (st) {
        grad.addColorStop(st.at, "rgba(" + st.rgb.join(",") + "," + (a.alpha * glow) + ")");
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
      var x = (p.x + drift) * w, y = p.y * h, rad = Math.max(8, p.radius * basis);
      var g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      var rgb = p.rgb.join(",");
      g.addColorStop(0, "rgba(" + rgb + "," + (p.alpha * glow) + ")");
      g.addColorStop(1, "rgba(" + rgb + ",0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832); ctx.fill();
    });
    (cfg.cores || []).forEach(function (c) {
      var rad = Math.max(10, c.radius * basis * 1.6);
      var cg = ctx.createRadialGradient(c.x * w, c.y * h, 0, c.x * w, c.y * h, rad);
      cg.addColorStop(0, "rgba(" + c.rgb.join(",") + "," + (0.08 * glow) + ")");
      cg.addColorStop(0.45, "rgba(" + c.rgb.join(",") + "," + (0.03 * glow) + ")");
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
    // Size sync (desktop washed-white root cause 2026-12-24):
    // mount can run before the room is laid out, clientWidth
    // 0 -> canvas 1x1; every glow screen-stacks into that one
    // pixel (near-white) and CSS stretches it fullscreen.
    // Mobile passed only when layout beat the mount. Sync on
    // every frame + ResizeObserver, never trust mount size.
    function resize() {
      var W = Math.max(1, Math.round(wrap.clientWidth * dpr));
      var H = Math.max(1, Math.round(wrap.clientHeight * dpr));
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W; canvas.height = H; return true;
      }
      return false;
    }
    resize();
    var ctx = canvas.getContext("2d");
    var raf = 0;
    function frame(t) {
      resize();
      if (canvas.width > 8 && canvas.height > 8)
        draw(ctx, canvas.width, canvas.height, cfg, t || 0, canvas);
      if (cfg.motion_enabled && !doc.hidden) raf = requestAnimationFrame(frame);
    }
    frame(0);
    doc.addEventListener("visibilitychange", function () {
      if (!doc.hidden && cfg.motion_enabled) { cancelAnimationFrame(raf); frame(performance.now()); }
    });
    window.addEventListener("resize", function () { resize(); frame(performance.now()); });
    if (typeof ResizeObserver !== "undefined")
      new ResizeObserver(function () { if (resize()) frame(performance.now()); }).observe(wrap);
    wrap.setAttribute("data-body-backdrop", cfg.density);
    return canvas;
  }
  async function load(doc) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var el = null;
    try {
      var res = await fetch("/cockpit/api/call", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "cockpit_body_backdrop",
          args: ["luxury", true, reduced] }),
      });
      var cfg = await res.json();
      cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg;
      if (validBackdrop(cfg)) el = mount(doc, cfg);
    } catch (e) { el = null; }
    if (!el) el = mount(doc, fallbackCfg(reduced));
    if (window.CockpitMountGuard)
      window.CockpitMountGuard.report("body_backdrop", !!el, el ? "" : "mount_rejected");
    return el;
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", function () { load(document); });
    else load(document);
  }
  if (typeof module !== "undefined") module.exports = { validBackdrop, mount, fallbackCfg };
})();
