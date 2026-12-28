// Price-feel client: renders anchor-first annual discount scheme
// with 价格待定. Bad payload (price not null / purchasable /
// annual not pay-10-get-12 / plan count wrong) throws fail-closed.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function validatePriceFeel(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false || r.sellable !== 0 ||
        r.state !== "price_pending" || r.anchor_first !== true ||
        JSON.stringify(r.feel) !== JSON.stringify(["anchor_first", "annual_discount", "cheapest_same_capacity", "capacity_visible"]))
      throw new Error("bad_price_feel_response");
    var a = r.annual;
    if (!a || a.months_paid !== 10 || a.months_granted !== 12 || a.anchor_months !== 12 || a.saving_months !== 2)
      throw new Error("bad_price_feel_response");
    if (!Array.isArray(r.plans) || r.plans.length !== 3)
      throw new Error("bad_price_feel_response");
    if ((r.config_source !== "default" && r.config_source !== "stored") ||
        !Number.isSafeInteger(r.config_version) || r.config_version < 0)
      throw new Error("bad_price_feel_response");
    // Relative units are the price-feel mechanism (not tier
    // values): pin them + derived annual/anchor/per-GB arithmetic
    // so a tampered payload cannot render 最划算/同等容量最便宜
    // unbacked. Capacity stays admin-settable; per-GB follows it.
    var EXPECTED = [
      { plan: "free", label_zh: "免费", best_value: false, monthly_relative_units: 0 },
      { plan: "basic", label_zh: "基础付费", best_value: true, monthly_relative_units: 1 },
      { plan: "data_plus", label_zh: "数据叠加", best_value: false, monthly_relative_units: 1.6 },
    ];
    var GiB = 1024 * 1024 * 1024;
    r.plans.forEach(function (p, i) {
      var e = EXPECTED[i];
      if (!p || p.plan !== e.plan || p.label_zh !== e.label_zh || p.best_value !== e.best_value ||
          p.price !== null || p.purchasable !== false || p.sellable !== 0 || !Number.isSafeInteger(p.capacity_bytes) || p.capacity_bytes <= 0 ||
          p.monthly_relative_units !== e.monthly_relative_units ||
          p.annual_relative_units !== e.monthly_relative_units * 10 ||
          p.anchor_annual_relative_units !== e.monthly_relative_units * 12 ||
          p.monthly_units_per_gb !== (e.monthly_relative_units === 0 ? 0 : e.monthly_relative_units / (p.capacity_bytes / GiB)) ||
          p.annual_units_per_gb !== (e.monthly_relative_units === 0 ? 0 : e.monthly_relative_units * 10 / 12 / (p.capacity_bytes / GiB)))
        throw new Error("bad_price_feel_response");
      if (i > 0 && p.capacity_bytes < r.plans[i - 1].capacity_bytes)
        throw new Error("bad_price_feel_response");
    });
    return r;
  }
  function capZh(bytes) {
    // Exact only, same rule as storage/package/numeric faces:
    // capacity is admin-settable (数值不写死), so a retuned
    // value must never be rounded away (1025MB is "1025 MB",
    // not "1G"; 1.5GB is "1.5 GB", not "2G"; non-round shows
    // exact bytes). 改数值不发版.
    var gb = 1024 * 1024 * 1024, mb = 1024 * 1024;
    if (bytes >= gb && (bytes * 10) % gb === 0) {
      var v = bytes / gb;
      return (Number.isInteger(v) ? v : v.toFixed(1)) + " GB";
    }
    if (bytes >= mb && bytes % mb === 0) return (bytes / mb) + " MB";
    if (bytes >= 1024 && bytes % 1024 === 0) return (bytes / 1024) + " KB";
    if (bytes >= 1024) return bytes + " 字节";
    return bytes + " B";
  }
  function renderPriceFeel(r) {
    validatePriceFeel(r);
    var rows = r.plans.map(function (p) {
      return '<div class="row"><span>' + esc(p.label_zh) + " · " + capZh(p.capacity_bytes) +
        (p.best_value ? "（最划算）" : "") + '</span><span>价格待定</span></div>';
    }).join("");
    return '<div class="price-feel"><h3>价格方案</h3>' +
      '<p>年付付10个月用12个月，同等容量最便宜</p>' + rows + "</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "price_feel", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPriceFeel(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "价格方案暂不可用";
    }
  }
  var api = { validatePriceFeel: validatePriceFeel, renderPriceFeel: renderPriceFeel, capZh: capZh, mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipPriceFeel = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-price-feel");
      if (el) mount(el, document.getElementById("cockpit-membership-price-feel-msg"));
    });
  }
})();
