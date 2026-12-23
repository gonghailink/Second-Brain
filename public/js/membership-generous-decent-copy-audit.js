// Generous decent copy audit client: unaligned / price not
// null / cost exposed payload throws fail-closed.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateGenerousDecentCopyAudit(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_generous_decent_copy_audit_response");
    if(r.aligned!==true||r.cost_exposed!==false)throw new Error("bad_generous_decent_copy_audit_response");
    if(!Array.isArray(r.checks)||r.checks.length!==10||!r.checks.every(function(c){return c&&c.pass===true;}))throw new Error("bad_generous_decent_copy_audit_response");
    if(JSON.stringify(r).indexOf("成本")>=0)throw new Error("bad_generous_decent_copy_audit_response");
    return r;
  }
  function renderGenerousDecentCopyAudit(r){
    validateGenerousDecentCopyAudit(r);
    var rows=r.checks.map(function(c){return '<div class="row"><span>'+esc(c.key)+" ✓</span></div>";}).join("");
    return '<div class="generous-decent-copy-audit"><h3>'+esc(r.headline_zh)+"</h3>"+rows+"</div>";
  }
  var api={validateGenerousDecentCopyAudit:validateGenerousDecentCopyAudit,renderGenerousDecentCopyAudit:renderGenerousDecentCopyAudit};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined")window.MembershipGenerousDecentCopyAudit=api;
})();
