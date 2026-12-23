// Revenue-same-ledger client: renders 收入同账逐月真判定. Bad payload throws.
(function () {
  "use strict";
  function validateRevenueSameLedger(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) throw new Error("bad_revenue_same_ledger_response");
    if (r.accepted !== true || r.sellable !== 0 || r.transactions !== 0 || r.cost_exposed !== false) throw new Error("bad_revenue_same_ledger_response");
    if (!Array.isArray(r.months) || r.months.length !== 12) throw new Error("bad_revenue_same_ledger_response");
    if (r.months[11].deferred_end_units !== 0) throw new Error("bad_revenue_same_ledger_response");
    if (!r.totals || Math.abs(r.totals.recognized_units + r.totals.refunded_units - r.totals.cash_units) > 0.001) throw new Error("bad_revenue_same_ledger_response");
    if (!r.derived_allocation || r.derived_allocation.cashout_units !== 0) throw new Error("bad_revenue_same_ledger_response");
    if (!Array.isArray(r.pending) || r.pending.indexOf("final_price") < 0) throw new Error("bad_revenue_same_ledger_response");
    return r;
  }
  function renderRevenueSameLedger(r) {
    validateRevenueSameLedger(r);
    return '<div class="revenue-same-ledger"><h3>收入同账逐月真判定</h3>' +
      "<p>同一本账跑满12个月: 递延逐月释放, 中途退款只退未赚部分, " +
      "每月现金=已确认+递延+已退款, 分配只从已确认派生不套现, 价格待定</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ column: "membership-switch", method: "revenue_same_ledger", args: [] }) });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderRevenueSameLedger(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) { if (msgEl) msgEl.textContent = "收入同账逐月真判定暂不可用"; }
  }
  var api = { validateRevenueSameLedger: validateRevenueSameLedger, renderRevenueSameLedger: renderRevenueSameLedger, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipRevenueSameLedger = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-revenue-same-ledger");
      if (el) mount(el, document.getElementById("cockpit-membership-revenue-same-ledger-msg"));
    });
  }
})();
