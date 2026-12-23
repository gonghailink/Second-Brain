// Revenue-renewal-ledger client: renders 收入续费逐月真判定. Bad payload throws.
(function () {
  "use strict";
  function validateSplit(d, err) {
    if (!d || typeof d.direct_only_no_agent_split !== "boolean") throw new Error(err);
    var nums = [d.recognized_units, d.agent_channel_recognized_units, d.platform_from_agent_units, d.agent_share_units, d.platform_net_units];
    if (nums.some(function (n) { return typeof n !== "number" || !isFinite(n) || n < 0; })) throw new Error(err);
    var tol = 1e-3;
    if (Math.abs(d.platform_net_units + d.agent_share_units - d.recognized_units) > tol) throw new Error(err);
    if (Math.abs(d.agent_channel_recognized_units - (d.platform_from_agent_units + d.agent_share_units)) > tol) throw new Error(err);
    if (d.direct_only_no_agent_split) {
      if (d.platform_share_of_agent_pct !== null) throw new Error(err);
      if (d.agent_channel_recognized_units > tol || d.platform_from_agent_units > tol || d.agent_share_units > tol) throw new Error(err);
      if (Math.abs(d.platform_net_units - d.recognized_units) > tol) throw new Error(err);
    } else {
      var pct = d.platform_share_of_agent_pct;
      if (typeof pct !== "number" || !isFinite(pct) || pct < 60 || pct > 70) throw new Error(err);
      if (d.agent_channel_recognized_units <= tol) throw new Error(err);
      if (Math.abs(d.platform_from_agent_units - (d.agent_channel_recognized_units * pct) / 100) > tol) throw new Error(err);
    }
  }
  function validateBuckets(r, err) {
    var d = r.derived_allocation, t = r.totals, tol = 1e-3;
    if (!d || !t) throw new Error(err);
    var nums = [d.recognized_units, d.refunded_units, d.deferred_reserved_units, d.platform_net_units, d.running_cost_units, d.development_units, d.survival_reserve_units, d.owner_living_units, t.recognized_units, t.refunded_units];
    if (nums.some(function (n) { return typeof n !== "number" || !isFinite(n) || n < 0; })) throw new Error(err);
    if (Math.abs(d.recognized_units - t.recognized_units) > tol) throw new Error(err);
    if (Math.abs(d.refunded_units - t.refunded_units) > tol) throw new Error(err);
    if (d.deferred_reserved_units > tol) throw new Error(err);
    var shares = [[d.running_cost_units, 0.4], [d.development_units, 0.3], [d.survival_reserve_units, 0.2], [d.owner_living_units, 0.1]];
    if (Math.abs(shares.reduce(function (s, x) { return s + x[0]; }, 0) - d.platform_net_units) > tol) throw new Error(err);
    if (shares.some(function (x) { return Math.abs(x[0] - d.platform_net_units * x[1]) > tol; })) throw new Error(err);
  }
  function validateOwner(d, err) {
    if (!d || d.owner_share_max !== 0.2 || d.owner_last_smallest !== true) throw new Error(err);
    var b = [d.running_cost_units, d.development_units, d.survival_reserve_units, d.owner_living_units];
    if (b.some(function (n) { return typeof n !== "number" || !isFinite(n) || n < 0; })) throw new Error(err);
    if (Math.abs(b[0] + b[1] + b[2] + b[3] - d.platform_net_units) > 1e-3) throw new Error(err);
    if (!(d.owner_living_units < d.survival_reserve_units)) throw new Error(err);
    if (d.owner_living_units > d.development_units || d.owner_living_units > d.running_cost_units) throw new Error(err);
    if (d.owner_living_units > d.platform_net_units * d.owner_share_max + 1e-9) throw new Error(err);
    if (typeof d.owner_share_of_platform_net !== "number" || !isFinite(d.owner_share_of_platform_net) || !(d.platform_net_units > 0)) throw new Error(err);
    if (Math.abs(d.owner_share_of_platform_net - d.owner_living_units / d.platform_net_units) > 2e-4) throw new Error(err);
    if (d.owner_share_of_platform_net > d.owner_share_max + 1e-9) throw new Error(err);
  }
  function validateActualShares(d, err) {
    var a = d && d.actual_shares_of_platform_net;
    if (!d || d.shares_are_candidate_not_final !== true || !a || typeof a !== "object" || Array.isArray(a) || JSON.stringify(Object.keys(a)) !== JSON.stringify(["running_costs", "development_token", "survival_reserve", "owner_living_small_share", "cashout"]) || !(d.platform_net_units > 0)) throw new Error(err);
    var pairs = [[a.running_costs, d.running_cost_units], [a.development_token, d.development_units], [a.survival_reserve, d.survival_reserve_units], [a.owner_living_small_share, d.owner_living_units], [a.cashout, d.cashout_units]];
    if (pairs.some(function (pr) { return typeof pr[0] !== "number" || !isFinite(pr[0]) || pr[0] < 0 || Math.abs(pr[0] - pr[1] / d.platform_net_units) > 2e-4; })) throw new Error(err);
    if (Math.abs(a.running_costs + a.development_token + a.survival_reserve + a.owner_living_small_share + a.cashout - 1) > 1e-3 || a.cashout !== 0) throw new Error(err);
  }
  function splitText(d) {
    return d.direct_only_no_agent_split ? "无代理渠道时不分成, 平台全额" : "平台占代理" + d.platform_share_of_agent_pct + "%";
  }
  function validateRevenueRenewalLedger(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) throw new Error("bad_revenue_renewal_ledger_response");
    if (r.accepted !== true || r.sellable !== 0 || r.transactions !== 0 || r.cost_exposed !== false) throw new Error("bad_revenue_renewal_ledger_response");
    if (!Array.isArray(r.months) || r.months.length !== 24) throw new Error("bad_revenue_renewal_ledger_response");
    if (r.months[11].deferred_end_units !== 0 || r.months[23].deferred_end_units !== 0) throw new Error("bad_revenue_renewal_ledger_response");
    if (!r.totals || Math.abs(r.totals.recognized_units + r.totals.refunded_units - r.totals.cash_units) > 0.001) throw new Error("bad_revenue_renewal_ledger_response");
    if (!r.derived_allocation || r.derived_allocation.cashout_units !== 0) throw new Error("bad_revenue_renewal_ledger_response");
    validateSplit(r.derived_allocation, "bad_revenue_renewal_ledger_response");
    validateBuckets(r, "bad_revenue_renewal_ledger_response");
    validateOwner(r.derived_allocation, "bad_revenue_renewal_ledger_response");
    validateActualShares(r.derived_allocation, "bad_revenue_renewal_ledger_response");
    if (!Array.isArray(r.pending) || r.pending.indexOf("final_price") < 0) throw new Error("bad_revenue_renewal_ledger_response");
    return r;
  }
  function renderRevenueRenewalLedger(r) {
    validateRevenueRenewalLedger(r);
    return '<div class="revenue-renewal-ledger"><h3>收入续费逐月真判定</h3>' +
      "<p>同一本账跑满24个月两周期: 续费现金只来自续费者锁价付10用12, " +
      "流失者停确认, 二年退款只退未赚部分, 每月现金=已确认+递延+已退款, " + splitText(r.derived_allocation) + ", 候选份额非定版, 实际占平台净运行" + Math.round(r.derived_allocation.actual_shares_of_platform_net.running_costs * 1000) / 10 + "%·开发" + Math.round(r.derived_allocation.actual_shares_of_platform_net.development_token * 1000) / 10 + "%·生存储备" + Math.round(r.derived_allocation.actual_shares_of_platform_net.survival_reserve * 1000) / 10 + "%·店主" + Math.round(r.derived_allocation.actual_shares_of_platform_net.owner_living_small_share * 1000) / 10 + "%不套现, " + "店主实际占平台净" + Math.round(r.derived_allocation.owner_share_of_platform_net * 1000) / 10 + "%, 店主份额不超过20%且最小最后, 价格待定</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ column: "membership-switch", method: "revenue_renewal_ledger", args: [] }) });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderRevenueRenewalLedger(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) { if (msgEl) msgEl.textContent = "收入续费逐月真判定暂不可用"; }
  }
  var api = { validateRevenueRenewalLedger: validateRevenueRenewalLedger, renderRevenueRenewalLedger: renderRevenueRenewalLedger, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipRevenueRenewalLedger = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-revenue-renewal-ledger");
      if (el) mount(el, document.getElementById("cockpit-membership-revenue-renewal-ledger-msg"));
    });
  }
})();
