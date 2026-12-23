// Revenue-allocation-total client: renders 收入分配总核.
// Bad payload throws — fail-closed.
(function () {
  "use strict";
  function validateRevenueAllocationTotal(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) throw new Error("bad_revenue_allocation_total_response");
    if (!Array.isArray(r.faces) || r.faces.length !== 3) throw new Error("bad_revenue_allocation_total_response");
    if (r.candidate_shares_sum !== 100 || r.cashout_units !== 0 || r.cost_exposed !== false) throw new Error("bad_revenue_allocation_total_response");
    if (r.deferred_allocated !== false || r.refunded_allocated !== false) throw new Error("bad_revenue_allocation_total_response");
    if (!r.platform_share_pct || r.platform_share_pct.low !== 60 || r.platform_share_pct.high !== 70) throw new Error("bad_revenue_allocation_total_response");
    return r;
  }
  function renderRevenueAllocationTotal(r) {
    validateRevenueAllocationTotal(r);
    return '<div class="revenue-allocation-total"><h3>收入分配总核</h3>' +
      "<p>收入燃料、收入总账、收入分配三面一核: 只有已确认收入能分配, 递延未来钱与已退款不分配; " +
      "代理渠道平台分60-70%, 平台净收入生存优先, 不套现, 价格待定</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ column: "membership-switch", method: "revenue_allocation_total", args: [] }) });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderRevenueAllocationTotal(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) { if (msgEl) msgEl.textContent = "收入分配总核暂不可用"; }
  }
  var api = { validateRevenueAllocationTotal: validateRevenueAllocationTotal, renderRevenueAllocationTotal: renderRevenueAllocationTotal, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipRevenueAllocationTotal = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-revenue-allocation-total");
      if (el) mount(el, document.getElementById("cockpit-membership-revenue-allocation-total-msg"));
    });
  }
})();
