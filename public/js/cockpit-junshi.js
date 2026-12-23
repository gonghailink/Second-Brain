// Cockpit junshi panel client (军师栏目面板面).
// Four-layer assessment through /cockpit/api/call junshi/assess
// (session cookie, same origin). Signals are caller-labelled only;
// this face sends none by default, so the backend honestly returns
// 待补 — never invented signals, never sold, helmsman final pending.
// Malformed payloads are refused whole (fail-closed). No polling,
// no keys.
(function () {
  "use strict";
  // Chinese purification: internal codes (bad_*/ALL_CAPS/fail-closed)
  // and English network errors never reach the user; backend Chinese
  // reasons pass through stripped of any code prefix.
  function zhText(m, fallback) {
    var s = String(m == null ? "" : m)
      .replace(/\bbad_[a-z0-9_]+\b/g, " ")
      .replace(/\b[A-Z][A-Z0-9_]{2,}\b/g, " ")
      .replace(/fail-closed/gi, " ")
      .replace(/\s+/g, " ")
      .replace(/^[\s:\uFF1A,\uFF0C;\uFF1B-]+|[\s:\uFF1A,\uFF0C;\uFF1B-]+$/g, "")
      .trim();
    if (/[\u4e00-\u9fff]/.test(s)) return s.slice(0, 120);
    return fallback;
  }
  function zhError(e) {
    var m = e && e.message ? String(e.message) : "";
    if (/^(bad_|invalid_)/.test(m))
      return "数据异常，已拦截显示，请稍后重试";
    return zhText(m, "网络或服务异常，请稍后重试");
  }
  var LAYERS = {
    personal: "个人",
    company: "普通公司",
    listed: "上市公司",
    state: "国家",
  };
  var COLORS = { green: "绿", yellow: "黄", red: "红" };
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function validateAssess(result, layer, subject) {
    if (
      !result ||
      result.engine !== "junshi" ||
      result.layer !== layer ||
      result.subject !== subject ||
      (result.verdict !== "过" && result.verdict !== "待补") ||
      !COLORS[result.color] ||
      result.sold !== false ||
      result.helmsman_final !== "pending" ||
      typeof result.signals !== "number" ||
      !Array.isArray(result.reasons)
    )
      throw new Error("bad_junshi_response");
    return result;
  }
  async function callAssess(fetchFn, layer, subject, signals) {
    if (!LAYERS[layer]) throw new Error("BAD_LAYER");
    var subj = String(subject == null ? "" : subject).trim();
    if (!subj) throw new Error("EMPTY_SUBJECT");
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "junshi",
        method: "assess",
        args: [layer, subj, Array.isArray(signals) ? signals : []],
      }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateAssess(j.result, layer, subj);
  }
  function renderAssess(r) {
    var supply = r.supply || {};
    return (
      '<div class="row"><span>' +
      esc(LAYERS[r.layer] || r.layer) +
      " · " +
      esc(r.subject) +
      '</span><span><span class="badge ' +
      (r.color === "green" ? "lit" : "lock") +
      '">' +
      esc(r.verdict) +
      " · " +
      esc(COLORS[r.color]) +
      '</span> <span class="digest-note">信号 ' +
      esc(r.signals) +
      " · 供数 entries " +
      esc(supply.entries == null ? 0 : supply.entries) +
      " · 掌舵人终裁待定 · 不售卖</span></span></div>" +
      (r.reasons.length
        ? '<p class="digest-note">' + esc(r.reasons.join(" · ")) + "</p>"
        : "")
    );
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<label>层级 <select id="cockpit-junshi-layer">' +
      Object.keys(LAYERS)
        .map(function (k) {
          return '<option value="' + k + '">' + LAYERS[k] + "</option>";
        })
        .join("") +
      '</select></label> <label>对象 <input id="cockpit-junshi-subject" type="text" placeholder="评估对象"></label> ' +
      '<button type="button" id="cockpit-junshi-go">军师评估</button>' +
      '<div id="cockpit-junshi-result"></div>';
    var btn = el.querySelector("#cockpit-junshi-go");
    if (!btn || !btn.addEventListener) return null;
    btn.addEventListener("click", async function () {
      var layer = el.querySelector("#cockpit-junshi-layer").value;
      var subject = el.querySelector("#cockpit-junshi-subject").value;
      var out = el.querySelector("#cockpit-junshi-result");
      try {
        var assessP = callAssess(fetchFn || fetch, layer, subject, []);
        var r = await (typeof window !== "undefined" && window.CockpitSounds
          ? window.CockpitSounds.outcome(assessP)
          : assessP);
        out.innerHTML = renderAssess(r);
        if (msgEl) msgEl.textContent = "";
      } catch (e) {
        out.innerHTML =
          '<div class="row"><span>军师评估失败，已拦截显示</span></div>';
        if (msgEl) msgEl.textContent = zhError(e);
      }
    });
    return el;
  }
  var api = {
    LAYERS: LAYERS,
    callAssess: callAssess,
    renderAssess: renderAssess,
    validateAssess: validateAssess,
    zhError: zhError, mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitJunshi = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-junshi");
    if (host) mount(host, document.getElementById("cockpit-junshi-msg"));
  }
})();
