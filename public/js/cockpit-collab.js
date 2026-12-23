// Cockpit collab-chat panel client (协同栏目面板面).
// Status light + metadata poll through /cockpit/api/call
// collab-chat/* (session cookie, same origin, scoped to the
// session user's workspaces). Production is 2-minute ledger
// polling, NOT realtime — the panel says so and never fakes a
// live light. Event payload/content never leaves the backend;
// only metadata rows render. Malformed payloads refused whole
// (fail-closed). No auto-polling, no keys, price stays null.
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
  var LIGHTS = {
    green: "协同活跃",
    yellow: "活动已久",
    grey: "暂无活动",
  };
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() { throw new Error("bad_collab_response"); }
  function isCount(v) { return typeof v === "number" && isFinite(v) && v >= 0; }
  function validateStatus(r) {
    if (!r || !LIGHTS[r.light] || !isCount(r.members) ||
        !isCount(r.workspaces) ||
        !(r.latest_at === null || isCount(r.latest_at)) ||
        r.realtime !== false || r.poll_interval !== "2min_ledger" ||
        r.scope !== "session_workspaces") bad();
    return r;
  }
  function validatePoll(r) {
    if (!r || !Array.isArray(r.events) || !isCount(r.cursor) ||
        !isCount(r.limit) || r.scope !== "session_workspaces") bad();
    for (var i = 0; i < r.events.length; i++) {
      var e = r.events[i];
      if (!e || typeof e.id !== "string" || !e.id ||
          typeof e.entry_id !== "string" ||
          typeof e.actor_id !== "string" ||
          typeof e.event !== "string" || !e.event ||
          !isCount(e.created_at)) bad();
    }
    return r;
  }
  async function call(fetchFn, method, args) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "collab-chat", method: method, args: args }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    if (j.result && j.result.ok === false)
      throw new Error(j.result.reason || "collab_refused");
    return j.result;
  }
  async function callStatus(fetchFn) {
    return validateStatus(await call(fetchFn, "status_light", []));
  }
  async function callPoll(fetchFn, since, limit) {
    if (typeof since !== "number" || !isFinite(since) || since < 0)
      throw new Error("BAD_CURSOR");
    var n = typeof limit === "number" && isFinite(limit)
      ? Math.min(Math.max(Math.floor(limit), 1), 200) : 50;
    return validatePoll(await call(fetchFn, "poll", [Math.floor(since), n]));
  }
  function renderStatus(r) {
    var latest = r.latest_at === null
      ? "无活动记录"
      : "最近活动 " + new Date(r.latest_at).toLocaleString("zh-CN");
    return '<div class="row"><span><span class="badge lit">' +
      esc(LIGHTS[r.light]) + "</span> 成员 " + esc(r.members) +
      " · 工作区 " + esc(r.workspaces) + '</span><span class="digest-note">' +
      esc(latest) + " · 2分钟轮询 · 非实时</span></div>";
  }
  function renderPoll(r) {
    var msgs = Array.isArray(r.messages) ? r.messages : [];
    var head = msgs.map(function (m) {
      return '<div class="row"><span>' + esc(m.body) +
        '</span><span class="digest-note">' + esc(m.author_id) + " · " +
        esc(new Date(m.created_at).toLocaleString("zh-CN")) + "</span></div>";
    }).join("");
    if (!r.events.length)
      return head || '<div class="row"><span>暂无协同事件</span></div>';
    return head + r.events.map(function (e) {
      return '<div class="row"><span>' + esc(e.event) +
        '</span><span class="digest-note">' + esc(e.actor_id) + " · " +
        esc(new Date(e.created_at).toLocaleString("zh-CN")) + "</span></div>";
    }).join("");
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<button type="button" id="cockpit-collab-status">协同状态</button> ' +
      '<button type="button" id="cockpit-collab-poll">最近事件</button>' +
      '<div><input id="cockpit-collab-channel" placeholder="频道号（新建后自动填）" />' +
      '<button type="button" id="cockpit-collab-create">新建频道</button>' +
      '<button type="button" id="cockpit-collab-join">加入</button></div>' +
      '<div><input id="cockpit-collab-body" placeholder="写一条协同消息" />' +
      '<button type="button" id="cockpit-collab-post">发送</button></div>' +
      '<div id="cockpit-collab-result"></div>';
    var out = el.querySelector("#cockpit-collab-result");
    function show(promise, render) {
      promise.then(function (r) {
        out.innerHTML = render(r);
        if (msgEl) msgEl.textContent = "";
      }).catch(function (e) {
        out.innerHTML = '<div class="row"><span>协同读取失败，已拦截显示</span></div>';
        if (msgEl) msgEl.textContent = zhError(e);
      });
    }
    var statusBtn = el.querySelector("#cockpit-collab-status");
    if (!statusBtn || !statusBtn.addEventListener) return null;
    statusBtn.addEventListener("click", function () {
      show(callStatus(fetchFn || fetch), renderStatus);
    });
    el.querySelector("#cockpit-collab-poll").addEventListener("click", function () {
      show(callPoll(fetchFn || fetch, 0, 50), renderPoll);
    });
    var channelEl = el.querySelector("#cockpit-collab-channel");
    var bodyEl = el.querySelector("#cockpit-collab-body");
    function note(text) {
      out.innerHTML = '<div class="row"><span>' + esc(text) + "</span></div>";
    }
    el.querySelector("#cockpit-collab-create").addEventListener("click", function () {
      call(fetchFn || fetch, "create_channel", ["驾驶舱协同"]).then(function (r) {
        if (channelEl) channelEl.value = r.channel_id;
        note("频道已建：" + r.channel_id);
      }).catch(function (e) { if (msgEl) msgEl.textContent = zhError(e); });
    });
    el.querySelector("#cockpit-collab-join").addEventListener("click", function () {
      call(fetchFn || fetch, "join", [channelEl ? channelEl.value : ""]).then(function () {
        note("已加入频道");
      }).catch(function (e) { if (msgEl) msgEl.textContent = zhError(e); });
    });
    el.querySelector("#cockpit-collab-post").addEventListener("click", function () {
      call(fetchFn || fetch, "post", [channelEl ? channelEl.value : "", bodyEl ? bodyEl.value : ""]).then(function () {
        if (bodyEl) bodyEl.value = "";
        show(callPoll(fetchFn || fetch, 0, 50), renderPoll);
      }).catch(function (e) { if (msgEl) msgEl.textContent = zhError(e); });
    });
    return el;
  }
  var api = { LIGHTS: LIGHTS, callStatus: callStatus, callPoll: callPoll,
    renderStatus: renderStatus, renderPoll: renderPoll,
    validateStatus: validateStatus, validatePoll: validatePoll, zhError: zhError, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitCollab = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-collab");
    if (host) mount(host, document.getElementById("cockpit-collab-msg"));
  }
})();
