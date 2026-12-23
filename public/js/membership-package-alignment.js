// Package alignment client: bad payload (price not null /
// not aligned / check failing / tiers wrong) throws fail-closed.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  var CHECK_ORDER=["four_tiers_single_truth","storage_4m_300m_1g_10g","devices_0_2_5_100","groups_0_0_1_10","anchors_entry_medium_advanced","superset_rule","data_selective_single_buy","addons_extra_charge","price_adjustable_rooted_raise","tencent_switches_fused","auto_tier_register_free_paid_upgrade","flexible_pricing_four_tiers_unset","price_null_everywhere"];
  var CHECK_ZH={four_tiers_single_truth:"四档单一真相",storage_4m_300m_1g_10g:"容量四兆三百兆一吉十吉",devices_0_2_5_100:"设备零二五百台",groups_0_0_1_10:"群数零零一十",anchors_entry_medium_advanced:"价格锚入门中级高级",superset_rule:"高档包含低档全部",data_selective_single_buy:"数据选择性单买",addons_extra_charge:"附加功能另外收费",price_adjustable_rooted_raise:"价格可调落地生根再升价",tencent_switches_fused:"腾讯式开关已融合",auto_tier_register_free_paid_upgrade:"注册自动免费付费自动升级",flexible_pricing_four_tiers_unset:"灵活定价四档未设置",price_null_everywhere:"各处价格待定"};
  function checkRows(r){return "<ul>"+r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" \u2713</li>";}).join("")+"</ul>";}
  function validatePackageAlignment(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_package_alignment_response");
    if(!Array.isArray(r.checks)||r.checks.map(function(c){return c&&c.name;}).join()!==CHECK_ORDER.join()||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_package_alignment_response");
    if(!Array.isArray(r.tiers)||r.tiers.length!==4)throw new Error("bad_package_alignment_response");
    var want=[["free","4M",0,0],["entry","300M",2,0],["medium","1G",5,1],["advanced","10G",100,10]];
    for(var i=0;i<4;i++){var t=r.tiers[i];if(!t||t.tier!==want[i][0]||t.storage_label!==want[i][1]||t.iot_device_quota!==want[i][2]||t.group_quota!==want[i][3]||t.price!==null||t.purchasable!==false)throw new Error("bad_package_alignment_response");}
    return r;
  }
  function renderPackageAlignment(r){
    validatePackageAlignment(r);
    var rows=r.tiers.map(function(t){return '<div class="row"><span>'+esc(t.label_zh)+" · "+esc(t.storage_label)+" · "+t.group_quota+'个群</span><span>价格待定</span></div>';}).join("");
    return '<div class="package-alignment"><h3>套餐完整对齐</h3><p>四档容量设备群数价格锚已对齐验收, 最终价格待定</p>'+rows+""+checkRows(r)+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "package_alignment", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPackageAlignment(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "套餐完整对齐暂不可用";
    }
  }
  var api={CHECK_ORDER:CHECK_ORDER,CHECK_ZH:CHECK_ZH,validatePackageAlignment:validatePackageAlignment,renderPackageAlignment:renderPackageAlignment, mount: mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipPackageAlignment = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-package-alignment");
      if (el) mount(el, document.getElementById("cockpit-membership-package-alignment-msg"));
    });
  }
})();
