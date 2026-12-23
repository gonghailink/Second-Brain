// Progress alignment acceptance client 进展对齐验收: bad payload
// (price not null / deployed or can_deploy claimed / acceptance
// not pass / pending drift / probe claimed executed) throws
// fail-closed; mount pulls admin-superset/
// progress_alignment_acceptance through /cockpit/api/call.
// No polling, no keys.
(function () {
  "use strict";
  // Chinese purification: internal codes (bad_*/ALL_CAPS/fail-closed)
  // and English network errors never reach the user; backend Chinese
  // reasons pass through stripped of any code prefix.
  function zhText(m, fallback) {
    var s = String(m == null ? "" : m)
      .replace(/\bbad_[a-z0-9_]+\b/g, " ")
      .replace(/\b[A-Z][A-Z0-9_]{2,}\b/g, " ")
      .replace(/fail-closed/gi, " ")
      .replace(/\s+/g, " ")
      .replace(/^[\s:\uFF1A,\uFF0C;\uFF1B-]+|[\s:\uFF1A,\uFF0C;\uFF1B-]+$/g, "")
      .trim();
    if (/[\u4e00-\u9fff]/.test(s)) return s.slice(0, 120);
    return fallback;
  }
  function zhError(e) {
    var m = e && e.message ? String(e.message) : "";
    if (/^(bad_|invalid_)/.test(m))
      return "数据异常，已拦截显示，请稍后重试";
    return zhText(m, "网络或服务异常，请稍后重试");
  }
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateProgressAlignmentAcceptance(r){
    if(!r||r.ok!==true||r.acceptance_pass!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_progress_alignment_acceptance_response");
    if(r.can_deploy!==false||r.can_open_income!==false||r.probe_executed!==false||r.probe_passed!==false)throw new Error("bad_progress_alignment_acceptance_response");
    if(r.current_stage!=="cockpit_ui_membership"||r.stale!==false)throw new Error("bad_progress_alignment_acceptance_response");
    if(JSON.stringify(r.pending)!==JSON.stringify(["deployment","final_price","payment_opening","call_opening"]))throw new Error("bad_progress_alignment_acceptance_response");
    if(!Array.isArray(r.blockers)||r.blockers.indexOf("user_deploy_nod")<0)throw new Error("bad_progress_alignment_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.map(function(c){return c&&c.name;}).join()!==CHECK_ORDER.join()||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_progress_alignment_acceptance_response");
    if(!Array.isArray(r.transition_criteria)||r.transition_criteria.length<4)throw new Error("bad_progress_alignment_acceptance_response");
    return r;
  }
  var CHECK_ZH={alignment_aligned_fresh:"对齐新鲜",checklist_honest_blockers:"清单阻断诚实",probe_contract_not_executed:"探针契约未执行",final_pending_reserved:"总验收保留待办",stage_transition_criteria_listed:"阶段转换条件列明",no_skip_to_deployment_or_income:"不跳部署收入",price_null_not_deployed:"价格待定未部署"};
  var CHECK_ORDER=Object.keys(CHECK_ZH);
  function renderProgressAlignmentAcceptance(r){
    validateProgressAlignmentAcceptance(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" · 过</li>";}).join("");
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
      el.innerHTML='<div class="row"><span>进展对齐验收失败，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent=zhError(e);
    });
  }
  var api={validateProgressAlignmentAcceptance:validateProgressAlignmentAcceptance,renderProgressAlignmentAcceptance:renderProgressAlignmentAcceptance,callProgressAlignmentAcceptance:callProgressAlignmentAcceptance,mount:mount,zhError:zhError,CHECK_ZH:CHECK_ZH,CHECK_ORDER:CHECK_ORDER};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.ProgressAlignmentAcceptance=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("progress-alignment-acceptance"),document.getElementById("progress-alignment-acceptance-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
