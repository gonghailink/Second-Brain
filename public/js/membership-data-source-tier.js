// Data-source tier client: 普通无源 / 中等自带数据源 (own keys
// in user layer, bus data plane untouched) / 高级自带+我们的数据
// over the bus. Bad payload (price not null / purchasable /
// medium with platform data or bus plane / own key on bus)
// throws fail-closed.
(function () {
  "use strict";
  var EXPECT = [
    ["basic", false, false, false],
    ["medium", true, false, false],
    ["advanced", true, true, true],
  ];
  function bad() { throw new Error("bad_data_source_tier_response"); }
  function validateDataSourceTier(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) bad();
    if (!Array.isArray(r.tiers) || r.tiers.length !== 3) bad();
    r.tiers.forEach(function (t, i) {
      if (!t || t.tier !== EXPECT[i][0] || t.own_source !== EXPECT[i][1] ||
          t.platform_data !== EXPECT[i][2] || t.bus_data_plane !== EXPECT[i][3] ||
          t.own_key_on_bus !== false || t.price !== null || t.purchasable !== false) bad();
    });
    if (r.tiers[1].own_key_location !== "user_layer") bad();
    if (r.tiers[2].platform_data_via !== "gw_bus") bad();
    return r;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function renderDataSourceTier(r) {
    validateDataSourceTier(r);
    var rows = r.tiers.map(function (t) {
      var src = t.platform_data ? "自带数据源 + 我们的数据"
        : t.own_source ? "自带数据源" : "无数据源";
      return '<div class="row"><span>' + esc(t.label_zh) + "用户</span><span>" + src +
        "</span></div>";
    }).join("");
    return '<div class="data-source-tier"><h3>数据源分档</h3>' + rows + "<p>价格待定</p></div>";
  }
  var api = { validateDataSourceTier: validateDataSourceTier, renderDataSourceTier: renderDataSourceTier };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MembershipDataSourceTier = api;
})();
