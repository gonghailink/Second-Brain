// Package final acceptance client: bad payload (price not null /
// not aligned / any check failing / tier or term drift) throws
// fail-closed; never renders a purchasable package.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  var CHECK_ORDER=["alignment_face_aligned","term_face_aligned","tiers_4m_300m_1g_10g_groups_0_0_1_10","terms_1_3_6_12_annual_pay10use12","details_8_items_devices_0_2_5_100","trial_7d_annual_10_12","cost_never_exposed","data_source_tiers_present","vanity_generous_visible","big_factory_reference_not_final","rooting_raise_gated","renewal_lock_protects_old_users","price_null_everywhere"];
  var CHECK_ZH={alignment_face_aligned:"对齐面已对齐",term_face_aligned:"时效面已对齐",tiers_4m_300m_1g_10g_groups_0_0_1_10:"四档容量群数精确",terms_1_3_6_12_annual_pay10use12:"四时效年付付十用十二",details_8_items_devices_0_2_5_100:"八项细则设备数精确",trial_7d_annual_10_12:"试用七天年付付十用十二",cost_never_exposed:"成本永不外露",data_source_tiers_present:"数据源分档齐全",vanity_generous_visible:"大方体面可见",big_factory_reference_not_final:"大厂参考非定版",rooting_raise_gated:"落地生根升价有闸",renewal_lock_protects_old_users:"续费锁价护老用户",price_null_everywhere:"各处价格待定"};
  function checkRows(r){return "<ul>"+r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" \u2713</li>";}).join("")+"</ul>";}
  function validatePackageFinalAcceptance(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_package_final_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.map(function(c){return c&&c.name;}).join()!==CHECK_ORDER.join()||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_package_final_acceptance_response");
    if(!Array.isArray(r.tiers)||r.tiers.map(function(t){return t&&t.storage_label;}).join()!=="4M,300M,1G,10G")throw new Error("bad_package_final_acceptance_response");
    if(r.tiers.map(function(t){return t&&t.group_quota;}).join()!=="0,0,1,10")throw new Error("bad_package_final_acceptance_response");
    if(!Array.isArray(r.terms)||r.terms.map(function(t){return t&&t.months_granted;}).join()!=="1,3,6,12")throw new Error("bad_package_final_acceptance_response");
    if(r.tiers.some(function(t){return t.price!==null||t.purchasable!==false;}))throw new Error("bad_package_final_acceptance_response");
    return r;
  }
  function renderPackageFinalAcceptance(r){
    validatePackageFinalAcceptance(r);
    var rows=r.tiers.map(function(t){
      return '<div class="row"><span>'+esc(t.label_zh)+" · "+esc(t.storage_label)+" · "+t.group_quota+'个群</span><span>价格待定</span></div>';
    }).join("");
    return '<div class="package-final-acceptance"><h3>套餐完整定版验收</h3><p>四档容量群数时效细则已全部对齐验收, 最终价格待定, 开通付费待掌舵人</p>'+rows+""+checkRows(r)+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "package_final_acceptance", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPackageFinalAcceptance(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "套餐完整定版验收暂不可用";
    }
  }
  var api={CHECK_ORDER:CHECK_ORDER,CHECK_ZH:CHECK_ZH,validatePackageFinalAcceptance:validatePackageFinalAcceptance,renderPackageFinalAcceptance:renderPackageFinalAcceptance,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipPackageFinalAcceptance=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-package-final-acceptance");
      if (el) mount(el, document.getElementById("cockpit-membership-package-final-acceptance-msg"));
    });
  }
})();
