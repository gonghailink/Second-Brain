// Sell-functions / data-advanced-only client: functions for all
// tiers, our world data only for advanced; middle brings its own
// sources. Bad payload (our data leaking to ordinary/middle,
// catalogue public, price not null, bus plane widened) throws
// fail-closed — the data secret never renders as public.
(function () {
  "use strict";
  var EXPECTED = [
    { tier: "ordinary", our_data_access: false, data_source: "none" },
    { tier: "middle", our_data_access: false, data_source: "bring_your_own" },
    { tier: "advanced", our_data_access: true, data_source: "ours_plus_own" },
  ];
  function bad() { throw new Error("bad_sell_function_data_secret_response"); }
  function validateSellFunctionDataSecret(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false || r.sellable !== 0) bad();
    if (r.model !== "sell_functions_data_advanced_only") bad();
    if (!Array.isArray(r.tiers) || r.tiers.length !== 3) bad();
    r.tiers.forEach(function (t, i) {
      var e = EXPECTED[i];
      if (!t || t.tier !== e.tier || t.sells_functions !== true) bad();
      if (t.our_data_access !== e.our_data_access || t.data_source !== e.data_source) bad();
      if (t.price !== null || t.purchasable !== false || t.sellable !== 0) bad();
    });
    var s = r.data_secret;
    if (!s || s.our_data_is_world_data !== true) bad();
    if (s.catalogue_public !== false || s.source_list_public !== false) bad();
    if (!Array.isArray(s.sold_to_tiers) || s.sold_to_tiers.length !== 1 || s.sold_to_tiers[0] !== "advanced") bad();
    var b = r.bus_data_plane;
    if (!b || !Array.isArray(b.allowed_tiers) || b.allowed_tiers.length !== 1 || b.allowed_tiers[0] !== "advanced") bad();
    if (b.non_data_users_filtered !== true) bad();
    if (!r.current || typeof r.current.can_access_our_data !== "boolean") bad();
    return r;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function renderSellFunctionDataSecret(r) {
    validateSellFunctionDataSecret(r);
    var rows = r.tiers.map(function (t) {
      var data = t.our_data_access ? "可用我们的数据"
        : t.data_source === "bring_your_own" ? "自带数据源" : "无数据";
      return '<div class="row"><span>' + esc(t.label_zh) + " · 卖功能 · " + data +
        "</span><span>价格待定</span></div>";
    }).join("");
    return '<div class="sell-function-data-secret"><h3>卖功能 · 数据只卖高级用户</h3>' + rows + "</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "sell_function_data_secret", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderSellFunctionDataSecret(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "卖功能 · 数据只卖高级暂不可用";
    }
  }
  var api = { validateSellFunctionDataSecret: validateSellFunctionDataSecret, renderSellFunctionDataSecret: renderSellFunctionDataSecret , mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipSellFunctionDataSecret = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-sell-function-data-secret");
      if (el) mount(el, document.getElementById("cockpit-membership-sell-function-data-secret-msg"));
    });
  }
})();
