// Three-tier pricing master table client: ordinary/middle/
// advanced feature matrix with candidate anchor bands + 价格待定.
// Bad payload (price not null / purchasable / tier count or
// feature matrix drift / addons bundled) throws fail-closed —
// anchors are never shown as final prices.
(function () {
  "use strict";
  var EXPECTED = [
    { tier: "ordinary", quota: 4 * 1024 * 1024, band: null, groups: 0, data_source: "none",
      features: { buy_goods: true, single_chat: true, group_chat: false, iot_connect: false, data_interface: false, matrix_group_chat: false } },
    { tier: "middle", quota: 1024 * 1024 * 1024, band: { low: 20, high: 30 }, groups: 1, data_source: "self_brought",
      features: { buy_goods: true, single_chat: true, group_chat: true, iot_connect: true, data_interface: false, matrix_group_chat: false } },
    { tier: "advanced", quota: 10 * 1024 * 1024 * 1024, band: { low: 50, high: 60 }, groups: 10, data_source: "ours",
      features: { buy_goods: true, single_chat: true, group_chat: true, iot_connect: true, data_interface: true, matrix_group_chat: true } },
  ];
  function bad() { throw new Error("bad_tier_pricing_table_response"); }
  function validateTierPricingTable(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) bad();
    if (!Array.isArray(r.tiers) || r.tiers.length !== 3) bad();
    r.tiers.forEach(function (t, i) {
      var e = EXPECTED[i];
      if (!t || t.tier !== e.tier || t.price !== null || t.purchasable !== false) bad();
      if (t.anchor_is_final_price !== false || t.storage_quota_bytes !== e.quota) bad();
      if (t.group_quota !== e.groups || t.data_source !== e.data_source) bad();
      var b = t.candidate_anchor_band_usd_monthly;
      if (e.band === null ? b !== null : (!b || b.low !== e.band.low || b.high !== e.band.high)) bad();
      if (!t.features) bad();
      Object.keys(e.features).forEach(function (k) {
        if (t.features[k] !== e.features[k]) bad();
      });
    });
    var ps = r.pricing_strategy;
    if (!ps || ps.basis !== "developed_country_and_big_tech_reference" || ps.competitive !== true ||
        ps.adjustable !== true || ps.raise_after_rooting !== true || ps.auto_raise !== false ||
        ps.requires_approval !== true) bad();
    var TERMS = [
      { term: "monthly", label_zh: "月付", paid: 1, granted: 1, pending: false, prepaid: false },
      { term: "quarterly", label_zh: "三个月付", paid: null, granted: 3, pending: true, prepaid: true },
      { term: "semiannual", label_zh: "半年付", paid: null, granted: 6, pending: true, prepaid: true },
      { term: "annual", label_zh: "年付", paid: 10, granted: 12, pending: false, prepaid: true },
    ];
    if (!Array.isArray(r.billing_terms) || r.billing_terms.length !== 4) bad();
    r.billing_terms.forEach(function (t, i) {
      var e = TERMS[i];
      if (!t || t.term !== e.term || t.label_zh !== e.label_zh || t.months_paid !== e.paid ||
          t.months_granted !== e.granted || t.discount_pending_pricing !== e.pending ||
          t.prepaid_future_money !== e.prepaid || t.price !== null || t.purchasable !== false) bad();
    });
    if (!r.annual || r.annual.months_paid !== 10 || r.annual.months_used !== 12) bad();
    var ts = r.term_strategy;
    if (!ts || ts.longer_term_better_value !== true || ts.annual_prepaid_future_money !== true || ts.auto_renew !== false) bad();
    var FOUR = [
      { tier: "free", label: "免费档", audience: "普通用户", quota: 4 * 1024 * 1024, devices: 0, groups: 0, mode: "headline_shallow" },
      { tier: "entry", label: "入门档", audience: "个人用户", quota: 300 * 1024 * 1024, devices: 2, groups: 0, mode: "choose_one_source" },
      { tier: "medium", label: "中级档", audience: "入门开发者", quota: 1024 * 1024 * 1024, devices: 5, groups: 1, mode: "iot_data_selective_single_buy" },
      { tier: "advanced", label: "高级档", audience: "有用户体量的开发者和厂商", quota: 10 * 1024 * 1024 * 1024, devices: 100, groups: 10, mode: "all_data_by_category_single_buy_api" },
    ];
    var ft = r.four_tiers;
    if (!ft || ft.ok !== true || ft.price !== null || ft.purchasable !== false || ft.sellable !== 0 || ft.superset_rule !== true) bad();
    if (!Array.isArray(ft.tiers) || ft.tiers.length !== 4) bad();
    ft.tiers.forEach(function (t, i) {
      var e = FOUR[i];
      if (!t || t.tier !== e.tier || t.label_zh !== e.label || t.audience_zh !== e.audience) bad();
      if (t.storage_quota_bytes !== e.quota || t.iot_device_quota !== e.devices || t.group_quota !== e.groups) bad();
      if (!t.data || t.data.mode !== e.mode || t.price !== null || t.purchasable !== false || t.anchor_is_final_price !== false) bad();
      if (i > 0) ft.tiers[i - 1].features.forEach(function (f) { if (t.features.indexOf(f) < 0) bad(); });
    });
    if (!Array.isArray(r.addons) || r.addons.length !== 2) bad();
    r.addons.forEach(function (x) {
      if (!x || x.extra_charge !== true || x.price !== null || x.purchasable !== false) bad();
      if (!Array.isArray(x.included_in_tiers) || x.included_in_tiers.length !== 0) bad();
    });
    return r;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function renderTierPricingTable(r) {
    validateTierPricingTable(r);
    var rows = r.tiers.map(function (t) {
      var f = t.features;
      var feats = ["购买商品", "单聊"];
      if (f.iot_connect) feats.push("万物互联");
      if (f.data_interface) feats.push("数据接口");
      if (f.matrix_group_chat) feats.push("矩阵群聊");
      if (t.group_quota > 0) feats.push(t.group_quota + "个群");
      if (t.data_source === "self_brought") feats.push("自带数据源");
      if (t.data_source === "ours") feats.push("我们的数据");
      var cap = t.storage_quota_bytes >= 1024 * 1024 * 1024
        ? (t.storage_quota_bytes / (1024 * 1024 * 1024)) + "G"
        : (t.storage_quota_bytes / (1024 * 1024)) + "M";
      var band = t.candidate_anchor_band_usd_monthly
        ? "参考锚 $" + t.candidate_anchor_band_usd_monthly.low + "–$" + t.candidate_anchor_band_usd_monthly.high + "/月 · "
        : "";
      return '<div class="row"><span>' + esc(t.label_zh) + " · " + cap + " · " + feats.join("、") +
        "</span><span>" + band + "价格待定</span></div>";
    }).join("");
    var addons = r.addons.map(function (x) {
      return '<div class="row"><span>' + esc(x.label_zh) + '</span><span>另外收费 · 价格待定</span></div>';
    }).join("");
    var terms = r.billing_terms.map(function (t) {
      var note = t.term === "annual" ? "付10用12 · 先收未来钱" : t.discount_pending_pricing ? "周期越长越划算 · 折扣待定" : "最基础";
      return '<div class="row"><span>' + esc(t.label_zh) + " · " + t.months_granted + '个月</span><span>' + note + " · 价格待定</span></div>";
    }).join("");
    var fourRows = r.four_tiers.tiers.map(function (t) {
      var cap = t.storage_quota_bytes >= 1024 * 1024 * 1024
        ? (t.storage_quota_bytes / (1024 * 1024 * 1024)) + "G"
        : (t.storage_quota_bytes / (1024 * 1024)) + "M";
      var dataZh = { headline_shallow: "数据头条", choose_one_source: "自选1个数据源",
        iot_data_selective_single_buy: "万物互联数据选择性单买",
        all_data_by_category_single_buy_api: "所有数据按类单买·接口" }[t.data.mode];
      return '<div class="row"><span>' + esc(t.label_zh) + " · " + esc(t.audience_zh) + " · " + cap +
        " · 万物互联" + t.iot_device_quota + "台 · " + t.group_quota + "个群 · " + dataZh +
        "</span><span>价格待定</span></div>";
    }).join("");
    return '<div class="tier-pricing-table"><h3>四档套餐总表</h3>' + fourRows + rows + terms + addons + "</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "tier_pricing_table", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderTierPricingTable(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "三档定价总表暂不可用";
    }
  }
  var api = { validateTierPricingTable: validateTierPricingTable, renderTierPricingTable: renderTierPricingTable , mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipTierPricingTable = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-tier-pricing-table");
      if (el) mount(el, document.getElementById("cockpit-membership-tier-pricing-table-msg"));
    });
  }
})();
