// Package close client: unaligned / price not null / deployed
// claim / cost exposed payload throws fail-closed.
(function () {
  "use strict";
  var CHECK_ORDER=["package_total_aligned","term_acceptance_aligned","revenue_final_face_honest","income_allocation_face_honest","generous_decent_copy_aligned","first_come_care_copy_aligned","revenue_renewal_ledger_monthly","pending_consistent_reserved","price_null_cost_hidden"];
  var CHECK_ZH={package_total_aligned:"套餐总验收对齐",term_acceptance_aligned:"时效验收对齐",revenue_final_face_honest:"收入收尾面诚实",income_allocation_face_honest:"收入分配面诚实",generous_decent_copy_aligned:"大方体面文案对齐",first_come_care_copy_aligned:"先来先照顾文案对齐",revenue_renewal_ledger_monthly:"收入续费逐月账",pending_consistent_reserved:"待定保留一致",price_null_cost_hidden:"价格待定内部不露"};
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validatePackageClose(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_package_close_response");
    if(r.aligned!==true||r.cost_exposed!==false||r.deployed!==false)throw new Error("bad_package_close_response");
    if(!Array.isArray(r.checks)||r.checks.length!==9||!r.checks.every(function(c){return c&&c.pass===true;}))throw new Error("bad_package_close_response");
    if(r.checks.map(function(c){return c&&c.key;}).join()!==CHECK_ORDER.join())throw new Error("bad_check_order_response");
    if(!Array.isArray(r.pending)||r.pending.join()!=="final_price,payment_opening,deployment")throw new Error("bad_package_close_response");
    return r;
  }
  function renderPackageClose(r){
    validatePackageClose(r);
    var rows=r.checks.map(function(c){return '<div class="row"><span>'+esc(CHECK_ZH[c.key]||"未知核查")+" \u2713</span></div>";}).join("");
    return '<div class="package-close"><h3>'+esc(r.headline_zh)+"</h3>"+rows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "package_close", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPackageClose(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "套餐收尾总核暂不可用";
    }
  }
  var api={CHECK_ZH:CHECK_ZH,CHECK_ORDER:CHECK_ORDER,validatePackageClose:validatePackageClose,renderPackageClose:renderPackageClose,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipPackageClose=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-package-close");
      if (el) mount(el, document.getElementById("cockpit-membership-package-close-msg"));
    });
  }
})();
