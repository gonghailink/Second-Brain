// Body evolution layer 8 client: gesture / voice / eye /
// AI-agent intent channels inside the single-face main
// interface Control panel. Adapters register on the
// existing NexusEvolutionControl intent bus ONLY after
// the user grants each channel in-face; nothing captures
// camera/mic/agent before that, no vendor cloud, AI-agent
// sees no bus/credentials. Intents act on the single
// face (navigate opens a button panel etc.). Tampered
// payloads rejected whole. price=null, not deployed.
(function () {
  "use strict";
  var CHANNELS = ["gesture", "voice", "eye", "ai_agent"];
  function validCfg(r) {
    if (!r || r.ok !== true || r.price !== null ||
        r.purchasable !== false || r.layer !== 8 ||
        r.target_id !== "cockpit-control-room" ||
        r.layout_mode !== "single_face" || r.side_columns !== 0 ||
        r.intent_bus_organ !== "NexusEvolutionControl" ||
        !r.panel || r.panel.section_id !== "cockpit-evolution-interface" ||
        r.panel.default_open !== false ||
        r.panel.button_min_touch_px < 44 ||
        !Array.isArray(r.adapters) || r.adapter_count !== 4 ||
        r.adapters.length !== 4 ||
        !Array.isArray(r.external_assets) || r.external_assets.length)
      return false;
    var ids = r.adapters.map(function (a) { return a && a.channel; });
    if (!CHANNELS.every(function (id) { return ids.indexOf(id) >= 0; }))
      return false;
    return r.adapters.every(function (a) {
      return a.enabled === false && a.grant_required === true &&
        a.auto_capture === false && a.vendor_cloud === false &&
        a.credential_scope === "none" && a.sees_bus === false &&
        typeof a.organ === "string" && a.organ.length > 0 &&
        Array.isArray(a.intents) && a.intents.length > 0;
    });
  }
  function wire(doc, cfg) {
    var wrap = doc.getElementById(cfg.target_id);
    var panel = doc.getElementById(cfg.panel.section_id);
    var busApi = window.NexusEvolutionControl;
    if (!wrap || !panel || !busApi || !busApi.createIntentBus)
      return null;
    var bus = busApi.createIntentBus();
    wrap.setAttribute("data-body-evolution", "on");
    var status = doc.createElement("p");
    status.className = "cockpit-body-evolution-status";
    status.setAttribute("aria-live", "polite");
    panel.appendChild(status);
    // Intents act on the single face only.
    ["select", "drag", "zoom", "confirm", "cancel", "navigate", "query"]
      .forEach(function (intent) {
        bus.onIntent(intent, function (env) {
          status.textContent = intent + " · " + (env.channel || "");
          wrap.dispatchEvent(new CustomEvent("cockpit-intent", {
            detail: { intent: intent, channel: env.channel || null },
          }));
          if (intent === "navigate" && env.payload && env.payload.target) {
            var btn = doc.getElementById(env.payload.target);
            if (btn) btn.click();
          }
          if (intent === "cancel") {
            var open = wrap.querySelector(
              ".cockpit-panel-buttons button[aria-expanded='true']");
            if (open) open.click();
          }
        });
      });
    // One grant button per reserved channel; granting is
    // the only path that registers an adapter / starts an
    // organ. No grant = no capture, honestly labelled.
    cfg.adapters.forEach(function (a) {
      var btn = doc.createElement("button");
      btn.type = "button";
      btn.textContent = a.channel + " · grant";
      btn.style.cssText = "min-width:44px;min-height:44px";
      btn.setAttribute("data-evolution-grant", a.channel);
      btn.addEventListener("click", function () {
        var reg = bus.registerAdapter({
          id: "body-" + a.channel, channel: a.channel,
          intents: a.intents, user_granted: true,
        });
        if (!reg.ok) { status.textContent = reg.reason; return; }
        btn.disabled = true;
        btn.textContent = a.channel + " · on";
        var organ = window[a.organ];
        var start = organ && (organ.startLocalGesture ||
          organ.startLocalVoice || organ.startLocalEye);
        if (start) start({ onIntent: function (env) {
          bus.emit("body-" + a.channel, env.intent, env.payload || null);
        } });
        status.textContent = a.channel + " granted";
      });
      panel.appendChild(btn);
    });
    return { bus: bus };
  }
  var api = { validCfg: validCfg, wire: wire };
  if (typeof module !== "undefined" && module.exports)
    module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitBodyEvolution = api;
    document.addEventListener("DOMContentLoaded", function () {
      if (typeof fetch !== "function") return;
      fetch("/cockpit/api/call", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch",
          method: "cockpit_body_evolution", args: [] }),
      }).then(function (r) { return r.json(); })
        .then(function (cfg) { cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg; if (validCfg(cfg)) wire(document, cfg); })
        .catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("body_evolution", false, e && e.message); });
    });
  }
})();
