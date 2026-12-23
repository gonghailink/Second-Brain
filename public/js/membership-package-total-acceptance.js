// Package total acceptance client: unaligned / price not null /
// cost exposed payload throws fail-closed.
(function () {
  "use strict";
  var CHECK_ORDER=["final_acceptance_aligned","record_aligned_settled","copy_final_aligned","package_copy_aligned","pending_consistent","revenue_identity_honest","addon_separate_deferred_reserved","future_money_not_earned","cost_never_exposed","price_null_not_purchasable"];
  var CHECK_ZH={final_acceptance_aligned:"最终验收对齐",record_aligned_settled:"记录对齐已定",copy_final_aligned:"文案收尾对齐",package_copy_aligned:"套餐文案对齐",pending_consistent:"待定一致",revenue_identity_honest:"收入恒等诚实",addon_separate_deferred_reserved:"加购独立递延预留",future_money_not_earned:"未来钱未赚",cost_never_exposed:"内部永不外露",price_null_not_purchasable:"价格待定不可购"};
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validatePackageTotalAcceptance(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_package_total_acceptance_response");
    if(r.aligned!==true||r.cost_exposed!==false)throw new Error("bad_package_total_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length!==10||!r.checks.every(function(c){return c&&c.pass===true;}))throw new Error("bad_package_total_acceptance_response");
    if(r.checks.map(function(c){return c&&c.key;}).join()!==CHECK_ORDER.join())throw new Error("bad_check_order_response");
    if(!Array.isArray(r.pending)||r.pending.join()!=="final_price,payment_opening,deployment")throw new Error("bad_package_total_acceptance_response");
    return r;
  }
  function renderPackageTotalAcceptance(r){
    validatePackageTotalAcceptance(r);
    var rows=r.checks.map(function(c){return '<div class="row"><span>'+esc(CHECK_ZH[c.key]||"未知核查")+" \u2713</span></div>";}).join("");
    return '<div class="package-total-acceptance"><h3>'+esc(r.headline_zh)+"</h3>"+rows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "package_total_acceptance", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPackageTotalAcceptance(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "套餐总验收暂不可用";
    }
  }
  var api={CHECK_ZH:CHECK_ZH,CHECK_ORDER:CHECK_ORDER,validatePackageTotalAcceptance:validatePackageTotalAcceptance,renderPackageTotalAcceptance:renderPackageTotalAcceptance,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipPackageTotalAcceptance=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-package-total-acceptance");
      if (el) mount(el, document.getElementById("cockpit-membership-package-total-acceptance-msg"));
    });
  }
})();
