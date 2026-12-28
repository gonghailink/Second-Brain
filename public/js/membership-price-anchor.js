// Price-anchor client: renders the developed-country USD 20-30
// candidate anchor band with 价格待定. Bad payload (price not
// null / purchasable / band not 20-30 / tier count wrong) throws
// fail-closed — the anchor is never shown as a final price.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function validatePriceAnchor(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false || r.sellable !== 0)
      throw new Error("bad_price_anchor_response");
    if (r.anchor_is_final_price !== false || r.currency !== "USD")
      throw new Error("bad_price_anchor_response");
    var b = r.anchor_band_usd_monthly;
    if (!b || b.low !== 20 || b.high !== 30 || b.mid !== 25)
      throw new Error("bad_price_anchor_response");
    if (!Array.isArray(r.tiers) || r.tiers.length !== 4)
      throw new Error("bad_price_anchor_response");
    var eb = r.entry_anchor_band_usd_monthly;
    if (!eb || eb.low !== 10 || eb.high !== 15 || eb.mid !== 12.5)
      throw new Error("bad_price_anchor_response");
    if (!Array.isArray(r.entry_tiers) || r.entry_tiers.length !== 4)
      throw new Error("bad_price_anchor_response");
    var eprev = Infinity;
    r.entry_tiers.forEach(function (t) {
      if (!t || t.price !== null || t.purchasable !== false || t.sellable !== 0)
        throw new Error("bad_price_anchor_response");
      var c = t.candidate_band_usd_monthly;
      if (!c || !(c.low > 0) || !(c.high >= c.low) || c.high > eprev)
        throw new Error("bad_price_anchor_response");
      eprev = c.high;
    });
    var ab = r.advanced_anchor_band_usd_monthly;
    if (!ab || ab.low !== 50 || ab.high !== 60 || ab.mid !== 55)
      throw new Error("bad_price_anchor_response");
    if (!Array.isArray(r.advanced_tiers) || r.advanced_tiers.length !== 4)
      throw new Error("bad_price_anchor_response");
    var aprev = Infinity;
    r.advanced_tiers.forEach(function (t) {
      if (!t || t.price !== null || t.purchasable !== false || t.sellable !== 0)
        throw new Error("bad_price_anchor_response");
      var c = t.candidate_band_usd_monthly;
      if (!c || !(c.low > 0) || !(c.high >= c.low) || c.high > aprev)
        throw new Error("bad_price_anchor_response");
      aprev = c.high;
    });
    var prev = Infinity;
    r.tiers.forEach(function (t) {
      if (!t || t.price !== null || t.purchasable !== false || t.sellable !== 0)
        throw new Error("bad_price_anchor_response");
      var c = t.candidate_band_usd_monthly;
      if (!c || !(c.low > 0) || !(c.high >= c.low) || c.high > prev)
        throw new Error("bad_price_anchor_response");
      prev = c.high;
    });
    return r;
  }
  function renderPriceAnchor(r) {
    validatePriceAnchor(r);
    var rows = r.tiers.map(function (t) {
      var c = t.candidate_band_usd_monthly;
      return '<div class="row"><span>' + esc(t.label_zh) + " · 参考锚 $" + c.low + "–$" + c.high + "/月" +
        '</span><span>价格待定</span></div>';
    }).join("");
    return '<div class="price-anchor"><h3>价格锚</h3>' +
      "<p>入门参考锚 $10–$15/月，300M容量+自选1个数据源+万物互联2台，最终价格待定</p>" +
      "<p>发达国家参考锚 $20–$30/月，1G容量随便用，最终价格待定</p>" + rows +
      "<p>高级参考锚 $50–$60/月，数据接口+万物互联，最终价格待定</p></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "price_anchor", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPriceAnchor(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "价格锚暂不可用";
    }
  }
  var api = { validatePriceAnchor: validatePriceAnchor, renderPriceAnchor: renderPriceAnchor , mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipPriceAnchor = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-price-anchor");
      if (el) mount(el, document.getElementById("cockpit-membership-price-anchor-msg"));
    });
  }
})();
