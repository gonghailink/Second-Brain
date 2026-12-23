// First-come care copy audit client: unaligned / price not
// null / cost exposed payload throws fail-closed.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateFirstComeCareCopyAudit(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_first_come_care_copy_audit_response");
    if(r.aligned!==true||r.cost_exposed!==false||r.auto_raise!==false)throw new Error("bad_first_come_care_copy_audit_response");
    if(!Array.isArray(r.checks)||r.checks.length!==10||!r.checks.every(function(c){return c&&c.pass===true;}))throw new Error("bad_first_come_care_copy_audit_response");
    if(JSON.stringify(r).indexOf("成本")>=0)throw new Error("bad_first_come_care_copy_audit_response");
    return r;
  }
  function renderFirstComeCareCopyAudit(r){
    validateFirstComeCareCopyAudit(r);
    var rows=r.checks.map(function(c){return '<div class="row"><span>'+esc(c.key)+" ✓</span></div>";}).join("");
    return '<div class="first-come-care-copy-audit"><h3>'+esc(r.headline_zh)+"</h3>"+rows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "first_come_care_copy_audit", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderFirstComeCareCopyAudit(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "先来先照顾文案核查暂不可用";
    }
  }
  var api={validateFirstComeCareCopyAudit:validateFirstComeCareCopyAudit,renderFirstComeCareCopyAudit:renderFirstComeCareCopyAudit,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipFirstComeCareCopyAudit=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-first-come-care-copy-audit");
      if (el) mount(el, document.getElementById("cockpit-membership-first-come-care-copy-audit-msg"));
    });
  }
})();
