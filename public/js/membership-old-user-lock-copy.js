// Old-user lock copy client: bad payload (price not null /
// cost exposed / line drift / auto raise) throws fail-closed.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  var KEYS=["mid_term","locked_cycles","capped_step","notice","lapse"];
  function validateOldUserLockCopy(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_old_user_lock_copy_response");
    if(r.cost_exposed!==false||r.auto_raise!==false||r.forever_price_promised!==false)throw new Error("bad_old_user_lock_copy_response");
    if(r.locked_renewal_cycles!==2||r.max_step_pct_per_cycle!==10||r.notice_days_required!==30||r.lapse_grace_days!==7)throw new Error("bad_old_user_lock_copy_response");
    if(!Array.isArray(r.lines)||r.lines.length!==5)throw new Error("bad_old_user_lock_copy_response");
    for(var i=0;i<5;i++){var l=r.lines[i];if(!l||l.key!==KEYS[i]||typeof l.text_zh!=="string"||!l.text_zh)throw new Error("bad_old_user_lock_copy_response");}
    if(r.lines[1].text_zh.indexOf("2")<0||r.lines[3].text_zh.indexOf("30")<0)throw new Error("bad_old_user_lock_copy_response");
    if(JSON.stringify(r).indexOf("成本")>=0)throw new Error("bad_old_user_lock_copy_response");
    return r;
  }
  function renderOldUserLockCopy(r){
    validateOldUserLockCopy(r);
    var rows=r.lines.map(function(l){return '<div class="row"><span>'+esc(l.text_zh)+"</span></div>";}).join("");
    return '<div class="old-user-lock-copy"><h3>'+esc(r.headline_zh)+"</h3><p>"+esc(r.subhead_zh)+"</p>"+rows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "old_user_lock_copy", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderOldUserLockCopy(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "老用户锁价暂不可用";
    }
  }
  var api={validateOldUserLockCopy:validateOldUserLockCopy,renderOldUserLockCopy:renderOldUserLockCopy,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipOldUserLockCopy=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-old-user-lock-copy");
      if (el) mount(el, document.getElementById("cockpit-membership-old-user-lock-copy-msg"));
    });
  }
})();
