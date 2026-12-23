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
    if(!Array.isArray(r.checks)||r.checks.length<8||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_progress_record_acceptance_response");
    return r;
  }
  function renderProgressRecordAcceptance(r){
    validateProgressRecordAcceptance(r);
    var rows=r.checks.map(function(c){
      return '<div class="row"><span>'+esc(c.name)+'</span><span>过</span></div>';
    }).join("");
    return '<div class="progress-record-acceptance"><h3>进展记录验收</h3><p>'+esc(r.record_date)+" 六阶段会员面与五阶段总记录对齐, 当前驾驶舱UI+公共会员收尾, 未部署, 价格待定</p>"+rows+"</div>";
  }
  var api={validateProgressRecordAcceptance:validateProgressRecordAcceptance,renderProgressRecordAcceptance:renderProgressRecordAcceptance};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined")window.MembershipProgressRecordAcceptance=api;
})();
