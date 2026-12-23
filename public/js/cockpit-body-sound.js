// Body sound layer 5 client: synthesized cues inside
// #cockpit-control-room （声音设计入本体）. Default OFF;
// settings come from sound_design_face (own row), tones
// play through existing CockpitSounds organ. Tampered
// payloads rejected whole; silent when off. price=null.
(function () {
  "use strict";
  function validCfg(r) {
    return !!r && r.ok === true && r.price === null &&
      r.purchasable === false && r.layer === 5 &&
      r.target_id === "cockpit-control-room" &&
      r.default_off === true && r.organ === "CockpitSounds" &&
      r.asset_source === "synthesized" &&
      Array.isArray(r.external_assets) && r.external_assets.length === 0 &&
      r.cue_count > 0 && Array.isArray(r.events) &&
      r.events.length > 0 &&
      r.settings && typeof r.settings.enabled === "boolean" &&
      Number.isInteger(r.settings.volume) &&
      r.settings.volume >= 0 && r.settings.volume <= 100;
  }
  async function call(method, args) {
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: method, args: args || [] }),
    });
    return res.json().then(function (j) { return j && j.ok === true && "result" in j ? j.result : j; });
  }
  function wire(doc, cfg) {
    var wrap = doc.getElementById(cfg.target_id);
    var organ = window.CockpitSounds;
    if (!wrap || !organ) return null;
    organ.setEnabled(cfg.settings.enabled === true);
    if (organ.setVolume) organ.setVolume(cfg.settings.volume);
    if (organ.setCategory && cfg.settings.categories) {
      Object.keys(cfg.settings.categories).forEach(function (k) {
        organ.setCategory(k, cfg.settings.categories[k] === true);
      });
    }
    var cueOf = {};
    cfg.events.forEach(function (e) { cueOf[e.event] = e; });
    function playEvent(name) {
      var e = cueOf[name];
      if (!e || e.allowed !== true) return false;
      return organ.play(e.cue) === true;
    }
    wrap.addEventListener("click", function (ev) {
      if (ev.target && ev.target.closest &&
          ev.target.closest("button")) playEvent("button_click");
    });
    ["switch_on", "tier_upgrade", "opening_ceremony",
     "task_complete", "notification", "message", "alert",
     "success", "error"].forEach(function (name) {
      doc.addEventListener("cockpit-sound:" + name, function () {
        playEvent(name);
      });
    });
    wrap.setAttribute("data-body-sound",
      cfg.settings.enabled ? "on" : "off");
    return { playEvent: playEvent };
  }
  async function boot() {
    try {
      var cfg = await call("cockpit_body_sound", []);
      if (!validCfg(cfg)) return;
      wire(document, cfg);
    } catch (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("body_sound", false, e && e.message); }
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", boot);
    else boot();
  }
  if (typeof window !== "undefined")
    window.CockpitBodySound = { validCfg: validCfg, wire: wire };
})();
