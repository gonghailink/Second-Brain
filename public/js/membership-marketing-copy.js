// Cockpit marketing copy client （营销文案面渲染）.
// Renders backend fields only; malformed payload (non-null
// price, counts disagreeing with copies) refused whole.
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
    if (typeof r.can_create !== "boolean" ||
        typeof r.summary_zh !== "string" || !r.summary_zh) return false;
    if (!Array.isArray(r.categories) || r.categories.length !== 6)
      return false;
    if (!Array.isArray(r.copies)) return false;
    if (!r.can_create) return r.total_count === 0 && r.copies.length === 0;
    return r.total_count === r.copies.length &&
      r.copies.every(function (c) {
        return c && typeof c.title === "string" && c.title &&
          typeof c.category_zh === "string" && c.category_zh;
      });
  }
  async function callFace(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch", method: "marketing_copy_face",
        args: [],
      }),
    });
    var r = await res.json();
    r = r && r.ok === true && "result" in r ? r.result : r;
    if (!validFace(r)) throw new Error("bad_marketing_copy_response");
    return r;
  }
  function render(r) {
    var cats = r.categories.map(function (c) {
      return "<li>" + esc(c.name_zh) + " · " + c.count + "件</li>";
    }).join("");
    var items = r.copies.map(function (c) {
      return "<li>" + esc(c.category_zh) + "：" + esc(c.title) + "</li>";
    }).join("");
    return "<p>" + esc(r.summary_zh) + "</p><ul>" + cats + "</ul>" +
      (items ? "<ul>" + items + "</ul>" : "");
  }
  async function mount() {
    var host = document.getElementById("cockpit-membership-marketing-copy");
    if (!host) return;
    try { host.innerHTML = render(await callFace(fetch)); }
    catch (e) { host.textContent = "营销文案面暂不可用"; }
  }
  if (typeof document !== "undefined" &&
      document.readyState !== "loading") mount();
  else if (typeof document !== "undefined")
    document.addEventListener("DOMContentLoaded", mount);
  if (typeof module !== "undefined" && module.exports)
    module.exports = { validFace: validFace, render: render };
})();
