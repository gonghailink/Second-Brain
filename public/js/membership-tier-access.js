// Tier-access client: 普通无数据接口 / 中等万物互联 /
// 高级数据接口+万物互联. Bad payload (price not null /
// purchasable / tier shape wrong / basic with interface)
// throws fail-closed.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var EXPECT = [
    ["basic", false, false],
    ["medium", false, true],
    ["advanced", true, true],
  ];
  function validateTierAccess(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_tier_access_response");
    if (!Array.isArray(r.tiers) || r.tiers.length !== 3)
      throw new Error("bad_tier_access_response");
    r.tiers.forEach(function (t, i) {
      if (!t || t.tier !== EXPECT[i][0] || t.data_interface !== EXPECT[i][1] ||
          t.iot_connect !== EXPECT[i][2] || t.price !== null || t.purchasable !== false)
        throw new Error("bad_tier_access_response");
    });
    return r;
  }
  function renderTierAccess(r) {
    validateTierAccess(r);
    var rows = r.tiers.map(function (t) {
      return '<div class="row"><span>' + esc(t.label_zh) + "用户</span><span>" +
        "数据接口" + (t.data_interface ? "✓" : "✗") +
        " · 万物互联" + (t.iot_connect ? "✓" : "✗") +
        "</span></div>";
    }).join("");
    return '<div class="tier-access"><h3>三档功能</h3>' + rows + "<p>价格待定</p></div>";
  }
  var api = { validateTierAccess: validateTierAccess, renderTierAccess: renderTierAccess };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MembershipTierAccess = api;
})();
