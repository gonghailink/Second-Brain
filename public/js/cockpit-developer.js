// Cockpit developer-ecosystem panel client (开发者栏目面板面).
// Apply + call_interface through /cockpit/api/call
// developer-ecosystem/apply|call_interface (session cookie, same
// origin; backend scopes to the session user). Interface-only
// ecosystem: capability + compliance gate, no size threshold,
// vendors never touch gw bus / brain body / credentials / user
// raw data — forbidden scopes are refused locally with zero
// requests, and the ecosystem switch stays default-off, so the
// panel honestly renders pending review / interface not opened,
// never a fake approval. Review face: applications list (admin all,
// member own) + admin approve/reject/suspend buttons; backend
// refuses member/self review and the refusal surfaces as-is.
// Switch gate: approved rows show switch on/off with admin
// open/close buttons (default off); interface check renders
// opened only when backend allowed=true. Malformed payloads refused whole
// (fail-closed). No polling, no keys.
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
  var ALLOWED = ["public_api", "mcp_interface", "catalogue_card", "own_product_data"];
  var LABELS = {
    public_api: "公开API",
    mcp_interface: "MCP接口",
    catalogue_card: "目录卡",
    own_product_data: "自有产品数据",
  };
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() {
    throw new Error("bad_developer_response");
  }
  function badReq() {
    throw new Error("bad_developer_request");
  }
  function checkDevId(devId) {
    if (typeof devId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(devId.trim()))
      badReq();
    return devId.trim();
  }
  function checkScopes(scopes) {
    if (!Array.isArray(scopes) || scopes.length === 0) badReq();
    var seen = {};
    for (var i = 0; i < scopes.length; i++) {
      if (ALLOWED.indexOf(scopes[i]) < 0 || seen[scopes[i]]) badReq();
      seen[scopes[i]] = true;
    }
    return scopes.slice();
  }
  function validateApply(r) {
    if (
      !r ||
      typeof r.dev_id !== "string" ||
      !r.dev_id ||
      r.switch !== "off_default" ||
      r.scope !== "session_user" ||
      "content" in r ||
      "payload" in r
    )
      bad();
    if (r.status === "pending") {
      if (
        typeof r.application_id !== "string" ||
        !r.application_id ||
        !Array.isArray(r.scopes) ||
        r.scopes.length === 0 ||
        r.ladder !== 0 ||
        r.size_threshold !== null ||
        r.next !== "platform_review" ||
        r.interface_only !== true
      )
        bad();
      for (var i = 0; i < r.scopes.length; i++)
        if (ALLOWED.indexOf(r.scopes[i]) < 0) bad();
    } else if (r.status === "rejected") {
      if (
        ["FORBIDDEN_SCOPE", "CAPABILITY_GATE", "COMPLIANCE_GATE"].indexOf(r.reason) < 0
      )
        bad();
    } else bad();
    return r;
  }
  function validateInterface(r) {
    if (
      !r ||
      typeof r.dev_id !== "string" ||
      !r.dev_id ||
      ALLOWED.indexOf(r.scope) < 0 ||
      typeof r.allowed !== "boolean" ||
      ["OK", "NOT_APPROVED", "SWITCH_OFF", "SUSPENDED", "SCOPE_NOT_GRANTED"].indexOf(r.reason) < 0 ||
      (r.allowed !== (r.reason === "OK")) ||
      ["none", "pending", "approved", "rejected", "suspended"].indexOf(r.application_status) < 0 ||
      ["on", "off_default"].indexOf(r.switch) < 0 ||
      (r.allowed && (r.switch !== "on" || r.application_status !== "approved")) ||
      (r.reason === "SWITCH_OFF" && r.switch !== "off_default") ||
      (r.reason === "SCOPE_NOT_GRANTED" && r.switch !== "on") ||
      r.interface_only !== true ||
      r.scope_note !== "session_user"
    )
      bad();
    return r;
  }
  async function call(method, args, fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "developer-ecosystem", method: method, args: args }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return j.result;
  }
  async function callApply(devId, capabilityOk, complianceOk, scopes, fetchFn) {
    var id = checkDevId(devId);
    var sc = checkScopes(scopes);
    if (typeof capabilityOk !== "boolean" || typeof complianceOk !== "boolean") badReq();
    return validateApply(await call("apply", [id, capabilityOk, complianceOk, sc], fetchFn));
  }
  async function callInterface(devId, scope, fetchFn) {
    var id = checkDevId(devId);
    if (ALLOWED.indexOf(scope) < 0) badReq();
    return validateInterface(await call("call_interface", [id, scope], fetchFn));
  }
  var STATUSES = ["pending", "approved", "rejected", "suspended"];
  function validateApplications(r) {
    if (!r || r.ok !== true || !Array.isArray(r.applications) ||
        r.switch !== "off_default" || r.price !== null ||
        ["admin_panel", "session_user"].indexOf(r.scope) < 0) bad();
    for (var i = 0; i < r.applications.length; i++) {
      var a = r.applications[i];
      if (!a || typeof a.application_id !== "string" || !a.application_id ||
          typeof a.dev_id !== "string" || !a.dev_id ||
          STATUSES.indexOf(a.status) < 0 || !Array.isArray(a.scopes) ||
          ["on", "off_default"].indexOf(a.switch_state) < 0 ||
          (a.switch_state === "on" && a.status !== "approved") ||
          typeof a.created_at !== "number") bad();
      for (var k = 0; k < a.scopes.length; k++)
        if (ALLOWED.indexOf(a.scopes[k]) < 0) bad();
      var extra = [a.requested_scopes, a.granted_scopes];
      for (var e = 0; e < extra.length; e++) {
        if (extra[e] === undefined) continue;
        if (!Array.isArray(extra[e])) bad();
        for (var g = 0; g < extra[e].length; g++)
          if (ALLOWED.indexOf(extra[e][g]) < 0) bad();
      }
      if (a.status === "approved" && Array.isArray(a.granted_scopes) &&
          a.granted_scopes.length === 0) bad();
    }
    return r;
  }
  function validateReview(r) {
    if (!r || r.ok !== true || typeof r.application_id !== "string" ||
        !r.application_id || typeof r.dev_id !== "string" || !r.dev_id ||
        ["approved", "rejected", "suspended"].indexOf(r.status) < 0 ||
        r.switch !== "off_default" || r.interface_only !== true ||
        r.price !== null) bad();
    if (r.granted_scopes !== undefined) {
      if (!Array.isArray(r.granted_scopes)) bad();
      for (var i = 0; i < r.granted_scopes.length; i++)
        if (ALLOWED.indexOf(r.granted_scopes[i]) < 0) bad();
      if (r.status === "approved" && r.granted_scopes.length === 0) bad();
    }
    return r;
  }
  async function callApplications(fetchFn) {
    return validateApplications(await call("applications", [], fetchFn));
  }
  async function callReview(applicationId, decision, grantedScopes, fetchFn) {
    if (typeof grantedScopes === "function") { fetchFn = grantedScopes; grantedScopes = undefined; }
    if (typeof applicationId !== "string" || !applicationId.trim() ||
        ["approve", "reject", "suspend"].indexOf(decision) < 0) badReq();
    var args = [applicationId.trim(), decision];
    if (decision === "approve" && grantedScopes !== undefined) {
      checkScopes(grantedScopes);
      args.push(grantedScopes.slice());
    }
    var r = await call("review", args, fetchFn);
    if (r && r.ok === false) throw new Error(r.reason || "review_refused");
    return validateReview(r);
  }
  function validateSwitch(r) {
    if (!r || r.ok !== true || typeof r.application_id !== "string" ||
        !r.application_id || typeof r.dev_id !== "string" || !r.dev_id ||
        r.status !== "approved" ||
        ["on", "off_default"].indexOf(r.switch) < 0 ||
        r.interface_only !== true || r.price !== null) bad();
    return r;
  }
  async function callSetSwitch(applicationId, action, fetchFn) {
    if (typeof applicationId !== "string" || !applicationId.trim() ||
        ["open", "close"].indexOf(action) < 0) badReq();
    var r = await call("set_switch", [applicationId.trim(), action], fetchFn);
    if (r && r.ok === false) throw new Error(r.reason || "switch_refused");
    return validateSwitch(r);
  }
  function renderApplications(r) {
    validateApplications(r);
    if (r.applications.length === 0)
      return '<div class="row"><span>暂无开发者申请</span></div>';
    var st = { pending: "待审核", approved: "已批准", rejected: "已驳回", suspended: "已暂停" };
    return r.applications.map(function (a) {
      var btns = "";
      if (a.status === "pending")
        btns = (a.requested_scopes || a.scopes).map(function (x) {
          return '<label><input type="checkbox" checked data-dev-grant="' + esc(x) +
            '" data-app="' + esc(a.application_id) + '">授予' + esc(LABELS[x] || x) + "</label>";
        }).join("") +
          '<button type="button" data-dev-review="approve" data-app="' + esc(a.application_id) + '">批准</button>' +
               '<button type="button" data-dev-review="reject" data-app="' + esc(a.application_id) + '">驳回</button>';
      else if (a.status === "approved")
        btns = '<button type="button" data-dev-review="suspend" data-app="' + esc(a.application_id) + '">暂停</button>' +
          (a.switch_state === "on"
            ? '<button type="button" data-dev-switch="close" data-app="' + esc(a.application_id) + '">关闸</button>'
            : '<button type="button" data-dev-switch="open" data-app="' + esc(a.application_id) + '">开闸</button>');
      return '<div class="row"><span>' + esc(a.dev_id) + " · " + esc(st[a.status]) +
        (a.status === "approved" ? (a.switch_state === "on" ? " · 开关已开" : " · 开关关（默认）") : "") +
        '</span><span><span class="digest-note">' +
        esc((a.status === "approved" && a.granted_scopes ? a.granted_scopes : a.scopes)
          .map(function (x) { return LABELS[x] || x; }).join("、")) +
        "</span>" + btns + "</span></div>";
    }).join("") +
      '<p class="digest-note">审核与开闸只落账本 · 开关默认关 · 批准后管理员开闸才通</p>';
  }
  function renderApply(r) {
    validateApply(r);
    if (r.status === "pending") {
      return (
        '<div class="row"><span>' +
        esc(r.dev_id) +
        " · 待平台审核</span>" +
        '<span><span class="digest-note">' +
        esc(r.scopes.map(function (s) { return LABELS[s] || s; }).join("、")) +
        "</span></span></div>" +
        '<p class="digest-note">只接接口 · 开关默认关 · 无规模门槛 · 不碰总线/大脑本体/凭证/用户原始数据</p>'
      );
    }
    var why =
      r.reason === "COMPLIANCE_GATE"
        ? "未通过合规门"
        : r.reason === "FORBIDDEN_SCOPE"
          ? "含禁止范围"
          : "未通过能力门";
    return (
      '<div class="row"><span>' +
      esc(r.dev_id) +
      " · " +
      why +
      '</span></div><p class="digest-note">只接接口 · 开关默认关</p>'
    );
  }
  function renderInterface(r) {
    validateInterface(r);
    var st = { none: "未申请", pending: "待审核", approved: "已批准", rejected: "已驳回", suspended: "已暂停" }[
      r.application_status
    ];
    return (
      '<div class="row"><span>' +
      esc(r.dev_id) +
      (r.allowed ? " · 接口已开通</span>" : " · 接口未开通</span>") +
      '<span><span class="digest-note">' +
      esc(LABELS[r.scope] || r.scope) +
      " · 申请状态 " +
      esc(st) +
      "</span></span></div>" +
      '<p class="digest-note">' +
      (r.allowed ? "只接接口 · 开关已开 · 仅授予范围" : "只接接口 · 开关默认关 · 审核通过后仍须平台开闸") +
      "</p>"
    );
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<label>开发者标识 <input type="text" id="cockpit-developer-id" maxlength="80"></label>' +
      ALLOWED.map(function (s) {
        return (
          '<label><input type="checkbox" data-dev-scope="' +
          s +
          '"> ' +
          LABELS[s] +
          "</label>"
        );
      }).join("") +
      '<label><input type="checkbox" id="cockpit-developer-capability"> 能力达标</label>' +
      '<label><input type="checkbox" id="cockpit-developer-compliance"> 合规承诺</label>' +
      '<button type="button" id="cockpit-developer-apply">申请接入</button>' +
      '<button type="button" id="cockpit-developer-check">查接口状态</button>' +
      '<button type="button" id="cockpit-developer-apps">申请列表/审核</button>' +
      '<div id="cockpit-developer-result"></div>' +
      '<p class="digest-note">只接接口 · 开关默认关 · 不碰总线/大脑本体/凭证/用户原始数据</p>';
    var applyBtn = el.querySelector("#cockpit-developer-apply");
    var checkBtn = el.querySelector("#cockpit-developer-check");
    var appsBtn = el.querySelector("#cockpit-developer-apps");
    if (!applyBtn || !applyBtn.addEventListener || !checkBtn || !checkBtn.addEventListener ||
        !appsBtn || !appsBtn.addEventListener)
      return null;
    function devId() {
      var input = el.querySelector("#cockpit-developer-id");
      return input ? input.value : "";
    }
    function wire(btn, fn) {
      btn.addEventListener("click", async function () {
        var out = el.querySelector("#cockpit-developer-result");
        try {
          out.innerHTML = await fn();
          if (msgEl) msgEl.textContent = "";
        } catch (e) {
          out.innerHTML =
            '<div class="row"><span>开发者操作失败，已拦截显示</span></div>';
          if (msgEl) msgEl.textContent = zhError(e);
        }
      });
    }
    wire(applyBtn, async function () {
      var boxes = el.querySelectorAll("[data-dev-scope]");
      var scopes = [];
      for (var i = 0; i < boxes.length; i++)
        if (boxes[i].checked) scopes.push(boxes[i].getAttribute("data-dev-scope"));
      var cap = el.querySelector("#cockpit-developer-capability");
      var com = el.querySelector("#cockpit-developer-compliance");
      return renderApply(
        await callApply(devId(), !!(cap && cap.checked), !!(com && com.checked), scopes, fetchFn || fetch),
      );
    });
    wire(checkBtn, async function () {
      return renderInterface(await callInterface(devId(), "public_api", fetchFn || fetch));
    });
    wire(appsBtn, async function () {
      return renderApplications(await callApplications(fetchFn || fetch));
    });
    var resultEl = el.querySelector("#cockpit-developer-result");
    if (resultEl && resultEl.addEventListener) {
      resultEl.addEventListener("click", async function (ev) {
        var t = ev && ev.target;
        var decision = t && t.getAttribute && t.getAttribute("data-dev-review");
        var switchAction = t && t.getAttribute && t.getAttribute("data-dev-switch");
        if (!decision && !switchAction) return;
        try {
          if (switchAction) await callSetSwitch(t.getAttribute("data-app"), switchAction, fetchFn || fetch);
          else if (decision === "approve") {
            var boxes = resultEl.querySelectorAll("[data-dev-grant]");
            var granted = [];
            for (var i = 0; i < boxes.length; i++)
              if (boxes[i].checked && boxes[i].getAttribute("data-app") === t.getAttribute("data-app"))
                granted.push(boxes[i].getAttribute("data-dev-grant"));
            await callReview(t.getAttribute("data-app"), decision, granted, fetchFn || fetch);
          } else await callReview(t.getAttribute("data-app"), decision, fetchFn || fetch);
          resultEl.innerHTML = renderApplications(await callApplications(fetchFn || fetch));
          if (msgEl) msgEl.textContent = "";
        } catch (e) {
          if (msgEl) msgEl.textContent = zhError(e);
        }
      });
    }
    return el;
  }
  var api = {
    ALLOWED_SCOPES: ALLOWED,
    callApply: callApply,
    callInterface: callInterface,
    callApplications: callApplications,
    callReview: callReview,
    callSetSwitch: callSetSwitch,
    validateSwitch: validateSwitch,
    renderApplications: renderApplications,
    validateApplications: validateApplications,
    validateReview: validateReview,
    renderApply: renderApply,
    renderInterface: renderInterface,
    validateApply: validateApply,
    validateInterface: validateInterface,
    zhError: zhError, mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitDeveloper = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-developer");
    if (host) mount(host, document.getElementById("cockpit-developer-msg"));
  }
})();
