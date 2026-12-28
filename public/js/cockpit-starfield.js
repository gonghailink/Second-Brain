// Luxury cockpit starfield client: deep-space canvas main
// visual behind the cockpit home. Renders backend config
// only (cockpit_starfield); tampered payloads rejected.
// Honours prefers-reduced-motion, pauses when hidden,
// DPR capped at 2. price=null sellable=0 prototype, not deployed.
(function () {
  "use strict";
  function validStarfield(r) {
    return !!r && r.ok === true && r.price === null && r.sellable === 0 && r.purchasable === false &&
      Array.isArray(r.stars) && r.star_count === r.stars.length &&
      Array.isArray(r.nebula) && r.nebula.length >= 3 &&
      typeof r.motion_enabled === "boolean" &&
      r.stars.every(function (s) {
        return s && s.x >= 0 && s.x < 1 && s.y >= 0 && s.y < 1 &&
          s.r > 0 && (s.layer === 0 || s.layer === 1 || s.layer === 2);
      });
  }
  function draw(ctx, w, h, cfg, t, pointer) {
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < cfg.nebula.length; i++) {
      var n = cfg.nebula[i];
      var g = ctx.createRadialGradient(n.x * w, n.y * h, 0, n.x * w, n.y * h, n.radius * Math.max(w, h));
      g.addColorStop(0, n.color); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    for (var j = 0; j < cfg.stars.length; j++) {
      var s = cfg.stars[j];
      var tw = cfg.motion_enabled ? 0.75 + 0.25 * Math.sin(t * 0.001 * s.twinkle + s.phase) : 1;
      var px = (pointer.x - 0.5) * 14 * s.parallax;
      var py = (pointer.y - 0.5) * 10 * s.parallax;
      ctx.globalAlpha = Math.min(1, s.alpha * tw);
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(s.x * w + px, s.y * h + py, s.r, 0, Math.PI * 2);
      ctx.fill();
      if (s.layer === 2) { // near stars get a soft halo
        ctx.globalAlpha = 0.16 * tw;
        ctx.beginPath();
        ctx.arc(s.x * w + px, s.y * h + py, s.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  function mount(el, cfg) {
    if (!validStarfield(cfg)) throw new Error("bad_starfield_response");
    var canvas = document.createElement("canvas");
    canvas.className = "cockpit-starfield-canvas";
    canvas.setAttribute("aria-hidden", "true");
    el.style.background = cfg.background;
    el.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var pointer = { x: 0.5, y: 0.5 };
    var raf = 0, running = true;
    function resize() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, el.clientWidth * dpr);
      canvas.height = Math.max(1, el.clientHeight * dpr);
      canvas.style.width = "100%"; canvas.style.height = "100%";
      if (!cfg.motion_enabled) draw(ctx, canvas.width, canvas.height, cfg, 0, pointer);
    }
    function frame(t) {
      if (!running) return;
      draw(ctx, canvas.width, canvas.height, cfg, t, pointer);
      raf = requestAnimationFrame(frame);
    }
    el.addEventListener("pointermove", function (e) {
      var rect = el.getBoundingClientRect();
      pointer.x = (e.clientX - rect.left) / Math.max(1, rect.width);
      pointer.y = (e.clientY - rect.top) / Math.max(1, rect.height);
    });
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
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_starfield", args: ["luxury", true, reduced] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validStarfield(result)) throw new Error("bad_starfield_response");
    return mount(el, result);
  }
  var api = { validStarfield: validStarfield, mount: mount, load: load, draw: draw };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitStarfield = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-starfield");
      if (el) load(el).catch(function () { if (window.CockpitNebulaFallback) window.CockpitNebulaFallback.mount(el, "starfield"); });
    });
  }
})();
