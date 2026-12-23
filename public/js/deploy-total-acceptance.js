// Deploy TOTAL acceptance client: bad payload (price not null /
// deployed claimed / total ready or passed claimed while faces
// unpassed or blockers remain / face order drift) throws.
(function () {
  "use strict";
  var ORDER = ["cockpit_final","package_final","progress_alignment","deploy_acceptance"];
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateDeployTotalAcceptance(r){
    if(!r||r.ok!==true||r.deployed!==false||r.price!==null||r.purchasable!==false)throw new Error("bad_deploy_total_acceptance_response");
    if(!Array.isArray(r.faces)||r.faces.length!==4||!Array.isArray(r.blockers)||!Array.isArray(r.pending))throw new Error("bad_deploy_total_acceptance_response");
    if(r.faces.map(function(f){return f&&f.key;}).join()!==ORDER.join())throw new Error("bad_deploy_total_acceptance_response");
    if(r.faces.some(function(f){return !f||typeof f.label_zh!=="string"||typeof f.passed!=="boolean";}))throw new Error("bad_deploy_total_acceptance_response");
    var ready=r.faces.every(function(f){return f.passed;});
    if(r.total_ready!==ready)throw new Error("bad_deploy_total_acceptance_response");
    if(typeof r.total_acceptance_passed!=="boolean")throw new Error("bad_deploy_total_acceptance_response");
    if(r.total_acceptance_passed&&(!ready||r.blockers.length!==0))throw new Error("bad_deploy_total_acceptance_response");
    if(!r.total_ready&&r.blockers.length===0)throw new Error("bad_deploy_total_acceptance_response");
    return r;
  }
  function renderDeployTotalAcceptance(r){
    validateDeployTotalAcceptance(r);
    var rows=r.faces.map(function(f){
      return '<div class="row"><span>'+esc(f.label_zh)+'</span><span>'+(f.passed?"过":"未过")+'</span></div>';
    }).join("");
    var note=r.total_acceptance_passed?"部署总验收全过":(r.total_ready?"可部署, 待部署后探针总验收":"未就绪, 阻断 "+r.blockers.length+" 项");
    return '<div class="deploy-total-acceptance"><h3>部署总验收: 驾驶舱/套餐/进展/部署一张总核</h3><p>本地核查, 未部署, 价格待定 · '+esc(note)+'</p>'+rows+"</div>";
  }
  var api={validateDeployTotalAcceptance:validateDeployTotalAcceptance,renderDeployTotalAcceptance:renderDeployTotalAcceptance};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined")window.DeployTotalAcceptance=api;
})();
