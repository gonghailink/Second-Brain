// Cockpit health center client （健康中心面渲染）.
// Renders backend fields only; malformed payload (non-null
// price, counts disagreeing with entries) refused whole.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function validFace(r) {
    if (!r || r.ok !== true || r.price !== null ||
        r.purchasable !== false) return false;
    if (typeof r.can_record !== "boolean" ||
        typeof r.summary_zh !== "string" || !r.summary_zh) return false;
    if (!Array.isArray(r.categories) || r.categories.length !== 6)
      return false;
    if (!Array.isArray(r.entries)) return false;
    if (!r.can_record) return r.total_count === 0 && r.entries.length === 0;
    return r.total_count === r.entries.length &&
      r.entries.every(function (c) {
        return c && typeof c.title === "string" && c.title &&
          typeof c.category_zh === "string" && c.category_zh;
      });
  }
  async function callFace(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch", method: "health_center_face",
        args: [],
      }),
    });
    var r = await res.json();
    r = r && r.ok === true && "result" in r ? r.result : r;
    if (!validFace(r)) throw new Error("bad_health_center_response");
    return r;
  }
  function render(r) {
    var cats = r.categories.map(function (c) {
      return "<li>" + esc(c.name_zh) + " · " + c.count + "条</li>";
    }).join("");
    var items = r.entries.map(function (c) {
      return "<li>" + esc(c.category_zh) + "：" + esc(c.title) + "</li>";
    }).join("");
    return "<p>" + esc(r.summary_zh) + "</p><ul>" + cats + "</ul>" +
      (items ? "<ul>" + items + "</ul>" : "");
  }
  async function mount() {
    var host = document.getElementById("cockpit-membership-health-center");
    if (!host) return;
    try { host.innerHTML = render(await callFace(fetch)); }
    catch (e) { host.textContent = "健康中心面暂不可用"; }
  }
  if (typeof document !== "undefined" &&
      document.readyState !== "loading") mount();
  else if (typeof document !== "undefined")
    document.addEventListener("DOMContentLoaded", mount);
  if (typeof module !== "undefined" && module.exports)
    module.exports = { validFace: validFace, render: render };
})();
