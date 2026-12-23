// Package copy acceptance client: unaligned / price not null /
// cost exposed payload throws fail-closed.
(function () {
  "use strict";
  var CHECK_ORDER=["checklist_truth_vs_table","checklist_labels_plain","tier_access_copy_truth","data_source_copy","group_matrix_copy","shop_ads_addon_copy","term_copy","cta_anchor_copy","no_cost_or_forever_copy","price_null_not_purchasable"];
  var CHECK_ZH={checklist_truth_vs_table:"清单与套餐表一致",checklist_labels_plain:"清单标签白话",tier_access_copy_truth:"档位权限文案真实",data_source_copy:"数据源文案",group_matrix_copy:"群聊矩阵文案",shop_ads_addon_copy:"店铺广告加购文案",term_copy:"时效文案",cta_anchor_copy:"按钮锚点文案",no_cost_or_forever_copy:"无内部无永远文案",price_null_not_purchasable:"价格待定不可购"};
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validatePackageCopyAcceptance(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_package_copy_acceptance_response");
    if(r.aligned!==true||r.cost_exposed!==false)throw new Error("bad_package_copy_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length!==10||!r.checks.every(function(c){return c&&c.pass===true;}))throw new Error("bad_package_copy_acceptance_response");
    if(r.checks.map(function(c){return c&&c.key;}).join()!==CHECK_ORDER.join())throw new Error("bad_check_order_response");
    if(JSON.stringify(r).indexOf("成本")>=0)throw new Error("bad_package_copy_acceptance_response");
    return r;
  }
  function renderPackageCopyAcceptance(r){
    validatePackageCopyAcceptance(r);
    var rows=r.checks.map(function(c){return '<div class="row"><span>'+esc(CHECK_ZH[c.key]||"未知核查")+" ✓</span></div>";}).join("");
    return '<div class="package-copy-acceptance"><h3>'+esc(r.headline_zh)+"</h3>"+rows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "package_copy_acceptance", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPackageCopyAcceptance(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "套餐文案验收暂不可用";
    }
  }
  var api={CHECK_ZH:CHECK_ZH,CHECK_ORDER:CHECK_ORDER,validatePackageCopyAcceptance:validatePackageCopyAcceptance,renderPackageCopyAcceptance:renderPackageCopyAcceptance,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipPackageCopyAcceptance=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-package-copy-acceptance");
      if (el) mount(el, document.getElementById("cockpit-membership-package-copy-acceptance-msg"));
    });
  }
})();
