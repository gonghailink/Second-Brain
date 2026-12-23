// Cockpit guanshi panel client (观势栏目面板面).
// Team-internal screening Q&A through /cockpit/api/call guanshi/ask
// (session cookie, same origin). Backend returns keyword evidence
// metadata only (embedding degraded, honestly labelled), verdict
// always 待补, helmsman final pending — never a final verdict,
// never raw content. Malformed payloads refused whole
// (fail-closed). No polling, no keys.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() { throw new Error("bad_guanshi_response"); }
  function validateAsk(r, question) {
    if (!r || r.question !== question || r.verdict !== "待补" ||
        r.screening_only !== true || r.helmsman_final !== "pending" ||
        r.scope !== "session_workspaces_team_internal" ||
        typeof r.independent_sources !== "number" ||
        !Array.isArray(r.sources) || !Array.isArray(r.missing_signals) ||
        !Array.isArray(r.reasons)) bad();
    var seen = {};
    for (var i = 0; i < r.sources.length; i++) {
      var s = r.sources[i];
      if (!s || typeof s.id !== "string" || !s.id ||
          (s.source !== null && typeof s.source !== "string") ||
          typeof s.created_at !== "number") bad();
      if (s.source) seen[s.source] = true;
    }
    if (Object.keys(seen).length !== r.independent_sources) bad();
    return r;
  }
  async function callAsk(fetchFn, question) {
    var q = String(question == null ? "" : question).trim();
    if (!q) throw new Error("EMPTY_QUESTION");
    if (q.length > 500) throw new Error("QUESTION_TOO_LONG");
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "guanshi", method: "ask", args: [q, 20] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateAsk(j.result, q);
  }
  function renderAsk(r) {
    var rows = r.sources.length ? r.sources.map(function (s) {
      return '<div class="row"><span>' + esc(s.source || "未标来源") +
        '</span><span class="digest-note">' + esc(s.id) + "</span></div>";
    }).join("") : '<div class="row"><span>暂无证据</span></div>';
    return '<div class="row"><span>' + esc(r.question) +
      '</span><span><span class="badge lock">待补 · 黄</span> ' +
      '<span class="digest-note">独立来源 ' + esc(r.independent_sources) +
      "/3 · 团队内部筛查 · 掌舵人终裁待定</span></span></div>" + rows +
      (r.missing_signals.length
        ? '<p class="digest-note">缺信号：' + esc(r.missing_signals.join(" · ")) + "</p>"
        : "") +
      '<p class="digest-note">语义降级关键词证据 · 不出原文 · 非最终判定</p>';
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<label>问题 <input id="cockpit-guanshi-q" type="text" placeholder="问观势（团队内部）"></label> ' +
      '<button type="button" id="cockpit-guanshi-go">观势筛查</button>' +
      '<div id="cockpit-guanshi-result"></div>';
    var btn = el.querySelector("#cockpit-guanshi-go");
    if (!btn || !btn.addEventListener) return null;
    btn.addEventListener("click", async function () {
      var q = el.querySelector("#cockpit-guanshi-q").value;
      var out = el.querySelector("#cockpit-guanshi-result");
      try {
        var p = callAsk(fetchFn || fetch, q);
        var r = await (typeof window !== "undefined" && window.CockpitSounds
          ? window.CockpitSounds.outcome(p) : p);
        out.innerHTML = renderAsk(r);
        if (msgEl) msgEl.textContent = "";
      } catch (e) {
        out.innerHTML = '<div class="row"><span>观势筛查失败（fail-closed）</span></div>';
        if (msgEl) msgEl.textContent = "契约失败 fail-closed：" + e.message;
      }
    });
    return el;
  }
  var api = { callAsk: callAsk, renderAsk: renderAsk, validateAsk: validateAsk, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitGuanshi = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-guanshi");
    if (host) mount(host, document.getElementById("cockpit-guanshi-msg"));
  }
})();
