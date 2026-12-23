// Virtual-world shop/ads client: ordinary users buy goods
// (basic), shop/ads are merchant switches charged extra.
// Bad payload (price not null / purchasable / buy closed /
// extra_fee missing) throws fail-closed.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function validateVirtualShopAds(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_virtual_shop_ads_response");
    if (!r.buy || r.buy.allowed !== true || r.buy.price !== null)
      throw new Error("bad_virtual_shop_ads_response");
    ["shop", "ads"].forEach(function (k) {
      var s = r[k];
      if (!s || typeof s.allowed !== "boolean" || s.extra_fee !== true ||
          s.price !== null || s.purchasable !== false)
        throw new Error("bad_virtual_shop_ads_response");
    });
    return r;
  }
  function renderVirtualShopAds(r) {
    validateVirtualShopAds(r);
    function row(label, state) {
      return '<div class="row"><span>' + esc(label) + '</span><span>' + esc(state) + "</span></div>";
    }
    return '<div class="virtual-shop-ads"><h3>虚拟世界</h3>' +
      row("购买商品", "基础功能，人人可用") +
      row("开店", r.shop.allowed ? "已开通" : "商家开关，另外收费 · 价格待定") +
      row("广告位", r.ads.allowed ? "已开通" : "商家开关，另外收费 · 价格待定") +
      "</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "virtual_shop_ads", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderVirtualShopAds(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "虚拟世界店铺与广告位暂不可用";
    }
  }
  var api = { validateVirtualShopAds: validateVirtualShopAds, renderVirtualShopAds: renderVirtualShopAds , mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipVirtualShopAds = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-virtual-shop-ads");
      if (el) mount(el, document.getElementById("cockpit-membership-virtual-shop-ads-msg"));
    });
  }
})();
