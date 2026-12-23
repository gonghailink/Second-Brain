// Cockpit semantic panel client (语义栏目面板面).
// Search through /cockpit/api/call semantic-column/search (session
// cookie, same origin, own workspaces only). Embedding is degraded:
// backend honestly labels keyword fallback, model_hops 0 — this face
// never claims semantic ranking. Malformed payloads refused whole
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
  function bad() { throw new Error("bad_semantic_response"); }
  function validateSearch(r, query) {
    if (!r || r.query !== query ||
        r.degraded !== "embedding_degraded_keyword_fallback" ||
        r.model_hops !== 0 || r.scope !== "session_workspaces" ||
        !Array.isArray(r.hits) || r.count !== r.hits.length) bad();
    for (var i = 0; i < r.hits.length; i++) {
      var h = r.hits[i];
      if (!h || typeof h.id !== "string" || !h.id ||
          typeof h.title !== "string" ||
          (h.source !== null && typeof h.source !== "string") ||
          typeof h.created_at !== "number") bad();
    }
    return r;
  }
  async function callSearch(fetchFn, query) {
    var q = String(query == null ? "" : query).trim();
    if (!q) throw new Error("EMPTY_QUERY");
    if (q.length > 500) throw new Error("QUERY_TOO_LONG");
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "semantic-column", method: "search", args: [q, 20] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateSearch(j.result, q);
  }
  function renderSearch(r) {
    var rows = r.hits.length ? r.hits.map(function (h) {
      return '<div class="row"><span>' + esc(h.title || "(untitled)") +
        '</span><span class="digest-note">' + esc(h.source || "未标来源") +
        " · " + esc(h.id) + "</span></div>";
    }).join("") : '<div class="row"><span>暂无命中</span></div>';
    return '<div class="row"><span>' + esc(r.query) +
      '</span><span><span class="badge lock">语义降级 · 关键词</span> ' +
      '<span class="digest-note">命中 ' + esc(r.count) +
      " · 仅本人工作区</span></span></div>" + rows +
      '<p class="digest-note">embedding 降级中，关键词回退 · 非语义排序</p>';
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<label>搜索 <input id="cockpit-semantic-q" type="text" placeholder="搜自己的大脑"></label> ' +
      '<button type="button" id="cockpit-semantic-go">语义搜索</button>' +
      '<div id="cockpit-semantic-result"></div>';
    var btn = el.querySelector("#cockpit-semantic-go");
    if (!btn || !btn.addEventListener) return null;
    btn.addEventListener("click", async function () {
      var q = el.querySelector("#cockpit-semantic-q").value;
      var out = el.querySelector("#cockpit-semantic-result");
      try {
        var p = callSearch(fetchFn || fetch, q);
        var r = await (typeof window !== "undefined" && window.CockpitSounds
          ? window.CockpitSounds.outcome(p) : p);
        out.innerHTML = renderSearch(r);
        if (msgEl) msgEl.textContent = "";
      } catch (e) {
        out.innerHTML = '<div class="row"><span>语义搜索失败，已拦截显示</span></div>';
        if (msgEl) msgEl.textContent = zhError(e);
      }
    });
    return el;
  }
  var api = { callSearch: callSearch, renderSearch: renderSearch, validateSearch: validateSearch, zhError: zhError, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitSemantic = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-semantic");
    if (host) mount(host, document.getElementById("cockpit-semantic-msg"));
  }
})();
