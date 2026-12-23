// Deploy probe check client: bad payload (price not null /
// deployed claimed / passed while missing or mismatched /
// probe order or expected-status drift) throws fail-closed.
(function () {
  "use strict";
  var ORDER = ["health_face","auth_face_no_token","membership_panel","cockpit_panels","ticket_chain","price_null_guard","rollback_health","no_secret_leak","hologram_starmap_static"];
  var EXPECTED = [200,401,200,200,200,403,200,200,200];
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateDeployProbeCheck(r){
    if(!r||r.ok!==true||r.deployed!==false||r.price!==null||r.purchasable!==false)throw new Error("bad_deploy_probe_check_response");
    if(!Array.isArray(r.probes)||r.probes.length!==9||!Array.isArray(r.missing)||!Array.isArray(r.mismatched))throw new Error("bad_deploy_probe_check_response");
    if(r.probes.map(function(p){return p&&p.key;}).join()!==ORDER.join())throw new Error("bad_deploy_probe_check_response");
    if(r.probes.map(function(p){return p&&p.expected_status;}).join()!==EXPECTED.join())throw new Error("bad_deploy_probe_check_response");
    var missing=r.probes.filter(function(p){return p.observed_status===null;}).map(function(p){return p.key;});
    var mismatched=r.probes.filter(function(p){return p.observed_status!==null&&p.passed!==true;}).map(function(p){return p.key;});
    if(missing.join()!==r.missing.join()||mismatched.join()!==r.mismatched.join())throw new Error("bad_deploy_probe_check_response");
    if(r.probe_passed!==(missing.length===0&&mismatched.length===0))throw new Error("bad_deploy_probe_check_response");
    if(r.probes.some(function(p){return !p||typeof p.label_zh!=="string"||typeof p.passed!=="boolean";}))throw new Error("bad_deploy_probe_check_response");
    if(r.probes[8].probe_path!=="/js/cockpit-hologram-starmap.js")throw new Error("bad_deploy_probe_check_response");
    return r;
  }
  function renderDeployProbeCheck(r){
    validateDeployProbeCheck(r);
    var rows=r.probes.map(function(p){
      return '<div class="row"><span>'+esc(p.label_zh)+'</span><span>期望 '+p.expected_status+(p.observed_status===null?" 未探":" 实测 "+p.observed_status)+(p.passed?" 过":"")+'</span></div>';
    }).join("");
    return '<div class="deploy-probe-check"><h3>部署探针核查: 期望状态钉死, 实测对不上响亮失败</h3><p>本地核查, 未部署, 价格待定</p>'+rows+"</div>";
  }
  var api={validateDeployProbeCheck:validateDeployProbeCheck,renderDeployProbeCheck:renderDeployProbeCheck};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined")window.DeployProbeCheck=api;
})();
