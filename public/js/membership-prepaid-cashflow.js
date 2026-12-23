// Prepaid-cashflow client: renders 预收未来钱现金流 (一次收清,
// 按月确认, 未赚部分是递延/退款负债). Bad payload (price not
// null / purchasable / cash not upfront / period drift / annual
// cash not 10 units) throws fail-closed.
(function () {
  "use strict";
  var EXPECT = [
    ["monthly", 1, 1],
    ["quarterly", 3, 2.85],
    ["semiannual", 6, 5.4],
    ["annual", 12, 10],
  ];
  var SHARE_KEYS = ["running_costs", "development_token", "survival_reserve", "owner_living_small_share", "cashout"];
  var SHARE_VALS = [40, 30, 20, 10, 0];
  function validatePrepaidCashflow(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_prepaid_cashflow_response");
    if (r.cash_collected_upfront !== true || r.revenue_recognition !== "deferred_monthly")
      throw new Error("bad_prepaid_cashflow_response");
    if (r.auto_renew !== false || !Array.isArray(r.periods) || r.periods.length !== 4)
      throw new Error("bad_prepaid_cashflow_response");
    var cs = r.candidate_shares;
    if (!cs || typeof cs !== "object" || Array.isArray(cs) ||
        r.shares_are_candidate_not_final !== true ||
        JSON.stringify(Object.keys(cs)) !== JSON.stringify(SHARE_KEYS) ||
        SHARE_KEYS.some(function (k, i) { return cs[k] !== SHARE_VALS[i]; }))
      throw new Error("bad_prepaid_cashflow_response");
    for (var i = 0; i < 4; i++) {
      var p = r.periods[i];
      if (!p || p.period !== EXPECT[i][0] || p.months_granted !== EXPECT[i][1] ||
          p.cash_collected_units !== EXPECT[i][2] || p.price !== null || p.purchasable !== false)
        throw new Error("bad_prepaid_cashflow_response");
    }
    return r;
  }
  function renderPrepaidCashflow(r) {
    validatePrepaidCashflow(r);
    return '<div class="prepaid-cashflow"><h3>预收未来钱 · 现金流</h3>' +
      "<p>月付/三个月付/半年付/年付一次付清先收未来钱, 收入按月确认, " +
      "没用完的部分是递延负债不算赚到, 退款按未用部分人工批准, 价格待定</p>" +
      "<p>候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版)</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "prepaid_cashflow", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPrepaidCashflow(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "预收未来钱 · 现金流暂不可用";
    }
  }
  var api = { validatePrepaidCashflow: validatePrepaidCashflow, renderPrepaidCashflow: renderPrepaidCashflow , mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipPrepaidCashflow = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-prepaid-cashflow");
      if (el) mount(el, document.getElementById("cockpit-membership-prepaid-cashflow-msg"));
    });
  }
})();
