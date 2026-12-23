// Body stardust layer 6 client: cursor stardust trail +
// magnetic hover INSIDE the single-face main interface
// (#cockpit-control-room) only. Canvas absolute in-face,
// pointer-events none; magnet scoped to in-face button
// panels/buttons via existing CockpitCursorStardust organ
// (single source). Tampered payloads rejected whole;
// touch/reduced-motion = no effects. price=null.
(function () {
  "use strict";
  function validCfg(r) {
    return !!r && r.ok === true && r.price === null &&
      r.purchasable === false && r.layer === 6 &&
      r.target_id === "cockpit-control-room" &&
      r.layout_mode === "single_face" && r.side_columns === 0 &&
      r.organ === "CockpitCursorStardust" &&
      r.canvas_position === "absolute" &&
      r.pointer_events === "none" &&
      Array.isArray(r.external_assets) && r.external_assets.length === 0 &&
      r.max_particles > 0 && r.magnet_radius_px > 0 &&
      typeof r.trail_enabled === "boolean" &&
      typeof r.magnet_enabled === "boolean" &&
      typeof r.card_selector === "string" &&
      r.card_selector.indexOf(".panel,") !== 0;
  }
  async function call(args) {
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch",
        method: "cockpit_body_stardust", args: args }),
    });
    return res.json().then(function (j) { return j && j.ok === true && "result" in j ? j.result : j; });
  }
  function wire(doc, cfg) {
    var wrap = doc.getElementById(cfg.target_id);
    var organ = window.CockpitCursorStardust;
    if (!wrap || !organ || !organ.magnetic) return null;
    wrap.setAttribute("data-body-stardust",
      cfg.trail_enabled || cfg.magnet_enabled ? "on" : "off");
    if (!cfg.trail_enabled && !cfg.magnet_enabled)
      return { stop: function () {} };
    if (getComputedStyle(wrap).position === "static")
      wrap.style.position = "relative";
    var canvas = doc.createElement("canvas");
    canvas.className = "cockpit-body-stardust";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;" +
      "height:100%;pointer-events:none;z-index:3";
    wrap.appendChild(canvas);
    var ctx = canvas.getContext("2d"), parts = [], raf = 0, last = 0;
    var px = -1, py = -1, pvx = 0, pvy = 0, lastMove = 0, running = true;
    function resize() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = wrap.clientWidth * dpr;
      canvas.height = wrap.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize(); addEventListener("resize", resize);
    function emit(now, lx, ly) {
      var speed = Math.hypot(pvx, pvy);
      if (speed < 30) return;
      var n = Math.min(cfg.emit_per_move * 3,
        Math.max(1, Math.round(cfg.emit_per_move * speed / 600)));
      for (var i = 0; i < n && parts.length < cfg.max_particles; i++) {
        var a = Math.random() * Math.PI * 2, spread = 6 + Math.random() * 22;
        parts.push({ x: lx, y: ly,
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
      ctx.clearRect(0, 0, wrap.clientWidth, wrap.clientHeight);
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
      var now = performance.now(), box = wrap.getBoundingClientRect();
      if (px >= 0 && now > lastMove) {
        pvx = (e.clientX - px) / ((now - lastMove) / 1000);
        pvy = (e.clientY - py) / ((now - lastMove) / 1000);
      }
      px = e.clientX; py = e.clientY; lastMove = now;
      if (cfg.trail_enabled) emit(now, px - box.left, py - box.top);
      if (cfg.magnet_enabled) {
        wrap.querySelectorAll(cfg.card_selector).forEach(function (card) {
          if (card.hidden) return;
          var m = organ.magnetic(card.getBoundingClientRect(), px, py, cfg);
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
    function onLeave() {
      wrap.querySelectorAll(cfg.card_selector).forEach(function (card) {
        card.style.transform = ""; card.style.boxShadow = "";
      });
    }
    wrap.addEventListener("pointermove", onMove, { passive: true });
    wrap.addEventListener("pointerleave", onLeave);
    doc.addEventListener("visibilitychange", function () {
      running = !doc.hidden;
      if (running) { last = 0; raf = requestAnimationFrame(frame); }
      else cancelAnimationFrame(raf);
    });
    frame(performance.now()); // static first frame sync; rAF continues in frame
    return { canvas: canvas, stop: function () {
      running = false; cancelAnimationFrame(raf);
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerleave", onLeave);
      onLeave(); canvas.remove();
    } };
  }
  async function boot() {
    try {
      var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var fine = window.matchMedia("(pointer: fine)").matches;
      var cfg = await call(["luxury", true, reduced, fine]);
      if (!validCfg(cfg)) return;
      wire(document, cfg);
    } catch (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("body_stardust", false, e && e.message); }
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", boot);
    else boot();
  }
  if (typeof window !== "undefined")
    window.CockpitBodyStardust = { validCfg: validCfg, wire: wire };
})();
