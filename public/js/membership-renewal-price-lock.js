// Renewal price-lock client: renders 续费锁价 (升价不伤老用户)
// with 价格待定. Bad payload (price not null / purchasable /
// mid-term raise / auto raise / lock cycles drift / step cap
// drift / notice drift) throws fail-closed.
(function () {
  "use strict";
  function validateRenewalPriceLock(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_renewal_price_lock_response");
    if (r.mid_term_raise !== false || r.auto_raise !== false || r.requires_approval !== true)
      throw new Error("bad_renewal_price_lock_response");
    if (r.new_users_pay_current_price !== true || r.continuous_renewal_locks_old_price !== true)
      throw new Error("bad_renewal_price_lock_response");
    if (r.locked_renewal_cycles !== 2 || r.max_step_fraction_per_cycle !== 0.1)
      throw new Error("bad_renewal_price_lock_response");
    if (r.notice_days_required !== 30 || r.lapse_grace_days !== 7 || r.lapse_loses_lock !== true)
      throw new Error("bad_renewal_price_lock_response");
    return r;
  }
  function renderRenewalPriceLock(r) {
    validateRenewalPriceLock(r);
    return '<div class="renewal-price-lock"><h3>续费锁价 · 升价不伤老用户</h3>' +
      "<p>期内价格锁定绝不中途涨价; 升价后新用户按新价, 连续续费老用户旧价锁定2个周期, " +
      "之后每周期最多涨一成慢慢靠拢不跳涨, 涨价提前30天通知, 断续超宽限才按新价, 价格待定</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "renewal_price_lock", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderRenewalPriceLock(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "续费锁价 · 升价不伤老用户暂不可用";
    }
  }
  var api = { validateRenewalPriceLock: validateRenewalPriceLock, renderRenewalPriceLock: renderRenewalPriceLock , mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipRenewalPriceLock = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-renewal-price-lock");
      if (el) mount(el, document.getElementById("cockpit-membership-renewal-price-lock-msg"));
    });
  }
})();
