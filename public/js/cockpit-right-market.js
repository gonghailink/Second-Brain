// Right-column market client: virtual market zones + AI shop
// list. Renders backend config only (cockpit_right_market);
// tampered payloads (counts/price/shares) rejected whole.
// price=null prototype, not deployed.
(function () {
  "use strict";
  function validRightMarket(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.column !== "right") return false;
    if (!Array.isArray(r.zones) || r.zone_count !== r.zones.length || r.zone_count !== 3) return false;
    if (!Array.isArray(r.shops) || r.shop_count !== r.shops.length) return false;
    if (typeof r.can_buy !== "boolean" || typeof r.can_open_shop !== "boolean" ||
        typeof r.can_place_ad !== "boolean") return false;
    var p = r.platform_share_pct, m = r.merchant_share_pct;
    if (!p || !m || p.low < 60 || p.high > 70 || p.low > p.high) return false;
    if (m.low !== 100 - p.high || m.high !== 100 - p.low) return false;
    for (var i = 0; i < r.shops.length; i++) {
      if (!r.shops[i] || typeof r.shops[i].shop_id !== "string" || !r.shops[i].shop_id) return false;
    }
    return true;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function render(el, r) {
    var zones = r.zones.map(function (z) {
      return '<div style="flex:1 1 0;min-width:0;overflow-wrap:anywhere;padding:10px;border:1px solid ' + z.tint +
        '55;border-radius:10px;color:var(--holo-sky-pale);text-align:center">' + esc(z.label_zh) + "</div>";
    }).join("");
    var shops = r.shops.length ? r.shops.map(function (s) {
      return '<li style="color:var(--holo-cyan-pale)">' + esc(s.shop_id) + " · 营业中</li>";
    }).join("") : '<li style="color:var(--holo-slate)">暂无店铺</li>';
    el.innerHTML =
      '<div style="padding:14px;box-sizing:border-box;max-width:100%;overflow-wrap:anywhere"><h3 style="color:var(--holo-sky-pale);margin:0 0 10px">虚拟市场 · AI虚拟商店</h3>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px">' + zones + "</div>" +
      '<ul style="margin:0 0 8px;padding-left:18px">' + shops + "</ul>" +
      '<p style="color:var(--holo-slate);margin:0">' + esc(r.summary_zh) +
      " · 平台分成 " + r.platform_share_pct.low + "–" + r.platform_share_pct.high + "%</p></div>";
    return el;
  }
  async function load(el) {
    var res = await fetch("/api/cockpit-ui", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_right_market", args: [] }),
    });
    var result = await res.json();
    if (!res.ok || !validRightMarket(result)) throw new Error("bad_right_market_response");
    return render(el, result);
  }
  function renderFallback(el) {
    el.innerHTML = '<div style="padding:14px;box-sizing:border-box;color:var(--holo-sky-pale)">' +
      '<h3 style="margin:0 0 10px">虚拟市场 · AI虚拟商店</h3>' +
      '<p style="color:var(--holo-slate);margin:0">市场数据暂时读不到，恢复后自动显示，不编造店铺。</p></div>';
    return el;
  }
  var api = { validRightMarket: validRightMarket, render: render, renderFallback: renderFallback, load: load };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitRightMarket = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-right-market");
      if (el) load(el).catch(function () { renderFallback(el); });
    });
  }
})();
