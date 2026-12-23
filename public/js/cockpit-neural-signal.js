// Neural signal chain client: signal wavefronts travel along
// synapse links hop-by-hop, lighting neurons on arrival.
// Periodic chains + burst on knowledge-star-open. Tamper
// payload rejected whole; reduced-motion static; hidden pause.
(function () {
  "use strict";
  function holoVar(name){try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}catch(e){return "";}}
  function valid(p) {
    return p && p.ok === true && p.price === null &&
      p.kind === "neural_signal_chain" &&
      Array.isArray(p.neurons) && Array.isArray(p.chains) &&
      p.chain_count === p.chains.length && p.chain_count > 0 &&
      p.hop_ms > 0 && p.decay > 0 && p.decay < 1 &&
      p.trigger === "knowledge-star-open" &&
      p.chains.every(function (c) {
        return Array.isArray(c.hops) && c.hops.length > 1 &&
          c.hops[0].hop === 0 && c.hops[0].intensity === 1 &&
          c.hops.every(function (h) { return h.node >= 0 && h.node < p.neuron_count; });
      });
  }
  function mount(plan) {
    var host = document.getElementById("cockpit-control-room");
    if (!host || !valid(plan)) return;
    var canvas = document.createElement("canvas");
    canvas.className = "cockpit-neural-signal";
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3";
    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var t0 = performance.now();
    var burstAt = -1e9;
    document.addEventListener("knowledge-star-open", function () { burstAt = performance.now(); });
    function frame(now) {
      if (document.hidden) { requestAnimationFrame(frame); return; }
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var W = host.clientWidth, H = host.clientHeight;
      if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var cx = W / 2, cy = H / 2;
      var bw = Math.min(W, H) * 0.52 * 1.6, bh = Math.min(W, H) * 0.46 * 1.6;
      var pos = plan.neurons.map(function (n) {
        return { x: cx + (n.x - 0.5) * bw * 1.9, y: cy + (n.y - 0.5) * bh * 1.9 };
      });
      var elapsed = reduced || !plan.motion ? 0 : (now - t0) % plan.period_ms;
      var burst = now - burstAt;
      plan.chains.forEach(function (chain) {
        var local = elapsed - chain.start_offset_ms;
        if (burst < chain.duration_ms) local = Math.max(local, burst - chain.id * 120);
        if (local < 0 || local > chain.duration_ms) return;
        var lit = {};
        chain.hops.forEach(function (h) {
          var age = local - h.at_ms;
          if (age < 0 || age > plan.lit_window_ms) return;
          lit[h.node] = h.intensity * (1 - age / plan.lit_window_ms);
        });
        // edges brighten while the signal crosses them
        chain.edges.forEach(function (e) {
          var hopTo = null;
          chain.hops.forEach(function (h) { if (h.node === e[1]) hopTo = h; });
          if (!hopTo) return;
          var cross = (local - (hopTo.at_ms - plan.hop_ms)) / plan.hop_ms;
          if (cross < 0 || cross > 1.6) return;
          var a = pos[e[0]], b = pos[e[1]];
          ctx.strokeStyle = chain.tint;
          ctx.globalAlpha = 0.75 * hopTo.intensity * (cross > 1 ? 1.6 - cross : 1);
          ctx.lineWidth = 2;
          ctx.shadowColor = chain.tint; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.moveTo(a.x, a.y);
          ctx.lineTo(a.x + (b.x - a.x) * Math.min(cross, 1), a.y + (b.y - a.y) * Math.min(cross, 1));
          ctx.stroke();
          if (cross <= 1) { // signal head
            ctx.fillStyle = holoVar("--holo-white");
            ctx.beginPath();
            ctx.arc(a.x + (b.x - a.x) * cross, a.y + (b.y - a.y) * cross, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        // neurons flash on signal arrival
        Object.keys(lit).forEach(function (id) {
          var p = pos[id], k = lit[id];
          ctx.globalAlpha = Math.min(1, k + 0.25);
          ctx.fillStyle = chain.tint;
          ctx.shadowColor = chain.tint; ctx.shadowBlur = 22 * k;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3 + 6 * k, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = chain.tint; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(p.x, p.y, 8 + 14 * (1 - k), 0, Math.PI * 2); ctx.stroke();
        });
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      });
      if (plan.motion && !reduced) requestAnimationFrame(frame);
    }
    frame(performance.now()); // static first frame sync; rAF continues in frame
  }
  function boot() {
    var call = window.cockpitCall || window.__cockpitCall;
    if (typeof call !== "function") return;
    call("cockpit_neural_signal", ["luxury", true, false]).then(mount).catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("neural_signal", false, e && e.message); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
