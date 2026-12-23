// Copy final audit client: unaligned / price not null /
// cost exposed payload throws fail-closed.
(function () {
  "use strict";
  var CHECK_ORDER=["generous_audit_aligned","first_come_audit_aligned","old_user_copy_honest","no_cost_leak_any_face","no_forever_promise_any_face","anchors_candidate_not_final","cta_disabled_price_pending","price_null_every_face"];
  var CHECK_ZH={generous_audit_aligned:"大方体面文案对齐",first_come_audit_aligned:"先来先照顾文案对齐",old_user_copy_honest:"老用户文案诚实",no_cost_leak_any_face:"各面无内部信息外露",no_forever_promise_any_face:"各面无永远承诺",anchors_candidate_not_final:"锚点价非定版",cta_disabled_price_pending:"按钮禁用价格待定",price_null_every_face:"各面价格待定不可购"};
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateCopyFinalAudit(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_copy_final_audit_response");
    if(r.aligned!==true||r.cost_exposed!==false)throw new Error("bad_copy_final_audit_response");
    if(!Array.isArray(r.checks)||r.checks.length!==8||!r.checks.every(function(c){return c&&c.pass===true;}))throw new Error("bad_copy_final_audit_response");
    if(r.checks.map(function(c){return c&&c.key;}).join()!==CHECK_ORDER.join())throw new Error("bad_check_order_response");
    if(JSON.stringify(r).indexOf("成本")>=0)throw new Error("bad_copy_final_audit_response");
    return r;
  }
  function renderCopyFinalAudit(r){
    validateCopyFinalAudit(r);
    var rows=r.checks.map(function(c){return '<div class="row"><span>'+esc(CHECK_ZH[c.key]||"未知核查")+" ✓</span></div>";}).join("");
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
  var api={CHECK_ZH:CHECK_ZH,CHECK_ORDER:CHECK_ORDER,validateCopyFinalAudit:validateCopyFinalAudit,renderCopyFinalAudit:renderCopyFinalAudit,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipCopyFinalAudit=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-copy-final-audit");
      if (el) mount(el, document.getElementById("cockpit-membership-copy-final-audit-msg"));
    });
  }
})();
