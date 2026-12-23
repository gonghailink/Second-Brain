// Empty-state nebula fallback for luxury cockpit zones.
// When a zone's real-data request fails (no session, API
// down, tampered payload rejected), the zone must never
// render as a black slab: it shows a procedural nebula
// with an honest label that real data is not connected.
// Deterministic seeded scene, static draw (reduced-motion
// safe), DPR capped at 2, pointer-events none so touch
// passes through. Empty-brain facade: fallback sits BEHIND
// particle glow-brain (z2) + colorful layers -- first child,
// z-index 0, translucent bg -- never covers them in frame.
// price=null prototype, not deployed.
(function () {
  "use strict";
  function holoVar(name){try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}catch(e){return "";}}
  var KINDS = ["starfield", "deep-space", "hologram-brain",
    "knowledge-starmap", "luxury-frame"];
  var LABELS = {
    "starfield": "空状态星云 · 星场真数据未接通",
    "deep-space": "空状态星云 · 深空真数据未接通",
    "hologram-brain": "空状态星云 · 大脑真数据未接通",
    "knowledge-starmap": "空状态星云 · 记下第一条知识，点亮第一颗星",
    "luxury-frame": "空状态光纹 · 边框真数据未接通",
  };
  // Main interface defaults to English: empty-state chip is
  // English unless the user picked a zh locale. Never rely
  // on the label translator mounting to hide Chinese here.
  var LABELS_EN = {
    "starfield": "Empty-state nebula · starfield live data not connected",
    "deep-space": "Empty-state nebula · deep-space live data not connected",
    "hologram-brain": "Empty-state nebula · brain live data not connected",
    "knowledge-starmap": "Empty-state nebula · record your first knowledge, light the first star",
    "luxury-frame": "Empty-state light veins · frame live data not connected",
  };
  function labelFor(kind, locale) {
    if (KINDS.indexOf(kind) < 0) return null;
    return /^zh/i.test(String(locale || "")) ? LABELS[kind] : LABELS_EN[kind];
  }
  function currentLocale() {
    try {
      var stored = window.localStorage.getItem("sb-locale");
      if (stored) return stored;
    } catch (e) { /* storage unavailable: fall through */ }
    return (document.documentElement.lang || "en");
  }
  function seedOf(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i); h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function rng(seed) {
    var s = seed || 1;
    return function () {
      s = Math.imul(s ^ (s >>> 15), 2246822519);
      s = Math.imul(s ^ (s >>> 13), 3266489917);
      return ((s ^= s >>> 16) >>> 0) / 4294967296;
    };
  }
  // Pure scene builder (unit-testable): nebula clusters,
  // stars, and a kind motif. Never claims real data:
  // source is always "empty-state-nebula".
  function buildScene(kind) {
    if (KINDS.indexOf(kind) < 0) return null;
    var rand = rng(seedOf("nebula-fallback:" + kind));
    var hues = ["rgba(34,211,238,", "rgba(103,232,249,",
      "rgba(129,140,248,", "rgba(45,212,191,"];
    var clusters = [];
    for (var i = 0; i < 5; i++) {
      clusters.push({
        x: 0.12 + rand() * 0.76, y: 0.15 + rand() * 0.7,
        radius: 0.28 + rand() * 0.34,
        color: hues[i % hues.length] + (0.025 + rand() * 0.025).toFixed(3) + ")",
      });
    }
    var stars = [];
    for (var j = 0; j < 160; j++) {
      var layer = j % 3;
      stars.push({
        x: rand(), y: rand(),
        r: 0.5 + layer * 0.55 + rand() * 0.7,
        alpha: 0.35 + rand() * 0.6,
        tint: layer === 2 ? holoVar("--holo-cyan-pale") : holoVar("--holo-slate-pale"),
      });
    }
    var motif = { type: kind };
    if (kind === "hologram-brain") {
      motif.center = { x: 0.5, y: 0.5 };
      motif.orbit_rings = []; // no dashed big circles outside brain (2026-12-24 02:21)
      motif.satellites = [];
      for (var k = 0; k < 8; k++) {
        var a = (k / 8) * Math.PI * 2;
        motif.satellites.push({
          x: 0.5 + Math.cos(a) * 0.27, y: 0.5 + Math.sin(a) * 0.27,
        });
      }
    } else if (kind === "knowledge-starmap") {
      motif.constellation = stars.slice(0, 14).map(function (s) {
        return { x: s.x, y: s.y };
      });
    } else if (kind === "luxury-frame") {
      motif.inset = 0.03;
      motif.corners = [
        { x: 0.03, y: 0.03 }, { x: 0.97, y: 0.03 },
        { x: 0.03, y: 0.97 }, { x: 0.97, y: 0.97 },
      ];
    }
    return {
      ok: true, price: null, purchasable: false,
      source: "empty-state-nebula", kind: kind,
      label_zh: LABELS[kind], label_en: LABELS_EN[kind],
      // Opaque dark deep-space base: translucent stops let the
      // light page surface show through under the hologram.
      background: "radial-gradient(120% 90% at 50% 0%,rgba(11,18,38,1) 0%,rgba(5,7,15,1) 55%,rgba(2,3,10,1) 100%)",
      layer: "behind-particle-brain",
      covers_particle_brain: false,
      // Anti-wash stack budget: ONE shared fallback canvas
      // per host. 28 down layers share it, never stack
      // five full-screen nebulas into washed white.
      stack: { max_canvases_per_host: 1, shared: true,
        washed_white: false, cluster_alpha_max: 0.05 },
      clusters: clusters, stars: stars,
      star_count: stars.length, motif: motif,
    };
  }
  function validScene(r) {
    return !!r && r.ok === true && r.price === null &&
      r.purchasable === false && r.source === "empty-state-nebula" &&
      r.layer === "behind-particle-brain" &&
      r.covers_particle_brain === false &&
      !!r.stack && r.stack.max_canvases_per_host === 1 &&
      r.stack.shared === true && r.stack.washed_white === false &&
      r.stack.cluster_alpha_max <= 0.05 &&
      Array.isArray(r.clusters) && r.clusters.every(function (c) {
        var m = /,([0-9.]+)\)$/.exec(String(c && c.color || ""));
        return !!m && parseFloat(m[1]) <= 0.05;
      }) &&
      typeof r.background === "string" &&
      r.background.indexOf("rgba(") >= 0 &&
      // every base stop opaque dark, no light base bleed
      (r.background.match(/rgba\(\d+,\d+,\d+,([0-9.]+)\)/g) || [])
        .every(function (m) { return parseFloat(m.split(",")[3]) >= 0.9; }) &&
      !/#[0-9a-f]{6}/i.test(r.background) &&
      r.background.indexOf("var(--holo-") < 0 &&
      KINDS.indexOf(r.kind) >= 0 &&
      Array.isArray(r.clusters) && r.clusters.length >= 3 &&
      Array.isArray(r.stars) && r.star_count === r.stars.length &&
      r.star_count > 0 && typeof r.label_zh === "string" &&
      typeof r.label_en === "string" && !/[\u4e00-\u9fff]/.test(r.label_en) &&
      r.stars.every(function (s) {
        return s && s.x >= 0 && s.x < 1 && s.y >= 0 && s.y < 1 && s.r > 0;
      });
  }
  function draw(ctx, w, h, scene) {
    ctx.clearRect(0, 0, w, h);
    scene.clusters.forEach(function (n) {
      var g = ctx.createRadialGradient(n.x * w, n.y * h, 0,
        n.x * w, n.y * h, n.radius * Math.max(w, h));
      g.addColorStop(0, n.color); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });
    var m = scene.motif;
    if (m.type === "knowledge-starmap" && m.constellation) {
      ctx.strokeStyle = "rgba(103,232,249,0.28)"; ctx.lineWidth = 1;
      ctx.beginPath();
      m.constellation.forEach(function (p, i) {
        if (i) ctx.lineTo(p.x * w, p.y * h); else ctx.moveTo(p.x * w, p.y * h);
      });
      ctx.stroke();
    }
    if (m.type === "hologram-brain") {
      var cx = m.center.x * w, cy = m.center.y * h;
      var glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(w, h) * 0.34);
      glow.addColorStop(0, "rgba(34,211,238,0.08)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(103,232,249,0.22)"; ctx.lineWidth = 1;
      m.orbit_rings.forEach(function (rr) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, rr * w, rr * h, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.fillStyle = holoVar("--holo-cyan-pale");
      m.satellites.forEach(function (p) {
        ctx.beginPath(); ctx.arc(p.x * w, p.y * h, 3, 0, Math.PI * 2); ctx.fill();
      });
      ctx.beginPath(); ctx.arc(cx, cy, Math.min(w, h) * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
    scene.stars.forEach(function (s) {
      ctx.globalAlpha = s.alpha; ctx.fillStyle = s.tint;
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (m.type === "luxury-frame") {
      var ix = m.inset * w, iy = m.inset * h;
      ctx.strokeStyle = "rgba(34,211,238,0.75)"; ctx.lineWidth = 2;
      ctx.strokeRect(ix, iy, w - ix * 2, h - iy * 2);
      ctx.strokeStyle = "rgba(165,243,252,0.95)"; ctx.lineWidth = 3;
      m.corners.forEach(function (c) {
        var x = c.x * w, y = c.y * h;
        var sx = c.x < 0.5 ? 1 : -1, sy = c.y < 0.5 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(x + sx * 34, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * 34);
        ctx.stroke();
      });
    }
  }
  function mount(el, kind) {
    var scene = buildScene(kind);
    if (!scene || !el || typeof document === "undefined") return null;
    var existing = el.querySelectorAll(".cockpit-nebula-fallback");
    if (existing.length) {
      // Shared single canvas: prune any pre-existing stack
      // to one, reuse it for every down layer/kind.
      for (var i = 1; i < existing.length; i++)
        if (existing[i].parentNode) existing[i].parentNode.removeChild(existing[i]);
      var labels = el.querySelectorAll(".cockpit-nebula-fallback-label");
      for (var j = 1; j < labels.length; j++)
        if (labels[j].parentNode) labels[j].parentNode.removeChild(labels[j]);
      return { canvas: existing[0], scene: scene, shared: true, stacked: false };
    }
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    el.style.background = scene.background;
    el.setAttribute("data-nebula-fallback", kind);
    var canvas = document.createElement("canvas");
    canvas.className = "cockpit-nebula-fallback";
    canvas.setAttribute("data-fallback-kind", kind);
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;" +
      "pointer-events:none;z-index:0";
    el.insertBefore(canvas, el.firstChild);
    var chip = document.createElement("div");
    chip.className = "cockpit-nebula-fallback-label";
    chip.textContent = labelFor(kind, currentLocale());
    // Facade clean: empty-state debug label is diagnostic
    // state only, visually hidden on the main face.
    chip.setAttribute("data-debug-copy", "hidden");
    chip.style.cssText = "position:absolute;width:1px;height:1px;" +
      "overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;" +
      "pointer-events:none;opacity:0;z-index:45";
    el.appendChild(chip);
    var ctx = canvas.getContext("2d");
    function resize() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, el.clientWidth * dpr);
      canvas.height = Math.max(1, el.clientHeight * dpr);
      draw(ctx, canvas.width, canvas.height, scene);
    }
    window.addEventListener("resize", resize);
    resize();
    return { canvas: canvas, scene: scene, shared: true, stacked: false };
  }
  var api = { KINDS: KINDS, LABELS: LABELS, LABELS_EN: LABELS_EN,
    labelFor: labelFor, buildScene: buildScene,
    validScene: validScene, draw: draw, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitNebulaFallback = api;
})();
