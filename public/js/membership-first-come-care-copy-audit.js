// First-come care copy audit client: unaligned / price not
// null / cost exposed payload throws fail-closed.
(function () {
  "use strict";
  var CHECK_ORDER=["headline_first_come","subhead_generous_rooted","five_lines_order","numbers_match_constants","no_cost_leak","no_forever_promise","constants_equal_lock_rule","no_mid_term_or_auto_raise","price_pending_not_purchasable","lapse_honest"];
  var CHECK_ZH={headline_first_come:"标题先来先照顾",subhead_generous_rooted:"副题大方落地生根",five_lines_order:"五行顺序",numbers_match_constants:"数字与定版一致",no_cost_leak:"无内部信息外露",no_forever_promise:"无永远承诺",constants_equal_lock_rule:"常量与锁价规则一致",no_mid_term_or_auto_raise:"期内不涨不自动涨",price_pending_not_purchasable:"价格待定不可购",lapse_honest:"失效口径诚实"};
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateFirstComeCareCopyAudit(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_first_come_care_copy_audit_response");
    if(r.aligned!==true||r.cost_exposed!==false||r.auto_raise!==false)throw new Error("bad_first_come_care_copy_audit_response");
    if(!Array.isArray(r.checks)||r.checks.length!==10||!r.checks.every(function(c){return c&&c.pass===true;}))throw new Error("bad_first_come_care_copy_audit_response");
    if(r.checks.map(function(c){return c&&c.key;}).join()!==CHECK_ORDER.join())throw new Error("bad_check_order_response");
    if(JSON.stringify(r).indexOf("成本")>=0)throw new Error("bad_first_come_care_copy_audit_response");
    return r;
  }
  function renderFirstComeCareCopyAudit(r){
    validateFirstComeCareCopyAudit(r);
    var rows=r.checks.map(function(c){return '<div class="row"><span>'+esc(CHECK_ZH[c.key]||"未知核查")+" ✓</span></div>";}).join("");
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
  var api={CHECK_ZH:CHECK_ZH,CHECK_ORDER:CHECK_ORDER,validateFirstComeCareCopyAudit:validateFirstComeCareCopyAudit,renderFirstComeCareCopyAudit:renderFirstComeCareCopyAudit,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipFirstComeCareCopyAudit=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-first-come-care-copy-audit");
      if (el) mount(el, document.getElementById("cockpit-membership-first-come-care-copy-audit-msg"));
    });
  }
})();
