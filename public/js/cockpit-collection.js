// Cockpit collection panel client (采集栏目面板面).
// Catalogue through /cockpit/api/call collection/catalogue
// (session cookie, same origin; backend scopes to the session
// user's workspaces). Read face only — ignition stays commander
// order, this panel never triggers collection. Malformed
// payloads refused whole (fail-closed). No polling, no keys.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() {
    throw new Error("bad_collection_response");
  }
  function validateCatalogue(r) {
    if (
      !r ||
      !Array.isArray(r.sources) ||
      r.source_count !== r.sources.length ||
      r.ignition !== "commander_order_only" ||
      r.scope !== "session_workspaces" ||
      typeof r.total_entries !== "number"
    )
      bad();
    var sum = 0;
    for (var i = 0; i < r.sources.length; i++) {
      var s = r.sources[i];
      if (
        !s ||
        typeof s.source !== "string" ||
        !s.source ||
        typeof s.entries !== "number" ||
        !(s.entries >= 0) ||
        !(s.latest_at === null || typeof s.latest_at === "number")
      )
        bad();
      sum += s.entries;
    }
    if (sum !== r.total_entries) bad();
    return r;
  }
  async function callCatalogue(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "collection", method: "catalogue", args: [] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateCatalogue(j.result);
  }
  function renderCatalogue(r) {
    validateCatalogue(r);
    var rows = r.sources.length
      ? r.sources
          .map(function (s) {
            return (
              '<div class="row"><span>' +
              esc(s.source) +
              '</span><span><span class="digest-note">' +
              esc(s.entries) +
              " 条" +
              (s.latest_at
                ? " · 最新 " + esc(new Date(s.latest_at).toISOString().slice(0, 10))
                : "") +
              "</span></span></div>"
            );
          })
          .join("")
      : '<div class="row"><span>暂无采集源</span></div>';
    return (
      rows +
      '<p class="digest-note">共 ' +
      esc(r.source_count) +
      " 源 · " +
      esc(r.total_entries) +
      " 条 · 点火需指挥官令</p>"
    );
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<button type="button" id="cockpit-collection-go">查看采集目录</button>' +
      '<div id="cockpit-collection-result"></div>';
    var btn = el.querySelector("#cockpit-collection-go");
    if (!btn || !btn.addEventListener) return null;
    btn.addEventListener("click", async function () {
      var out = el.querySelector("#cockpit-collection-result");
      try {
        var cat = await callCatalogue(fetchFn || fetch);
        out.innerHTML = renderCatalogue(cat);
        if (msgEl) msgEl.textContent = "";
      } catch (e) {
        out.innerHTML =
          '<div class="row"><span>采集目录读取失败（fail-closed）</span></div>';
        if (msgEl) msgEl.textContent = "契约失败 fail-closed：" + e.message;
      }
    });
    return el;
  }
  var api = {
    callCatalogue: callCatalogue,
    renderCatalogue: renderCatalogue,
    validateCatalogue: validateCatalogue,
    mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitCollection = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-collection");
    if (host) mount(host, document.getElementById("cockpit-collection-msg"));
  }
})();
