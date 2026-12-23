// Cockpit empty-state nebula client: deep-space nebula +
// one guide line + one next-action button for empty faces.
// Renders backend config only (cockpit_empty_nebula);
// tampered payloads rejected whole. Honours
// prefers-reduced-motion, pauses when hidden, DPR <= 2.
// price=null prototype, not deployed.
(function () {
  "use strict";
  function holoVar(name){try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}catch(e){return "";}}
  function validEmptyNebula(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      return false;
    if (typeof r.motion_enabled !== "boolean") return false;
    if (r.show_empty === false)
      return r.reason === "not_empty" && r.star_count === 0;
    return r.show_empty === true &&
      Array.isArray(r.blobs) && r.blobs.length >= 3 &&
      Array.isArray(r.stars) && r.star_count === r.stars.length &&
      typeof r.guide_zh === "string" && r.guide_zh.length > 0 &&
      typeof r.action_key === "string" && r.action_key.length > 0 &&
      typeof r.action_zh === "string" && r.action_zh.length > 0 &&
      r.blobs.every(function (b) {
        return b && b.x >= 0 && b.x <= 1 && b.y >= 0 && b.y <= 1 &&
          b.radius > 0 && typeof b.color === "string";
      }) &&
      r.stars.every(function (s) {
        return s && s.x >= 0 && s.x < 1 && s.y >= 0 && s.y < 1 && s.r > 0;
      });
  }
  function draw(ctx, w, h, cfg, t) {
    ctx.clearRect(0, 0, w, h);
    var base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, holoVar("--holo-navy")); base.addColorStop(1, holoVar("--holo-deep"));
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    for (var i = 0; i < cfg.blobs.length; i++) {
      var b = cfg.blobs[i];
      var dx = cfg.motion_enabled ? Math.sin(t * 0.001 * b.drift * 60 + b.phase) * 0.02 : 0;
      var cx = (b.x + dx) * w, cy = b.y * h;
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, b.radius * Math.max(w, h));
      g.addColorStop(0, b.color); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    for (var j = 0; j < cfg.stars.length; j++) {
      var s = cfg.stars[j];
      var tw = cfg.motion_enabled ? 0.75 + 0.25 * Math.sin(t * 0.001 * s.twinkle + s.phase) : 1;
      ctx.globalAlpha = Math.min(1, s.alpha * tw);
      ctx.fillStyle = holoVar("--holo-slate-pale");
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function mount(el, cfg) {
    if (!validEmptyNebula(cfg)) throw new Error("bad_empty_nebula_response");
    if (!cfg.show_empty) return { shown: false };
    var canvas = document.createElement("canvas");
    canvas.className = "cockpit-empty-nebula-canvas";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    el.style.position = el.style.position || "relative";
    el.appendChild(canvas);
    var overlay = document.createElement("div");
    overlay.className = "cockpit-empty-nebula-guide";
    overlay.style.cssText = "position:relative;z-index:1;display:flex;flex-direction:column;" +
      "align-items:center;justify-content:center;gap:12px;min-height:inherit;padding:24px;" +
      "color:var(--holo-slate-pale);text-align:center";
    var guide = document.createElement("p");
    guide.textContent = cfg.guide_zh;
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = cfg.action_zh;
    button.setAttribute("data-empty-nebula-action", cfg.action_key);
    overlay.appendChild(guide); overlay.appendChild(button);
    el.appendChild(overlay);
    var ctx = canvas.getContext("2d");
    var raf = 0, running = true;
    function resize() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, el.clientWidth * dpr);
      canvas.height = Math.max(1, el.clientHeight * dpr);
      if (!cfg.motion_enabled) draw(ctx, canvas.width, canvas.height, cfg, 0);
    }
    function frame(t) {
      if (!running) return;
      draw(ctx, canvas.width, canvas.height, cfg, t);
      raf = requestAnimationFrame(frame);
    }
    document.addEventListener("visibilitychange", function () {
      running = !document.hidden;
      if (running && cfg.motion_enabled) raf = requestAnimationFrame(frame);
      else cancelAnimationFrame(raf);
    });
    resize();
    if (cfg.motion_enabled) frame(performance.now()); // static first frame sync
    return { shown: true, canvas: canvas, button: button };
  }
  async function load(el, face, count) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_empty_nebula",
        args: [face || "skill_center", count || 0, true, reduced] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validEmptyNebula(result)) throw new Error("bad_empty_nebula_response");
    return mount(el, result);
  }
  var api = { validEmptyNebula: validEmptyNebula, mount: mount, load: load, draw: draw };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitEmptyNebula = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-empty-nebula");
      if (el) load(el, el.getAttribute("data-face") || "skill_center", 0)
        .catch(function () { /* honest: no fake nebula on failure */ });
    });
  }
})();
