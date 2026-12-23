// Package page display client (套餐页展示): four tier cards
// 免费4MB/入门300MB/中级1GB/高级10GB (values from admin tier
// config, defaults pinned here) with checklist, current-tier
// badge, recommended medium card and disabled CTA. Bad payload (price
// not null / purchasable / quota-group-anchor drift / CTA enabled)
// throws fail-closed — anchors never shown as final prices.
(function () {
  "use strict";
  var EXPECTED = [
    { tier: "free", cap: "4 MB", quota: 4 * 1024 * 1024, devices: 0, groups: 0, band: null,
      checklist: [true, true, false, false, false, false] },
    { tier: "entry", cap: "300 MB", quota: 300 * 1024 * 1024, devices: 2, groups: 0, band: { low: 9, high: 15 },
      checklist: [true, true, true, false, false, false] },
    { tier: "medium", cap: "1 GB", quota: 1024 * 1024 * 1024, devices: 5, groups: 1, band: { low: 20, high: 30 },
      checklist: [true, true, true, true, false, false] },
    { tier: "advanced", cap: "10 GB", quota: 10 * 1024 * 1024 * 1024, devices: 100, groups: 10, band: { low: 50, high: 60 },
      checklist: [true, true, true, true, true, true] },
  ];
  function bad() { throw new Error("bad_package_page_response"); }
  function validatePackagePage(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) bad();
    if (!Array.isArray(r.cards) || r.cards.length !== 4) bad();
    if (!r.annual || r.annual.months_paid !== 10 || r.annual.months_used !== 12) bad();
    var current = 0;
    r.cards.forEach(function (c, i) {
      var e = EXPECTED[i];
      if (!c || c.tier !== e.tier || c.price !== null || c.purchasable !== false) bad();
      if (c.capacity_label !== e.cap || c.storage_quota_bytes !== e.quota) bad();
      if (c.iot_device_quota !== e.devices || c.group_quota !== e.groups || c.anchor_is_final_price !== false) bad();
      var b = c.candidate_anchor_band_usd_monthly;
      if (e.band === null ? b !== null : (!b || b.low !== e.band.low || b.high !== e.band.high)) bad();
      if (!c.cta || c.cta.disabled !== true || typeof c.cta.label_zh !== "string") bad();
      if (c.recommended !== (e.tier === "medium")) bad();
      if (!Array.isArray(c.checklist) || c.checklist.length !== 6) bad();
      c.checklist.forEach(function (x, j) {
        if (!x || x.included !== e.checklist[j]) bad();
      });
      if (c.is_current === true) {
        current++;
        if (r.current_tier !== c.tier) bad();
      }
    });
    if (current !== 1) bad();
    if (!Array.isArray(r.addons) || r.addons.length !== 2) bad();
    r.addons.forEach(function (x) {
      if (!x || x.extra_charge !== true || x.price !== null || x.purchasable !== false) bad();
    });
    return r;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function renderPackagePage(r) {
    validatePackagePage(r);
    var cards = r.cards.map(function (c) {
      var band = c.candidate_anchor_band_usd_monthly
        ? "参考锚 $" + c.candidate_anchor_band_usd_monthly.low + "–$" + c.candidate_anchor_band_usd_monthly.high + "/月 · 年付付10用12"
        : "免费";
      var items = c.checklist.map(function (x) {
        return "<li>" + (x.included ? "✓ " : "— ") + esc(x.label_zh) + "</li>";
      }).join("");
      var badges = (c.is_current ? '<span class="badge lit">当前套餐</span>' : "") +
        (c.recommended ? '<span class="badge">推荐</span>' : "");
      return '<div class="package-card" data-tier="' + esc(c.tier) + '" data-screenshot-card="' + esc(c.tier) + '"><h4>' + esc(c.label_zh) + " " + badges +
        "</h4><div>" + esc(c.capacity_label) + " · " + c.group_quota + "个群</div><div>" + band +
        " · 价格待定</div><ul>" + items + '</ul><button disabled>' + esc(c.cta.label_zh) + "</button></div>";
    }).join("");
    var addons = r.addons.map(function (x) {
      return '<div class="row"><span>' + esc(x.label_zh) + "</span><span>另外收费 · 价格待定</span></div>";
    }).join("");
    return '<div class="package-page" data-screenshot="membership-package-page" data-screenshot-ready="true"><h3>套餐</h3>' + cards + addons + "</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "package_page", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPackagePage(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "套餐页暂不可用";
    }
  }
  var api = { validatePackagePage: validatePackagePage, renderPackagePage: renderPackagePage, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipPackagePage = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-package-page");
      if (el) mount(el, document.getElementById("cockpit-membership-package-page-msg"));
    });
  }
})();
