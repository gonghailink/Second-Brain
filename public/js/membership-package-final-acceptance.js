// Package final acceptance client: bad payload (price not null /
// not aligned / any check failing / tier or term drift) throws
// fail-closed; never renders a purchasable package.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validatePackageFinalAcceptance(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_package_final_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length<12||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_package_final_acceptance_response");
    if(!Array.isArray(r.tiers)||r.tiers.map(function(t){return t&&t.storage_label;}).join()!=="4M,1G,10G")throw new Error("bad_package_final_acceptance_response");
    if(r.tiers.map(function(t){return t&&t.group_quota;}).join()!=="0,1,10")throw new Error("bad_package_final_acceptance_response");
    if(!Array.isArray(r.terms)||r.terms.map(function(t){return t&&t.months_granted;}).join()!=="1,3,6,12")throw new Error("bad_package_final_acceptance_response");
    if(r.tiers.some(function(t){return t.price!==null||t.purchasable!==false;}))throw new Error("bad_package_final_acceptance_response");
    return r;
  }
  function renderPackageFinalAcceptance(r){
    validatePackageFinalAcceptance(r);
    var rows=r.tiers.map(function(t){
      return '<div class="row"><span>'+esc(t.label_zh)+" · "+esc(t.storage_label)+" · "+t.group_quota+'个群</span><span>价格待定</span></div>';
    }).join("");
    return '<div class="package-final-acceptance"><h3>套餐完整定版验收</h3><p>三档容量群数时效细则已全部对齐验收, 最终价格待定, 开通付费待掌舵人</p>'+rows+"</div>";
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
  var api={validatePackageFinalAcceptance:validatePackageFinalAcceptance,renderPackageFinalAcceptance:renderPackageFinalAcceptance,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipPackageFinalAcceptance=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-package-final-acceptance");
      if (el) mount(el, document.getElementById("cockpit-membership-package-final-acceptance-msg"));
    });
  }
})();
