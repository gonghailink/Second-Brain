// Cockpit audit panel client (审计栏目面板面).
// Event metadata + chain check through /cockpit/api/call
// audit/query and audit/verify_chain (session cookie, same
// origin; backend scopes to the session user's workspaces,
// payload/content never selected). Read face only. The chain
// check honestly reports hash_chain=false — entry_events has
// no hash column, so no fake hash verdict. Malformed payloads
// refused whole (fail-closed). No polling, no keys.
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
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() {
    throw new Error("bad_audit_response");
  }
  function validateQuery(r) {
    if (
      !r ||
      !Array.isArray(r.events) ||
      typeof r.limit !== "number" ||
      !(r.limit >= 1) ||
      r.scope !== "session_workspaces"
    )
      bad();
    for (var i = 0; i < r.events.length; i++) {
      var e = r.events[i];
      if (
        !e ||
        typeof e.id !== "string" ||
        !e.id ||
        typeof e.entry_id !== "string" ||
        typeof e.actor_id !== "string" ||
        typeof e.event !== "string" ||
        !e.event ||
        typeof e.created_at !== "number" ||
        "payload" in e ||
        "content" in e
      )
        bad();
    }
    return r;
  }
  function validateVerify(r) {
    if (
      !r ||
      typeof r.ok !== "boolean" ||
      typeof r.checked !== "number" ||
      !(r.checked >= 0) ||
      typeof r.duplicate_ids !== "number" ||
      !(r.duplicate_ids >= 0) ||
      typeof r.monotonic_desc !== "boolean" ||
      r.hash_chain !== false ||
      r.scope !== "session_workspaces" ||
      r.price !== null ||
      r.ok !== (r.duplicate_ids === 0 && r.monotonic_desc)
    )
      bad();
    return r;
  }
  async function call(method, args, fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "audit", method: method, args: args }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return j.result;
  }
  async function callQuery(fetchFn) {
    return validateQuery(await call("query", [50], fetchFn));
  }
  async function callVerify(fetchFn) {
    return validateVerify(await call("verify_chain", [], fetchFn));
  }
  function renderQuery(r) {
    validateQuery(r);
    var rows = r.events.length
      ? r.events
          .map(function (e) {
            return (
              '<div class="row"><span>' +
              esc(e.event) +
              '</span><span><span class="digest-note">' +
              esc(e.actor_id) +
              " · " +
              esc(new Date(e.created_at).toISOString().slice(0, 10)) +
              "</span></span></div>"
            );
          })
          .join("")
      : '<div class="row"><span>暂无审计事件</span></div>';
    return (
      rows +
      '<p class="digest-note">共 ' +
      esc(r.events.length) +
      " 条 · 只读元数据 · 不含正文</p>"
    );
  }
  function renderVerify(r) {
    validateVerify(r);
    return (
      '<div class="row"><span>事件链' +
      (r.ok ? "校验通过" : "校验未通过") +
      '</span><span><span class="digest-note">已查 ' +
      esc(r.checked) +
      " · 重复 " +
      esc(r.duplicate_ids) +
      " · 时间单调" +
      (r.monotonic_desc ? "是" : "否") +
      "</span></span></div>" +
      '<p class="digest-note">无哈希链（事件表无哈希列，不冒充）</p>'
    );
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<button type="button" id="cockpit-audit-query">查看审计事件</button>' +
      '<button type="button" id="cockpit-audit-verify">校验事件链</button>' +
      '<div id="cockpit-audit-result"></div>';
    var q = el.querySelector("#cockpit-audit-query");
    var v = el.querySelector("#cockpit-audit-verify");
    if (!q || !q.addEventListener || !v || !v.addEventListener) return null;
    function wire(btn, fn, render) {
      btn.addEventListener("click", async function () {
        var out = el.querySelector("#cockpit-audit-result");
        try {
          out.innerHTML = render(await fn(fetchFn || fetch));
          if (msgEl) msgEl.textContent = "";
        } catch (e) {
          out.innerHTML =
            '<div class="row"><span>审计读取失败，已拦截显示</span></div>';
          if (msgEl) msgEl.textContent = zhError(e);
        }
      });
    }
    wire(q, callQuery, renderQuery);
    wire(v, callVerify, renderVerify);
    return el;
  }
  var api = {
    callQuery: callQuery,
    callVerify: callVerify,
    renderQuery: renderQuery,
    renderVerify: renderVerify,
    validateQuery: validateQuery,
    validateVerify: validateVerify,
    zhError: zhError, mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitAudit = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-audit");
    if (host) mount(host, document.getElementById("cockpit-audit-msg"));
  }
})();
