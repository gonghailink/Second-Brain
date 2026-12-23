// Glow brain center client: dead-center glowing brain canvas
// over the single-face control room. Two-hemisphere outline,
// breathing halo, neural synapse pulses. No earth. Tamper
// payload rejected whole; reduced-motion static; hidden pause.
(function () {
  "use strict";
  function holoVar(name){try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}catch(e){return "";}}
  function valid(p) {
    return p && p.ok === true && p.price === null &&
      p.center && p.center.kind === "glowing_brain" && p.center.earth === false &&
      p.center.x === 0.5 && p.center.y === 0.5 &&
      Array.isArray(p.neurons) && Array.isArray(p.synapses) &&
      p.neuron_count === p.neurons.length &&
      Array.isArray(p.particles) && p.particle_count === p.particles.length &&
      p.particle_count >= 1000 &&
      p.particle_spec && p.particle_spec.model === "particle_brain" &&
      p.particle_spec.earth === false &&
      p.brain && p.brain.hemispheres === 2 &&
      p.brain.fresnel && p.brain.fresnel.model === "fresnel_rim" &&
      p.brain.fresnel.exponent >= 2 && p.brain.fresnel.exponent <= 3 &&
      p.brain.fresnel.intensity > 0 && p.brain.fresnel.intensity <= 1 &&
      Array.isArray(p.brain.fresnel.curve) && p.brain.fresnel.curve.length === 9 &&
      p.brain.fresnel.curve[0].factor === 0 && p.brain.fresnel.curve[8].factor === 1;
  }
  function brainPath(ctx, cx, cy, w, h, side) {
    // One hemisphere: bumpy cortex outline via bezier lobes.
    var s = side === "left" ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy - h * 0.42);
    ctx.bezierCurveTo(cx + s * w * 0.30, cy - h * 0.52, cx + s * w * 0.52, cy - h * 0.30, cx + s * w * 0.50, cy - h * 0.08);
    ctx.bezierCurveTo(cx + s * w * 0.56, cy + h * 0.10, cx + s * w * 0.44, cy + h * 0.30, cx + s * w * 0.30, cy + h * 0.38);
    ctx.bezierCurveTo(cx + s * w * 0.16, cy + h * 0.48, cx + s * w * 0.04, cy + h * 0.44, cx, cy + h * 0.36);
    ctx.closePath();
  }
  function mount(plan) {
    var host = document.getElementById("cockpit-control-room");
    if (!host || !valid(plan)) return;
    var canvas = document.createElement("canvas");
    canvas.className = "cockpit-glow-brain";
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2";
    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var t0 = performance.now();
    function frame(now) {
      if (document.hidden) { requestAnimationFrame(frame); return; }
      var guard = window.__cockpitFpsGuard;
      var dpr = Math.min(window.devicePixelRatio || 1, guard ? guard.dpr_cap : 2);
      var W = host.clientWidth, H = host.clientHeight;
      if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var t = reduced || !plan.motion ? 0 : (now - t0) / plan.brain.breathing.period_ms * Math.PI * 2;
      var breathe = 1 + Math.sin(t) * plan.brain.breathing.scale_amp;
      var glow = 0.75 + Math.sin(t) * plan.brain.breathing.glow_amp;
      var cx = W / 2, cy = H / 2;
      // Fill the face: brain spans 78% width / 88% height,
      // centered — no empty-black lower third.
      var bw = Math.min(W * 0.78, H * 1.18) * breathe;
      var bh = Math.min(H * 0.88, W * 0.66) * breathe;
      // colorful breathing halo layers
      plan.brain.halo.tints.forEach(function (tint, i) {
        var r = bw * (0.62 + i * 0.16);
        var g = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
        g.addColorStop(0, tint + "55"); g.addColorStop(1, tint + "00");
        ctx.globalAlpha = glow * (0.5 - i * 0.09);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
      // hemisphere outlines + fill
      ["left", "right"].forEach(function (side) {
        brainPath(ctx, cx, cy, bw, bh, side);
        ctx.fillStyle = "rgba(34,211,238,0.10)"; ctx.fill();
        ctx.strokeStyle = "rgba(103,232,249," + (0.55 + glow * 0.35) + ")";
        ctx.lineWidth = 2; ctx.shadowColor = holoVar("--holo-cyan"); ctx.shadowBlur = 18 * glow;
        ctx.stroke(); ctx.shadowBlur = 0;
        // Fresnel rim: clip to hemisphere, radial gradient
        // transparent at face-on center -> bright at grazing
        // silhouette edge, layered tints, additive composite.
        var fr = plan.brain.fresnel;
        ctx.save();
        brainPath(ctx, cx, cy, bw, bh, side);
        ctx.clip();
        ctx.globalCompositeOperation = "lighter";
        fr.tints.slice(0, fr.layers).forEach(function (tint, li) {
          var rr = bw * (0.56 - li * fr.rim_width * 0.35);
          var fg = ctx.createRadialGradient(cx, cy, rr * (1 - fr.rim_width * 2.2), cx, cy, rr);
          fg.addColorStop(0, tint + "00");
          fg.addColorStop(0.72, tint + "22");
          fg.addColorStop(1, tint + "cc");
          ctx.globalAlpha = fr.intensity * glow * (0.85 - li * 0.16);
          ctx.fillStyle = fg;
          ctx.fillRect(cx - bw, cy - bh, bw * 2, bh * 2);
        });
        ctx.restore();
        ctx.globalAlpha = 1;
        // rim edge stroke: brightest line on the silhouette
        brainPath(ctx, cx, cy, bw, bh, side);
        ctx.strokeStyle = "rgba(165,243,252," + Math.min(1, fr.intensity * glow) + ")";
        ctx.lineWidth = 1.4; ctx.shadowColor = holoVar("--holo-cyan-soft");
        ctx.shadowBlur = 26 * glow * fr.intensity;
        ctx.stroke(); ctx.shadowBlur = 0;
      });
      // 7000-particle brain: additive glowing points, slow yaw
      // sway gives depth; z drives size/alpha. fillRect for perf,
      // no per-particle shadow (halo+fresnel carry the glow).
      var yaw = plan.motion && !reduced ? Math.sin(t * 0.35) * 0.38 : 0.18;
      var cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      ctx.globalCompositeOperation = "lighter";
      var budget = guard ? guard.particle_budget : plan.particles.length;
      var stride = Math.max(1, Math.ceil(plan.particles.length / budget));
      for (var pi = 0; pi < plan.particles.length; pi += stride) {
        var pt = plan.particles[pi];
        var px0 = (pt.x - 0.5) * bw * 1.9;
        var pz0 = pt.z * bw * 0.55;
        var rx = px0 * cosY + pz0 * sinY;
        var rz = -px0 * sinY + pz0 * cosY;
        var depth = 0.55 + (rz / (bw * 0.9) + 0.5) * 0.65;
        var tw2 = plan.motion && !reduced ? 0.75 + 0.25 * Math.sin(t * 2.4 + pt.phase) : 1;
        ctx.globalAlpha = Math.min(1, depth * tw2) * glow;
        ctx.fillStyle = pt.tint;
        var sz = pt.r * depth * 1.5;
        ctx.fillRect(cx + rx - sz / 2, cy + (pt.y - 0.5) * bh * 1.9 - sz / 2, sz, sz);
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      // synapse links with travelling light pulses
      var pos = plan.neurons.map(function (n) {
        return { x: cx + (n.x - 0.5) * bw * 1.9, y: cy + (n.y - 0.5) * bh * 1.9 };
      });
      plan.synapses.forEach(function (s) {
        var a = pos[s.from], b = pos[s.to];
        ctx.strokeStyle = "rgba(103,232,249," + (0.12 + s.strength * 0.25) + ")";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        if (plan.motion && !reduced) {
          var p = ((now / 1000) * s.pulse_speed + s.from * 0.37) % 1;
          ctx.fillStyle = "rgba(251,191,36,0.9)";
          ctx.beginPath(); ctx.arc(a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      });
      // neurons twinkle
      plan.neurons.forEach(function (n, i) {
        var tw = plan.motion && !reduced ? 0.7 + 0.3 * Math.sin(t * 2 + n.phase) : 1;
        ctx.fillStyle = n.tint; ctx.globalAlpha = tw;
        ctx.shadowColor = n.tint; ctx.shadowBlur = 8 * glow;
        ctx.beginPath(); ctx.arc(pos[i].x, pos[i].y, n.r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      if (plan.motion && !reduced) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function boot() {
    var call = window.cockpitCall || window.__cockpitCall;
    if (typeof call !== "function") return;
    call("cockpit_glow_brain", ["luxury", true, false]).then(mount).catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("glow_brain", false, e && e.message); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
