// Hologram brain center client: glowing brain at cockpit
// center, organ nodes orbiting, cyan links with travelling
// light pulses. Renders backend config only
// (cockpit_hologram_brain); tampered payloads rejected.
// Honours prefers-reduced-motion, pauses when hidden,
// DPR capped at 2. price=null prototype, not deployed.
(function () {
  "use strict";
  function validHologramBrain(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (!r.center || r.center.x !== 0.5 || r.center.y !== 0.5) return false;
    if (!Array.isArray(r.nodes) || r.node_count !== r.nodes.length) return false;
    if (!Array.isArray(r.edges) || r.edge_count !== r.edges.length) return false;
    if (typeof r.motion_enabled !== "boolean") return false;
    if (r.center_locked !== true) return false;
    if (!Array.isArray(r.stardust) || r.stardust_count !== r.stardust.length) return false;
    if (r.satellite_count !== 0 || r.stardust_count !== 0) return false;
    for (var d = 0; d < r.stardust.length; d++) {
      var dust = r.stardust[d];
      if (!dust || !(dust.x >= 0.01 && dust.x <= 0.99 && dust.y >= 0.05 && dust.y <= 0.95 && dust.r > 0)) return false;
    }
    var ids = {};
    for (var i = 0; i < r.nodes.length; i++) {
      var n = r.nodes[i];
      if (!n || typeof n.id !== "string" || ids[n.id]) return false;
      if (!(n.x >= 0 && n.x <= 1 && n.y >= 0 && n.y <= 1 && n.r > 0)) return false;
      ids[n.id] = n;
    }
    if (!ids.brain || ids.brain.x !== 0.5 || ids.brain.y !== 0.5) return false;
    var bc = r.brain_node_clear;
    if (!bc || bc.clear_of_brain !== true || bc.label_above !== true) return false;
    if (!(ids.brain.r <= bc.node_r_max && bc.node_r_max <= 16)) return false;
    if (!(bc.halo_alpha_cap <= 0.18)) return false;
    // Hollow ring + small core, scale capped: a solid disc
    // scaled by viewport buried the particle brain on desktop.
    if (bc.render !== "ring" || bc.solid_core !== false) return false;
    if (!(bc.core_r_max > 0 && bc.core_r_max <= 6)) return false;
    if (!(bc.scale_cap > 0 && bc.scale_cap <= 1)) return false;
    if (!Array.isArray(r.rings) || r.rings.length !== 0) return false;
    // No peripheral organ big dots, no straight link lines.
    if (r.edges.length !== 0) return false;
    if (r.nodes.some(function (n) { return n.kind === "organ"; })) return false;
    for (var j = 0; j < r.edges.length; j++) {
      var e = r.edges[j];
      if (!e || !ids[e.from] || !ids[e.to]) return false;
    }
    return true;
  }
  function draw(ctx, w, h, cfg, t) {
    ctx.clearRect(0, 0, w, h);
    var cx = cfg.center.x * w, cy = cfg.center.y * h;
    var byId = {};
    cfg.nodes.forEach(function (n) { byId[n.id] = n; });
    // No outer orbit/dashed circles around the brain
    // (helmsman 2026-12-24 02:21: both big rings removed).
    // Node unit never exceeds the 520px design baseline:
    // uncapped min(w,h)/520 inflated every node on desktop.
    var bc = cfg.brain_node_clear || {};
    var unit = Math.min(bc.scale_cap || 1, Math.min(w, h) / 520);
    // stardust field under links/nodes
    (cfg.stardust || []).forEach(function (dust) {
      var tw = cfg.motion_enabled ? 0.75 + 0.25 * Math.sin(t * 0.002 + dust.phase) : 1;
      ctx.globalAlpha = dust.alpha * tw;
      ctx.fillStyle = dust.tint;
      ctx.beginPath();
      ctx.arc(dust.x * w, dust.y * h, Math.max(0.7, dust.r * unit), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    // links + travelling pulses
    cfg.edges.forEach(function (e) {
      var a = byId[e.from], b = byId[e.to];
      ctx.strokeStyle = "rgba(103,232,249," + (0.16 + 0.3 * e.strength) + ")";
      ctx.lineWidth = e.strength >= 1 ? 1.6 : 1;
      ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
      if (cfg.motion_enabled) {
        var p = ((t * 0.00012 * e.pulse_speed) % 1 + 1) % 1;
        ctx.fillStyle = "rgba(165,243,252,0.95)";
        ctx.beginPath();
        ctx.arc((a.x + (b.x - a.x) * p) * w, (a.y + (b.y - a.y) * p) * h, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    // nodes; brain last = on top, breathing halo
    cfg.nodes.slice().sort(function (a, b) {
      return (a.kind === "brain" ? 1 : 0) - (b.kind === "brain" ? 1 : 0);
    }).forEach(function (n) {
      var breathe = cfg.motion_enabled ? 1 + 0.08 * Math.sin(t * 0.0016 * n.pulse + n.phase) : 1;
      var r = n.r * breathe * unit;
      var g = ctx.createRadialGradient(n.x * w, n.y * h, 0, n.x * w, n.y * h, r * 3.4);
      g.addColorStop(0, n.tint); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = n.kind === "brain" ? 0.18 : 0.32;
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(n.x * w, n.y * h, r * 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = n.tint;
      if (n.kind === "brain") {
        // Hollow ring + small core: particle brain shows through.
        ctx.strokeStyle = n.tint; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(n.x * w, n.y * h, Math.max(1.6, r), 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.arc(n.x * w, n.y * h, Math.min(bc.core_r_max || 6, Math.max(1.6, r * 0.35)), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(n.x * w, n.y * h, Math.max(1.6, r), 0, Math.PI * 2); ctx.fill();
      }
      var zhLoc = (typeof getLocale === "function" ? getLocale()
        : (typeof document !== "undefined" ? (document.documentElement.lang || "en").slice(0, 2) : "en")) === "zh";
      var label = zhLoc ? n.label_zh : (n.label_en || "");
      if (label) {
        ctx.fillStyle = "rgba(224,242,254,0.92)";
        ctx.font = (n.kind === "brain" ? "600 15px" : "12px") + " system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(label, n.x * w, n.y * h + (n.kind === "brain" ? -(Math.max(1.6, r) + 8) : Math.max(1.6, r) + 16));
      }
    });
  }
  function mount(el, cfg) {
    var canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    el.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var raf = 0, running = cfg.motion_enabled;
    function resize() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = el.clientWidth * dpr; canvas.height = el.clientHeight * dpr;
      draw(ctx, canvas.width, canvas.height, cfg, 0);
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
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_hologram_brain", args: ["luxury", true, reduced] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validHologramBrain(result)) throw new Error("bad_hologram_brain_response");
    return mount(el, result);
  }
  var api = { validHologramBrain: validHologramBrain, mount: mount, load: load, draw: draw };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitHologramBrain = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-hologram-brain");
      if (el) load(el).catch(function () { if (window.CockpitNebulaFallback) window.CockpitNebulaFallback.mount(el, "hologram-brain"); });
    });
  }
})();
