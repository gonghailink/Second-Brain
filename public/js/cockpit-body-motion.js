// Body motion layer 7 client: circuit light pulses run
// along the single-face border frame traces INSIDE
// #cockpit-control-room (光流动效入本体). Renders
// backend config only (cockpit_body_motion); tampered
// payloads rejected whole. Canvas pointer-events none,
// visible 光流 toggle stops the flow, pauses when
// hidden, reduced-motion = static via glow. Anti-dizzy
// caps enforced client-side too. price=null prototype.
(function () {
  "use strict";
  var MAX_SPEED = 0.12, MAX_ALPHA = 0.85, MAX_PULSES = 16;
  function inBox(p) { return p && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1; }
  function validBodyMotion(r) {
    return !!r && r.ok === true && r.price === null && r.purchasable === false &&
      r.layer === 7 && r.mode === "single_face" && r.side_columns === 0 &&
      r.target_id === "cockpit-control-room" &&
      r.pointer_events === "none" && r.solid_fill === false &&
      r.solid_border === false &&
      r.z_index >= r.frame_z_index && r.column_z_index > r.frame_z_index && r.frame_z_index === 0 &&
      Array.isArray(r.paths) && r.path_count === r.paths.length &&
      r.path_count > 0 && r.pulses_total > 0 && r.pulses_total <= MAX_PULSES &&
      r.speed > 0 && r.speed <= MAX_SPEED &&
      r.pulse_size > 0 && r.trail > 0 && r.trail < 0.5 &&
      r.node_glow >= 0 && r.node_glow <= 1 &&
      typeof r.flow_enabled === "boolean" &&
      Array.isArray(r.column_ids) && r.column_ids.length === 3 &&
      r.paths.every(function (p) {
        return p && Array.isArray(p.points) && p.points.length >= 3 &&
          p.points.every(inBox) && Array.isArray(p.vias) &&
          p.vias.every(inBox) && p.length > 0 &&
          typeof p.tint === "string" && p.width > 0;
      });
  }
  // Arc-length pulse walk with sine alpha (never strobing).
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
  function mount(doc, cfg) {
    if (!validBodyMotion(cfg)) return null;
    var wrap = doc.getElementById(cfg.target_id);
    if (!wrap) return null;
    if (getComputedStyle(wrap).position === "static") wrap.style.position = "relative";
    var old = wrap.querySelector(":scope > canvas.cockpit-body-motion");
    if (old) old.remove();
    var oldBtn = wrap.querySelector(":scope > button.cockpit-body-motion-toggle");
    if (oldBtn) oldBtn.remove();
    var canvas = doc.createElement("canvas");
    canvas.className = "cockpit-body-motion";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;" +
      "pointer-events:none;z-index:" + cfg.z_index + ";border-radius:inherit";
    wrap.appendChild(canvas);
    var toggle = doc.createElement("button");
    toggle.type = "button";
    toggle.className = "cockpit-body-motion-toggle";
    toggle.textContent = cfg.toggle_label || "光流";
    toggle.setAttribute("aria-label", "驾驶舱光流动效开关");
    toggle.style.cssText = "position:absolute;right:12px;bottom:12px;z-index:45;" +
      "min-height:44px;min-width:44px;background:rgba(5,10,24,.72);" +
      "color:var(--holo-cyan-pale);border:1px solid rgba(34,211,238,.45);" +
      "border-radius:999px;padding:4px 14px;font-size:12px;cursor:pointer";
    wrap.appendChild(toggle);
    var ctx = canvas.getContext("2d");
    var flowing = cfg.flow_enabled, raf = 0;
    function syncToggle() {
      toggle.setAttribute("aria-pressed", flowing ? "true" : "false");
      toggle.style.opacity = flowing ? "1" : "0.55";
    }
    function resize() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var w = wrap.clientWidth || 1, h = wrap.clientHeight || 1;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w: w, h: h };
    }
    function draw(t) {
      var s = resize(), w = s.w, h = s.h;
      ctx.clearRect(0, 0, w, h);
      cfg.paths.forEach(function (p, idx) {
        // Via nodes keep a static micro-glow even when off.
        p.vias.forEach(function (v) {
          ctx.beginPath();
          ctx.arc(v.x * w, v.y * h, 2.4, 0, 6.2832);
          ctx.fillStyle = p.tint;
          ctx.globalAlpha = cfg.node_glow * 0.5;
          ctx.fill(); ctx.globalAlpha = 1;
        });
        if (!flowing || idx >= cfg.pulses_total) return;
        var head = pulseAt(p, t, cfg.speed, p.phase || 0);
        for (var k = 0; k < 5; k++) {
          var back = pulseAt(p, t - k * cfg.trail * 220, cfg.speed, p.phase || 0);
          ctx.beginPath();
          ctx.arc(back.x * w, back.y * h,
            Math.max(0.6, cfg.pulse_size * (1 - k * 0.16)), 0, 6.2832);
          ctx.fillStyle = p.tint;
          ctx.globalAlpha = head.alpha * (1 - k * 0.18);
          ctx.fill(); ctx.globalAlpha = 1;
        }
      });
      if (flowing && !doc.hidden) raf = requestAnimationFrame(draw);
    }
    toggle.addEventListener("click", function () {
      flowing = !flowing; syncToggle();
      cancelAnimationFrame(raf); draw(performance.now());
    });
    syncToggle();
    draw(performance.now());
    doc.addEventListener("visibilitychange", function () {
      if (!doc.hidden && flowing) { cancelAnimationFrame(raf); draw(performance.now()); }
    });
    wrap.setAttribute("data-body-motion", cfg.density);
    return canvas;
  }
  async function load(doc) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch",
        method: "cockpit_body_motion", args: ["luxury", true, reduced] }),
    });
    var cfg = await res.json();
    cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg;
    if (!validBodyMotion(cfg)) return null;
    return mount(doc, cfg);
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", function () { load(document); });
    else load(document);
  }
  if (typeof module !== "undefined") module.exports = { validBodyMotion, mount, pulseAt };
})();
