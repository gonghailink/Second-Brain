// Cockpit admin panel client (管理员栏目面板面).
// admin-superset faces through /cockpit/api/call (session cookie,
// same origin): superset_check true reconciliation, audit_log
// (admin sees panel scope, member only own rows — backend scoped),
// admin_action four management actions (admin-only backend; a
// member refusal is surfaced honestly, never faked as success).
// Admin has every public feature plus management, no membership
// gate, same path (ruling 2026-12-19). Malformed payloads refused
// whole (fail-closed); garbage action/target/quota refused locally
// with zero requests. No polling, no keys.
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
  var ACTIONS = ["audit", "close_feature", "set_quota", "review"];
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() {
    throw new Error("bad_admin_response");
  }
  function isStrArr(v) {
    return (
      Array.isArray(v) &&
      v.every(function (x) {
        return typeof x === "string";
      })
    );
  }
  function validateSuperset(r) {
    if (
      !r ||
      typeof r.ok !== "boolean" ||
      typeof r.verified !== "boolean" ||
      typeof r.complete !== "boolean" ||
      !Number.isInteger(r.columns_total) ||
      !Number.isInteger(r.reachable) ||
      !isStrArr(r.missing) ||
      !isStrArr(r.missing_catalog) ||
      !Number.isInteger(r.methods_total) ||
      !Number.isInteger(r.methods_injected) ||
      !isStrArr(r.missing_methods) ||
      (r.role !== "admin" && r.role !== "member") ||
      r.price !== null ||
      r.reachable + r.missing.length !== r.columns_total ||
      r.methods_injected + r.missing_methods.length !== r.methods_total ||
      r.complete !== (r.missing_methods.length === 0) ||
      r.ok !== (r.missing.length === 0 && r.missing_catalog.length === 0 && !r.reason)
    )
      bad();
    return r;
  }
  function validateAudit(r) {
    if (
      !r ||
      !Array.isArray(r.events) ||
      !Number.isInteger(r.limit) ||
      (r.scope !== "admin_panel" && r.scope !== "session_user") ||
      r.price !== null
    )
      bad();
    for (var i = 0; i < r.events.length; i++) {
      var e = r.events[i];
      if (
        !e ||
        typeof e.id !== "string" ||
        typeof e.actor_id !== "string" ||
        e.event !== "admin_superset_action" ||
        !e.payload ||
        typeof e.payload !== "object" ||
        Array.isArray(e.payload) ||
        typeof e.created_at !== "number"
      )
        bad();
      for (var k in e.payload) {
        if (["action", "target", "quota", "reason", "price"].indexOf(k) < 0) bad();
      }
      if ("price" in e.payload && e.payload.price !== null) bad();
    }
    return r;
  }
  function validateAction(r, action, target) {
    if (!r || typeof r.ok !== "boolean" || r.price !== null) bad();
    if (r.ok) {
      if (
        r.action !== action ||
        r.target !== target ||
        !(r.quota === null || Number.isInteger(r.quota)) ||
        typeof r.event_id !== "string" ||
        !r.event_id ||
        r.audit !== "admin_events"
      )
        bad();
    } else if (typeof r.reason !== "string" || !r.reason) bad();
    return r;
  }
  async function call(method, args, fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "admin-superset", method: method, args: args }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.error || j.reason || res.status);
    return j.result;
  }
  async function callSuperset(fetchFn) {
    return validateSuperset(await call("superset_check", [], fetchFn));
  }
  async function callAudit(fetchFn) {
    return validateAudit(await call("audit_log", [50], fetchFn));
  }
  async function callAction(action, target, opts, fetchFn) {
    opts = opts || {};
    var cleanTarget = typeof target === "string" ? target.trim().slice(0, 80) : "";
    var cleanOpts = {};
    if (opts.quota !== undefined) cleanOpts.quota = opts.quota;
    if (typeof opts.reason === "string" && opts.reason.trim())
      cleanOpts.reason = opts.reason.trim().slice(0, 200);
    if (
      ACTIONS.indexOf(action) < 0 ||
      !cleanTarget ||
      (action === "set_quota" &&
        (!Number.isInteger(cleanOpts.quota) || cleanOpts.quota < 0))
    )
      throw new Error("bad_admin_action");
    return validateAction(
      await call("admin_action", [action, cleanTarget, cleanOpts], fetchFn),
      action,
      cleanTarget,
    );
  }
  function renderSuperset(r) {
    validateSuperset(r);
    return (
      '<div class="row"><span>管理员超集</span><span><span class="digest-note">' +
      esc(r.reachable) + "/" + esc(r.columns_total) + " 栏目可达 · 方法 " +
      esc(r.methods_injected) + "/" + esc(r.methods_total) +
      (r.complete ? " · 完整" : " · 缺方法 " + esc(r.missing_methods.length)) +
      (r.ok ? " · 无倒挂" : " · 有缺口") +
      " · 角色 " + esc(r.role) +
      "</span></span></div>"
    );
  }
  function renderAudit(r) {
    validateAudit(r);
    var rows = r.events.length
      ? r.events
          .map(function (e) {
            return (
              '<div class="row"><span>' +
              esc(e.payload.action || "-") + " · " + esc(e.payload.target || "-") +
              '</span><span><span class="digest-note">' +
              esc(new Date(e.created_at).toISOString().slice(0, 10)) +
              "</span></span></div>"
            );
          })
          .join("")
      : '<div class="row"><span>暂无管理员审计</span></div>';
    return (
      rows +
      '<p class="digest-note">审计范围：' +
      (r.scope === "admin_panel" ? "管理员面板" : "仅本人") +
      "</p>"
    );
  }
  function renderAction(r) {
    if (!r || typeof r.ok !== "boolean" || r.price !== null) bad();
    if (!r.ok)
      return (
        '<div class="row"><span>管理员动作被拒：' + esc(r.reason) + "</span></div>"
      );
    return (
      '<div class="row"><span>已记录 ' + esc(r.action) + " · " + esc(r.target) +
      '</span><span><span class="digest-note">审计 admin_events</span></span></div>'
    );
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<button type="button" id="cockpit-admin-check">查看超集检查</button>' +
      '<button type="button" id="cockpit-admin-audit">查看审计</button>' +
      '<div><select id="cockpit-admin-action">' +
      ACTIONS.map(function (a) {
        return '<option value="' + a + '">' + a + "</option>";
      }).join("") +
      '</select><input id="cockpit-admin-target" placeholder="目标（栏目/用户）">' +
      '<input id="cockpit-admin-quota" placeholder="配额（set_quota）" inputmode="numeric">' +
      '<button type="button" id="cockpit-admin-go">执行管理员动作</button></div>' +
      '<div id="cockpit-admin-result"></div>';
    function wire(id, fn) {
      var btn = el.querySelector(id);
      if (!btn || !btn.addEventListener) return;
      btn.addEventListener("click", async function () {
        var out = el.querySelector("#cockpit-admin-result");
        try {
          out.innerHTML = await fn();
          if (msgEl) msgEl.textContent = "";
        } catch (e) {
          out.innerHTML =
            '<div class="row"><span>管理员面失败，已拦截显示</span></div>';
          if (msgEl) msgEl.textContent = zhError(e);
        }
      });
    }
    var f = fetchFn || fetch;
    wire("#cockpit-admin-check", async function () {
      return renderSuperset(await callSuperset(f));
    });
    wire("#cockpit-admin-audit", async function () {
      return renderAudit(await callAudit(f));
    });
    wire("#cockpit-admin-go", async function () {
      var quotaRaw = el.querySelector("#cockpit-admin-quota").value.trim();
      var opts = quotaRaw === "" ? {} : { quota: Number(quotaRaw) };
      return renderAction(
        await callAction(
          el.querySelector("#cockpit-admin-action").value,
          el.querySelector("#cockpit-admin-target").value,
          opts,
          f,
        ),
      );
    });
    return el;
  }
  var api = {
    callSuperset: callSuperset,
    callAudit: callAudit,
    callAction: callAction,
    renderSuperset: renderSuperset,
    renderAudit: renderAudit,
    renderAction: renderAction,
    validateSuperset: validateSuperset,
    validateAudit: validateAudit,
    zhError: zhError, mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitAdmin = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-admin");
    if (host) mount(host, document.getElementById("cockpit-admin-msg"));
  }
})();
