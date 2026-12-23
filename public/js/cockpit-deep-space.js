// Deep-space imagery client: procedural nebula backdrop
// behind the cockpit (gas clusters, dust lanes, galactic
// band, vignette). Renders backend config only
// (cockpit_deep_space); tampered payloads rejected. No
// external assets. Honours prefers-reduced-motion, pauses
// when hidden, DPR capped at 2. price=null, not deployed.
(function () {
  "use strict";
  function inRange(v) { return typeof v === "number" && v >= 0 && v <= 1; }
  function validDeepSpace(r) {
    return !!r && r.ok === true && r.price === null && r.purchasable === false &&
      r.asset_source === "procedural" &&
      Array.isArray(r.external_assets) && r.external_assets.length === 0 &&
      Array.isArray(r.puffs) && r.puff_count === r.puffs.length && r.puff_count > 0 &&
      Array.isArray(r.cores) && r.core_count === r.cores.length && r.core_count > 0 &&
      Array.isArray(r.dust) && r.dust_count === r.dust.length &&
      typeof r.motion_enabled === "boolean" &&
      r.puffs.every(function (p) {
        return p && inRange(p.x) && inRange(p.y) && p.radius > 0 && p.alpha > 0 &&
          Array.isArray(p.rgb) && p.rgb.length === 3 &&
          (p.octave === 0 || p.octave === 1 || p.octave === 2);
      });
  }
  function rgba(rgb, a) { return "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + a + ")"; }
  function draw(ctx, w, h, cfg, t) {
    ctx.clearRect(0, 0, w, h);
    var m = Math.max(w, h);
    // Galactic band: soft diagonal wash.
    ctx.save();
    ctx.translate(w / 2, h / 2); ctx.rotate(cfg.band.angle);
    var band = ctx.createLinearGradient(0, -cfg.band.width * m, 0, cfg.band.width * m);
    band.addColorStop(0, "rgba(148,163,255,0)");
    band.addColorStop(0.5, "rgba(148,163,255," + cfg.band.alpha + ")");
    band.addColorStop(1, "rgba(148,163,255,0)");
    ctx.fillStyle = band;
    ctx.fillRect(-m, -cfg.band.width * m, m * 2, cfg.band.width * m * 2);
    ctx.restore();
    // Nebula gas: additive puffs, slow drift when motion on.
    ctx.globalCompositeOperation = "screen";
    for (var i = 0; i < cfg.puffs.length; i++) {
      var p = cfg.puffs[i];
      var dx = cfg.motion_enabled ? Math.sin(t * 0.00004 * p.drift + p.x * 9) * 6 : 0;
      var dy = cfg.motion_enabled ? Math.cos(t * 0.00003 * p.drift + p.y * 7) * 4 : 0;
      var g = ctx.createRadialGradient(p.x * w + dx, p.y * h + dy, 0,
        p.x * w + dx, p.y * h + dy, p.radius * m);
      g.addColorStop(0, rgba(p.rgb, p.alpha));
      g.addColorStop(1, rgba(p.rgb, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    // Glowing cores.
    for (var c = 0; c < cfg.cores.length; c++) {
      var core = cfg.cores[c];
      var cg = ctx.createRadialGradient(core.x * w, core.y * h, 0,
        core.x * w, core.y * h, core.radius * m);
      cg.addColorStop(0, rgba(core.rgb, 0.35));
      cg.addColorStop(0.4, rgba(core.rgb, 0.12));
      cg.addColorStop(1, rgba(core.rgb, 0));
      ctx.fillStyle = cg; ctx.fillRect(0, 0, w, h);
    }
    // Dust lanes: dark absorption streaks over the gas.
    ctx.globalCompositeOperation = "multiply";
    for (var d = 0; d < cfg.dust.length; d++) {
      var lane = cfg.dust[d];
      ctx.save();
      ctx.translate(lane.x * w, lane.y * h); ctx.rotate(lane.angle);
      var dg = ctx.createLinearGradient(0, -lane.width * m, 0, lane.width * m);
      dg.addColorStop(0, "rgba(30,34,52,1)");
      dg.addColorStop(0.5, "rgba(" + Math.round(30 + (1 - lane.alpha) * 160) + "," +
        Math.round(34 + (1 - lane.alpha) * 160) + "," +
        Math.round(52 + (1 - lane.alpha) * 160) + ",1)");
      dg.addColorStop(1, "rgba(30,34,52,1)");
      ctx.fillStyle = dg;
      ctx.fillRect(-lane.length * m / 2, -lane.width * m, lane.length * m, lane.width * m * 2);
      ctx.restore();
    }
    // Vignette: cabin-window falloff.
    ctx.globalCompositeOperation = "source-over";
    var v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35,
      w / 2, h / 2, m * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0," + cfg.vignette + ")");
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  }
  function mount(el, cfg) {
    if (!validDeepSpace(cfg)) throw new Error("bad_deep_space_response");
    var canvas = document.createElement("canvas");
    canvas.className = "cockpit-deep-space-canvas";
    canvas.setAttribute("aria-hidden", "true");
    el.style.background = cfg.background;
    el.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var raf = 0, running = true;
    function resize() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, el.clientWidth * dpr);
      canvas.height = Math.max(1, el.clientHeight * dpr);
      canvas.style.width = "100%"; canvas.style.height = "100%";
      if (!cfg.motion_enabled) draw(ctx, canvas.width, canvas.height, cfg, 0);
    }
    function frame(t) {
      if (!running) return;
      draw(ctx, canvas.width, canvas.height, cfg, t);
      raf = requestAnimationFrame(frame);
    }
    document.addEventListener("visibilitychange", function () {
      running = !document.hidden && cfg.motion_enabled;
      if (running) raf = requestAnimationFrame(frame); else cancelAnimationFrame(raf);
    });
    window.addEventListener("resize", resize);
    resize();
    if (cfg.motion_enabled) frame(performance.now()); // static first frame sync
    return { canvas: canvas, stop: function () { running = false; cancelAnimationFrame(raf); } };
  }
  async function load(el) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_deep_space", args: ["luxury", true, reduced] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validDeepSpace(result)) throw new Error("bad_deep_space_response");
    return mount(el, result);
  }
  var api = { validDeepSpace: validDeepSpace, mount: mount, load: load, draw: draw };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitDeepSpace = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-deep-space");
      if (el) load(el).catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("deep_space", false, e && e.message); if (window.CockpitNebulaFallback) window.CockpitNebulaFallback.mount(el, "deep-space"); });
    });
  }
})();
