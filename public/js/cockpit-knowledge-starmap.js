// Knowledge starmap client: stars = user's knowledge entries.
// Renders backend config only (cockpit_knowledge_starmap);
// tampered payloads rejected. Touch/click a star opens that
// knowledge entry (knowledge-star-open event). price=null.
(function () {
  "use strict";
  function validKnowledgeStarmap(r) {
    return !!r && r.ok === true && r.price === null && r.purchasable === false &&
      Array.isArray(r.stars) && r.star_count === r.stars.length &&
      Array.isArray(r.edges) && r.edge_count === r.edges.length &&
      typeof r.motion_enabled === "boolean" &&
      r.stars.every(function (s) {
        return s && typeof s.entry_id === "string" && s.x >= 0 && s.x < 1 &&
          s.y >= 0 && s.y < 1 && s.r > 0 && s.brightness > 0 && s.brightness <= 1 &&
          s.open && s.open.entry_id === s.entry_id;
      }) &&
      r.edges.every(function (e) {
        return e && e.a >= 0 && e.b >= 0 && e.a < r.stars.length && e.b < r.stars.length;
      });
  }
  function draw(ctx, w, h, cfg, t) {
    ctx.clearRect(0, 0, w, h);
    var g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
    g.addColorStop(0, "rgba(34,211,238,0.10)"); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1;
    for (var i = 0; i < cfg.edges.length; i++) {
      var e = cfg.edges[i], a = cfg.stars[e.a], b = cfg.stars[e.b];
      ctx.strokeStyle = "rgba(103,232,249," + Math.min(0.5, 0.14 + e.weight * 0.1) + ")";
      ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
    }
    for (var j = 0; j < cfg.stars.length; j++) {
      var s = cfg.stars[j];
      var tw = cfg.motion_enabled ? 0.8 + 0.2 * Math.sin(t * 0.001 * s.twinkle + s.phase) : 1;
      ctx.globalAlpha = Math.min(1, s.brightness * tw);
      ctx.fillStyle = s.tint;
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.16 * s.brightness * tw;
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r * 3.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (cfg.star_count === 0) {
      ctx.fillStyle = "rgba(207,228,255,0.85)";
      ctx.font = "15px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(cfg.growth_hint_zh || "记下第一条知识，点亮第一颗星", w / 2, h / 2);
    }
  }
  function nearestStar(cfg, px, py, w, h, maxDist) {
    var best = null, bestD = maxDist;
    for (var i = 0; i < cfg.stars.length; i++) {
      var s = cfg.stars[i];
      var d = Math.hypot(s.x * w - px, s.y * h - py);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }
  function mount(el, cfg, onOpen) {
    if (!validKnowledgeStarmap(cfg)) throw new Error("bad_knowledge_starmap_response");
    var canvas = document.createElement("canvas");
    canvas.className = "cockpit-knowledge-starmap-canvas";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", cfg.summary_zh || "知识库星图");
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
    canvas.addEventListener("pointerdown", function (ev) {
      var rect = canvas.getBoundingClientRect();
      var dpr = canvas.width / Math.max(1, rect.width);
      var star = nearestStar(cfg, (ev.clientX - rect.left) * dpr,
        (ev.clientY - rect.top) * dpr, canvas.width, canvas.height, 28 * dpr);
      if (!star) return;
      var detail = { entry_id: star.entry_id, title: star.title };
      el.dispatchEvent(new CustomEvent("knowledge-star-open", { detail: detail, bubbles: true }));
      if (typeof onOpen === "function") onOpen(detail);
    });
    document.addEventListener("visibilitychange", function () {
      running = !document.hidden && cfg.motion_enabled;
      if (running) raf = requestAnimationFrame(frame); else cancelAnimationFrame(raf);
    });
    window.addEventListener("resize", resize);
    resize();
    if (cfg.motion_enabled) raf = requestAnimationFrame(frame);
    return { canvas: canvas, stop: function () { running = false; cancelAnimationFrame(raf); } };
  }
  async function load(el, onOpen) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_knowledge_starmap", args: [undefined, true, reduced] }),
    });
    var result = await res.json();
    if (!res.ok || !validKnowledgeStarmap(result)) throw new Error("bad_knowledge_starmap_response");
    return mount(el, result, onOpen);
  }
  var api = { validKnowledgeStarmap: validKnowledgeStarmap, mount: mount, load: load, draw: draw, nearestStar: nearestStar };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitKnowledgeStarmap = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-knowledge-starmap");
      if (el) load(el).catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("knowledge_starmap", false, e && e.message); if (window.CockpitNebulaFallback) window.CockpitNebulaFallback.mount(el, "knowledge-starmap"); });
    });
  }
})();
