// Progress alignment acceptance client 进展对齐验收: bad payload
// (price not null / deployed or can_deploy claimed / acceptance
// not pass / pending drift / probe claimed executed) throws
// fail-closed; mount pulls admin-superset/
// progress_alignment_acceptance through /cockpit/api/call.
// No polling, no keys.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateProgressAlignmentAcceptance(r){
    if(!r||r.ok!==true||r.acceptance_pass!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_progress_alignment_acceptance_response");
    if(r.can_deploy!==false||r.can_open_income!==false||r.probe_executed!==false||r.probe_passed!==false)throw new Error("bad_progress_alignment_acceptance_response");
    if(r.current_stage!=="cockpit_ui_membership"||r.stale!==false)throw new Error("bad_progress_alignment_acceptance_response");
    if(JSON.stringify(r.pending)!==JSON.stringify(["deployment","final_price","payment_opening","call_opening"]))throw new Error("bad_progress_alignment_acceptance_response");
    if(!Array.isArray(r.blockers)||r.blockers.indexOf("user_deploy_nod")<0)throw new Error("bad_progress_alignment_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length<7||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_progress_alignment_acceptance_response");
    if(!Array.isArray(r.transition_criteria)||r.transition_criteria.length<4)throw new Error("bad_progress_alignment_acceptance_response");
    return r;
  }
  function renderProgressAlignmentAcceptance(r){
    validateProgressAlignmentAcceptance(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(c.name)+" · 过</li>";}).join("");
    var crit=r.transition_criteria.map(function(s){return "<li>"+esc(s)+"</li>";}).join("");
    return '<div class="progress-alignment-acceptance"><h3>进展对齐验收</h3><p>记录 '+esc(r.record_date)+' · 当前驾驶舱UI+公共会员收尾 · 对齐验收过 · 未部署, 价格待定, 部署/定价/付费/通话待掌舵人</p><ul>'+rows+"</ul><p>进部署阶段条件</p><ul>"+crit+"</ul></div>";
  }
  async function callProgressAlignmentAcceptance(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"progress_alignment_acceptance",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateProgressAlignmentAcceptance(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callProgressAlignmentAcceptance(f).then(function(r){
      el.innerHTML=renderProgressAlignmentAcceptance(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>进展对齐验收失败（fail-closed）</span></div>';
      if(msgEl)msgEl.textContent="契约失败 fail-closed："+e.message;
    });
  }
  var api={validateProgressAlignmentAcceptance:validateProgressAlignmentAcceptance,renderProgressAlignmentAcceptance:renderProgressAlignmentAcceptance,callProgressAlignmentAcceptance:callProgressAlignmentAcceptance,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.ProgressAlignmentAcceptance=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("progress-alignment-acceptance"),document.getElementById("progress-alignment-acceptance-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
