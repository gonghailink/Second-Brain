// Revenue-allocation-total client: renders 收入分配总核.
// Bad payload throws — fail-closed.
(function () {
  "use strict";
  var FACES = ["revenue_fuel", "revenue_ledger_acceptance", "income_allocation_acceptance"];
  var CHECKS = ["fuel_shares_sum_100", "allocation_buckets_pinned", "ledger_identity_pending", "allocation_accepted", "deferred_refunded_not_allocated", "platform_share_60_70", "survival_first", "cashout_zero", "price_null_not_purchasable"];
  var PRIORITY = ["running_costs", "development_token", "survival_reserve", "owner_living_small_share"];
  // Candidate bucket shares pinned per bucket: sum-100 alone let
  // running/owner swap while the total still read 100.
  var SHARES = { running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 };
  function exactList(a, want) {
    return Array.isArray(a) && a.length === want.length && a.every(function (v, i) { return v === want[i]; });
  }
  function validateRevenueAllocationTotal(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) throw new Error("bad_revenue_allocation_total_response");
    if (!exactList(r.faces, FACES) || !exactList(r.checks, CHECKS)) throw new Error("bad_revenue_allocation_total_response");
    if (!exactList(r.allocation_priority, PRIORITY)) throw new Error("bad_revenue_allocation_total_response");
    if (r.candidate_shares_sum !== 100 || r.cashout_units !== 0 || r.cost_exposed !== false) throw new Error("bad_revenue_allocation_total_response");
    var cs = r.candidate_shares;
    if (!cs || typeof cs !== "object" || Array.isArray(cs) || JSON.stringify(Object.keys(cs)) !== JSON.stringify(Object.keys(SHARES))) throw new Error("bad_revenue_allocation_total_response");
    for (var k in SHARES) if (cs[k] !== SHARES[k]) throw new Error("bad_revenue_allocation_total_response");
    if (r.shares_are_candidate_not_final !== true || r.allocatable !== "recognized_only") throw new Error("bad_revenue_allocation_total_response");
    if (r.owner_share_max !== 0.2 || r.owner_last_smallest !== true) throw new Error("bad_revenue_allocation_total_response");
    if (r.deferred_allocated !== false || r.refunded_allocated !== false) throw new Error("bad_revenue_allocation_total_response");
    if (r.ledger_identity !== "cash=recognized+deferred+refunded") throw new Error("bad_revenue_allocation_total_response");
    if (!Array.isArray(r.pending) || r.pending.indexOf("final_price") < 0) throw new Error("bad_revenue_allocation_total_response");
    if (r.sellable !== 0 || r.transactions !== 0) throw new Error("bad_revenue_allocation_total_response");
    if (!r.platform_share_pct || r.platform_share_pct.low !== 60 || r.platform_share_pct.high !== 70) throw new Error("bad_revenue_allocation_total_response");
    if (r.direct_only_no_agent_split !== true) throw new Error("bad_revenue_allocation_total_response");
    return r;
  }
  function renderRevenueAllocationTotal(r) {
    validateRevenueAllocationTotal(r);
    return '<div class="revenue-allocation-total"><h3>收入分配总核</h3>' +
      "<p>收入燃料、收入总账、收入分配三面一核: 只有已确认收入能分配, 递延未来钱与已退款不分配; " +
      "代理渠道平台分60-70%(无代理渠道时不分成, 直营已确认收入全额分配), 平台净收入生存优先(候选份额: 运行成本40%·开发算力30%·生存储备20%·店主生活10%·套现0%), 店主份额不超过20%且最小最后, 不套现, 价格待定</p></div>";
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
