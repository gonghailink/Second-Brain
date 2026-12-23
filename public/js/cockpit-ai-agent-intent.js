// Cockpit AI-agent intent client: a third-party AI the
// user brings emits only受限 intents on the unified bus,
// always labelled, every emission audited, removable at
// once. It never sees the bus or any credential; the
// user's key stays in the user layer and never transits
// this face. Confirm-class intents require on-screen
// re-confirmation. price=null.
(function (global) {
  "use strict";
  var AGENT_INTENTS = ["select", "confirm", "cancel",
    "navigate", "query"];
  var SCOPES = ["knowledge_read", "works_read",
    "task_read", "starmap_read"];
  var CREDENTIAL_KEYS = ["api_key", "apikey", "token",
    "secret", "password", "credential", "credentials",
    "authorization", "bus_key", "gw_key", "ticket"];
  var RATE_LIMIT = 30;

  function fail(reason) {
    return { ok: false, reason: reason, price: null };
  }

  function decideAiAgentRegister(desc) {
    if (!desc || typeof desc !== "object")
      return fail("agent_descriptor_required");
    var keys = Object.keys(desc), i;
    for (i = 0; i < keys.length; i++)
      if (CREDENTIAL_KEYS.indexOf(keys[i].toLowerCase()) >= 0)
        return fail("credential_field_forbidden");
    if (desc.credential_scope !== undefined &&
        desc.credential_scope !== "none")
      return fail("credential_scope_forbidden");
    if (typeof desc.id !== "string" ||
        !/^[a-z][a-z0-9_-]{2,47}$/.test(desc.id))
      return fail("agent_id_invalid");
    if (typeof desc.identity_label_zh !== "string" ||
        desc.identity_label_zh.trim().length < 2)
      return fail("identity_label_required");
    if (typeof desc.provider_zh !== "string" ||
        desc.provider_zh.trim().length < 2)
      return fail("provider_required");
    if (desc.user_granted !== true)
      return fail("user_grant_required");
    if (!Array.isArray(desc.intents) ||
        desc.intents.length === 0 ||
        !desc.intents.every(function (x) {
          return AGENT_INTENTS.indexOf(x) >= 0;
        }))
      return fail("intent_not_in_ai_agent_channel");
    if (!Array.isArray(desc.scopes) ||
        desc.scopes.length === 0 ||
        !desc.scopes.every(function (x) {
          return SCOPES.indexOf(x) >= 0;
        }))
      return fail("scope_not_grantable");
    return {
      ok: true, channel: "ai_agent", agent_id: desc.id,
      identity_label_zh: desc.identity_label_zh.trim(),
      provider_zh: desc.provider_zh.trim(),
      intents: desc.intents.slice(),
      scopes: desc.scopes.slice(),
      rate_limit_per_min: RATE_LIMIT,
      credential_scope: "none", sees_bus: false,
      removable: true, auditable: true, price: null
    };
  }

  function decideAiAgentIntent(agent, intent, opts) {
    opts = opts || {};
    if (!agent || typeof agent !== "object" ||
        agent.ok !== true || agent.channel !== "ai_agent" ||
        typeof agent.agent_id !== "string" ||
        !Array.isArray(agent.intents))
      return fail("agent_not_registered");
    if (opts.removed === true) return fail("agent_removed");
    if (opts.granted !== true)
      return fail("user_grant_required");
    if (AGENT_INTENTS.indexOf(intent) < 0)
      return fail("intent_not_in_ai_agent_channel");
    if (agent.intents.indexOf(intent) < 0)
      return fail("intent_not_registered_for_agent");
    var emitted = opts.emittedLastMin === undefined
      ? 0 : opts.emittedLastMin;
    if (typeof emitted !== "number" || !isFinite(emitted) ||
        emitted < 0)
      return fail("rate_window_invalid");
    if (emitted >= RATE_LIMIT)
      return fail("agent_rate_limited");
    var target = typeof opts.target === "string"
      ? opts.target.trim().slice(0, 128) : "";
    var label = typeof agent.identity_label_zh === "string"
      ? agent.identity_label_zh : "";
    return {
      ok: true, channel: "ai_agent",
      agent_id: agent.agent_id, identity_label_zh: label,
      intent: intent, target: target,
      requires_confirm: intent === "confirm",
      audit: { event: "ai_agent_intent",
        agent_id: agent.agent_id, intent: intent,
        target: target, identity_label_zh: label },
      sees_bus: false, price: null
    };
  }

  function validAiAgentIntentFace(r) {
    if (!r || r.ok !== true || r.price !== null ||
        r.purchasable !== false) return false;
    if (r.channel !== "ai_agent" ||
        r.credential_scope !== "none" ||
        r.sees_bus !== false) return false;
    if (!Array.isArray(r.scopes) ||
        r.scope_count !== r.scopes.length) return false;
    if (!Array.isArray(r.agent_intents) ||
        r.agent_intents.length !== AGENT_INTENTS.length)
      return false;
    return r.agent_intents.every(function (x) {
      return AGENT_INTENTS.indexOf(x) >= 0;
    }) && r.scopes.every(function (s) {
      return s && SCOPES.indexOf(s.id) >= 0 &&
        typeof s.label_zh === "string" && s.label_zh;
    });
  }

  var api = {
    decideAiAgentRegister: decideAiAgentRegister,
    decideAiAgentIntent: decideAiAgentIntent,
    validAiAgentIntentFace: validAiAgentIntentFace
  };
  if (typeof module !== "undefined" && module.exports)
    module.exports = api;
  global.CockpitAiAgentIntent = api;
})(typeof window !== "undefined" ? window : globalThis);
