// Revenue-total-acceptance client: renders 收入总核验收. Bad payload throws.
(function () {
  "use strict";
  function validateRevenueTotalAcceptance(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) throw new Error("bad_revenue_total_acceptance_response");
    if (!Array.isArray(r.faces) || r.faces.length !== 6) throw new Error("bad_revenue_total_acceptance_response");
    if (r.identity !== "cash=recognized+deferred+refunded" || r.cashout_units !== 0 || r.cost_exposed !== false) throw new Error("bad_revenue_total_acceptance_response");
    if (r.deferred_allocated !== false || r.refunded_allocated !== false || r.sellable !== 0) throw new Error("bad_revenue_total_acceptance_response");
    var fv = r.face_verdicts;
    if (!fv || r.faces.some(function (name) { return fv[name] !== true; })) throw new Error("bad_revenue_total_acceptance_response");
    if (r.shares_are_candidate_not_final !== true) throw new Error("bad_revenue_total_acceptance_response");
    if (JSON.stringify(r.candidate_shares) !== JSON.stringify({ running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 })) throw new Error("bad_revenue_total_acceptance_response");
    return r;
  }
  function renderRevenueTotalAcceptance(r) {
    validateRevenueTotalAcceptance(r);
    return '<div class="revenue-total-acceptance"><h3>收入总核验收</h3>' +
      "<p>套餐收入、总账、燃料、分配、收尾、分配总核六面一判定: 现金=确认+递延+退款, " +
      "普通零收入, 店铺广告另外收费分账, 递延未来钱不分配, 生存优先不套现, 价格待定</p>" +
      "<p>候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版)</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ column: "membership-switch", method: "revenue_total_acceptance", args: [] }) });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderRevenueTotalAcceptance(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) { if (msgEl) msgEl.textContent = "收入总核验收暂不可用"; }
  }
  var api = { validateRevenueTotalAcceptance: validateRevenueTotalAcceptance, renderRevenueTotalAcceptance: renderRevenueTotalAcceptance, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipRevenueTotalAcceptance = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-revenue-total-acceptance");
      if (el) mount(el, document.getElementById("cockpit-membership-revenue-total-acceptance-msg"));
    });
  }
})();
