// Cashflow-survival client: renders 现金流生存线 (生存第一,
// 预收未来钱扣退款负债才是能花的). Bad payload (price not
// null / purchasable / spend unearned / reserve drift) throws
// fail-closed.
(function () {
  "use strict";
  function validateCashflowSurvival(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_cashflow_survival_response");
    if (r.survival_first !== true) throw new Error("bad_cashflow_survival_response");
    if (r.reserve_policy !== "deferred_liability_fully_reserved")
      throw new Error("bad_cashflow_survival_response");
    if (r.spend_unearned_as_earned !== false)
      throw new Error("bad_cashflow_survival_response");
    var t = r.runway_thresholds_months || {};
    if (t.danger_below !== 3 || t.tight_below !== 6 || t.stable_below !== 12)
      throw new Error("bad_cashflow_survival_response");
    var s = r.survival_line || {};
    if (s.coverage_ratio_min !== 1 || s.runway_months_min !== 6)
      throw new Error("bad_cashflow_survival_response");
    if (JSON.stringify(r.candidate_shares) !== JSON.stringify({running_costs:40,development_token:30,survival_reserve:20,owner_living_small_share:10,cashout:0}))
      throw new Error("bad_cashflow_survival_response");
    if (r.shares_are_candidate_not_final !== true) throw new Error("bad_cashflow_survival_response");
    return r;
  }
  function renderCashflowSurvival(r) {
    validateCashflowSurvival(r);
    return '<div class="cashflow-survival"><h3>现金流生存线</h3>' +
      "<p>生存第一: 预收未来钱先扣退款负债, 剩下才是能花的; " +
      "每月确认收入盖住每月开支、能花现金撑满6个月, 才算过生存线, 价格待定</p>" +
      "<p>候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版)</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "cashflow_survival", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderCashflowSurvival(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "现金流生存线暂不可用";
    }
  }
  var api = { validateCashflowSurvival: validateCashflowSurvival, renderCashflowSurvival: renderCashflowSurvival, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipCashflowSurvival = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-cashflow-survival");
      if (el) mount(el, document.getElementById("cockpit-membership-cashflow-survival-msg"));
    });
  }
})();
