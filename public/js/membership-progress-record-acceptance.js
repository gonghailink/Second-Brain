// Progress record acceptance client: bad payload (price not
// null / claims deployed / not aligned / stage drift) throws
// fail-closed.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateProgressRecordAcceptance(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_progress_record_acceptance_response");
    if(r.deployed!==false||r.sellable!==0)throw new Error("bad_progress_record_acceptance_response");
    if(r.current_stage!=="cockpit_ui_membership"||r.next_stage!=="ui_membership")throw new Error("bad_progress_record_acceptance_response");
    if(r.stage_mapping!=="six_split_ui_membership_equals_five_combined")throw new Error("bad_progress_record_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.map(function(c){return c&&c.name;}).join()!==CHECK_ORDER.join()||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_progress_record_acceptance_response");
    return r;
  }
  var CHECK_ZH={membership_six_stage_aligned:"会员六阶段对齐",total_record_aligned:"总记录对齐",alignment_aligned_fresh:"对齐新鲜",stage_mapping_declared:"阶段映射声明",counts_consistent:"计数一致",current_stage_consistent:"当前阶段一致",pending_reserved_matches_package:"保留待办与套餐一致",price_null_not_deployed:"价格待定未部署"};
  var CHECK_ORDER=Object.keys(CHECK_ZH);
  function renderProgressRecordAcceptance(r){
    validateProgressRecordAcceptance(r);
    var rows=r.checks.map(function(c){
      return '<div class="row"><span>'+esc(CHECK_ZH[c.name]||"未知核查")+'</span><span>过</span></div>';
    }).join("");
    return '<div class="progress-record-acceptance"><h3>进展记录验收</h3><p>'+esc(r.record_date)+" 六阶段会员面与五阶段总记录对齐, 当前驾驶舱UI+公共会员收尾, 未部署, 价格待定</p>"+rows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "progress_record_acceptance", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderProgressRecordAcceptance(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "进展记录验收暂不可用";
    }
  }
  var api={validateProgressRecordAcceptance:validateProgressRecordAcceptance,renderProgressRecordAcceptance:renderProgressRecordAcceptance,mount:mount,CHECK_ZH:CHECK_ZH,CHECK_ORDER:CHECK_ORDER};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipProgressRecordAcceptance=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-progress-record-acceptance");
      if (el) mount(el, document.getElementById("cockpit-membership-progress-record-acceptance-msg"));
    });
  }
})();
