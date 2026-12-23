// Stage color client: mothership glow speaks its state —
// standby cyan / listening white-cyan / thinking amber /
// speaking gold / alert red. Backend config only
// (cockpit_stage_color); tampered payloads rejected whole.
// Switch via window event cockpit:stage {detail:{stage}}.
// Reduced motion: color still switches, pulse stops.
// price=null, not deployed.
(function () {
  "use strict";
  function holoVar(name){try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}catch(e){return "";}}
  function expected() { return { standby: holoVar("--holo-cyan"), listening: holoVar("--holo-cyan-pale"), thinking: holoVar("--holo-amber"), speaking: holoVar("--holo-gold"), alert: holoVar("--holo-alert") }; }
  function validStageColor(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer_name !== "stage_color" || r.target_id !== "cockpit-control-room") return false;
    if (r.event_name !== "cockpit:stage") return false;
    if (!Array.isArray(r.stages) || r.stage_count !== 5 || r.stages.length !== 5) return false;
    for (var i = 0; i < r.stages.length; i++) {
      var s = r.stages[i];
      if (!s || expected()[s.id] !== s.color) return false;
      if (!(s.pulse_ms > 0) || !(s.intensity > 0 && s.intensity <= 1)) return false;
    }
    if (!r.current || expected()[r.current.id] !== r.current.color) return false;
    if (!r.css_vars || r.css_vars["--stage-color"] !== r.current.color) return false;
    if (!(r.transition_ms > 0 && r.transition_ms <= 2000)) return false;
    return Array.isArray(r.external_assets) && r.external_assets.length === 0;
  }
  function apply(doc, cfg, stageId) {
    var room = doc.getElementById(cfg.target_id);
    if (!room) return null;
    var stage = null;
    cfg.stages.forEach(function (s) { if (s.id === stageId) stage = s; });
    if (!stage) return null; // unknown stage: keep current, never guess
    room.style.setProperty("--stage-color", stage.color);
    room.style.setProperty("--stage-soft", stage.soft);
    room.style.setProperty("--stage-pulse-ms", (cfg.motion_enabled ? stage.pulse_ms : 0) + "ms");
    room.style.setProperty("--stage-intensity", String(stage.intensity));
    room.style.setProperty("--stage-glow", "0 0 " + Math.round(24 * stage.intensity) + "px " + stage.color);
    room.style.transition = "box-shadow " + cfg.transition_ms + "ms ease";
    room.setAttribute("data-cockpit-stage", stage.id);
    return stage.id;
  }
  function mount(doc, cfg) {
    if (!validStageColor(cfg)) return null;
    var applied = apply(doc, cfg, cfg.current.id);
    if (!applied) return null;
    doc.addEventListener(cfg.event_name, function (ev) {
      var stage = ev && ev.detail && ev.detail.stage;
      if (typeof stage === "string") apply(doc, cfg, stage);
    });
    return applied;
  }
  function load() {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_stage_color",
        args: ["standby", true, !!reduced] }),
    }).then(function (r) { return r.json(); })
      .then(function (cfg) { cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg; mount(document, cfg); })
      .catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("stage_color", false, e && e.message); });
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { validStageColor: validStageColor, apply: apply, mount: mount };
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", load);
  } else { load(); }
})();
