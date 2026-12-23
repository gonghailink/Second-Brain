// Revenue-fuel client: renders 收入燃料核查 (收入是燃料不是
// 套现, 生存第一) with 价格待定. Bad payload (price not null /
// purchasable / cash-out share / sellable / shares drift) throws
// fail-closed.
(function () {
  "use strict";
  function validateRevenueFuel(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_revenue_fuel_response");
    if (r.revenue_is_fuel_not_cashout !== true || r.survival_first !== true)
      throw new Error("bad_revenue_fuel_response");
    if (r.sellable !== 0 || r.transactions !== 0)
      throw new Error("bad_revenue_fuel_response");
    var s = r.candidate_shares;
    if (!s || typeof s !== "object" || Array.isArray(s) ||
        JSON.stringify(Object.keys(s)) !== JSON.stringify(["running_costs","development_token","survival_reserve","owner_living_small_share","cashout"]) ||
        s.cashout !== 0)
      throw new Error("bad_revenue_fuel_response");
    if (s.running_costs + s.development_token + s.survival_reserve +
        s.owner_living_small_share + s.cashout !== 100)
      throw new Error("bad_revenue_fuel_response");
    if (s.owner_living_small_share > 20)
      throw new Error("bad_revenue_fuel_response");
    // Candidate shares pinned exact (40/30/20/10/0, not final):
    // sum-100 drift (e.g. running 90, survival buckets zero)
    // must not render as the survival-first plan.
    if (s.running_costs !== 40 || s.development_token !== 30 ||
        s.survival_reserve !== 20 || s.owner_living_small_share !== 10)
      throw new Error("bad_revenue_fuel_response");
    if (r.shares_are_candidate_not_final !== true || r.owner_share_max !== 0.2 || r.owner_last_smallest !== true)
      throw new Error("bad_revenue_fuel_response");
    var pri = ["deferred_liability_reserve", "running_costs", "development_token", "survival_reserve", "owner_living_small_share"];
    if (!Array.isArray(r.allocation_priority) || r.allocation_priority.length !== pri.length ||
        pri.some(function (k, i) { return r.allocation_priority[i] !== k; }))
      throw new Error("bad_revenue_fuel_response");
    if (r.public_paid_costs_pass_through !== true || r.never_rent_capacity_for_users !== true)
      throw new Error("bad_revenue_fuel_response");
    return r;
  }
  function renderRevenueFuel(r) {
    validateRevenueFuel(r);
    return '<div class="revenue-fuel"><h3>收入燃料核查 · 生存第一</h3>' +
      "<p>收入是母舰燃料不是套现: 先留递延负债, 再运行成本与开发燃料, " +
      "再生存储备, 店主份额不超过20%且最小最后; 付费成本由付费用户承担, 价格待定</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "revenue_fuel", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderRevenueFuel(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "收入燃料核查暂不可用";
    }
  }
  var api = { validateRevenueFuel: validateRevenueFuel, renderRevenueFuel: renderRevenueFuel, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipRevenueFuel = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-revenue-fuel");
      if (el) mount(el, document.getElementById("cockpit-membership-revenue-fuel-msg"));
    });
  }
})();
