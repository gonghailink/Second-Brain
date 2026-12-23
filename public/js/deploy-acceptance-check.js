// Deploy acceptance check client: bad payload (price not null /
// deployed claimed / ready or acceptance claimed while blockers
// remain / face order drift) throws fail-closed.
(function () {
  "use strict";
  var ORDER = ["order","checklist","rollback","probe"];
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateDeployAcceptanceCheck(r){
    if(!r||r.ok!==true||r.deployed!==false||r.price!==null||r.purchasable!==false)throw new Error("bad_deploy_acceptance_check_response");
    if(!Array.isArray(r.faces)||r.faces.length!==4||!Array.isArray(r.blockers))throw new Error("bad_deploy_acceptance_check_response");
    if(r.faces.map(function(f){return f&&f.key;}).join()!==ORDER.join())throw new Error("bad_deploy_acceptance_check_response");
    if(r.faces.some(function(f){return !f||typeof f.label_zh!=="string"||typeof f.passed!=="boolean";}))throw new Error("bad_deploy_acceptance_check_response");
    var pre=r.faces[0].passed&&r.faces[1].passed&&r.faces[2].passed;
    if(r.ready_for_deploy!==pre)throw new Error("bad_deploy_acceptance_check_response");
    if(r.post_deploy_acceptance_passed!==(pre&&r.faces[3].passed))throw new Error("bad_deploy_acceptance_check_response");
    if(r.post_deploy_acceptance_passed&&r.blockers.length!==0)throw new Error("bad_deploy_acceptance_check_response");
    if(!r.ready_for_deploy&&r.blockers.length===0)throw new Error("bad_deploy_acceptance_check_response");
    return r;
  }
  function renderDeployAcceptanceCheck(r){
    validateDeployAcceptanceCheck(r);
    var rows=r.faces.map(function(f){
      return '<div class="row"><span>'+esc(f.label_zh)+'</span><span>'+(f.passed?"过":"未过")+'</span></div>';
    }).join("");
    var note=r.post_deploy_acceptance_passed?"部署验收全过":(r.ready_for_deploy?"可部署, 待部署后探针验收":"未就绪, 阻断 "+r.blockers.length+" 项");
    return '<div class="deploy-acceptance-check"><h3>部署验收核查: 顺序/清单/回滚/探针一张总核</h3><p>本地核查, 未部署, 价格待定 · '+esc(note)+'</p>'+rows+"</div>";
  }
  var api={validateDeployAcceptanceCheck:validateDeployAcceptanceCheck,renderDeployAcceptanceCheck:renderDeployAcceptanceCheck};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined")window.DeployAcceptanceCheck=api;
})();
