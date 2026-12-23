// Package copy acceptance client: unaligned / price not null /
// cost exposed payload throws fail-closed.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validatePackageCopyAcceptance(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_package_copy_acceptance_response");
    if(r.aligned!==true||r.cost_exposed!==false)throw new Error("bad_package_copy_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length!==10||!r.checks.every(function(c){return c&&c.pass===true;}))throw new Error("bad_package_copy_acceptance_response");
    if(JSON.stringify(r).indexOf("成本")>=0)throw new Error("bad_package_copy_acceptance_response");
    return r;
  }
  function renderPackageCopyAcceptance(r){
    validatePackageCopyAcceptance(r);
    var rows=r.checks.map(function(c){return '<div class="row"><span>'+esc(c.key)+" ✓</span></div>";}).join("");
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
  var api={validatePackageCopyAcceptance:validatePackageCopyAcceptance,renderPackageCopyAcceptance:renderPackageCopyAcceptance,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipPackageCopyAcceptance=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-package-copy-acceptance");
      if (el) mount(el, document.getElementById("cockpit-membership-package-copy-acceptance-msg"));
    });
  }
})();
