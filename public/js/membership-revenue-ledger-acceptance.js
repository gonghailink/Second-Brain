// Revenue-ledger-acceptance client: renders 收入总账验收. Bad
// payload (price not null / purchasable / checks drift / pending
// missing / cost exposed) throws fail-closed.
(function () {
  "use strict";
  var CHECKS = ["cash_identity","ordinary_zero_revenue","addon_separate_from_tier","deferred_fully_reserved","future_money_not_earned","survival_audit_pass","price_null_not_purchasable"];
  function validateRevenueLedgerAcceptance(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_revenue_ledger_acceptance_response");
    if (r.identity !== "cash=recognized+deferred+refunded")
      throw new Error("bad_revenue_ledger_acceptance_response");
    if (JSON.stringify(r.checks) !== JSON.stringify(CHECKS))
      throw new Error("bad_revenue_ledger_acceptance_response");
    if (JSON.stringify(r.pending) !== JSON.stringify(["final_price","payment_opening","deployment"]))
      throw new Error("bad_revenue_ledger_acceptance_response");
    if (r.cost_exposed !== false) throw new Error("bad_revenue_ledger_acceptance_response");
    if (JSON.stringify(r.candidate_shares) !== JSON.stringify({running_costs:40,development_token:30,survival_reserve:20,owner_living_small_share:10,cashout:0}))
      throw new Error("bad_revenue_ledger_acceptance_response");
    if (r.shares_are_candidate_not_final !== true) throw new Error("bad_revenue_ledger_acceptance_response");
    return r;
  }
  function renderRevenueLedgerAcceptance(r) {
    validateRevenueLedgerAcceptance(r);
    return '<div class="revenue-ledger-acceptance"><h3>收入总账验收</h3>' +
      "<p>预收未来钱 + 店铺广告另外收费 + 生存核查串成一张总账: 现金 = 已确认 + 递延 + 退款, " +
      "普通免费零收入, 未来钱全额留准备不算已赚; 定价/付费接入/部署待掌舵人</p>" +
      "<p>候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版)</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "revenue_ledger_acceptance", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderRevenueLedgerAcceptance(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "收入总账验收暂不可用";
    }
  }
  var api = { validateRevenueLedgerAcceptance: validateRevenueLedgerAcceptance, renderRevenueLedgerAcceptance: renderRevenueLedgerAcceptance, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipRevenueLedgerAcceptance = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-revenue-ledger-acceptance");
      if (el) mount(el, document.getElementById("cockpit-membership-revenue-ledger-acceptance-msg"));
    });
  }
})();
