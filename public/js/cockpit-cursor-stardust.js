// Cursor stardust client: stardust trail behind the pointer +
// magnetic hover lift on [data-cockpit-card] cards. Renders
// backend config only (cockpit_cursor_stardust); tampered
// payloads rejected. Canvas overlay pointer-events none,
// pauses when hidden, touch/reduced-motion = no effects.
// price=null, not deployed.
(function () {
  "use strict";
  function validStardust(r) {
    return !!r && r.ok === true && r.price === null && r.purchasable === false &&
      r.max_particles > 0 && r.emit_per_move > 0 && r.life_ms > 0 &&
      r.size_max >= r.size_min && r.size_min > 0 &&
      r.magnet_radius_px > 0 && r.magnet_strength > 0 && r.magnet_strength < 1 &&
      r.max_tilt_deg > 0 && r.max_tilt_deg <= 15 && r.lift_px >= 0 &&
      Array.isArray(r.tints) && r.tints.length > 0 &&
      typeof r.trail_enabled === "boolean" && typeof r.magnet_enabled === "boolean" &&
      typeof r.card_selector === "string" && r.card_selector.length > 0;
  }
  // Mirror of core magneticTransform (clamped lean/tilt/lift).
  function magnetic(rect, px, py, cfg) {
    var cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    var dx = px - cx, dy = py - cy, dist = Math.hypot(dx, dy);
    var reach = Math.max(rect.width, rect.height) / 2 + cfg.magnet_radius_px;
    if (dist >= reach) return null;
    var pull = 1 - dist / reach;
    function clamp(v, m) { return Math.max(-m, Math.min(m, v)); }
    return {
      tx: clamp(dx * cfg.magnet_strength * pull, 14),
      ty: clamp(dy * cfg.magnet_strength * pull, 14) - cfg.lift_px * pull,
      rx: clamp(-(dy / Math.max(1, rect.height / 2)) * cfg.max_tilt_deg * pull, cfg.max_tilt_deg),
      ry: clamp((dx / Math.max(1, rect.width / 2)) * cfg.max_tilt_deg * pull, cfg.max_tilt_deg),
      scale: 1 + 0.03 * pull, glow: pull,
    };
  }
  function mount(cfg) {
    if (!validStardust(cfg)) throw new Error("bad_stardust_response");
    if (!cfg.trail_enabled && !cfg.magnet_enabled) return { stop: function () {} };
    var canvas = document.createElement("canvas");
    canvas.className = "cockpit-cursor-stardust";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;" +
      "pointer-events:none;z-index:44";
    document.body.appendChild(canvas);
    var ctx = canvas.getContext("2d"), parts = [], raf = 0, last = 0;
    var px = -1, py = -1, pvx = 0, pvy = 0, lastMove = 0, running = true;
    function resize() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize(); addEventListener("resize", resize);
    function emit(now) {
      var speed = Math.hypot(pvx, pvy);
      if (speed < 30) return;
      var n = Math.min(cfg.emit_per_move * 3,
        Math.max(1, Math.round(cfg.emit_per_move * speed / 600)));
      for (var i = 0; i < n && parts.length < cfg.max_particles; i++) {
        var a = Math.random() * Math.PI * 2, spread = 6 + Math.random() * 22;
        parts.push({ x: px, y: py,
          vx: pvx * 0.12 + Math.cos(a) * spread,
          vy: pvy * 0.12 + Math.sin(a) * spread - 14,
          born: now, life: cfg.life_ms * (0.6 + Math.random() * 0.7),
          size: cfg.size_min + Math.random() * (cfg.size_max - cfg.size_min),
          tint: cfg.tints[Math.floor(Math.random() * cfg.tints.length)] });
      }
    }
    function frame(now) {
      if (!running) return;
      var dt = Math.min(50, now - (last || now)) / 1000; last = now;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      parts = parts.filter(function (p) {
        var age = now - p.born;
        if (age >= p.life) return false;
        var drag = Math.pow(0.12, dt);
        p.vx *= drag; p.vy = p.vy * drag - 26 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, age / p.life)) * 0.9;
        ctx.fillStyle = p.tint;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        return true;
      });
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }
    function onMove(e) {
      var now = performance.now();
      if (px >= 0 && now > lastMove) {
        pvx = (e.clientX - px) / ((now - lastMove) / 1000);
        pvy = (e.clientY - py) / ((now - lastMove) / 1000);
      }
      px = e.clientX; py = e.clientY; lastMove = now;
      if (cfg.trail_enabled) emit(now);
      if (cfg.magnet_enabled) {
        document.querySelectorAll(cfg.card_selector).forEach(function (card) {
          var m = magnetic(card.getBoundingClientRect(), px, py, cfg);
          card.style.transition = m ? "transform 120ms ease-out" : "transform 240ms ease-out";
          card.style.transform = m
            ? "perspective(900px) translate(" + m.tx.toFixed(1) + "px," + m.ty.toFixed(1) +
              "px) rotateX(" + m.rx.toFixed(2) + "deg) rotateY(" + m.ry.toFixed(2) +
              "deg) scale(" + m.scale.toFixed(3) + ")"
            : "";
          card.style.boxShadow = m
            ? "0 0 " + (18 * m.glow).toFixed(0) + "px rgba(34,211,238," +
              (0.35 * m.glow).toFixed(2) + ")" : "";
        });
      }
    }
    addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("visibilitychange", function () {
      running = !document.hidden;
      if (running) { last = 0; raf = requestAnimationFrame(frame); }
      else cancelAnimationFrame(raf);
    });
    frame(performance.now()); // static first frame sync; rAF continues in frame
    return { canvas: canvas, stop: function () {
      running = false; cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove); canvas.remove();
    } };
  }
  async function load() {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var fine = window.matchMedia("(pointer: fine)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch",
        method: "cockpit_cursor_stardust", args: ["luxury", true, reduced, fine] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validStardust(result)) throw new Error("bad_stardust_response");
    return mount(result);
  }
  var api = { validStardust: validStardust, magnetic: magnetic, mount: mount, load: load };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    // Organ only: body layer 6 (cockpit-body-stardust.js)
    // drives it scoped inside the single-face main
    // interface; no global full-page auto-mount.
    window.CockpitCursorStardust = api;
  }
})();
