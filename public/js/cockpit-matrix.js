// Cockpit matrix-social panel client (矩阵栏目面板面).
// Groups/members/posts through /cockpit/api/call matrix-social/*
// (session cookie, same origin). Switch default-off ruling
// 2026-12-19: member writes need matrix_social entitlement,
// backend refusal (needs_entitlement) surfaces as-is, never fake
// success. Third-party AI labelled/restricted/auditable/removable,
// user keys stay user-layer never bus. Malformed payloads refused
// whole (fail-closed). No polling, no keys, price stays null.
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
  var EVENTS = {
    matrix_group_created: "已建群",
    matrix_member_added: "已加成员",
    matrix_member_removed: "已移成员",
    matrix_group_posted: "已发帖",
  };
  var ACTIONS = { add_member: "已加成员", remove_member: "已移成员", post: "已发帖" };
  var ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{2,79}$/;
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() { throw new Error("bad_matrix_response"); }
  function validateWrite(r, expectId) {
    if (!r || r.ok !== true || typeof r.group_id !== "string" ||
        !ID_RE.test(r.group_id) || (expectId && r.group_id !== expectId) ||
        typeof r.event_id !== "string" || !r.event_id || r.price !== null) bad();
    return r;
  }
  function validateAudit(r) {
    if (!r || r.switch !== "off_default" || !Array.isArray(r.circles) ||
        r.circles.join(",") !== "platform,vendor,user" ||
        r.third_party_ai !== "labelled_restricted_auditable_removable" ||
        r.key_storage !== "user_layer_never_bus" ||
        !Array.isArray(r.events) || r.scope !== "session_workspaces") bad();
    for (var i = 0; i < r.events.length; i++) {
      var e = r.events[i];
      if (!e || typeof e.id !== "string" || typeof e.event !== "string" ||
          typeof e.created_at !== "number") bad();
    }
    return r;
  }
  async function call(fetchFn, method, args) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "matrix-social", method: method, args: args }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    if (j.result && j.result.ok === false)
      throw new Error(j.result.reason || "matrix_refused");
    return j.result;
  }
  async function callCreateGroup(fetchFn, name) {
    var n = String(name == null ? "" : name).trim();
    if (!n) throw new Error("EMPTY_NAME");
    if (n.length > 80) throw new Error("NAME_TOO_LONG");
    var r = validateWrite(await call(fetchFn, "create_group", [n]), null);
    if (typeof r.name !== "string" || !r.name) bad();
    return r;
  }
  function groupId(v) {
    var id = String(v == null ? "" : v).trim();
    if (!ID_RE.test(id)) throw new Error("BAD_GROUP_ID");
    return id;
  }
  async function callMember(fetchFn, action, gid, target) {
    if (action !== "add_member" && action !== "remove_member")
      throw new Error("BAD_ACTION");
    var id = groupId(gid);
    var t = String(target == null ? "" : target).trim();
    if (!t) throw new Error("EMPTY_TARGET");
    return validateWrite(await call(fetchFn, action, [id, t.slice(0, 120)]), id);
  }
  async function callPost(fetchFn, gid, text) {
    var id = groupId(gid);
    var t = String(text == null ? "" : text).trim();
    if (!t) throw new Error("EMPTY_TEXT");
    if (t.length > 500) throw new Error("TEXT_TOO_LONG");
    return validateWrite(await call(fetchFn, "post", [id, t]), id);
  }
  async function callAudit(fetchFn, limit) {
    var n = typeof limit === "number" && isFinite(limit)
      ? Math.min(Math.max(Math.floor(limit), 1), 200) : 50;
    return validateAudit(await call(fetchFn, "audit_log", [n]));
  }
  function renderGroup(r) {
    return '<div class="row"><span>群 ' + esc(r.name) + "（" + esc(r.group_id) +
      '）</span><span><span class="badge lit">已建群</span> ' +
      '<span class="digest-note">开关默认关 · 会员开通才可用</span></span></div>';
  }
  function renderWrite(r, action) {
    return '<div class="row"><span>群 ' + esc(r.group_id) +
      '</span><span><span class="badge lit">' + esc(ACTIONS[action] || "已完成") +
      '</span></span></div>';
  }
  function renderAudit(r) {
    var rows = r.events.map(function (e) {
      return '<div class="row"><span>' + esc(EVENTS[e.event] || e.event) +
        '</span><span class="digest-note">' + esc(e.actor_id || "") + " · " +
        esc(new Date(e.created_at).toLocaleString("zh-CN")) + "</span></div>";
    }).join("");
    return rows + '<p class="digest-note">开关默认关 · 三圈分级 · 第三方AI标明身份受限可审计可移除 · 钥匙存用户层不进总线</p>';
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<label>群名 <input id="cockpit-matrix-name" type="text" placeholder="群名称"></label> ' +
      '<button type="button" id="cockpit-matrix-create">建群</button> ' +
      '<label>群号 <input id="cockpit-matrix-group" type="text" placeholder="grp-…"></label> ' +
      '<label>成员/帖文 <input id="cockpit-matrix-arg" type="text" placeholder="成员号或帖文"></label> ' +
      '<button type="button" data-matrix-action="add_member">加成员</button> ' +
      '<button type="button" data-matrix-action="remove_member">移成员</button> ' +
      '<button type="button" data-matrix-action="post">发帖</button> ' +
      '<button type="button" id="cockpit-matrix-audit">审计</button>' +
      '<div id="cockpit-matrix-result"></div>';
    var out = el.querySelector("#cockpit-matrix-result");
    function show(promise, render) {
      promise.then(function (r) {
        out.innerHTML = render(r);
        if (msgEl) msgEl.textContent = "";
      }).catch(function (e) {
        out.innerHTML = '<div class="row"><span>矩阵操作失败，已拦截显示</span></div>';
        if (msgEl) msgEl.textContent = zhError(e);
      });
    }
    var createBtn = el.querySelector("#cockpit-matrix-create");
    if (!createBtn || !createBtn.addEventListener) return null;
    createBtn.addEventListener("click", function () {
      show(callCreateGroup(fetchFn || fetch, el.querySelector("#cockpit-matrix-name").value), renderGroup);
    });
    var btns = el.querySelectorAll("[data-matrix-action]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function () {
        var action = this.getAttribute("data-matrix-action");
        var gid = el.querySelector("#cockpit-matrix-group").value;
        var arg = el.querySelector("#cockpit-matrix-arg").value;
        show(action === "post"
          ? callPost(fetchFn || fetch, gid, arg)
          : callMember(fetchFn || fetch, action, gid, arg),
          function (r) { return renderWrite(r, action); });
      });
    }
    el.querySelector("#cockpit-matrix-audit").addEventListener("click", function () {
      show(callAudit(fetchFn || fetch), renderAudit);
    });
    return el;
  }
  var api = { EVENTS: EVENTS, ACTIONS: ACTIONS, callCreateGroup: callCreateGroup,
    callMember: callMember, callPost: callPost, callAudit: callAudit,
    renderGroup: renderGroup, renderWrite: renderWrite, renderAudit: renderAudit,
    validateWrite: validateWrite, validateAudit: validateAudit, zhError: zhError, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitMatrix = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-matrix");
    if (host) mount(host, document.getElementById("cockpit-matrix-msg"));
  }
})();
