// Income-allocation-acceptance client: renders 收入分配验收.
// Bad payload (price not null / purchasable / deferred or
// refunded allocated / platform share drift / cashout / cost
// exposed) throws — fail-closed, never renders a drifted split.
(function () {
  "use strict";
  function validateIncomeAllocationAcceptance(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_income_allocation_response");
    if (r.allocatable !== "recognized_only" || r.deferred_allocated !== false || r.refunded_allocated !== false)
      throw new Error("bad_income_allocation_response");
    if (!r.platform_share_pct || r.platform_share_pct.low !== 60 || r.platform_share_pct.high !== 70)
      throw new Error("bad_income_allocation_response");
    if (r.direct_only_no_agent_split !== true)
      throw new Error("bad_income_allocation_response");
    if (r.owner_share_max !== 0.2 || r.owner_last_smallest !== true)
      throw new Error("bad_income_allocation_response");
    var prio = ["running_costs", "development_token", "survival_reserve", "owner_living_small_share"];
    if (!Array.isArray(r.allocation_priority) || r.allocation_priority.length !== prio.length ||
        prio.some(function (k, i) { return r.allocation_priority[i] !== k; }))
      throw new Error("bad_income_allocation_response");
    if (r.cashout_units !== 0 || r.cost_exposed !== false || r.shares_are_candidate_not_final !== true)
      throw new Error("bad_income_allocation_response");
    var cs = r.candidate_shares;
    if (!cs || typeof cs !== "object" || Array.isArray(cs) ||
        JSON.stringify(Object.keys(cs)) !== JSON.stringify(["running_costs","development_token","survival_reserve","owner_living_small_share","cashout"]) ||
        cs.running_costs !== 40 || cs.development_token !== 30 || cs.survival_reserve !== 20 ||
        cs.owner_living_small_share !== 10 || cs.cashout !== 0)
      throw new Error("bad_income_allocation_response");
    return r;
  }
  function renderIncomeAllocationAcceptance(r) {
    validateIncomeAllocationAcceptance(r);
    return '<div class="income-allocation-acceptance"><h3>收入分配验收</h3>' +
      "<p>只有已确认收入能分配, 递延未来钱全额留作准备、已退款不分配; " +
      "代理渠道平台分60-70%、代理拿余下(无代理渠道时不分成), 平台净收入生存优先: 运行成本、开发燃料、生存储备, " +
      "店主生活份额不超过20%且最小最后, 候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版), 不套现, 价格待定</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "income_allocation_acceptance", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderIncomeAllocationAcceptance(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "收入分配验收暂不可用";
    }
  }
  var api = { validateIncomeAllocationAcceptance: validateIncomeAllocationAcceptance, renderIncomeAllocationAcceptance: renderIncomeAllocationAcceptance, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipIncomeAllocationAcceptance = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-income-allocation-acceptance");
      if (el) mount(el, document.getElementById("cockpit-membership-income-allocation-acceptance-msg"));
    });
  }
})();
