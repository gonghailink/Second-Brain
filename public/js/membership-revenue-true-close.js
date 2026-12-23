// Revenue-true-close client: renders 收入真判定收尾. Bad payload throws.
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
  function splitText(d) {
    return d.direct_only_no_agent_split ? "无代理渠道时不分成, 平台全额" : "平台占代理" + d.platform_share_of_agent_pct + "%";
  }
  function validateRevenueTrueClose(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) throw new Error("bad_revenue_true_close_response");
    if (r.accepted !== true || r.sellable !== 0 || r.transactions !== 0 || r.cost_exposed !== false) throw new Error("bad_revenue_true_close_response");
    if (r.state !== "price_pending" || r.face_sample_basis !== "canonical_sample_same_book_derived") throw new Error("bad_revenue_true_close_response");
    var CHECKS = ["ledger_accepted", "final_accepted", "audit_addon_matches_ledger", "allocation_derived_from_ledger", "allocation_buckets_pinned", "income_allocation_accepted", "allocation_total_accepted", "total_acceptance_accepted", "price_null_not_purchasable"];
    if (!Array.isArray(r.checks) || r.checks.length !== CHECKS.length || r.checks.some(function (c, i) { return c !== CHECKS[i]; })) throw new Error("bad_revenue_true_close_response");
    var FACES = ["revenue_ledger_acceptance", "revenue_final_acceptance", "package_revenue_audit_addon", "income_allocation_acceptance", "revenue_allocation_total", "revenue_total_acceptance"];
    var fv = r.face_verdicts;
    if (!fv || Object.keys(fv).length !== FACES.length || FACES.some(function (k) { return fv[k] !== true; })) throw new Error("bad_revenue_true_close_response");
    var d = r.derived_allocation, sh = r.allocation_shares;
    if (!d || d.cashout_units !== 0 || !sh) throw new Error("bad_revenue_true_close_response");
    var nums = [d.recognized_units, d.agent_channel_recognized_units, d.platform_from_agent_units, d.agent_share_units, d.platform_net_units, d.running_cost_units, d.development_units, d.survival_reserve_units, d.owner_living_units, sh.running_costs, sh.development_token, sh.survival_reserve, sh.owner_living_small_share, sh.cashout];
    if (nums.some(function (n) { return typeof n !== "number" || !isFinite(n) || n < 0; })) throw new Error("bad_revenue_true_close_response");
    if (Math.abs(sh.running_costs + sh.development_token + sh.survival_reserve + sh.owner_living_small_share + sh.cashout - 100) > 1e-6 || sh.cashout !== 0) throw new Error("bad_revenue_true_close_response");
    // Candidate shares pinned, not payload-trusted: drifted shares with
    // buckets recomputed must not render (候选份额非定版).
    if (JSON.stringify(sh) !== JSON.stringify({running_costs:40,development_token:30,survival_reserve:20,owner_living_small_share:10,cashout:0})) throw new Error("bad_revenue_true_close_response");
    var t = r.totals;
    if (!t || [t.recognized_units, t.deferred_units, t.refunded_units, d.deferred_reserved_units, d.refunded_units].some(function (n) { return typeof n !== "number" || !isFinite(n) || n < 0; })) throw new Error("bad_revenue_true_close_response");
    if (Math.abs(d.recognized_units - t.recognized_units) > 1e-3 || Math.abs(d.deferred_reserved_units - t.deferred_units) > 1e-3 || Math.abs(d.refunded_units - t.refunded_units) > 1e-3) throw new Error("bad_revenue_true_close_response");
    var tol = 1e-3;
    if (Math.abs(d.running_cost_units + d.development_units + d.survival_reserve_units + d.owner_living_units - d.platform_net_units) > tol) throw new Error("bad_revenue_true_close_response");
    if (Math.abs(d.running_cost_units - (d.platform_net_units * sh.running_costs) / 100) > tol) throw new Error("bad_revenue_true_close_response");
    if (Math.abs(d.development_units - (d.platform_net_units * sh.development_token) / 100) > tol) throw new Error("bad_revenue_true_close_response");
    if (Math.abs(d.survival_reserve_units - (d.platform_net_units * sh.survival_reserve) / 100) > tol) throw new Error("bad_revenue_true_close_response");
    if (Math.abs(d.owner_living_units - (d.platform_net_units * sh.owner_living_small_share) / 100) > tol) throw new Error("bad_revenue_true_close_response");
    if (Math.abs(d.platform_net_units + d.agent_share_units - d.recognized_units) > tol) throw new Error("bad_revenue_true_close_response");
    if (Math.abs(d.agent_channel_recognized_units - (d.platform_from_agent_units + d.agent_share_units)) > tol) throw new Error("bad_revenue_true_close_response");
    validateSplit(d, "bad_revenue_true_close_response");
    validateOwner(d, "bad_revenue_true_close_response");
    var a = d.actual_shares_of_platform_net;
    if (d.shares_are_candidate_not_final !== true || !a || typeof a !== "object" || Array.isArray(a) || JSON.stringify(Object.keys(a)) !== JSON.stringify(["running_costs", "development_token", "survival_reserve", "owner_living_small_share", "cashout"])) throw new Error("bad_revenue_true_close_response");
    var pairs = [[a.running_costs, d.running_cost_units], [a.development_token, d.development_units], [a.survival_reserve, d.survival_reserve_units], [a.owner_living_small_share, d.owner_living_units], [a.cashout, d.cashout_units]];
    if (pairs.some(function (pr) { return typeof pr[0] !== "number" || !isFinite(pr[0]) || pr[0] < 0 || Math.abs(pr[0] - pr[1] / d.platform_net_units) > 2e-4; })) throw new Error("bad_revenue_true_close_response");
    if (Math.abs(a.running_costs + a.development_token + a.survival_reserve + a.owner_living_small_share + a.cashout - 1) > 1e-3 || a.cashout !== 0) throw new Error("bad_revenue_true_close_response");
    var PENDING = ["final_price", "payment_opening", "deployment"];
    if (!Array.isArray(r.pending) || r.pending.length !== PENDING.length || r.pending.some(function (c, i) { return c !== PENDING[i]; })) throw new Error("bad_revenue_true_close_response");
    return r;
  }
  function renderRevenueTrueClose(r) {
    validateRevenueTrueClose(r);
    return '<div class="revenue-true-close"><h3>收入真判定收尾</h3>' +
      "<p>分配数从总账同数派生, 总账/收尾/核查/分配/分配总核/总核六面同账真判定: " +
      "递延未来钱不分配, " + splitText(r.derived_allocation) + ", 候选份额非定版, 实际占平台净运行" + Math.round(r.derived_allocation.actual_shares_of_platform_net.running_costs * 1000) / 10 + "%·开发" + Math.round(r.derived_allocation.actual_shares_of_platform_net.development_token * 1000) / 10 + "%·生存储备" + Math.round(r.derived_allocation.actual_shares_of_platform_net.survival_reserve * 1000) / 10 + "%·店主" + Math.round(r.derived_allocation.actual_shares_of_platform_net.owner_living_small_share * 1000) / 10 + "%, 生存优先不套现, 店主实际占平台净" + Math.round(r.derived_allocation.owner_share_of_platform_net * 1000) / 10 + "%, 店主份额不超过20%且最小最后, 价格待定</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ column: "membership-switch", method: "revenue_true_close", args: [] }) });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderRevenueTrueClose(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) { if (msgEl) msgEl.textContent = "收入真判定收尾暂不可用"; }
  }
  var api = { validateRevenueTrueClose: validateRevenueTrueClose, renderRevenueTrueClose: renderRevenueTrueClose, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipRevenueTrueClose = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-revenue-true-close");
      if (el) mount(el, document.getElementById("cockpit-membership-revenue-true-close-msg"));
    });
  }
})();
