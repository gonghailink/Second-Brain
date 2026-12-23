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
      r.colorful_net === true &&
      !!r.auto_connect && r.auto_connect.enabled === true &&
      Array.isArray(r.auto_connect.kinds) && r.auto_connect.kinds.join(",") === "tag,web" &&
      r.auto_connect.line === "thin_hologram" && r.auto_connect.rings === false &&
      Array.isArray(r.web_edges) && r.web_edge_count === r.web_edges.length &&
      Array.isArray(r.edge_tints) &&
      typeof r.motion_enabled === "boolean" &&
      !!r.touch && r.touch.enabled === true &&
      r.touch.event === "knowledge-star-open" &&
      r.touch.hit_radius_px >= 24 && r.touch.brighten >= 1.5 &&
      r.touch.neighbor_light === true && r.touch.label === true &&
      r.touch.persist_selected === true &&
      r.touch.dim_others > 0 && r.touch.dim_others < 1 &&
      (r.motion_enabled ? r.touch.ripple_ms > 0 : r.touch.ripple_ms === 0) &&
      !!r.touch.ripple && r.touch.ripple.rings >= 2 && r.touch.ripple.rings <= 4 &&
      r.touch.ripple.easing === "ease_out_cubic" &&
      r.touch.ripple.max_radius_px >= 64 && r.touch.ripple.max_radius_px <= 140 &&
      r.touch.ripple.alpha_peak > 0.4 && r.touch.ripple.alpha_peak <= 0.85 &&
      r.touch.ripple.ring_delay_ms >= 60 && r.touch.ripple.ring_delay_ms <= 200 &&
      r.touch.ripple.width_start > r.touch.ripple.width_end &&
      r.touch.ripple.width_end > 0 && r.touch.ripple.glow_px >= 6 &&
      r.touch.ripple.core_flash === true && r.touch.ripple.tint_from_star === true &&
      !!r.auto_twinkle && r.auto_twinkle.auto === true &&
      r.auto_twinkle.enabled === r.motion_enabled &&
      r.auto_twinkle.mode === "breathing" &&
      r.auto_twinkle.alpha_floor >= 0.3 && r.auto_twinkle.alpha_floor <= 0.6 &&
      r.auto_twinkle.alpha_peak === 1 &&
      r.auto_twinkle.radius_amp >= 0.2 && r.auto_twinkle.radius_amp <= 0.6 &&
      r.auto_twinkle.halo_amp >= 0.3 && r.auto_twinkle.halo_amp <= 1 &&
      r.auto_twinkle.edge_pulse === true && r.auto_twinkle.sparkle_core === true &&
      r.auto_twinkle.reduced_motion_static === true &&
      r.stars.every(function (s) {
        return s && typeof s.entry_id === "string" && s.x >= 0 && s.x < 1 &&
          s.y >= 0 && s.y < 1 && s.r > 0 && s.brightness > 0 && s.brightness <= 1 &&
          s.twinkle >= 0.4 && s.twinkle <= 2 && s.phase >= 0 && s.phase <= Math.PI * 2 &&
          s.open && s.open.entry_id === s.entry_id;
      }) &&
      r.edges.every(function (e) {
        return e && e.a >= 0 && e.b >= 0 && e.a < r.stars.length && e.b < r.stars.length &&
          e.kind === "tag" && /^#[0-9a-f]{6}$/i.test(e.tint) &&
          e.alpha > 0 && e.alpha <= 1 && e.width > 0;
      }) &&
      r.web_edges.every(function (e) {
        return e && e.a >= 0 && e.b >= 0 && e.a < r.stars.length && e.b < r.stars.length &&
          e.kind === "web" && /^#[0-9a-f]{6}$/i.test(e.tint_a) &&
          /^#[0-9a-f]{6}$/i.test(e.tint_b) && e.alpha > 0 && e.alpha <= 1;
      });
  }
  function litNeighbors(cfg, idx) {
    var out = [];
    if (idx == null || idx < 0) return out;
    var all = cfg.edges.concat(cfg.web_edges);
    for (var i = 0; i < all.length; i++) {
      if (all[i].a === idx && out.indexOf(all[i].b) < 0) out.push(all[i].b);
      if (all[i].b === idx && out.indexOf(all[i].a) < 0) out.push(all[i].a);
    }
    return out;
  }
  function twinkleAt(cfg, s, t) {
    if (!cfg.motion_enabled) return 1;
    var at = cfg.auto_twinkle;
    var wave = 0.5 + 0.5 * Math.sin(t * 0.001 * s.twinkle * Math.PI + s.phase);
    return at.alpha_floor + (at.alpha_peak - at.alpha_floor) * wave;
  }
  // Touch ripple rings at a given age: staggered birth, ease-out
  // expansion (fast then settling), alpha/width tapering per ring.
  function rippleRings(cfg, ageMs) {
    var rp = cfg && cfg.touch && cfg.touch.ripple;
    if (!rp || !(cfg.touch.ripple_ms > 0) || !(ageMs >= 0)) return [];
    var out = [];
    for (var i = 0; i < rp.rings; i++) {
      var p = (ageMs - i * rp.ring_delay_ms) / cfg.touch.ripple_ms;
      if (p < 0 || p >= 1) continue;
      var ease = 1 - Math.pow(1 - p, 3);
      out.push({
        radius: 8 + ease * (rp.max_radius_px - 8) * (1 - i * 0.18),
        alpha: rp.alpha_peak * Math.pow(1 - p, 1.5) / (1 + i * 0.8),
        width: rp.width_start + (rp.width_end - rp.width_start) * p,
        glow: rp.glow_px * (1 - p),
      });
    }
    return out;
  }
  function draw(ctx, w, h, cfg, t, state) {
    state = state || {};
    var sel = state.selected != null ? state.selected : state.hover;
    var lit = litNeighbors(cfg, sel);
    ctx.clearRect(0, 0, w, h);
    if (!cfg.facade) {
      var g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
      g.addColorStop(0, "rgba(34,211,238,0.10)"); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    ctx.globalCompositeOperation = "lighter";
    for (var k = 0; k < cfg.web_edges.length; k++) {
      var we = cfg.web_edges[k], wa = cfg.stars[we.a], wb = cfg.stars[we.b];
      var wg = ctx.createLinearGradient(wa.x * w, wa.y * h, wb.x * w, wb.y * h);
      wg.addColorStop(0, we.tint_a); wg.addColorStop(1, we.tint_b);
      var weLit = sel != null && (we.a === sel || we.b === sel);
      ctx.globalAlpha = Math.min(1, (sel == null ? we.alpha : weLit ? Math.min(1, we.alpha * 2.4) : we.alpha * cfg.touch.dim_others)) * (cfg.motion_enabled ? 0.7 + 0.3 * Math.sin(t * 0.0016 + wa.phase) : 1);
      ctx.strokeStyle = wg; ctx.lineWidth = weLit ? 2.2 : 1.25;
      ctx.beginPath(); ctx.moveTo(wa.x * w, wa.y * h); ctx.lineTo(wb.x * w, wb.y * h); ctx.stroke();
    }
    for (var i = 0; i < cfg.edges.length; i++) {
      var e = cfg.edges[i], a = cfg.stars[e.a], b = cfg.stars[e.b];
      var eg = ctx.createLinearGradient(a.x * w, a.y * h, b.x * w, b.y * h);
      eg.addColorStop(0, a.tint); eg.addColorStop(0.5, e.tint); eg.addColorStop(1, b.tint);
      var eLit = sel != null && (e.a === sel || e.b === sel);
      ctx.globalAlpha = Math.min(1, (sel == null ? e.alpha : eLit ? Math.min(1, e.alpha * 1.8) : e.alpha * cfg.touch.dim_others)) * (cfg.motion_enabled ? 0.72 + 0.28 * Math.sin(t * 0.002 + a.phase) : 1);
      ctx.strokeStyle = eg; ctx.lineWidth = eLit ? e.width * 1.9 : e.width;
      ctx.shadowColor = e.tint; ctx.shadowBlur = cfg.facade ? 0 : 6;
      ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
    }
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    for (var j = 0; j < cfg.stars.length; j++) {
      var s = cfg.stars[j]; if (cfg.facade) s = Object.assign({}, s, { r: s.r * 1.25 });
      var tw = twinkleAt(cfg, s, t);
      var breathe = 1 + cfg.auto_twinkle.radius_amp * (tw - cfg.auto_twinkle.alpha_floor);
      var isSel = j === sel, isLit = lit.indexOf(j) >= 0;
      var boost = isSel ? cfg.touch.brighten : isLit ? 1.6 : sel == null ? 1 : cfg.touch.dim_others;
      ctx.globalAlpha = Math.min(1, s.brightness * tw * boost);
      ctx.fillStyle = s.tint;
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r * breathe * (isSel ? 1.9 : isLit ? 1.35 : 1), 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = Math.min(0.85, 0.16 * s.brightness * tw * boost * (isSel ? 2.6 : 1));
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r * breathe * (isSel ? 7 : 3.4 * (1 + cfg.auto_twinkle.halo_amp * tw)), 0, Math.PI * 2); ctx.fill();
      if (tw > 0.92 && !isSel) {
        ctx.globalAlpha = (tw - 0.92) / 0.08; ctx.fillStyle = "white";
        ctx.beginPath(); ctx.arc(s.x * w, s.y * h, Math.max(0.6, s.r * 0.45), 0, Math.PI * 2); ctx.fill();
      }
      if (isSel) {
        ctx.globalAlpha = 0.95; ctx.fillStyle = "white";
        ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r * 0.9, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (sel != null && cfg.stars[sel]) {
      var ss = cfg.stars[sel], sx = ss.x * w, sy = ss.y * h;
      if (cfg.touch.ripple_ms > 0 && state.rippleAt != null) {
        var age = t - state.rippleAt;
        var rings = rippleRings(cfg, age);
        ctx.strokeStyle = ss.tint; ctx.shadowColor = ss.tint;
        for (var ri = 0; ri < rings.length; ri++) {
          ctx.globalAlpha = rings[ri].alpha;
          ctx.lineWidth = rings[ri].width;
          ctx.shadowBlur = rings[ri].glow;
          ctx.beginPath(); ctx.arc(sx, sy, rings[ri].radius, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.shadowBlur = 0;
        if (cfg.touch.ripple.core_flash && age >= 0 && age < 180) {
          ctx.globalAlpha = 0.9 * (1 - age / 180); ctx.fillStyle = "white";
          ctx.beginPath(); ctx.arc(sx, sy, 5 + age / 30, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (cfg.touch.label && ss.title) {
        ctx.font = "600 14px sans-serif"; ctx.textAlign = "center";
        var label = String(ss.title).slice(0, 42);
        var twd = ctx.measureText(label).width + 22;
        var lx = Math.max(twd / 2 + 4, Math.min(w - twd / 2 - 4, sx));
        var ly = Math.max(26, sy - ss.r * 4 - 16);
        ctx.globalAlpha = 0.32; ctx.fillStyle = ss.tint;
        ctx.beginPath(); ctx.roundRect(lx - twd / 2, ly - 15, twd, 24, 12); ctx.fill();
        ctx.globalAlpha = 0.98; ctx.fillStyle = "white";
        ctx.fillText(label, lx, ly + 2);
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    if (cfg.star_count === 0 && !cfg.facade) {
      ctx.fillStyle = "rgba(207,228,255,0.85)";
      ctx.font = "15px sans-serif"; ctx.textAlign = "center";
      ctx.fillText((typeof getLocale === "function" ? getLocale()
        : (document.documentElement.lang || "en").slice(0, 2)) === "zh"
        ? (cfg.growth_hint_zh || "记下第一条知识，点亮第一颗星")
        : (cfg.growth_hint_en || "Record your first note to light the first star"), w / 2, h / 2);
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
    canvas.dataset.autoTwinkle = cfg.motion_enabled ? "breathing" : "static";
    canvas.dataset.touchRipple = cfg.motion_enabled ? "3ring-easeout" : "off";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label",
      (typeof getLocale === "function" ? getLocale()
        : (document.documentElement.lang || "en").slice(0, 2)) === "zh"
        ? (cfg.summary_zh || "知识库星图")
        : (cfg.summary_en || "Knowledge starmap"));
    el.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    canvas.style.touchAction = "manipulation";
    canvas.style.cursor = "pointer";
    var state = { selected: null, hover: null, rippleAt: null };
    var raf = 0, running = true;
    function resize() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, el.clientWidth * dpr);
      canvas.height = Math.max(1, el.clientHeight * dpr);
      canvas.style.width = "100%"; canvas.style.height = "100%";
      if (!cfg.motion_enabled) draw(ctx, canvas.width, canvas.height, cfg, 0, state);
    }
    function frame(t) {
      if (!running) return;
      draw(ctx, canvas.width, canvas.height, cfg, t, state);
      raf = requestAnimationFrame(frame);
    }
    function pick(ev) {
      var rect = canvas.getBoundingClientRect();
      var dpr = canvas.width / Math.max(1, rect.width);
      return nearestStar(cfg, (ev.clientX - rect.left) * dpr,
        (ev.clientY - rect.top) * dpr, canvas.width, canvas.height,
        cfg.touch.hit_radius_px * dpr);
    }
    canvas.addEventListener("pointermove", function (ev) {
      if (ev.pointerType === "touch") return;
      var star = pick(ev);
      var idx = star ? cfg.stars.indexOf(star) : null;
      if (idx !== state.hover) {
        state.hover = idx;
        if (!cfg.motion_enabled) draw(ctx, canvas.width, canvas.height, cfg, 0, state);
      }
    });
    canvas.addEventListener("pointerleave", function () { state.hover = null; });
    canvas.addEventListener("pointerdown", function (ev) {
      var star = pick(ev);
      if (!star) { state.selected = null; return; }
      state.selected = cfg.stars.indexOf(star);
      state.rippleAt = performance.now();
      canvas.setAttribute("data-lit-star", star.entry_id);
      if (!cfg.motion_enabled) draw(ctx, canvas.width, canvas.height, cfg, 0, state);
      var detail = { entry_id: star.entry_id, title: star.title };
      el.dispatchEvent(new CustomEvent("knowledge-star-open", { detail: detail, bubbles: true }));
      if (typeof onOpen === "function") onOpen(detail);
    });
    document.addEventListener("visibilitychange", function () {
      running = !document.hidden && cfg.motion_enabled;
      if (running) raf = requestAnimationFrame(frame); else cancelAnimationFrame(raf);
    });
    window.addEventListener("resize", resize);
    // Host may mount before layout (facade center): a 0-size
    // host froze the canvas at 1x1 and lines never showed.
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(resize).observe(el);
    resize();
    if (cfg.motion_enabled) frame(performance.now()); // static first frame sync
    return { canvas: canvas, stop: function () { running = false; cancelAnimationFrame(raf); } };
  }
  async function load(el, onOpen, opts) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_knowledge_starmap", args: [undefined, true, reduced] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validKnowledgeStarmap(result)) throw new Error("bad_knowledge_starmap_response");
    if (opts && opts.facade) result.facade = true;
    return mount(el, result, onOpen);
  }
  var api = { validKnowledgeStarmap: validKnowledgeStarmap, mount: mount, load: load, draw: draw, nearestStar: nearestStar, litNeighbors: litNeighbors, twinkleAt: twinkleAt, rippleRings: rippleRings };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitKnowledgeStarmap = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-knowledge-starmap");
      if (el) load(el).catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("knowledge_starmap", false, e && e.message); if (window.CockpitNebulaFallback) window.CockpitNebulaFallback.mount(el, "knowledge-starmap"); });
    });
  }
})();
