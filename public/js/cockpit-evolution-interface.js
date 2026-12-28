// Cockpit evolution-interface client: pluggable control
// layer. Touch drives the hologram today; gesture / voice /
// eye / AI-agent adapters register here later and emit the
// same intent vocabulary — the cockpit body never changes.
// Reserved channels render greyed with their permission note;
// nothing captures camera/mic/eye until an adapter registers
// AND the user grants it. Tampered payloads rejected whole.
// price=null prototype, not deployed.
(function () {
  "use strict";
  var INTENTS = ["select", "drag", "zoom", "confirm", "cancel", "navigate", "query"];
  var CHANNELS = ["touch", "gesture", "voice", "eye", "ai_agent"];

  function validEvolutionInterface(r) {
    if (!r || r.ok !== true || r.price !== null || r.sellable !== 0 || r.purchasable !== false)
      return false;
    if (!Array.isArray(r.channels) || r.channel_count !== r.channels.length)
      return false;
    if (!Array.isArray(r.intent_bus) || r.intent_bus.length !== INTENTS.length ||
        !INTENTS.every(function (i) { return r.intent_bus.indexOf(i) >= 0; }))
      return false;
    var ids = r.channels.map(function (c) { return c && c.id; });
    if (!CHANNELS.every(function (id) { return ids.indexOf(id) >= 0; }))
      return false;
    return r.channels.every(function (c) {
      if (!c || typeof c.label_zh !== "string" || !c.label_zh) return false;
      if (c.status !== "active" && c.status !== "reserved") return false;
      if (!Array.isArray(c.intents) || !c.intents.length ||
          !c.intents.every(function (i) { return INTENTS.indexOf(i) >= 0; }))
        return false;
      // reserved channels must never arrive pre-enabled
      if (c.status === "reserved" && c.enabled !== false) return false;
      return typeof c.requires_zh === "string" && c.requires_zh.length > 0 &&
        typeof c.privacy_zh === "string" && c.privacy_zh.length > 0;
    });
  }

  // Intent bus: adapters emit intents, cockpit handlers consume.
  function createIntentBus() {
    var handlers = {};
    var adapters = {};
    return {
      registerAdapter: function (desc) {
        if (!desc || CHANNELS.indexOf(desc.channel) < 0)
          return { ok: false, reason: "unknown_channel" };
        if (!Array.isArray(desc.intents) || !desc.intents.length ||
            !desc.intents.every(function (i) { return INTENTS.indexOf(i) >= 0; }))
          return { ok: false, reason: "unknown_intent" };
        if (desc.channel !== "touch" && desc.user_granted !== true)
          return { ok: false, reason: "user_grant_required" };
        adapters[desc.id] = desc;
        return { ok: true, adapter_id: desc.id };
      },
      unregisterAdapter: function (id) {
        var had = Object.prototype.hasOwnProperty.call(adapters, id);
        delete adapters[id];
        return { ok: had };
      },
      onIntent: function (intent, fn) {
        if (INTENTS.indexOf(intent) < 0 || typeof fn !== "function")
          return { ok: false, reason: "unknown_intent" };
        (handlers[intent] = handlers[intent] || []).push(fn);
        return { ok: true };
      },
      emit: function (adapterId, intent, payload) {
        var a = adapters[adapterId];
        if (!a) return { ok: false, reason: "adapter_not_registered" };
        if (a.intents.indexOf(intent) < 0)
          return { ok: false, reason: "intent_not_in_adapter" };
        var list = handlers[intent] || [];
        list.forEach(function (fn) {
          fn({ channel: a.channel, intent: intent, payload: payload || null });
        });
        return { ok: true, delivered: list.length };
      },
    };
  }

  function mount(el, cfg) {
    if (!validEvolutionInterface(cfg))
      throw new Error("bad_evolution_interface_response");
    el.innerHTML = "";
    var title = document.createElement("h3");
    title.textContent = "全息控制 · 演进接口";
    title.style.cssText = "color:var(--holo-slate-pale);margin:12px 16px 4px;font-weight:600";
    el.appendChild(title);
    var note = document.createElement("p");
    note.textContent = cfg.contract_zh;
    note.style.cssText = "color:var(--holo-slate);margin:0 16px 10px;font-size:13px";
    el.appendChild(note);
    var row = document.createElement("div");
    row.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;padding:0 16px 14px";
    cfg.channels.forEach(function (c) {
      var chip = document.createElement("span");
      chip.textContent = c.label_zh + (c.enabled ? " · 在用" : " · 预留");
      chip.title = c.requires_zh + "；" + c.privacy_zh;
      chip.style.cssText = "padding:6px 12px;border-radius:999px;font-size:13px;" +
        (c.enabled
          ? "color:var(--holo-cyan);border:1px solid rgba(34,211,238,.6);background:rgba(34,211,238,.08)"
          : "color:var(--holo-slate-dim);border:1px dashed rgba(100,116,139,.5)");
      row.appendChild(chip);
    });
    el.appendChild(row);
    return { shown: true, channels: cfg.channel_count };
  }

  var api = {
    validEvolutionInterface: validEvolutionInterface,
    createIntentBus: createIntentBus,
    mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.NexusEvolutionControl = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-evolution-interface");
      if (!el || typeof fetch !== "function") return;
      fetch("/cockpit/api/call", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch",
          method: "cockpit_evolution_interface", args: [] }),
      }).then(function (r) { return r.json(); })
        .then(function (cfg) { cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg; if (validEvolutionInterface(cfg)) mount(el, cfg); })
        .catch(function () { /* face stays empty, never fake */ });
    });
  }
})();
