// Progress record alignment client 进展记录对齐核查: bad payload
// (price not null / deployed claimed / stale record / current
// stage drift / any check failing) throws fail-closed; mount
// pulls admin-superset/progress_record_alignment through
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
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateProgressRecordAlignment(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_progress_record_alignment_response");
    if(r.record_date!=="2026-12-23"||r.stale!==false||typeof r.age_days!=="number"||r.age_days<0||r.age_days>1)throw new Error("bad_progress_record_alignment_response");
    if(r.current_stage!=="cockpit_ui_membership"||r.next_stage!=="ui_membership")throw new Error("bad_progress_record_alignment_response");
    if(!Array.isArray(r.checks)||r.checks.map(function(c){return c&&c.name;}).join()!==CHECK_ORDER.join()||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_progress_record_alignment_response");
    return r;
  }
  var CHECK_ZH={record_aligned:"记录对齐",final_acceptance_pending_matches:"总验收待办一致",current_stage_matches_deploy_order:"当前阶段与部署序一致",deployment_pending_matches_rollback:"部署待办与回滚一致",income_pending_matches_order:"收入待办与顺序一致",organs_semantics_declared:"器官语义声明",record_fresh:"记录新鲜",price_null_not_deployed:"价格待定未部署"};
  var CHECK_ORDER=Object.keys(CHECK_ZH);
  function renderProgressRecordAlignment(r){
    validateProgressRecordAlignment(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" · 过</li>";}).join("");
    return '<div class="progress-record-alignment"><h3>进展记录对齐核查</h3><p>记录 '+esc(r.record_date)+' · 当前驾驶舱UI+公共会员收尾 · 与最终验收/部署顺序/回滚面对齐 · 未部署, 价格待定</p><ul>'+rows+"</ul></div>";
  }
  async function callProgressRecordAlignment(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"progress_record_alignment",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateProgressRecordAlignment(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callProgressRecordAlignment(f).then(function(r){
      el.innerHTML=renderProgressRecordAlignment(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>进展记录对齐核查失败，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent=zhError(e);
    });
  }
  var api={validateProgressRecordAlignment:validateProgressRecordAlignment,renderProgressRecordAlignment:renderProgressRecordAlignment,callProgressRecordAlignment:callProgressRecordAlignment,mount:mount,zhError:zhError,CHECK_ZH:CHECK_ZH,CHECK_ORDER:CHECK_ORDER};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.ProgressRecordAlignment=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("progress-record-alignment"),document.getElementById("progress-record-alignment-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
