// Cockpit content review client （内容审核面渲染）.
// Renders backend fields only; malformed payload (non-null
// price, counts disagreeing with submissions) refused whole.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var STATUS_ZH = { pending: "待审", approved: "已通过", rejected: "已驳回" };
  function validFace(r) {
    if (!r || r.ok !== true || r.price !== null ||
        r.purchasable !== false) return false;
    if (typeof r.can_submit !== "boolean" ||
        typeof r.summary_zh !== "string" || !r.summary_zh) return false;
    if (!Array.isArray(r.categories) || r.categories.length !== 5)
      return false;
    if (!Array.isArray(r.submissions) || !r.counts) return false;
    if (!r.can_submit)
      return r.total_count === 0 && r.submissions.length === 0;
    var sum = r.counts.pending + r.counts.approved + r.counts.rejected;
    return r.total_count === r.submissions.length &&
      sum === r.total_count &&
      r.submissions.every(function (s) {
        return s && typeof s.title === "string" && s.title &&
          typeof s.category_zh === "string" && s.category_zh &&
          Object.prototype.hasOwnProperty.call(STATUS_ZH, s.status);
      });
  }
  async function callFace(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch", method: "content_review_face",
        args: [],
      }),
    });
    var r = await res.json();
    r = r && r.ok === true && "result" in r ? r.result : r;
    if (!validFace(r)) throw new Error("bad_content_review_response");
    return r;
  }
  function render(r) {
    var cats = r.categories.map(function (c) {
      return "<li>" + esc(c.name_zh) + "</li>";
    }).join("");
    var items = r.submissions.map(function (s) {
      return "<li>" + esc(s.category_zh) + "：" + esc(s.title) +
        " · " + esc(STATUS_ZH[s.status]) + "</li>";
    }).join("");
    return "<p>" + esc(r.summary_zh) + "</p><ul>" + cats + "</ul>" +
      (items ? "<ul>" + items + "</ul>" : "");
  }
  async function mount() {
    var host = document.getElementById("cockpit-membership-content-review");
    if (!host) return;
    try { host.innerHTML = render(await callFace(fetch)); }
    catch (e) { host.textContent = "内容审核面暂不可用"; }
  }
  if (typeof document !== "undefined" &&
      document.readyState !== "loading") mount();
  else if (typeof document !== "undefined")
    document.addEventListener("DOMContentLoaded", mount);
  if (typeof module !== "undefined" && module.exports)
    module.exports = { validFace: validFace, render: render };
})();
