// Billing-period ladder client: renders 四档时效 (月付/三个月付/
// 半年付/年付, 周期越长越划算) with 价格待定. Bad payload (price
// not null / purchasable / period drift / annual not pay10use12 /
// per-month factor not stepping down) throws fail-closed.
(function () {
  "use strict";
  var EXPECT = [
    ["monthly", 1, 1, "月付", false],
    ["quarterly", 3, 2.85, "三个月付", false],
    ["semiannual", 6, 5.4, "半年付", false],
    ["annual", 12, 10, "年付", true],
  ];
  function validateBillingPeriodLadder(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_billing_period_ladder_response");
    if (r.discount_rates_final !== false || r.auto_renew !== false)
      throw new Error("bad_billing_period_ladder_response");
    if (!Array.isArray(r.periods) || r.periods.length !== 4)
      throw new Error("bad_billing_period_ladder_response");
    var prev = Infinity;
    for (var i = 0; i < 4; i++) {
      var p = r.periods[i];
      if (!p || p.period !== EXPECT[i][0] || p.months_granted !== EXPECT[i][1] || p.months_paid !== EXPECT[i][2] ||
          p.label_zh !== EXPECT[i][3] || p.recommended !== EXPECT[i][4])
        throw new Error("bad_billing_period_ladder_response");
      if (p.price !== null || p.purchasable !== false)
        throw new Error("bad_billing_period_ladder_response");
      if (!(p.effective_monthly_factor < prev))
        throw new Error("bad_billing_period_ladder_response");
      prev = p.effective_monthly_factor;
    }
    return r;
  }
  function renderBillingPeriodLadder(r) {
    validateBillingPeriodLadder(r);
    var rows = r.periods.map(function (p) {
      return "<li>" + p.label_zh + ": 付" + p.months_paid + "个月用" + p.months_granted +
        "个月" + (p.recommended ? "（推荐, 先收未来钱）" : "") + "</li>";
    }).join("");
    return '<div class="billing-period-ladder"><h3>四档时效 · 周期越长越划算</h3><ul>' +
      rows + "</ul><p>年付最划算 · 三个月付/半年付折扣待定 · 价格待定</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "billing_period_ladder", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderBillingPeriodLadder(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "四档时效暂不可用";
    }
  }
  var api = { validateBillingPeriodLadder: validateBillingPeriodLadder, renderBillingPeriodLadder: renderBillingPeriodLadder, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipBillingPeriodLadder = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-billing-period-ladder");
      if (el) mount(el, document.getElementById("cockpit-membership-billing-period-ladder-msg"));
    });
  }
})();
