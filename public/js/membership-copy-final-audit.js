// Copy final audit client: unaligned / price not null /
// cost exposed payload throws fail-closed.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateCopyFinalAudit(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_copy_final_audit_response");
    if(r.aligned!==true||r.cost_exposed!==false)throw new Error("bad_copy_final_audit_response");
    if(!Array.isArray(r.checks)||r.checks.length!==8||!r.checks.every(function(c){return c&&c.pass===true;}))throw new Error("bad_copy_final_audit_response");
    if(JSON.stringify(r).indexOf("成本")>=0)throw new Error("bad_copy_final_audit_response");
    return r;
  }
  function renderCopyFinalAudit(r){
    validateCopyFinalAudit(r);
    var rows=r.checks.map(function(c){return '<div class="row"><span>'+esc(c.key)+" ✓</span></div>";}).join("");
    return '<div class="copy-final-audit"><h3>'+esc(r.headline_zh)+"</h3>"+rows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "copy_final_audit", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderCopyFinalAudit(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "文案核查收尾暂不可用";
    }
  }
  var api={validateCopyFinalAudit:validateCopyFinalAudit,renderCopyFinalAudit:renderCopyFinalAudit,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipCopyFinalAudit=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-copy-final-audit");
      if (el) mount(el, document.getElementById("cockpit-membership-copy-final-audit-msg"));
    });
  }
})();
