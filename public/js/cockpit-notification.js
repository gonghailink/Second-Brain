// Cockpit notification panel client (通知栏目面板面).
// Inbox + unread count through /cockpit/api/call notification/*
// (session cookie, same origin, scoped to the session user's
// workspaces, other actors' events only). Metadata only — event
// payload/content never leaves the backend. Read state is real:
// ack writes the insert-only notification_ack ledger (batch11)
// and inbox/unread read it back, so 已读 rows leave 未读数.
// Malformed
// payloads refused whole (fail-closed). No auto-polling, no
// keys, price stays null.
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
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() { throw new Error("bad_notification_response"); }
  function isCount(v) { return typeof v === "number" && isFinite(v) && v >= 0; }
  function validateInbox(r) {
    if (!r || !Array.isArray(r.inbox) || !isCount(r.limit) ||
        r.read_state !== "ack_ledger" ||
        r.scope !== "session_workspaces") bad();
    for (var i = 0; i < r.inbox.length; i++) {
      var e = r.inbox[i];
      if (!e || typeof e.id !== "string" || !e.id ||
          typeof e.entry_id !== "string" ||
          typeof e.actor_id !== "string" ||
          typeof e.event !== "string" || !e.event ||
          typeof e.read !== "boolean" ||
          !isCount(e.created_at)) bad();
    }
    return r;
  }
  function validateUnread(r) {
    if (!r || !isCount(r.unread) || !isCount(r.since) ||
        r.read_state !== "ack_ledger" ||
        r.scope !== "session_workspaces") bad();
    return r;
  }
  async function call(fetchFn, method, args) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "notification", method: method, args: args }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    if (j.result && j.result.ok === false)
      throw new Error(j.result.reason || "notification_refused");
    return j.result;
  }
  async function callInbox(fetchFn, limit) {
    var n = typeof limit === "number" && isFinite(limit)
      ? Math.min(Math.max(Math.floor(limit), 1), 200) : 50;
    return validateInbox(await call(fetchFn, "list_inbox", [n]));
  }
  async function callUnread(fetchFn, since) {
    if (typeof since !== "number" || !isFinite(since) || since < 0)
      throw new Error("BAD_SINCE");
    return validateUnread(await call(fetchFn, "unread", [Math.floor(since)]));
  }
  function renderInbox(r) {
    if (!r.inbox.length)
      return '<div class="row"><span>暂无通知</span></div>';
    return r.inbox.map(function (e) {
      return '<div class="row"><span>' + esc(e.event) +
        '</span><span class="digest-note">' + esc(e.actor_id) + " · " +
        esc(new Date(e.created_at).toLocaleString("zh-CN")) + " · " +
        (e.read ? "已读" : "未读") + "</span>" +
        (e.read ? "" :
          '<button type="button" data-ack="' + esc(e.id) + '">标为已读</button>') +
        "</div>";
    }).join("");
  }
  function validateAck(r, id) {
    if (!r || r.ok !== true || r.ack_event_id !== id ||
        typeof r.event_id !== "string" || !r.event_id) bad();
    return r;
  }
  async function callAck(fetchFn, id) {
    if (typeof id !== "string" || !id) throw new Error("BAD_ID");
    return validateAck(await call(fetchFn, "ack", [id]), id);
  }
  function renderUnread(r) {
    return '<div class="row"><span><span class="badge lit">未读 ' +
      esc(r.unread) + '</span></span><span class="digest-note">' +
      "近24小时窗口 · 已读不计</span></div>";
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<button type="button" id="cockpit-notification-unread">未读数</button> ' +
      '<button type="button" id="cockpit-notification-inbox">通知收件箱</button>' +
      '<div id="cockpit-notification-result"></div>';
    var out = el.querySelector("#cockpit-notification-result");
    function show(promise, render) {
      promise.then(function (r) {
        out.innerHTML = render(r);
        if (msgEl) msgEl.textContent = "";
      }).catch(function (e) {
        out.innerHTML = '<div class="row"><span>通知读取失败，已拦截显示</span></div>';
        if (msgEl) msgEl.textContent = zhError(e);
      });
    }
    var unreadBtn = el.querySelector("#cockpit-notification-unread");
    if (!unreadBtn || !unreadBtn.addEventListener) return null;
    unreadBtn.addEventListener("click", function () {
      show(callUnread(fetchFn || fetch, Date.now() - 86400000), renderUnread);
    });
    el.querySelector("#cockpit-notification-inbox").addEventListener("click", function () {
      show(callInbox(fetchFn || fetch, 50), renderInbox);
    });
    out.addEventListener("click", function (ev) {
      var btn = ev.target && ev.target.closest
        ? ev.target.closest("[data-ack]") : null;
      if (!btn) return;
      var id = btn.getAttribute("data-ack");
      show(callAck(fetchFn || fetch, id).then(function () {
        return callInbox(fetchFn || fetch, 50);
      }), renderInbox);
    });
    return el;
  }
  var api = { callInbox: callInbox, callUnread: callUnread, callAck: callAck,
    renderInbox: renderInbox, renderUnread: renderUnread,
    validateInbox: validateInbox, validateUnread: validateUnread, zhError: zhError, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitNotification = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-notification");
    if (host) mount(host, document.getElementById("cockpit-notification-msg"));
  }
})();
