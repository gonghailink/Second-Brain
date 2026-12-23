// Deploy rollback check client: bad payload (price not null /
// deployed or rollback claimed / ready while checks missing /
// check order drift) throws fail-closed.
(function () {
  "use strict";
  var ORDER = ["prev_version_recorded","rollback_artifact_ready","db_backup_done","migration_reversible","config_snapshot_done","health_probe_defined","rollback_trigger_defined"];
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateDeployRollbackCheck(r){
    if(!r||r.ok!==true||r.deployed!==false||r.rollback_executed!==false||r.price!==null||r.purchasable!==false)throw new Error("bad_deploy_rollback_check_response");
    if(!Array.isArray(r.checks)||r.checks.length!==7||!Array.isArray(r.missing))throw new Error("bad_deploy_rollback_check_response");
    if(r.checks.map(function(c){return c&&c.key;}).join()!==ORDER.join())throw new Error("bad_deploy_rollback_check_response");
    var missing=r.checks.filter(function(c){return c.done!==true;}).map(function(c){return c.key;});
    if(missing.join()!==r.missing.join())throw new Error("bad_deploy_rollback_check_response");
    if(r.rollback_ready!==(missing.length===0))throw new Error("bad_deploy_rollback_check_response");
    if(r.can_deploy===true&&r.rollback_ready!==true)throw new Error("bad_deploy_rollback_check_response");
    if(r.checks.some(function(c){return !c||typeof c.label_zh!=="string"||typeof c.done!=="boolean";}))throw new Error("bad_deploy_rollback_check_response");
    return r;
  }
  function renderDeployRollbackCheck(r){
    validateDeployRollbackCheck(r);
    var rows=r.checks.map(function(c){
      return '<div class="row"><span>'+esc(c.label_zh)+'</span><span>'+(c.done?"已备":"未备")+'</span></div>';
    }).join("");
    return '<div class="deploy-rollback-check"><h3>部署回滚核查: 回滚可证才许部署</h3><p>本地核查, 未部署, 未回滚, 价格待定</p>'+rows+"</div>";
  }
  var api={validateDeployRollbackCheck:validateDeployRollbackCheck,renderDeployRollbackCheck:renderDeployRollbackCheck};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined")window.DeployRollbackCheck=api;
})();
