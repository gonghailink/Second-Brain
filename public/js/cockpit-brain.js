// Cockpit brain panel client (大脑栏目面板面).
// Navigate (own workspaces + entry counts, no content) and read
// (own-workspace entry by id) through /cockpit/api/call
// brain-article/* (session cookie, same origin). Backend scopes
// both to session workspaces; malformed payloads refused whole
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
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() { throw new Error("bad_brain_response"); }
  function validateNavigate(r) {
    if (!r || r.scope !== "session_workspaces" ||
        !Array.isArray(r.workspaces) ||
        typeof r.total_entries !== "number") bad();
    var sum = 0;
    for (var i = 0; i < r.workspaces.length; i++) {
      var w = r.workspaces[i];
      if (!w || typeof w.workspace_id !== "string" || !w.workspace_id ||
          typeof w.role !== "string" || !w.role ||
          !Number.isInteger(w.entries) || w.entries < 0) bad();
      sum += w.entries;
    }
    if (sum !== r.total_entries) bad();
    return r;
  }
  function validateEntry(r, id) {
    if (!r || r.ok !== true || r.id !== id || r.price !== null ||
        r.scope !== "session_workspaces" ||
        typeof r.content !== "string" || r.content.length > 4000 ||
        typeof r.truncated !== "boolean" ||
        (r.content.length < 4000 && r.truncated) ||
        typeof r.workspace_id !== "string" || !r.workspace_id ||
        (r.source !== null && typeof r.source !== "string")) bad();
    return r;
  }
  async function post(fetchFn, method, args) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "brain-article", method: method, args: args }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return j.result;
  }
  async function callNavigate(fetchFn) {
    return validateNavigate(await post(fetchFn, "navigate", []));
  }
  async function callRead(fetchFn, id) {
    var v = String(id == null ? "" : id).trim();
    if (!v) throw new Error("EMPTY_ID");
    if (v.length > 120) throw new Error("ID_TOO_LONG");
    return validateEntry(await post(fetchFn, "read", [v]), v);
  }
  function renderNavigate(r) {
    var rows = r.workspaces.length ? r.workspaces.map(function (w) {
      return '<div class="row"><span>' + esc(w.workspace_id) +
        '</span><span class="digest-note">' + esc(w.role) +
        " · 条目 " + esc(w.entries) + "</span></div>";
    }).join("") : '<div class="row"><span>暂无工作区</span></div>';
    return '<div class="row"><span>大脑导航</span><span class="digest-note">条目 ' +
      esc(r.total_entries) + " · 本人工作区</span></div>" + rows;
  }
  function renderEntry(r) {
    return '<div class="row"><span>' + esc(r.id) +
      '</span><span class="digest-note">' + esc(r.workspace_id) +
      (r.source ? " · " + esc(r.source) : "") +
      (r.truncated ? " · 已截断" : "") + " · 本人工作区</span></div>" +
      '<p class="digest-note">' + esc(r.content) + "</p>";
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<button type="button" id="cockpit-brain-nav">大脑导航</button> ' +
      '<label>条目ID <input id="cockpit-brain-id" type="text" placeholder="条目 id"></label> ' +
      '<button type="button" id="cockpit-brain-read">读条目</button>' +
      '<div id="cockpit-brain-result"></div>';
    function wire(btnId, fn) {
      var btn = el.querySelector(btnId);
      if (!btn || !btn.addEventListener) return;
      btn.addEventListener("click", async function () {
        var out = el.querySelector("#cockpit-brain-result");
        try {
          var p = fn();
          var r = await (typeof window !== "undefined" && window.CockpitSounds
            ? window.CockpitSounds.outcome(p) : p);
          out.innerHTML = r.html;
          if (msgEl) msgEl.textContent = "";
        } catch (e) {
          out.innerHTML = '<div class="row"><span>大脑面失败，已拦截显示</span></div>';
          if (msgEl) msgEl.textContent = zhError(e);
        }
      });
    }
    wire("#cockpit-brain-nav", async function () {
      return { html: renderNavigate(await callNavigate(fetchFn || fetch)) };
    });
    wire("#cockpit-brain-read", async function () {
      var id = el.querySelector("#cockpit-brain-id").value;
      return { html: renderEntry(await callRead(fetchFn || fetch, id)) };
    });
    return el;
  }
  var api = { callNavigate: callNavigate, callRead: callRead,
    renderNavigate: renderNavigate, renderEntry: renderEntry,
    validateNavigate: validateNavigate, validateEntry: validateEntry, zhError: zhError, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitBrain = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-brain");
    if (host) mount(host, document.getElementById("cockpit-brain-msg"));
  }
})();
