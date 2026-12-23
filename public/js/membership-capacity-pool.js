// Capacity pool client: admin-only unified CF pool metering.
// Bad price / separate-pool claim / burned paid capacity throws
// fail-closed; non-admin (admin_only) shows 暂不可用 honestly.
// Usage source not wired yet: mount meters an empty pool and
// labels it, never fakes usage.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateCapacityPool(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_capacity_pool_response");
    if(r.pool_scope!=="cf_account_unified"||r.paid_users_separate_pool!==false)throw new Error("bad_capacity_pool_response");
    if(r.allocation!=="pooled_logical_reuse"||r.physical_reserved_bytes!==0||r.paid_capacity_burned!==false)throw new Error("bad_capacity_pool_response");
    if(typeof r.pool_free_bytes!=="number"||typeof r.used_bytes!=="number"||typeof r.headroom_bytes!=="number")throw new Error("bad_capacity_pool_response");
    return r;
  }
  function renderCapacityPool(r){
    validateCapacityPool(r);
    var mb=function(n){return (n/1000000).toFixed(1)+"MB";};
    var rows=[
      ["免费统一容量池",mb(r.pool_free_bytes)],
      ["已用（用量待用户仓接线）",mb(r.used_bytes)],
      ["剩余空间",mb(r.headroom_bytes)],
      ["仓数量",String(r.repo_count)],
      ["今日操作",r.ops_used_today+" / "+r.ops_budget_per_day],
      ["新免费仓准入",r.admission_new_free_repo?"可建":"排队"],
    ].map(function(p){return '<div class="row"><span>'+esc(p[0])+"</span><span>"+esc(p[1])+"</span></div>";}).join("");
    return '<div class="capacity-pool"><h3>统一容量池 · 各仓分开、容量共用</h3>'+rows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "capacity_pool", args: [[], 0] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderCapacityPool(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "统一容量池暂不可用";
    }
  }
  var api={validateCapacityPool:validateCapacityPool,renderCapacityPool:renderCapacityPool,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipCapacityPool=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-capacity-pool");
      if (el) mount(el, document.getElementById("cockpit-membership-capacity-pool-msg"));
    });
  }
})();
