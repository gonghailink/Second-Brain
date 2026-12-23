// Annual-term client: renders 年付时效 (付10用12, 先收未来钱)
// with 价格待定. Bad payload (price not null / purchasable /
// months drift / auto-renew / price not locked in term / data
// deleted on expiry) throws fail-closed.
(function () {
  "use strict";
  function validateAnnualTerm(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_annual_term_response");
    if (r.months_paid !== 10 || r.months_granted !== 12)
      throw new Error("bad_annual_term_response");
    if (r.prepaid_future_money !== true || r.cash_collected_upfront !== true)
      throw new Error("bad_annual_term_response");
    if (r.revenue_recognition !== "deferred_monthly")
      throw new Error("bad_annual_term_response");
    if (r.price_locked_during_term !== true || r.raise_only_at_renewal !== true)
      throw new Error("bad_annual_term_response");
    if (r.auto_raise !== false || r.auto_renew !== false)
      throw new Error("bad_annual_term_response");
    if (r.renewal_stacks_from_current_end !== true)
      throw new Error("bad_annual_term_response");
    if (r.expiry_action !== "downgrade_readonly_export" || r.data_deleted_on_expiry !== false)
      throw new Error("bad_annual_term_response");
    return r;
  }
  function renderAnnualTerm(r) {
    validateAnnualTerm(r);
    return '<div class="annual-term"><h3>年付时效 · 先收未来钱</h3>' +
      "<p>年付付10个月用12个月, 一次付清用满一年; 期内价格锁定不涨价, " +
      "续费提前付从旧到期日叠加不亏天数, 到期先宽限再降只读可导出不删数据, 价格待定</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "annual_term", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderAnnualTerm(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "年付时效暂不可用";
    }
  }
  var api = { validateAnnualTerm: validateAnnualTerm, renderAnnualTerm: renderAnnualTerm, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipAnnualTerm = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-annual-term");
      if (el) mount(el, document.getElementById("cockpit-membership-annual-term-msg"));
    });
  }
})();
