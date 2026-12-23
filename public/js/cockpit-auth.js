// Cockpit account panel client (账号栏目面板面).
// Session verification + column authorization through
// /cockpit/api/call auth/verify_session and auth/authorize
// (session cookie, same origin; backend resolves the real
// identity row, suspended/removed users fail closed).
// Honest boundaries pinned in validation: roles are only
// admin/member, authorize price stays null, column echo must
// match the request. Register/login/logout are route-owned
// public faces (/cockpit/auth) — this panel never handles
// credentials and never fakes a login state. Malformed
// payloads refused whole (fail-closed). No polling, no keys.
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
  var COLUMN_RE = /^[a-z][a-z0-9-]{1,39}$/;
  var REASONS = {
    admin_superset: "管理员超集",
    basic_free: "基础免费",
    advanced_entitlement: "高级权益已开通",
    needs_entitlement: "未开通",
    unknown_column: "未知栏目",
  };
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() {
    throw new Error("bad_auth_response");
  }
  function isRole(r) {
    return r === "admin" || r === "member";
  }
  function validateSession(r) {
    if (
      !r ||
      r.ok !== true ||
      typeof r.user_id !== "string" ||
      !r.user_id ||
      r.user_id.length > 120 ||
      !isRole(r.role) ||
      !isRole(r.session_role) ||
      typeof r.workspaces !== "number" ||
      !Number.isInteger(r.workspaces) ||
      r.workspaces < 1 ||
      typeof r.session_exp !== "number" ||
      !Number.isFinite(r.session_exp) ||
      r.session_exp <= 0 ||
      "content" in r ||
      "payload" in r
    )
      bad();
    return r;
  }
  function validateAuthorize(r, column) {
    if (
      !r ||
      typeof r.ok !== "boolean" ||
      typeof r.allowed !== "boolean" ||
      r.column !== column ||
      typeof r.reason !== "string" ||
      !(r.reason in REASONS) ||
      r.price !== null ||
      (r.allowed && r.ok !== true) ||
      (r.reason === "needs_entitlement" && r.allowed) ||
      (r.reason === "unknown_column" && r.allowed)
    )
      bad();
    return r;
  }
  async function call(method, args, fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "auth", method: method, args: args }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return j.result;
  }
  async function callVerify(fetchFn) {
    return validateSession(await call("verify_session", [], fetchFn));
  }
  async function callAuthorize(column, fetchFn) {
    if (typeof column !== "string" || !COLUMN_RE.test(column))
      throw new Error("bad_column");
    return validateAuthorize(await call("authorize", [column], fetchFn), column);
  }
  function roleLabel(r) {
    return r === "admin" ? "管理员" : "成员";
  }
  function renderSession(r) {
    validateSession(r);
    var exp = new Date(r.session_exp * 1000).toISOString().slice(0, 10);
    return (
      '<div class="row"><span>' +
      esc(r.user_id) +
      '</span><span><span class="digest-note">' +
      esc(roleLabel(r.role)) +
      " · 工作区 " +
      esc(r.workspaces) +
      " · 会话到期 " +
      esc(exp) +
      "</span></span></div>" +
      '<p class="digest-note">会话已校验 · 注册/登录走公开面 /cockpit/auth，面板不碰凭证</p>'
    );
  }
  function renderAuthorize(r) {
    validateAuthorize(r, r && r.column);
    return (
      '<div class="row"><span>' +
      esc(r.column) +
      '</span><span><span class="digest-note">' +
      (r.allowed ? "允许" : "未开通") +
      " · " +
      esc(REASONS[r.reason]) +
      "</span></span></div>"
    );
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<button type="button" id="cockpit-auth-verify">校验会话</button>' +
      '<input id="cockpit-auth-column" type="text" placeholder="栏目 id，如 chart" />' +
      '<button type="button" id="cockpit-auth-authorize">查栏目授权</button>' +
      '<div id="cockpit-auth-result"></div>';
    var v = el.querySelector("#cockpit-auth-verify");
    var a = el.querySelector("#cockpit-auth-authorize");
    if (!v || !v.addEventListener || !a || !a.addEventListener) return null;
    function wire(btn, run) {
      btn.addEventListener("click", async function () {
        var out = el.querySelector("#cockpit-auth-result");
        try {
          out.innerHTML = await run();
          if (msgEl) msgEl.textContent = "";
        } catch (e) {
          out.innerHTML =
            '<div class="row"><span>账号读取失败，已拦截显示</span></div>';
          if (msgEl) msgEl.textContent = zhError(e);
        }
      });
    }
    wire(v, async function () {
      return renderSession(await callVerify(fetchFn || fetch));
    });
    wire(a, async function () {
      var input = el.querySelector("#cockpit-auth-column");
      var column = input ? String(input.value || "").trim() : "";
      return renderAuthorize(await callAuthorize(column, fetchFn || fetch));
    });
    return el;
  }
  var api = {
    callVerify: callVerify,
    callAuthorize: callAuthorize,
    renderSession: renderSession,
    renderAuthorize: renderAuthorize,
    validateSession: validateSession,
    validateAuthorize: validateAuthorize,
    zhError: zhError, mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitAuth = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-auth");
    if (host) mount(host, document.getElementById("cockpit-auth-msg"));
  }
})();
