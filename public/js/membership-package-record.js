// Package record client: bad payload (price not null / cost
// exposed / reserved pending missing / not aligned) throws
// fail-closed; never renders a purchasable package.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validatePackageRecord(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.cost_exposed!==false)throw new Error("bad_package_record_response");
    if(r.record_date!=="2026-12-23")throw new Error("bad_package_record_response");
    if(!Array.isArray(r.entries)||r.entries.length<10)throw new Error("bad_package_record_response");
    var pending=r.entries.filter(function(e){return e&&e.status==="pending_reserved";}).map(function(e){return e.key;});
    if(pending.join()!=="final_price,payment_opening,deployment")throw new Error("bad_package_record_response");
    if(r.entries.some(function(e){return !e||!e.date||!e.ruling_zh||!e.source;}))throw new Error("bad_package_record_response");
    if(!Array.isArray(r.checks)||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_package_record_response");
    return r;
  }
  function renderPackageRecord(r){
    validatePackageRecord(r);
    var rows=r.entries.map(function(e){
      return '<div class="row"><span>'+esc(e.ruling_zh)+'</span><span>'+(e.status==="settled"?"已定":"待掌舵人")+"</span></div>";
    }).join("");
    return '<div class="package-record"><h3>套餐定版记录</h3><p>'+esc(r.record_date)+' 定版记录: 已定 '+r.settled_count+' 件, 待掌舵人 '+r.pending_count+' 件, 价格待定</p>'+rows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "package_record", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPackageRecord(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "套餐定版记录暂不可用";
    }
  }
  var api={validatePackageRecord:validatePackageRecord,renderPackageRecord:renderPackageRecord,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipPackageRecord=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-package-record");
      if (el) mount(el, document.getElementById("cockpit-membership-package-record-msg"));
    });
  }
})();
