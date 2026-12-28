// Tencent-style switches fused into three tiers client.
// Bad payload (price not null / purchasable / separate system /
// tier count / data switch demoted) throws fail-closed.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function validateTencentTierFusion(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false || r.sellable !== 0 ||
        r.switch_model !== "tencent_style_switches_fused_into_tiers" ||
        r.separate_system !== false || !Array.isArray(r.tiers) || r.tiers.length !== 3 ||
        !Array.isArray(r.switches))
      throw new Error("bad_tencent_tier_fusion_response");
    for (var i = 0; i < r.tiers.length; i++)
      if (!r.tiers[i] || r.tiers[i].price !== null || r.tiers[i].purchasable !== false || r.tiers[i].sellable !== 0)
        throw new Error("bad_tencent_tier_fusion_response");
    var want = { iot_connect: "medium", data_sale: "advanced", matrix_social: "advanced" };
    for (var k in want) {
      var s = r.switches.find(function (x) { return x.feature === k; });
      if (!s || s.min_tier !== want[k] || s.price !== null || s.purchasable !== false || s.sellable !== 0)
        throw new Error("bad_tencent_tier_fusion_response");
    }
    return r;
  }
  function renderTencentTierFusion(r) {
    validateTencentTierFusion(r);
    var rows = r.tiers.map(function (t) {
      var names = r.switches.filter(function (s) { return s.min_tier === t.tier; })
        .map(function (s) { return s.label_zh; }).join("、");
      return '<div class="row"><span>' + esc(t.label_zh) + '</span><span>' +
        esc(names) + " · 价格待定</span></div>";
    }).join("");
    return '<div class="tencent-tier-fusion"><h3>会员三档</h3>' + rows +
      '<div class="row"><span>当前档位</span><span>' + esc(r.current_tier) + "</span></div></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "tencent_tier_fusion", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderTencentTierFusion(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "会员三档（开关融合）暂不可用";
    }
  }
  var api = { validateTencentTierFusion: validateTencentTierFusion, renderTencentTierFusion: renderTencentTierFusion , mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipTencentTierFusion = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-tencent-tier-fusion");
      if (el) mount(el, document.getElementById("cockpit-membership-tencent-tier-fusion-msg"));
    });
  }
})();
