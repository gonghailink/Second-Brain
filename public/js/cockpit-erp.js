// Cockpit ERP panel client (ERP工单栏目面板面).
// Semi-auto work orders through /cockpit/api/call erp/* (session
// cookie, same origin; backend scopes to the session user's
// workspaces, approve/reject admin-only, reserved matters never
// auto). Backend refusals surface as-is — never fake success.
// Malformed payloads are refused whole (fail-closed). No polling,
// no keys, price stays null.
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
  var STATES = {
    erp_order_created: "已建单",
    erp_order_assigned: "已指派",
    erp_order_advanced: "已推进",
    erp_order_approved: "已批准",
    erp_order_rejected: "已驳回",
  };
  var ACTIONS = {
    assign: "erp_order_assigned",
    advance: "erp_order_advanced",
    approve: "erp_order_approved",
    reject: "erp_order_rejected",
  };
  var ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{2,79}$/;
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() {
    throw new Error("bad_erp_response");
  }
  function validateOrder(r, expectState, expectId) {
    if (
      !r ||
      r.ok !== true ||
      !STATES[r.state] ||
      (expectState && r.state !== expectState) ||
      typeof r.order_id !== "string" ||
      !ID_RE.test(r.order_id) ||
      (expectId && r.order_id !== expectId) ||
      typeof r.event_id !== "string" ||
      !r.event_id ||
      r.price !== null
    )
      bad();
    return r;
  }
  function validateAudit(r) {
    if (
      !r ||
      !Array.isArray(r.events) ||
      !Array.isArray(r.tiers) ||
      r.tiers.indexOf("semi_auto") < 0 ||
      r.reserved_never_auto !== true ||
      r.self_approve_denied !== true ||
      r.scope !== "session_workspaces"
    )
      bad();
    for (var i = 0; i < r.events.length; i++) {
      var e = r.events[i];
      if (
        !e ||
        typeof e.id !== "string" ||
        typeof e.event !== "string" ||
        typeof e.created_at !== "number"
      )
        bad();
    }
    return r;
  }
  async function call(fetchFn, method, args) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "erp", method: method, args: args }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    // Write faces report refusal inside result ({ok:false,reason});
    // surface it, never render it as success.
    if (j.result && j.result.ok === false)
      throw new Error(j.result.reason || "erp_refused");
    return j.result;
  }
  async function callCreate(fetchFn, title) {
    var t = String(title == null ? "" : title).trim();
    if (!t) throw new Error("EMPTY_TITLE");
    if (t.length > 120) throw new Error("TITLE_TOO_LONG");
    return validateOrder(
      await call(fetchFn, "create", [t]),
      "erp_order_created",
      null,
    );
  }
  async function callTransition(fetchFn, action, orderId, assignee) {
    if (!ACTIONS[action]) throw new Error("BAD_ACTION");
    var id = String(orderId == null ? "" : orderId).trim();
    if (!ID_RE.test(id)) throw new Error("BAD_ORDER_ID");
    var args = [id];
    var who = String(assignee == null ? "" : assignee).trim();
    if (who) args.push(who.slice(0, 120));
    return validateOrder(
      await call(fetchFn, action, args),
      ACTIONS[action],
      id,
    );
  }
  async function callAudit(fetchFn, limit) {
    var n =
      typeof limit === "number" && isFinite(limit)
        ? Math.min(Math.max(Math.floor(limit), 1), 200)
        : 50;
    return validateAudit(await call(fetchFn, "audit_log", [n]));
  }
  function renderOrder(r) {
    return (
      '<div class="row"><span>工单 ' +
      esc(r.order_id) +
      '</span><span><span class="badge lit">' +
      esc(STATES[r.state]) +
      '</span> <span class="digest-note">半自动 · 保留事项永不自动</span></span></div>'
    );
  }
  function renderAudit(r) {
    var rows = r.events
      .map(function (e) {
        return (
          '<div class="row"><span>' +
          esc(STATES[e.event] || e.event) +
          '</span><span class="digest-note">' +
          esc(e.actor_id || "") +
          " · " +
          esc(new Date(e.created_at).toLocaleString("zh-CN")) +
          "</span></div>"
        );
      })
      .join("");
    return (
      rows +
      '<p class="digest-note">半自动工单 · 保留事项永不自动 · 自批禁止</p>'
    );
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<label>工单标题 <input id="cockpit-erp-title" type="text" placeholder="要办的事"></label> ' +
      '<button type="button" id="cockpit-erp-create">建单</button> ' +
      '<label>工单号 <input id="cockpit-erp-order" type="text" placeholder="erp-…"></label> ' +
      '<button type="button" data-erp-action="assign">指派</button> ' +
      '<button type="button" data-erp-action="advance">推进</button> ' +
      '<button type="button" data-erp-action="approve">批准</button> ' +
      '<button type="button" data-erp-action="reject">驳回</button> ' +
      '<button type="button" id="cockpit-erp-audit">审计</button>' +
      '<div id="cockpit-erp-result"></div>';
    var out = el.querySelector("#cockpit-erp-result");
    function show(promise, render) {
      promise
        .then(function (r) {
          out.innerHTML = render(r);
          if (msgEl) msgEl.textContent = "";
        })
        .catch(function (e) {
          out.innerHTML =
            '<div class="row"><span>工单操作失败，已拦截显示</span></div>';
          if (msgEl) msgEl.textContent = zhError(e);
        });
    }
    var createBtn = el.querySelector("#cockpit-erp-create");
    if (!createBtn || !createBtn.addEventListener) return null;
    createBtn.addEventListener("click", function () {
      show(
        callCreate(fetchFn || fetch, el.querySelector("#cockpit-erp-title").value),
        renderOrder,
      );
    });
    var btns = el.querySelectorAll("[data-erp-action]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function () {
        show(
          callTransition(
            fetchFn || fetch,
            this.getAttribute("data-erp-action"),
            el.querySelector("#cockpit-erp-order").value,
          ),
          renderOrder,
        );
      });
    }
    el.querySelector("#cockpit-erp-audit").addEventListener("click", function () {
      show(callAudit(fetchFn || fetch), renderAudit);
    });
    return el;
  }
  var api = {
    STATES: STATES,
    ACTIONS: ACTIONS,
    callCreate: callCreate,
    callTransition: callTransition,
    callAudit: callAudit,
    renderOrder: renderOrder,
    renderAudit: renderAudit,
    validateOrder: validateOrder,
    validateAudit: validateAudit,
    zhError: zhError, mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitErp = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-erp");
    if (host) mount(host, document.getElementById("cockpit-erp-msg"));
  }
})();
