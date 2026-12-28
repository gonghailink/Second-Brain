// Right-column market client: virtual market zones + AI shop
// list. Renders backend config only (cockpit_right_market);
// tampered payloads (counts/price/shares/state) rejected
// whole. Empty / not-connected rail renders the nebula
// fallback explicitly labelled 未接通 — never a black box,
// never a fake market. price=null, sellable=0, not deployed.
(function () {
  "use strict";
  function validRightMarket(r) {
    if (!r || r.ok !== true || r.price !== null || r.sellable !== 0 || r.purchasable !== false) return false;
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
    if (typeof r.connected !== "boolean") return false;
    var e = r.empty_state;
    if (!e || e.ok !== true || e.face !== "right_market" ||
        e.price !== null || e.sellable !== 0 || e.purchasable !== false) return false;
    if (r.state === "not_connected") {
      if (r.connected !== false || r.shop_count !== 0 || r.can_buy !== false) return false;
    } else if (r.state === "empty") {
      if (r.connected !== true || r.shop_count !== 0) return false;
    } else if (r.state === "live") {
      if (r.connected !== true || r.shop_count === 0) return false;
    } else return false;
    if (r.state === "live") return e.show_empty === false && e.star_count === 0;
    return e.show_empty === true && Array.isArray(e.blobs) && e.blobs.length >= 3 &&
      Array.isArray(e.stars) && e.star_count === e.stars.length && e.star_count > 0 &&
      typeof e.guide_zh === "string" && e.guide_zh.length > 0 &&
      typeof e.action_zh === "string" && e.action_zh.length > 0;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function nebulaHtml(r) {
    var e = r.empty_state;
    var badge = r.state === "not_connected"
      ? '<span data-right-market-state="not_connected" style="border:1px solid var(--holo-amber);color:var(--holo-amber);border-radius:999px;padding:2px 10px;font-size:12px">未接通</span>'
      : '<span data-right-market-state="empty" style="border:1px solid var(--holo-cyan);color:var(--holo-cyan);border-radius:999px;padding:2px 10px;font-size:12px">暂无店铺</span>';
    var specks = e.stars.map(function (st) {
      return '<span aria-hidden="true" style="position:absolute;left:' + (st.x * 100).toFixed(1) +
        "%;top:" + (st.y * 100).toFixed(1) + "%;width:" + Math.max(1, st.r).toFixed(1) +
        'px;height:' + Math.max(1, st.r).toFixed(1) +
        'px;border-radius:50%;background:var(--holo-cyan-pale);opacity:' + st.alpha.toFixed(2) + '"></span>';
    }).join("");
    return '<div class="cockpit-right-market-nebula" data-empty-nebula-face="right_market" ' +
      'style="position:relative;min-height:180px;border-radius:12px;overflow:hidden;' +
      'background:radial-gradient(120% 90% at 50% 0%,rgba(34,211,238,.18),rgba(5,7,15,.92) 60%)">' + specks +
      '<div style="position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;' +
      'justify-content:center;gap:10px;min-height:180px;padding:20px;text-align:center">' + badge +
      '<p style="color:var(--holo-slate-pale);margin:0">' + esc(e.guide_zh) + "</p>" +
      (r.state === "empty"
        ? '<button type="button" data-empty-nebula-action="' + esc(e.action_key) + '">' + esc(e.action_zh) + "</button>"
        : "") +
      "</div></div>";
  }
  // Local fallback when the market backend cannot be reached:
  // deterministic star specks only, labelled 未接通, zero
  // invented shops/zones/shares.
  function renderNotConnected(el) {
    var stars = "";
    var seed = 20261223;
    for (var i = 0; i < 60; i++) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      var x = seed % 100, y = (seed >> 8) % 100, o = 0.25 + (seed % 60) / 100;
      stars += '<span aria-hidden="true" style="position:absolute;left:' + x + "%;top:" + y +
        '%;width:2px;height:2px;border-radius:50%;background:var(--holo-cyan-pale);opacity:' + o + '"></span>';
    }
    el.innerHTML =
      '<div style="padding:14px"><h3 style="color:var(--holo-sky-pale);margin:0 0 10px">虚拟市场 · AI虚拟商店</h3>' +
      '<div class="cockpit-right-market-nebula" data-right-market-state="not_connected" ' +
      'style="position:relative;min-height:180px;border-radius:12px;overflow:hidden;' +
      'background:radial-gradient(120% 90% at 50% 0%,rgba(34,211,238,.18),rgba(5,7,15,.92) 60%)">' + stars +
      '<div style="position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;' +
      'justify-content:center;gap:10px;min-height:180px;padding:20px;text-align:center">' +
      '<span style="border:1px solid var(--holo-amber);color:var(--holo-amber);' +
      'border-radius:999px;padding:2px 10px;font-size:12px">未接通</span>' +
      '<p style="color:var(--holo-slate-pale);margin:0">市场星云兜底中，接通后店铺会出现在这里，不编造店铺</p>' +
      "</div></div></div>";
    return el;
  }
  function render(el, r) {
    var zones = r.zones.map(function (z) {
      return '<div style="flex:1 1 0;min-width:0;overflow-wrap:anywhere;padding:10px;border:1px solid ' + z.tint +
        '55;border-radius:10px;color:var(--holo-sky-pale);text-align:center">' + esc(z.label_zh) + "</div>";
    }).join("");
    var body = r.state === "live"
      ? '<ul style="margin:0 0 8px;padding-left:18px">' + r.shops.map(function (s) {
          return '<li style="color:var(--holo-cyan-pale)">' + esc(s.shop_id) + " · 营业中</li>";
        }).join("") + "</ul>"
      : nebulaHtml(r);
    el.innerHTML =
      '<div style="padding:14px;box-sizing:border-box;max-width:100%;overflow-wrap:anywhere"><h3 style="color:var(--holo-sky-pale);margin:0 0 10px">虚拟市场 · AI虚拟商店</h3>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px">' + zones + "</div>" + body +
      '<p style="color:var(--holo-slate);margin:8px 0 0">' + esc(r.summary_zh) +
      " · 平台分成 " + r.platform_share_pct.low + "–" + r.platform_share_pct.high + "%</p></div>";
    return el;
  }
  async function load(el) {
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_right_market", args: [] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validRightMarket(result)) throw new Error("bad_right_market_response");
    return render(el, result);
  }
  var api = { validRightMarket: validRightMarket, render: render, load: load,
    renderNotConnected: renderNotConnected, renderFallback: renderNotConnected };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitRightMarket = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-right-market");
      if (el) load(el).catch(function () { renderNotConnected(el); });
    });
  }
})();
