// Cockpit notification panel client (通知栏目面板面).
// Inbox + unread count through /cockpit/api/call notification/*
// (session cookie, same origin, scoped to the session user's
// workspaces, other actors' events only). Metadata only — event
// payload/content never leaves the backend. No read-state table
// yet: unread is an honest since-window count (default 24h) and
// the panel says so, never faking read/ack state. Malformed
// payloads refused whole (fail-closed). No auto-polling, no
// keys, price stays null.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() { throw new Error("bad_notification_response"); }
  function isCount(v) { return typeof v === "number" && isFinite(v) && v >= 0; }
  function validateInbox(r) {
    if (!r || !Array.isArray(r.inbox) || !isCount(r.limit) ||
        r.scope !== "session_workspaces") bad();
    for (var i = 0; i < r.inbox.length; i++) {
      var e = r.inbox[i];
      if (!e || typeof e.id !== "string" || !e.id ||
          typeof e.entry_id !== "string" ||
          typeof e.actor_id !== "string" ||
          typeof e.event !== "string" || !e.event ||
          !isCount(e.created_at)) bad();
    }
    return r;
  }
  function validateUnread(r) {
    if (!r || !isCount(r.unread) || !isCount(r.since) ||
        r.read_state !== "no_table_yet_since_window" ||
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
        esc(new Date(e.created_at).toLocaleString("zh-CN")) + "</span></div>";
    }).join("");
  }
  function renderUnread(r) {
    return '<div class="row"><span><span class="badge lit">未读 ' +
      esc(r.unread) + '</span></span><span class="digest-note">' +
      "近24小时窗口 · 已读状态待接</span></div>";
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
        out.innerHTML = '<div class="row"><span>通知读取失败（fail-closed）</span></div>';
        if (msgEl) msgEl.textContent = "契约失败 fail-closed：" + e.message;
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
    return el;
  }
  var api = { callInbox: callInbox, callUnread: callUnread,
    renderInbox: renderInbox, renderUnread: renderUnread,
    validateInbox: validateInbox, validateUnread: validateUnread, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitNotification = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-notification");
    if (host) mount(host, document.getElementById("cockpit-notification-msg"));
  }
})();
