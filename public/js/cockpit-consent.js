// Cockpit consent panel client (同意栏目面板面, 数据主权栏目).
// Per-scope consent through /cockpit/api/call
// user-data-sovereignty/set_consent (session cookie, same origin):
// aggregate_opt_in (脱敏聚合) and own_data_export (自有数据导出),
// both 默认关 — only an explicit user click grants, revoking is
// the same face. Aggregate/export views are metadata counts of
// the session user's own workspaces only; raw content never
// leaves the backend and admin cannot read others' raw data
// (same path, superset without snooping). Malformed payloads
// refused whole (fail-closed). No auto-polling, no keys,
// price stays null.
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
  var SCOPES = {
    aggregate_opt_in: "脱敏聚合",
    own_data_export: "自有数据导出",
  };
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() { throw new Error("bad_consent_response"); }
  function isCount(v) { return typeof v === "number" && isFinite(v) && v >= 0; }
  function validateConsent(r, scope, consent) {
    if (!r || r.ok !== true || r.scope !== scope || r.consent !== consent ||
        typeof r.event_id !== "string" || !r.event_id || r.price !== null) bad();
    return r;
  }
  function validateAggregate(r) {
    if (!r || r.ok !== true || !Array.isArray(r.groups) ||
        !isCount(r.total_entries) || r.aggregate_shared !== false ||
        r.consent_required !== true || !isCount(r.min_group) ||
        r.scope !== "session_workspaces" || r.price !== null) bad();
    var sum = 0;
    for (var i = 0; i < r.groups.length; i++) {
      var g = r.groups[i];
      if (!g || typeof g.source !== "string" || !g.source ||
          !isCount(g.entries)) bad();
      sum += g.entries;
    }
    if (sum !== r.total_entries) bad();
    return r;
  }
  function validateExport(r) {
    if (!r || typeof r.owner !== "string" || !r.owner ||
        !Array.isArray(r.groups) || !isCount(r.total_entries) ||
        r.raw_content_included !== false ||
        r.admin_can_read_others_raw !== false ||
        r.scope !== "session_workspaces") bad();
    var sum = 0;
    for (var i = 0; i < r.groups.length; i++) {
      var g = r.groups[i];
      if (!g || typeof g.workspace_id !== "string" || !g.workspace_id ||
          typeof g.source !== "string" || !g.source ||
          !isCount(g.entries) || !isCount(g.latest_at)) bad();
      sum += g.entries;
    }
    if (sum !== r.total_entries) bad();
    return r;
  }
  async function call(fetchFn, method, args) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "user-data-sovereignty", method: method, args: args }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    if (j.result && j.result.ok === false)
      throw new Error(j.result.reason || "consent_refused");
    return j.result;
  }
  async function callSetConsent(fetchFn, scope, consent) {
    if (!Object.prototype.hasOwnProperty.call(SCOPES, scope) ||
        typeof consent !== "boolean") throw new Error("BAD_CONSENT");
    return validateConsent(await call(fetchFn, "set_consent", [scope, consent]), scope, consent);
  }
  async function callAggregate(fetchFn) {
    return validateAggregate(await call(fetchFn, "aggregate", []));
  }
  async function callExport(fetchFn) {
    return validateExport(await call(fetchFn, "export", []));
  }
  function renderConsent(r) {
    return '<div class="row"><span>' + esc(SCOPES[r.scope] || r.scope) +
      '</span><span class="badge' + (r.consent ? " lit" : "") + '">' +
      (r.consent ? "已同意" : "已撤回") + "</span></div>";
  }
  function renderAggregate(r) {
    var rows = r.groups.length ? r.groups.map(function (g) {
      return '<div class="row"><span>' + esc(g.source) +
        '</span><span class="digest-note">' + esc(g.entries) + " 条</span></div>";
    }).join("") : '<div class="row"><span>暂无数据</span></div>';
    return rows + '<div class="row"><span>聚合未共享</span>' +
      '<span class="digest-note">须逐类同意 · 最小群 ' + esc(r.min_group) +
      " 人 · 默认关</span></div>";
  }
  function renderExport(r) {
    var rows = r.groups.length ? r.groups.map(function (g) {
      return '<div class="row"><span>' + esc(g.workspace_id) + " · " +
        esc(g.source) + '</span><span class="digest-note">' +
        esc(g.entries) + " 条</span></div>";
    }).join("") : '<div class="row"><span>暂无数据</span></div>';
    return rows + '<div class="row"><span>导出不含原文</span>' +
      '<span class="digest-note">管理员不可读他人原文 · 数据主权在用户</span></div>';
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<div class="digest-note">同意默认关，逐类明确同意才开，可随时撤回</div>' +
      '<button type="button" data-consent="aggregate_opt_in:true">同意脱敏聚合</button> ' +
      '<button type="button" data-consent="aggregate_opt_in:false">撤回聚合</button> ' +
      '<button type="button" data-consent="own_data_export:true">同意数据导出</button> ' +
      '<button type="button" data-consent="own_data_export:false">撤回导出</button> ' +
      '<button type="button" id="cockpit-consent-aggregate">聚合视图</button> ' +
      '<button type="button" id="cockpit-consent-export">导出清单</button>' +
      '<div id="cockpit-consent-result"></div>';
    var out = el.querySelector("#cockpit-consent-result");
    function show(promise, render) {
      promise.then(function (r) {
        out.innerHTML = render(r);
        if (msgEl) msgEl.textContent = "";
      }).catch(function (e) {
        out.innerHTML = '<div class="row"><span>同意操作失败，已拦截显示</span></div>';
        if (msgEl) msgEl.textContent = zhError(e);
      });
    }
    var btns = el.querySelectorAll("[data-consent]");
    if (!btns.length || !btns[0].addEventListener) return null;
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var parts = btn.getAttribute("data-consent").split(":");
          show(callSetConsent(fetchFn || fetch, parts[0], parts[1] === "true"), renderConsent);
        });
      })(btns[i]);
    }
    el.querySelector("#cockpit-consent-aggregate").addEventListener("click", function () {
      show(callAggregate(fetchFn || fetch), renderAggregate);
    });
    el.querySelector("#cockpit-consent-export").addEventListener("click", function () {
      show(callExport(fetchFn || fetch), renderExport);
    });
    return el;
  }
  var api = { SCOPES: SCOPES, callSetConsent: callSetConsent,
    callAggregate: callAggregate, callExport: callExport,
    renderConsent: renderConsent, renderAggregate: renderAggregate,
    renderExport: renderExport, validateConsent: validateConsent,
    validateAggregate: validateAggregate, validateExport: validateExport,
    zhError: zhError, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitConsent = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-consent");
    if (host) mount(host, document.getElementById("cockpit-consent-msg"));
  }
})();
