// Package-revenue-audit client: renders 套餐收入核查. Bad payload
// (price not null / purchasable / identity drift / ordinary earns
// / addon merged / deferred unreserved / cost exposed) throws.
(function () {
  "use strict";
  function validatePackageRevenueAudit(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_package_revenue_audit_response");
    if (r.identity !== "cash=recognized+deferred+refunded")
      throw new Error("bad_package_revenue_audit_response");
    if (JSON.stringify(r.sources) !== JSON.stringify(["medium", "advanced", "shop", "ads"]))
      throw new Error("bad_package_revenue_audit_response");
    if (r.ordinary_revenue_units !== 0 || r.addon_separate_from_tier !== true)
      throw new Error("bad_package_revenue_audit_response");
    if (r.deferred_fully_reserved !== true || r.future_money_counted_as_earned !== false)
      throw new Error("bad_package_revenue_audit_response");
    if (r.cost_exposed !== false) throw new Error("bad_package_revenue_audit_response");
    return r;
  }
  function renderPackageRevenueAudit(r) {
    validatePackageRevenueAudit(r);
    return '<div class="package-revenue-audit"><h3>套餐收入核查</h3>' +
      "<p>收入账逐笔核: 收的现金 = 已确认收入 + 递延未来钱 + 已退款; " +
      "普通免费不产生收入, 店铺广告另外收费单独记账, 未来钱全额留作准备不算已赚, 价格待定</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "package_revenue_audit", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPackageRevenueAudit(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "套餐收入核查暂不可用";
    }
  }
  var api = { validatePackageRevenueAudit: validatePackageRevenueAudit, renderPackageRevenueAudit: renderPackageRevenueAudit, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipPackageRevenueAudit = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-package-revenue-audit");
      if (el) mount(el, document.getElementById("cockpit-membership-package-revenue-audit-msg"));
    });
  }
})();
