// Facade FPS guard client: samples real rAF frame times,
// EMA-smooths fps, applies degradation tiers (particle
// budget / DPR cap / bloom passes) so the 7000-particle
// brain never janks the facade. Hysteresis + cooldown from
// the core plan stop tier flapping. Hidden tab pauses
// sampling; reduced motion parks at the survival tier.
(function () {
  "use strict";
  function valid(p) {
    return p && p.ok === true && p.price === null &&
      p.model === "fps_guard" && p.earth === false &&
      Array.isArray(p.tiers) && p.tier_count === p.tiers.length &&
      p.tier_count >= 3 &&
      p.tiers[0].particle_budget >= 7000 &&
      p.tiers[p.tier_count - 1].particle_budget >= 400 &&
      p.guard && p.guard.degrade_below_fps < p.guard.recover_above_fps &&
      p.guard.target_fps >= 30;
  }
  function apply(plan, tier) {
    var t = plan.tiers[tier];
    window.__cockpitFpsGuard = {
      tier: tier, name: t.name,
      particle_budget: t.particle_budget,
      dpr_cap: t.dpr_cap, bloom_passes: t.bloom_passes,
      frame_skip: t.frame_skip,
    };
    try {
      window.dispatchEvent(new CustomEvent("cockpit:fps-tier", {
        detail: window.__cockpitFpsGuard,
      }));
    } catch (e) { /* older engines: state object still set */ }
  }
  function mount(plan) {
    if (!valid(plan)) return;
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var tier = reduced || !plan.motion ? plan.tier_count - 1 : plan.start_tier;
    apply(plan, tier);
    if (reduced || !plan.motion) return;
    var g = plan.guard;
    var emaFps = g.target_fps, last = performance.now();
    var lastChange = last, windowStart = last;
    function frame(now) {
      requestAnimationFrame(frame);
      if (document.hidden) { last = now; return; }
      var dt = now - last; last = now;
      if (dt <= 0 || dt > 250) return; // tab switch / hitch: not a sample
      var fps = 1000 / dt;
      emaFps += (fps - emaFps) * g.ema_alpha;
      if (now - windowStart < g.sample_window_ms) return;
      windowStart = now;
      var since = now - lastChange;
      var next = tier, severe = emaFps < g.severe_below_fps;
      if (severe && since >= g.degrade_cooldown_ms / 2)
        next = Math.min(plan.tier_count - 1, tier + 2);
      else if (emaFps < g.degrade_below_fps && since >= g.degrade_cooldown_ms)
        next = Math.min(plan.tier_count - 1, tier + 1);
      else if (emaFps > g.recover_above_fps && since >= g.recover_cooldown_ms)
        next = Math.max(plan.cap_tier, tier - 1);
      if (next !== tier) { tier = next; lastChange = now; apply(plan, tier); }
    }
    requestAnimationFrame(frame);
  }
  function boot() {
    var call = window.cockpitCall || window.__cockpitCall;
    if (typeof call !== "function") return;
    call("cockpit_fps_guard", ["luxury", true, false]).then(mount).catch(function () {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
