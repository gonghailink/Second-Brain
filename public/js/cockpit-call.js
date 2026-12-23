// Cockpit call panel client (通话栏目面板面).
// Switch OFF_RESERVED grey placeholder through /cockpit/api/call
// call-placeholder/placeholder (session cookie, same origin).
// Honest boundaries pinned in validation: state must stay
// OFF_RESERVED, enabled must stay false, grey must stay true —
// including for admin (掌舵人定版: 总开关关闭含管理员).
// Opening needs four gates (helmsman order, host price, full
// cost ledger, compliance list); panel never dials, no media,
// no keys, no polling. Malformed payloads refused whole.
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
  var GATES = ["helmsman_order", "host_price", "full_cost_ledger", "compliance_list"];
  function bad() {
    throw new Error("bad_call_response");
  }
  function validatePlaceholder(r) {
    if (
      !r ||
      r.state !== "OFF_RESERVED" ||
      r.visible !== true ||
      r.grey !== true ||
      r.enabled !== false ||
      typeof r.role !== "string" ||
      !Array.isArray(r.gates_required) ||
      r.gates_required.length !== GATES.length
    )
      bad();
    for (var i = 0; i < GATES.length; i++) {
      if (r.gates_required[i] !== GATES[i]) bad();
    }
    return r;
  }
  async function callPlaceholder(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "call-placeholder", method: "placeholder", args: [] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validatePlaceholder(j.result);
  }
  function renderPlaceholder(r) {
    validatePlaceholder(r);
    return (
      '<div class="row"><span>通话暂未开放</span>' +
      '<span><span class="digest-note">开关关闭 · 灰显占位（含管理员）</span></span></div>' +
      '<button type="button" disabled aria-disabled="true">通话（未开放）</button>' +
      '<p class="digest-note">开通四闸：掌舵人令 · 主机实价 · 全成本账 · 合规清单，四闸齐才许拨</p>'
    );
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<button type="button" id="cockpit-call-check">查看通话状态</button>' +
      '<div id="cockpit-call-result"></div>';
    var q = el.querySelector("#cockpit-call-check");
    if (!q || !q.addEventListener) return null;
    q.addEventListener("click", async function () {
      var out = el.querySelector("#cockpit-call-result");
      try {
        out.innerHTML = renderPlaceholder(await callPlaceholder(fetchFn || fetch));
        if (msgEl) msgEl.textContent = "";
      } catch (e) {
        out.innerHTML =
          '<div class="row"><span>通话状态读取失败，已拦截显示，开关仍关）</span></div>';
        if (msgEl) msgEl.textContent = zhError(e);
      }
    });
    return el;
  }
  var api = {
    callPlaceholder: callPlaceholder,
    renderPlaceholder: renderPlaceholder,
    validatePlaceholder: validatePlaceholder,
    zhError: zhError, mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitCall = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-call");
    if (host) mount(host, document.getElementById("cockpit-call-msg"));
  }
})();
