// Development progress record client 开发进展总记录: bad payload
// (price not null / deployed claimed / stage order drift /
// deployment or income claimed done early) throws fail-closed;
// mount pulls admin-superset/development_progress_record through
// /cockpit/api/call. No polling, no keys.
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
  var CHECK_ORDER=["five_stages_ordered","order_never_skips","finish_record_aligned","package_record_aligned","package_four_tiers_current","every_stage_dated_evidenced","price_null_not_deployed"];
  var CHECK_ZH={five_stages_ordered:"五阶段顺序",order_never_skips:"顺序不跳步",finish_record_aligned:"收尾记录对齐",package_record_aligned:"套餐记录对齐",package_four_tiers_current:"套餐四档现行",every_stage_dated_evidenced:"每阶段有日期证据",price_null_not_deployed:"价格待定未部署"};
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateDevelopmentProgressRecord(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_development_progress_record_response");
    if(r.record_date!=="2026-12-23"||r.current_stage!=="cockpit_ui_membership")throw new Error("bad_development_progress_record_response");
    if(!Array.isArray(r.checks)||r.checks.length!==CHECK_ORDER.length||r.checks.some(function(c,i){return !c||c.pass!==true||c.name!==CHECK_ORDER[i];}))throw new Error("bad_development_progress_record_response");
    if(!Array.isArray(r.stages)||r.stages.length!==5)throw new Error("bad_development_progress_record_response");
    if(r.stages.map(function(s){return s&&s.key;}).join()!=="skeleton,organs,cockpit_ui_membership,deployment,income")throw new Error("bad_development_progress_record_response");
    if(r.stages.map(function(s){return s&&s.status;}).join()!=="done,in_progress,in_progress,pending_reserved,pending_reserved")throw new Error("bad_development_progress_record_response");
    if(r.stages.map(function(s){return s&&s.status_zh;}).join()!=="已成,进行中,进行中,待掌舵人,待掌舵人")throw new Error("bad_development_progress_record_response");
    if(r.stages.map(function(s){return s&&s.label_zh;}).join()!=="骨架,器官,驾驶舱UI+公共会员收尾,部署,开收入")throw new Error("bad_development_progress_record_response");
    var done=r.stages.filter(function(s){return s.status==="done";}).length;
    var doing=r.stages.filter(function(s){return s.status==="in_progress";}).length;
    var pending=r.stages.filter(function(s){return s.status==="pending_reserved";}).length;
    if(r.done_count!==done||r.in_progress_count!==doing||r.pending_count!==pending)throw new Error("bad_development_progress_record_response");
    if(r.summary_zh!=="已成 "+done+" / 进行中 "+doing+" / 待掌舵人 "+pending)throw new Error("bad_development_progress_record_response");
    if(r.current_stage_zh!=="驾驶舱UI+公共会员收尾")throw new Error("bad_development_progress_record_response");
    var blockers=r.stages.slice(0,3).filter(function(s){return s.status!=="done";});
    if(!Array.isArray(r.deployment_blocker_keys)||r.deployment_blocker_keys.join()!==blockers.map(function(s){return s.key;}).join())throw new Error("bad_development_progress_record_response");
    if(r.deployment_blockers_zh!==(blockers.length?blockers.map(function(s){return s.label_zh;}).join("、"):"无"))throw new Error("bad_development_progress_record_response");
    return r;
  }
  function renderDevelopmentProgressRecord(r){
    validateDevelopmentProgressRecord(r);
    var rows=r.stages.map(function(s){
      return "<li>"+esc(s.order)+". "+esc(s.label_zh)+" · "+esc(s.summary_zh)+"（"+esc(s.date)+" · "+esc(s.evidence)+"）· "+esc(s.status_zh)+"</li>";
    }).join("");
    var checkRows=r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" · 过</li>";}).join("");
    return '<div class="development-progress-record"><h3>开发进展总记录</h3><p>骨架→器官→驾驶舱UI+公共会员收尾→部署→开收入 · 顺序不乱 · 未部署, 价格待定</p><p>'+esc(r.summary_zh)+" · 当前阶段："+esc(r.current_stage_zh)+" · 部署前置未成："+esc(r.deployment_blockers_zh)+"</p><ol>"+rows+"</ol><ul>"+checkRows+"</ul></div>";
  }
  async function callDevelopmentProgressRecord(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"development_progress_record",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateDevelopmentProgressRecord(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callDevelopmentProgressRecord(f).then(function(r){
      el.innerHTML=renderDevelopmentProgressRecord(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>开发进展总记录失败，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent=zhError(e);
    });
  }
  var api={validateDevelopmentProgressRecord:validateDevelopmentProgressRecord,renderDevelopmentProgressRecord:renderDevelopmentProgressRecord,callDevelopmentProgressRecord:callDevelopmentProgressRecord,mount:mount,zhError:zhError,CHECK_ORDER:CHECK_ORDER,CHECK_ZH:CHECK_ZH};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.DevelopmentProgressRecord=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("development-progress-record"),document.getElementById("development-progress-record-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
