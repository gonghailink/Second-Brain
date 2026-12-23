// Survival-cashflow-audit client: renders 生存第一现金流核查.
// Bad payload (price not null / purchasable / not survival
// first / check drift) throws fail-closed.
(function () {
  "use strict";
  var CHECKS = ["deferred_fully_reserved", "spendable_excludes_deferred",
    "refund_equals_deferred", "future_money_not_spent_as_earned",
    "no_auto_renew", "price_null_not_purchasable"];
  function validateSurvivalCashflowAudit(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_survival_cashflow_audit_response");
    if (r.survival_first !== true) throw new Error("bad_survival_cashflow_audit_response");
    if (!Array.isArray(r.checks) || r.checks.length !== CHECKS.length)
      throw new Error("bad_survival_cashflow_audit_response");
    for (var i = 0; i < CHECKS.length; i++)
      if (r.checks[i] !== CHECKS[i]) throw new Error("bad_survival_cashflow_audit_response");
    if (r.reserve_policy !== "deferred_liability_fully_reserved")
      throw new Error("bad_survival_cashflow_audit_response");
    if (JSON.stringify(r.candidate_shares) !== JSON.stringify({running_costs:40,development_token:30,survival_reserve:20,owner_living_small_share:10,cashout:0}))
      throw new Error("bad_survival_cashflow_audit_response");
    if (r.shares_are_candidate_not_final !== true) throw new Error("bad_survival_cashflow_audit_response");
    return r;
  }
  function renderSurvivalCashflowAudit(r) {
    validateSurvivalCashflowAudit(r);
    return '<div class="survival-cashflow-audit"><h3>生存第一 · 现金流核查</h3>' +
      "<p>生存第一: 预收未来钱全额预留退款负债, 能花的只算已赚的; " +
      "核查六项全过才算账对, 价格待定</p>" +
      "<p>候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版)</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "survival_cashflow_audit", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderSurvivalCashflowAudit(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "生存现金流核查暂不可用";
    }
  }
  var api = { validateSurvivalCashflowAudit: validateSurvivalCashflowAudit, renderSurvivalCashflowAudit: renderSurvivalCashflowAudit, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipSurvivalCashflowAudit = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-survival-cashflow-audit");
      if (el) mount(el, document.getElementById("cockpit-membership-survival-cashflow-audit-msg"));
    });
  }
})();
