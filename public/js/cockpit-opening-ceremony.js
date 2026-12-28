// Cockpit opening ceremony client: login star-map converges
// into the cockpit badge, badge ignites, hatch opens.
// Renders backend config only (cockpit_opening_ceremony);
// tampered payloads rejected. Skip button always present,
// prefers-reduced-motion = instant badge. price=null.
(function () {
  "use strict";
  function holoVar(name){try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}catch(e){return "";}}
  function validCeremony(r) {
    return !!r && r.ok === true && r.price === null && r.sellable === 0 &&
      r.purchasable === false &&
      r.skip_allowed === true && typeof r.motion_enabled === "boolean" &&
      Array.isArray(r.stars) && r.star_count === r.stars.length &&
      Array.isArray(r.phases) && r.phase_count === r.phases.length &&
      r.badge && r.badge.rings >= 1 && r.badge.rings <= 4 &&
      typeof r.badge.color === "string" &&
      r.total_ms === r.phases.reduce(function (a, p) { return a + p.duration_ms; }, 0) &&
      r.stars.every(function (s) {
        return s && s.x >= 0 && s.x < 1 && s.y >= 0 && s.y < 1 &&
          s.ring >= 0 && s.ring < r.badge.rings && s.r > 0 &&
          s.delay >= 0 && s.delay < 1;
      });
  }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }
  function draw(ctx, w, h, cfg, elapsed) {
    ctx.clearRect(0, 0, w, h);
    var cx = w / 2, cy = h / 2;
    var badgeR = Math.min(w, h) * 0.34;
    var convergeMs = cfg.phases[0].duration_ms;
    var igniteMs = cfg.phases[1].duration_ms;
    var p = convergeMs > 0 ? Math.min(1, elapsed / convergeMs) : 1;
    for (var i = 0; i < cfg.stars.length; i++) {
      var s = cfg.stars[i];
      var local = ease(Math.max(0, Math.min(1, (p - s.delay) / (1 - s.delay || 1))));
      var ringR = badgeR * (0.45 + 0.55 * (cfg.badge.rings === 1 ? 1 : s.ring / (cfg.badge.rings - 1)));
      var tx = cx + Math.cos(s.angle) * ringR;
      var ty = cy + Math.sin(s.angle) * ringR;
      var x = s.x * w + (tx - s.x * w) * local;
      var y = s.y * h + (ty - s.y * h) * local;
      ctx.globalAlpha = 0.35 + 0.65 * local;
      ctx.fillStyle = local > 0.98 ? cfg.badge.color : holoVar("--holo-white");
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    // Badge rings ignite after convergence.
    var ip = igniteMs > 0
      ? Math.max(0, Math.min(1, (elapsed - convergeMs) / igniteMs))
      : (p >= 1 ? 1 : 0);
    ctx.globalAlpha = 1;
    for (var ring = 0; ring < cfg.badge.rings; ring++) {
      var lit = ip * cfg.badge.rings > ring;
      if (!lit) continue;
      var rr = badgeR * (0.45 + 0.55 * (cfg.badge.rings === 1 ? 1 : ring / (cfg.badge.rings - 1)));
      ctx.strokeStyle = cfg.badge.color;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
    }
    // Core star.
    if (ip > 0) {
      ctx.globalAlpha = ip;
      ctx.fillStyle = cfg.badge.color;
      ctx.beginPath(); ctx.arc(cx, cy, badgeR * 0.12, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    return elapsed >= cfg.total_ms;
  }
  function mount(el, cfg) {
    if (!validCeremony(cfg)) throw new Error("bad_ceremony_response");
    var canvas = document.createElement("canvas");
    canvas.className = "cockpit-opening-ceremony-canvas";
    canvas.setAttribute("aria-hidden", "true");
    el.appendChild(canvas);
    var label = document.createElement("div");
    label.className = "cockpit-opening-ceremony-greeting";
    label.textContent = cfg.greeting_zh + " · " + cfg.badge.label_zh;
    el.appendChild(label);
    var skip = document.createElement("button");
    skip.type = "button";
    skip.textContent = "跳过开舱";
    el.appendChild(skip);
    var ctx = canvas.getContext("2d");
    var raf = 0, done = false, start = null;
    function resize() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, el.clientWidth * dpr);
      canvas.height = Math.max(1, el.clientHeight * dpr);
      canvas.style.width = "100%"; canvas.style.height = "100%";
    }
    function finish() {
      if (done) return; done = true;
      cancelAnimationFrame(raf);
      draw(ctx, canvas.width, canvas.height, cfg, cfg.total_ms);
      skip.remove();
      el.setAttribute("data-ceremony", "done");
    }
    function frame(t) {
      if (done) return;
      if (start === null) start = t;
      if (draw(ctx, canvas.width, canvas.height, cfg, t - start)) { finish(); return; }
      raf = requestAnimationFrame(frame);
    }
    skip.addEventListener("click", finish);
    window.addEventListener("resize", resize);
    resize();
    if (cfg.motion_enabled && cfg.total_ms > 0) frame(performance.now()); // static first frame sync
    else finish();
    return { canvas: canvas, finish: finish, isDone: function () { return done; } };
  }
  async function load(el) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_opening_ceremony", args: ["free", false, false, true, reduced] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validCeremony(result)) throw new Error("bad_ceremony_response");
    return mount(el, result);
  }
  var api = { validCeremony: validCeremony, mount: mount, load: load, draw: draw };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitOpeningCeremony = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-opening-ceremony");
      if (el) load(el).catch(function () { /* honest: no fake ceremony on failure */ });
    });
  }
})();
