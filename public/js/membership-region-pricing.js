// Region pricing client: reads membership-switch/region_pricing,
// renders income-level tiers with 价格待定. Bad payload (price not
// null / purchasable / tier count wrong) throws fail-closed.
(function () {
  "use strict";
  // Chinese purification: internal codes (bad_*/ALL_CAPS/fail-closed)
  // and English network errors never reach the user; backend Chinese
  // reasons pass through stripped of any code prefix.
  function zhText(m, fallback) {
    var s = String(m == null ? "" : m)
      .replace(/\bbad_[a-z0-9_]+\b/g, " ")
      .replace(/\b[A-Z][A-Z0-9_]{2,}\b/g, " ")
      .replace(/fail-closed/gi, " ")
      .replace(/\s+/g, " ")
      .replace(/^[\s:\uFF1A,\uFF0C;\uFF1B-]+|[\s:\uFF1A,\uFF0C;\uFF1B-]+$/g, "")
      .trim();
    if (/[\u4e00-\u9fff]/.test(s)) return s.slice(0, 120);
    return fallback;
  }
  function zhError(e) {
    var m = e && e.message ? String(e.message) : "";
    if (/^(bad_|invalid_)/.test(m))
      return "数据异常，已拦截显示，请稍后重试";
    return zhText(m, "网络或服务异常，请稍后重试");
  }
  var TIER_ZH = { developed: "发达国家", upper_middle: "中等偏上收入", lower_middle: "中等偏下收入", low: "低收入" };
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function validateRegionPricing(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false || r.sellable !== 0)
      throw new Error("bad_region_pricing_response");
    if (!Array.isArray(r.tiers) || r.tiers.length !== 4)
      throw new Error("bad_region_pricing_response");
    // Coefficients follow admin flexible-pricing config; mirror
    // the core gate: exact tier order/labels, hundredth (0,2],
    // non-increasing (equal allowed), at most one selected,
    // source default|configured. Anything else fail-closed.
    if (r.coefficient_source !== "default" && r.coefficient_source !== "configured")
      throw new Error("bad_region_pricing_response");
    var ORDER = ["developed", "upper_middle", "lower_middle", "low"];
    var prev = Infinity, selectedCount = 0;
    r.tiers.forEach(function (t, i) {
      if (!t || t.tier !== ORDER[i] || t.label_zh !== TIER_ZH[t.tier] ||
          t.price !== null || t.purchasable !== false || t.sellable !== 0)
        throw new Error("bad_region_pricing_response");
      var v = t.relative_coefficient;
      if (typeof v !== "number" || !isFinite(v) || !(v > 0) || v > 2 ||
          Math.abs(v * 100 - Math.round(v * 100)) > 1e-9 || v > prev)
        throw new Error("bad_region_pricing_response");
      if (t.selected === true) selectedCount++;
      else if (t.selected !== false) throw new Error("bad_region_pricing_response");
      prev = v;
    });
    if (selectedCount > 1) throw new Error("bad_region_pricing_response");
    return r;
  }
  function renderRegionPricing(r) {
    validateRegionPricing(r);
    var rows = r.tiers.map(function (t) {
      return '<div class="row"><span>' + esc(TIER_ZH[t.tier]) +
        (t.selected ? "（你所在地区）" : "") +
        '</span><span><span class="badge lock">价格待定</span></span></div>';
    }).join("");
    return '<div class="row"><span>地区定价：按收入水平分档，发达国家为基准</span></div>' + rows;
  }
  async function callRegionPricing(country, fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "region_pricing", args: [country || "US"] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateRegionPricing(j.result);
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var r = await callRegionPricing("US", fetchFn || fetch);
      el.innerHTML = renderRegionPricing(r);
      return r;
    } catch (e) {
      el.innerHTML = '<div class="row"><span>地区定价加载失败，已拦截显示</span></div>';
      if (msgEl) msgEl.textContent = zhError(e);
      return null;
    }
  }
  var api = { validateRegionPricing: validateRegionPricing, renderRegionPricing: renderRegionPricing, callRegionPricing: callRegionPricing, mount: mount, zhError: zhError };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MembershipRegionPricing = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-membership-region-pricing");
    if (host) mount(host, document.getElementById("cockpit-membership-region-pricing-msg"));
  }
})();
