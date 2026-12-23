// Bloom glow client: true post-process over the glowing
// brain canvas — downsample pyramid + blur per pass,
// additive composite. Waits for .cockpit-glow-brain canvas,
// tamper payload rejected whole, reduced-motion static,
// hidden pause, pointer-events none.
(function () {
  "use strict";
  function valid(p) {
    return p && p.ok === true && p.price === null &&
      p.model === "bloom_glow" && p.earth === false &&
      p.source === "cockpit-glow-brain" &&
      p.bright_pass && p.bright_pass.threshold > 0 && p.bright_pass.threshold < 1 &&
      Array.isArray(p.bright_pass.curve) && p.bright_pass.curve.length === 9 &&
      p.bright_pass.curve[0].factor === 0 && p.bright_pass.curve[8].factor === 1 &&
      Array.isArray(p.passes) && p.pass_count === p.passes.length &&
      p.pass_count >= 3 && p.pass_count <= 5 &&
      p.passes.every(function (s, i) {
        return s.level === i && s.scale > 0 && s.scale <= 0.5 &&
          s.radius_px >= 6 && s.weight > 0 && s.weight <= 1;
      }) &&
      p.composite && p.composite.mode === "lighter" &&
      p.composite.strength > 0 && p.composite.strength <= 0.6 &&
      p.composite.max_alpha <= 0.65 &&
      p.composite.mobile && p.composite.mobile.no_washout === true &&
      p.composite.mobile.max_width_px >= 390 &&
      p.composite.mobile.strength_cap <= 0.35 &&
      p.composite.mobile.max_alpha_cap <= 0.4;
  }
  function mount(plan) {
    var host = document.getElementById("cockpit-control-room");
    if (!host || !valid(plan)) return;
    var canvas = document.createElement("canvas");
    canvas.className = "cockpit-bloom-glow";
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;mix-blend-mode:screen";
    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // one offscreen per mip level
    var mips = plan.passes.map(function () { return document.createElement("canvas"); });
    var t0 = performance.now();
    function frame(now) {
      var src = host.querySelector(".cockpit-glow-brain");
      if (document.hidden || !src || !src.width) { requestAnimationFrame(frame); return; }
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var W = host.clientWidth, H = host.clientHeight;
      if (!W || !H) { requestAnimationFrame(frame); return; }
      if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var t = reduced || !plan.motion ? 0 :
        (now - t0) / plan.composite.breathing.period_ms * Math.PI * 2;
      var mob = W <= plan.composite.mobile.max_width_px;
      var strength = Math.min(mob ? plan.composite.mobile.strength_cap : 1,
        plan.composite.strength *
        (1 + Math.sin(t) * plan.composite.breathing.strength_amp));
      ctx.globalCompositeOperation = "lighter";
      ctx.imageSmoothingEnabled = true;
      plan.passes.forEach(function (pass, i) {
        var mip = mips[i];
        var mw = Math.max(2, Math.round(W * pass.scale));
        var mh = Math.max(2, Math.round(H * pass.scale));
        if (mip.width !== mw) { mip.width = mw; mip.height = mh; }
        var mctx = mip.getContext("2d");
        mctx.clearRect(0, 0, mw, mh);
        // bright-pass approx: contrast lift pushes dim pixels
        // under threshold, saturates bright brain glow
        try { mctx.filter = "brightness(1.15) contrast(1.6) saturate(1.3)"; } catch (e) {}
        mctx.drawImage(src, 0, 0, mw, mh);
        try { mctx.filter = "none"; } catch (e) {}
        // upscale with blur = wide soft halo; smoothing alone
        // still blooms where ctx.filter is unsupported
        ctx.globalAlpha = Math.min(mob ? plan.composite.mobile.max_alpha_cap : plan.composite.max_alpha, strength * pass.weight);
        try { ctx.filter = "blur(" + Math.round(pass.radius_px / 2) + "px)"; } catch (e) {}
        ctx.drawImage(mip, 0, 0, W, H);
        try { ctx.filter = "none"; } catch (e) {}
      });
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      if (plan.motion && !reduced) requestAnimationFrame(frame);
    }
    frame(performance.now()); // static first frame sync; rAF continues in frame
  }
  function boot() {
    var call = window.cockpitCall || window.__cockpitCall;
    if (typeof call !== "function") return;
    call("cockpit_bloom_glow", ["luxury", true, false]).then(mount).catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("bloom_glow", false, e && e.message); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
