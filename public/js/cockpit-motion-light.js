// Motion light client: light pulses flow along circuit paths
// between skeleton nodes. Renders backend config only
// (cockpit_motion_light); tampered payloads rejected. Canvas
// overlay pointer-events none, pauses when hidden, a visible
// toggle stops the flow, reduced-motion = static node glow.
// Anti-dizzy caps enforced client-side too. price=null.
(function () {
  "use strict";
  var MAX_SPEED = 0.12, MAX_ALPHA = 0.85, MAX_PULSES = 16;
  function validMotionLight(r) {
    return !!r && r.ok === true && r.price === null && r.purchasable === false &&
      Array.isArray(r.nodes) && r.nodes.length >= 2 &&
      Array.isArray(r.paths) && r.paths.length === r.path_count &&
      r.path_count > 0 && r.pulses_total > 0 && r.pulses_total <= MAX_PULSES &&
      r.speed > 0 && r.speed <= MAX_SPEED &&
      r.pulse_size > 0 && r.trail > 0 && r.trail < 0.5 &&
      r.node_glow >= 0 && r.node_glow <= 1 &&
      typeof r.flow_enabled === "boolean" &&
      r.paths.every(function (p) {
        return p && Array.isArray(p.points) && p.points.length >= 2 &&
          p.length > 0 && typeof p.tint === "string" &&
          p.points.every(function (pt) {
            return pt.x >= 0 && pt.x <= 1 && pt.y >= 0 && pt.y <= 1;
          });
      });
  }
  // Mirror of core pulseAt (arc-length walk, sine alpha).
  function pulseAt(path, tMs, speed, phase) {
    var capped = Math.min(Math.max(speed, 0), MAX_SPEED);
    var u = ((tMs / 1000) * capped + phase) % 1;
    var target = u * path.length, walked = 0;
    for (var i = 1; i < path.points.length; i++) {
      var a = path.points[i - 1], b = path.points[i];
      var seg = Math.hypot(b.x - a.x, b.y - a.y);
      if (walked + seg >= target || i === path.points.length - 1) {
        var f = seg === 0 ? 0 : Math.min(1, Math.max(0, (target - walked) / seg));
        return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, u: u,
          alpha: Math.min(MAX_ALPHA, Math.sin(Math.PI * u) * MAX_ALPHA) };
      }
      walked += seg;
    }
    return { x: path.points[0].x, y: path.points[0].y, u: u, alpha: 0 };
  }
  function mount(cfg) {
    if (!validMotionLight(cfg)) throw new Error("bad_motion_light_response");
    var canvas = document.createElement("canvas");
    canvas.className = "cockpit-motion-light";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:1";
    document.body.appendChild(canvas);
    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "cockpit-motion-light-toggle";
    toggle.textContent = "光流";
    toggle.setAttribute("aria-label", "驾驶舱光流动效开关");
    toggle.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:45;" +
      "background:rgba(5,10,24,.72);color:var(--holo-cyan-pale);border:1px solid rgba(34,211,238,.45);" +
      "border-radius:999px;padding:4px 12px;font-size:12px;cursor:pointer";
    document.body.appendChild(toggle);
    var ctx = canvas.getContext("2d");
    var flowing = cfg.flow_enabled, raf = 0, running = true;
    function syncToggle() {
      toggle.setAttribute("aria-pressed", flowing ? "true" : "false");
      toggle.style.opacity = flowing ? "1" : "0.55";
    }
    function resize() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
      canvas.style.width = innerWidth + "px"; canvas.style.height = innerHeight + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function draw(t) {
      var w = innerWidth, h = innerHeight;
      ctx.clearRect(0, 0, w, h);
      cfg.paths.forEach(function (p) {
        ctx.beginPath();
        p.points.forEach(function (pt, i) {
          if (i === 0) ctx.moveTo(pt.x * w, pt.y * h);
          else ctx.lineTo(pt.x * w, pt.y * h);
        });
        ctx.strokeStyle = "rgba(34,211,238,0.10)";
        ctx.lineWidth = 1; ctx.stroke();
      });
      cfg.nodes.forEach(function (n) {
        var g = ctx.createRadialGradient(n.x * w, n.y * h, 0, n.x * w, n.y * h, 26);
        g.addColorStop(0, "rgba(103,232,249," + (0.35 * cfg.node_glow).toFixed(3) + ")");
        g.addColorStop(1, "rgba(103,232,249,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(n.x * w, n.y * h, 26, 0, Math.PI * 2); ctx.fill();
      });
      if (flowing) {
        cfg.paths.forEach(function (p, pi) {
          for (var k = 0; k < cfg.pulses_per_path; k++) {
            var phase = (pi / cfg.paths.length + k / cfg.pulses_per_path) % 1;
            var head = pulseAt(p, t, cfg.speed, phase);
            for (var s = 0; s < 6; s++) {
              var back = pulseAt(p, t - s * cfg.trail * 1000 / 6, cfg.speed, phase);
              ctx.globalAlpha = head.alpha * (1 - s / 6) * 0.8;
              ctx.fillStyle = p.tint;
              ctx.beginPath();
              ctx.arc(back.x * w, back.y * h,
                cfg.pulse_size * (1 - s / 9), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        });
        ctx.globalAlpha = 1;
      }
    }
    function frame(t) {
      if (!running) return;
      draw(t);
      if (flowing) raf = requestAnimationFrame(frame);
    }
    function start() { cancelAnimationFrame(raf); frame(performance.now()); }
    toggle.addEventListener("click", function () {
      flowing = !flowing; syncToggle(); start();
    });
    addEventListener("resize", function () { resize(); if (!flowing) draw(0); });
    document.addEventListener("visibilitychange", function () {
      running = !document.hidden;
      if (running && flowing) start(); else cancelAnimationFrame(raf);
    });
    resize(); syncToggle(); frame(performance.now()); // static first frame sync
    return { canvas: canvas, toggle: toggle, stop: function () {
      running = false; cancelAnimationFrame(raf);
      canvas.remove(); toggle.remove();
    } };
  }
  async function load() {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch",
        method: "cockpit_motion_light", args: ["luxury", true, reduced] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validMotionLight(result)) throw new Error("bad_motion_light_response");
    return mount(result);
  }
  var api = { validMotionLight: validMotionLight, pulseAt: pulseAt, mount: mount, load: load };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitMotionLight = api;
    document.addEventListener("DOMContentLoaded", function () {
      load().catch(function () { /* honest: no fake light flow */ });
    });
  }
})();
