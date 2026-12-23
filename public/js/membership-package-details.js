// Package details client: bad payload (price not null /
// not exactly 8 items / device counts drift / cost exposed)
// throws fail-closed.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  var KEYS=["data_quota","byo_source_security","iot_device_count","free_abuse_control","upgrade_downgrade_refund","trial_annual","shop_ads_split","junshi_boundary"];
  function validatePackageDetails(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_package_details_response");
    if(!r.copy||r.copy.cost_exposed!==false)throw new Error("bad_package_details_response");
    if(!Array.isArray(r.items)||r.items.length!==8)throw new Error("bad_package_details_response");
    for(var i=0;i<8;i++){if(!r.items[i]||r.items[i].key!==KEYS[i])throw new Error("bad_package_details_response");}
    var d=r.items[2].devices;
    if(!d||d.free!==0||d.entry!==2||d.medium!==5||d.advanced!==100)throw new Error("bad_package_details_response");
    if(r.items[5].advanced_trial_days!==7||r.items[5].annual_pay_months!==10||r.items[5].annual_use_months!==12)throw new Error("bad_package_details_response");
    if(r.items[7].junshi_sold!==false)throw new Error("bad_package_details_response");
    return r;
  }
  function renderPackageDetails(r){
    validatePackageDetails(r);
    var rows=r.items.map(function(it){return '<div class="row"><span>'+esc(it.label_zh)+'</span><span>已定细则</span></div>';}).join("");
    return '<div class="package-details"><h3>套餐细则</h3><p>大方体面, 最终价格待定</p>'+rows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "package_details", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPackageDetails(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "套餐细则暂不可用";
    }
  }
  var api={validatePackageDetails:validatePackageDetails,renderPackageDetails:renderPackageDetails, mount: mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipPackageDetails = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-package-details");
      if (el) mount(el, document.getElementById("cockpit-membership-package-details-msg"));
    });
  }
})();
