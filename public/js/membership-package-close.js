// Package close client: unaligned / price not null / deployed
// claim / cost exposed payload throws fail-closed.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validatePackageClose(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_package_close_response");
    if(r.aligned!==true||r.cost_exposed!==false||r.deployed!==false)throw new Error("bad_package_close_response");
    if(!Array.isArray(r.checks)||r.checks.length!==8||!r.checks.every(function(c){return c&&c.pass===true;}))throw new Error("bad_package_close_response");
    if(!Array.isArray(r.pending)||r.pending.join()!=="final_price,payment_opening,deployment")throw new Error("bad_package_close_response");
    return r;
  }
  function renderPackageClose(r){
    validatePackageClose(r);
    var rows=r.checks.map(function(c){return '<div class="row"><span>'+esc(c.key)+" \u2713</span></div>";}).join("");
    return '<div class="package-close"><h3>'+esc(r.headline_zh)+"</h3>"+rows+"</div>";
  }
  var api={validatePackageClose:validatePackageClose,renderPackageClose:renderPackageClose};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined")window.MembershipPackageClose=api;
})();
