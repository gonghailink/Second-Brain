// Cockpit voice-intent client: on-device recognition only,
// local rule parsing, unified intent bus emission. Audio and
// transcript never upload — a recognizer without provable
// local processing (processLocally) is refused by name,
// never fallen back to a vendor cloud. Confirm-class
// intents require on-screen re-confirmation. price=null.
(function (global) {
  "use strict";
  var TARGETS = [
    ["member_center", "会员中心", ["会员", "套餐", "升级"]],
    ["data_center", "数据中心", ["数据", "数据源"]],
    ["creation_center", "创作中心", ["创作", "写文档", "做图"]],
    ["task_center", "任务中心", ["任务", "待办"]],
    ["skill_center", "技能中心", ["技能"]],
    ["knowledge_starmap", "知识库星图", ["知识库", "星图", "大脑"]],
    ["right_market", "市场商店", ["市场", "商店", "店铺"]],
    ["settings", "设置", ["设置", "声音", "皮肤"]]
  ];
  var RULES = [
    ["cancel", ["取消", "算了", "不要了", "关闭", "返回"]],
    ["confirm", ["确认", "确定", "好的", "就这样", "开通"]],
    ["navigate", ["打开", "去", "进入", "看看", "显示"]],
    ["select", ["选", "点开", "选中"]],
    ["query", ["查", "多少", "什么", "怎么样", "为什么"]]
  ];

  function parseVoiceIntent(transcript, opts) {
    opts = opts || {};
    function fail(reason) { return { ok: false, reason: reason, price: null }; }
    if (opts.granted !== true) return fail("microphone_grant_required");
    if (opts.localOnly !== true) return fail("upload_recognition_forbidden");
    if (typeof transcript !== "string") return fail("transcript_required");
    var text = transcript.trim().replace(/[，。！？、\s]/g, "");
    if (!text) return fail("transcript_empty");
    if (text.length > 120) return fail("transcript_too_long");
    var target = null, rule = null, i, j;
    for (i = 0; i < TARGETS.length && !target; i++)
      for (j = 0; j < TARGETS[i][2].length; j++)
        if (text.indexOf(TARGETS[i][2][j]) >= 0) { target = TARGETS[i]; break; }
    for (i = 0; i < RULES.length && !rule; i++)
      for (j = 0; j < RULES[i][1].length; j++)
        if (text.indexOf(RULES[i][1][j]) >= 0) { rule = RULES[i]; break; }
    var intent = rule ? rule[0] : (target ? "navigate" : "query");
    return {
      ok: true, channel: "voice", intent: intent,
      target: target ? target[0] : null,
      target_zh: target ? target[1] : null,
      confidence: rule && target ? 0.95 : (rule || target ? 0.8 : 0.5),
      requires_confirm: intent === "confirm",
      local_only: true, uploaded: false, price: null
    };
  }

  function validVoiceIntentFace(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      return false;
    if (r.local_only !== true || r.uploaded !== false) return false;
    if (!Array.isArray(r.targets) || r.target_count !== r.targets.length)
      return false;
    if (!Array.isArray(r.voice_intents) ||
        r.voice_intents.indexOf("navigate") < 0) return false;
    return r.targets.every(function (t) {
      return t && typeof t.id === "string" && t.id &&
        typeof t.label_zh === "string" && t.label_zh &&
        typeof t.example_zh === "string" && t.example_zh;
    });
  }

  // Start local-only recognition. opts: {ctor, granted,
  // onIntent(envelope), onState(state, detail)}. Refuses
  // when the recognizer cannot prove on-device processing.
  function startLocalVoice(opts) {
    opts = opts || {};
    var Ctor = opts.ctor || global.SpeechRecognition ||
      global.webkitSpeechRecognition || null;
    function state(s, d) { if (opts.onState) opts.onState(s, d); }
    if (!Ctor) { state("unsupported"); return false; }
    if (opts.granted !== true) { state("grant_required"); return false; }
    var rec;
    try { rec = new Ctor(); } catch (e) { state("error", "construct_failed"); return false; }
    if (!("processLocally" in rec)) {
      state("unsupported_local_only"); return false;
    }
    rec.processLocally = true;
    rec.lang = "zh-CN";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = function (event) {
      var r = event && event.results && event.results[0];
      var text = (r && r[0] && r[0].transcript) || "";
      var env = parseVoiceIntent(text, { granted: true, localOnly: true });
      if (env.ok && opts.onIntent) opts.onIntent(env);
      else state("error", env.reason || "parse_failed");
    };
    rec.onerror = function (event) {
      state("error", (event && event.error) || "unknown");
    };
    rec.onend = function () { state("stopped"); };
    try { rec.start(); } catch (e) { state("error", "start_failed"); return false; }
    state("listening_local");
    return true;
  }

  var api = {
    parseVoiceIntent: parseVoiceIntent,
    validVoiceIntentFace: validVoiceIntentFace,
    startLocalVoice: startLocalVoice
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.CockpitVoiceIntent = api;
})(typeof window !== "undefined" ? window : globalThis);
