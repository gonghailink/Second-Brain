// Revenue-final-acceptance client: renders 收入验收收尾. Bad
// payload (price not null / purchasable / checks drift / pending
// missing / cost exposed / cashout share) throws fail-closed.
(function () {
  "use strict";
  var CHECKS = ["ledger_accepted","fuel_allocation_pass","allocation_shares_reverified","allocation_shares_exact_key_order","survival_before_owner","no_cashout","deferred_reserved_not_spent","addon_separate_from_tier","price_null_not_purchasable"];
  function validateRevenueFinalAcceptance(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_revenue_final_acceptance_response");
    if (JSON.stringify(r.checks) !== JSON.stringify(CHECKS))
      throw new Error("bad_revenue_final_acceptance_response");
    if (JSON.stringify(r.pending) !== JSON.stringify(["final_price","payment_opening","deployment"]))
      throw new Error("bad_revenue_final_acceptance_response");
    if (r.cost_exposed !== false) throw new Error("bad_revenue_final_acceptance_response");
    if (JSON.stringify(r.candidate_shares) !== JSON.stringify({running_costs:40,development_token:30,survival_reserve:20,owner_living_small_share:10,cashout:0}))
      throw new Error("bad_revenue_final_acceptance_response");
    if (r.shares_are_candidate_not_final !== true)
      throw new Error("bad_revenue_final_acceptance_response");
    return r;
  }
  function renderRevenueFinalAcceptance(r) {
    validateRevenueFinalAcceptance(r);
    return '<div class="revenue-final-acceptance"><h3>收入验收收尾</h3>' +
      "<p>收入总账 + 燃料分配收尾一核: 现金先留递延准备, 已确认部分生存优先分配, " +
      "店主小份最后, 套现为零; 定价/付费接入/部署待掌舵人</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "revenue_final_acceptance", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderRevenueFinalAcceptance(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "收入验收收尾暂不可用";
    }
  }
  var api = { validateRevenueFinalAcceptance: validateRevenueFinalAcceptance, renderRevenueFinalAcceptance: renderRevenueFinalAcceptance, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipRevenueFinalAcceptance = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-revenue-final-acceptance");
      if (el) mount(el, document.getElementById("cockpit-membership-revenue-final-acceptance-msg"));
    });
  }
})();
