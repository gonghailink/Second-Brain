// Cockpit finance center client （财务中心面渲染）.
// Renders backend fields only; malformed payload (non-null
// price, totals disagreeing with entries) refused whole.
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
    if (!Number.isInteger(r.income_cents) ||
        !Number.isInteger(r.expense_cents) ||
        r.balance_cents !== r.income_cents - r.expense_cents) return false;
    if (!r.can_record) return r.total_count === 0 && r.entries.length === 0 &&
      r.income_cents === 0 && r.expense_cents === 0;
    var income = 0, expense = 0;
    for (var i = 0; i < r.entries.length; i++) {
      var e = r.entries[i];
      if (!e || typeof e.title !== "string" || !e.title ||
          typeof e.category_zh !== "string" || !e.category_zh ||
          !Number.isInteger(e.amount_cents) || e.amount_cents <= 0)
        return false;
      if (e.category === "income") income += e.amount_cents;
      if (e.category === "expense") expense += e.amount_cents;
    }
    return r.total_count === r.entries.length &&
      income === r.income_cents && expense === r.expense_cents;
  }
  async function callFace(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch", method: "finance_center_face",
        args: [],
      }),
    });
    var r = await res.json();
    r = r && r.ok === true && "result" in r ? r.result : r;
    if (!validFace(r)) throw new Error("bad_finance_center_response");
    return r;
  }
  function render(r) {
    var cats = r.categories.map(function (c) {
      return "<li>" + esc(c.name_zh) + " · " + c.count + "条</li>";
    }).join("");
    var items = r.entries.map(function (e) {
      return "<li>" + esc(e.category_zh) + "：" + esc(e.title) +
        " " + (e.amount_cents / 100).toFixed(2) + "元</li>";
    }).join("");
    return "<p>" + esc(r.summary_zh) + "</p><ul>" + cats + "</ul>" +
      (items ? "<ul>" + items + "</ul>" : "");
  }
  async function mount() {
    var host = document.getElementById("cockpit-membership-finance-center");
    if (!host) return;
    try { host.innerHTML = render(await callFace(fetch)); }
    catch (e) { host.textContent = "财务中心面暂不可用"; }
  }
  if (typeof document !== "undefined" &&
      document.readyState !== "loading") mount();
  else if (typeof document !== "undefined")
    document.addEventListener("DOMContentLoaded", mount);
  if (typeof module !== "undefined" && module.exports)
    module.exports = { validFace: validFace, render: render };
})();
