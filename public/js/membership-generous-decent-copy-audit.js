// Generous decent copy audit client: unaligned / price not
// null / cost exposed payload throws fail-closed.
(function () {
  "use strict";
  var CHECK_ORDER=["prestige_ladder_decent","capacity_generous_visible","group_quota_visible","advanced_luxury_badge","page_cards_match_vanity","details_copy_generous_decent","no_cost_leak","anchors_candidate_not_final","cta_disabled_price_pending","price_pending_not_purchasable"];
  var CHECK_ZH={prestige_ladder_decent:"体面阶梯",capacity_generous_visible:"容量大方可见",group_quota_visible:"群额可见",advanced_luxury_badge:"高级奢侈徽标",page_cards_match_vanity:"卡片与体面一致",details_copy_generous_decent:"详情文案大方体面",no_cost_leak:"无内部信息外露",anchors_candidate_not_final:"锚点价非定版",cta_disabled_price_pending:"按钮禁用价格待定",price_pending_not_purchasable:"价格待定不可购"};
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateGenerousDecentCopyAudit(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_generous_decent_copy_audit_response");
    if(r.aligned!==true||r.cost_exposed!==false)throw new Error("bad_generous_decent_copy_audit_response");
    if(!Array.isArray(r.checks)||r.checks.length!==10||!r.checks.every(function(c){return c&&c.pass===true;}))throw new Error("bad_generous_decent_copy_audit_response");
    if(r.checks.map(function(c){return c&&c.key;}).join()!==CHECK_ORDER.join())throw new Error("bad_check_order_response");
    if(JSON.stringify(r).indexOf("成本")>=0)throw new Error("bad_generous_decent_copy_audit_response");
    return r;
  }
  function renderGenerousDecentCopyAudit(r){
    validateGenerousDecentCopyAudit(r);
    var rows=r.checks.map(function(c){return '<div class="row"><span>'+esc(CHECK_ZH[c.key]||"未知核查")+" ✓</span></div>";}).join("");
    return '<div class="generous-decent-copy-audit"><h3>'+esc(r.headline_zh)+"</h3>"+rows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "generous_decent_copy_audit", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderGenerousDecentCopyAudit(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "大方体面文案核查暂不可用";
    }
  }
  var api={CHECK_ZH:CHECK_ZH,CHECK_ORDER:CHECK_ORDER,validateGenerousDecentCopyAudit:validateGenerousDecentCopyAudit,renderGenerousDecentCopyAudit:renderGenerousDecentCopyAudit,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipGenerousDecentCopyAudit=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-generous-decent-copy-audit");
      if (el) mount(el, document.getElementById("cockpit-membership-generous-decent-copy-audit-msg"));
    });
  }
})();
