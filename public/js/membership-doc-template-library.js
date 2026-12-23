// Cockpit document template library client （文档模板库渲染）.
// Reads the mother-internal doc_template_library face:
// common templates by category, tier locks, own usage —
// derived backend-side from the template catalog + account
// tier + usage ledger single sources. Renders backend
// fields only; malformed payloads (non-null price, counts
// disagreeing with the template list) refused whole.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function isStr(v) { return typeof v === "string" && v.length > 0; }
  function validTemplate(t) {
    return t && isStr(t.template_key) && isStr(t.name_zh) &&
      isStr(t.category) &&
      ["document", "spreadsheet", "presentation", "pdf"].indexOf(t.kind) >= 0 &&
      ["free", "entry", "medium", "advanced"].indexOf(t.min_tier) >= 0 &&
      typeof t.unlocked === "boolean" &&
      Number.isInteger(t.use_count) && t.use_count >= 0;
  }
  function validLibrary(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      return false;
    if (!isStr(r.current_tier_zh) || !isStr(r.summary_zh)) return false;
    if (!Array.isArray(r.templates) || !r.templates.every(validTemplate))
      return false;
    if (!Array.isArray(r.categories)) return false;
    var unlocked = r.templates.filter(function (t) { return t.unlocked; }).length;
    return r.total_count === r.templates.length &&
      r.unlocked_count === unlocked &&
      r.locked_count === r.templates.length - unlocked;
  }
  async function callLibrary(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch", method: "doc_template_library", args: [],
      }),
    });
    var data = await res.json();
    var result = data && data.result;
    if (!res.ok || !validLibrary(result))
      throw new Error("bad_doc_template_library_response");
    return result;
  }
  function renderLibrary(r) {
    var cats = r.categories.length
      ? r.categories.map(function (c) {
          return esc(c.category) + " " + c.unlocked_count + "/" + c.count;
        }).join(" · ")
      : "暂无分类";
    var rows = r.templates.length
      ? r.templates.map(function (t) {
          return "<li>" + esc(t.name_zh) +
            "（" + esc(t.category) +
            (t.unlocked ? " · 可一键套用" : " · 未解锁") +
            (t.use_count ? " · 用过" + t.use_count + "次" : "") +
            "）</li>";
        }).join("")
      : "<li>尚无模板</li>";
    return "<ul class=\"doc-template-library\">" +
      "<li>当前档位：" + esc(r.current_tier_zh) + "</li>" +
      "<li>" + esc(r.summary_zh) + "</li>" +
      "<li>" + cats + "</li>" + rows + "</ul>";
  }
  function mount(host, msg) {
    callLibrary(window.fetch.bind(window)).then(function (r) {
      host.innerHTML = renderLibrary(r);
    }).catch(function () {
      if (msg) msg.textContent = "文档模板库数据异常，已拦截显示，请稍后重试";
    });
  }
  var api = { callLibrary: callLibrary, renderLibrary: renderLibrary, validLibrary: validLibrary };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipDocTemplateLibrary = api;
    var host = document.getElementById("cockpit-membership-doc-template-library");
    if (host) mount(host, document.getElementById("cockpit-membership-doc-template-library-msg"));
  }
})();
