// Package total acceptance client: unaligned / price not null /
// cost exposed payload throws fail-closed.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validatePackageTotalAcceptance(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_package_total_acceptance_response");
    if(r.aligned!==true||r.cost_exposed!==false)throw new Error("bad_package_total_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length!==10||!r.checks.every(function(c){return c&&c.pass===true;}))throw new Error("bad_package_total_acceptance_response");
    if(!Array.isArray(r.pending)||r.pending.join()!=="final_price,payment_opening,deployment")throw new Error("bad_package_total_acceptance_response");
    return r;
  }
  function renderPackageTotalAcceptance(r){
    validatePackageTotalAcceptance(r);
    var rows=r.checks.map(function(c){return '<div class="row"><span>'+esc(c.key)+" \u2713</span></div>";}).join("");
    return '<div class="package-total-acceptance"><h3>'+esc(r.headline_zh)+"</h3>"+rows+"</div>";
  }
  var api={validatePackageTotalAcceptance:validatePackageTotalAcceptance,renderPackageTotalAcceptance:renderPackageTotalAcceptance};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined")window.MembershipPackageTotalAcceptance=api;
})();
