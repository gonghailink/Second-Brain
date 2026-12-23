// Progress record alignment client 进展记录对齐核查: bad payload
// (price not null / deployed claimed / stale record / current
// stage drift / any check failing) throws fail-closed; mount
// pulls admin-superset/progress_record_alignment through
// /cockpit/api/call. No polling, no keys.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateProgressRecordAlignment(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_progress_record_alignment_response");
    if(r.record_date!=="2026-12-23"||r.stale!==false||typeof r.age_days!=="number"||r.age_days<0||r.age_days>1)throw new Error("bad_progress_record_alignment_response");
    if(r.current_stage!=="cockpit_ui_membership"||r.next_stage!=="ui_membership")throw new Error("bad_progress_record_alignment_response");
    if(!Array.isArray(r.checks)||r.checks.length<8||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_progress_record_alignment_response");
    return r;
  }
  function renderProgressRecordAlignment(r){
    validateProgressRecordAlignment(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(c.name)+" · 过</li>";}).join("");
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
      el.innerHTML='<div class="row"><span>进展记录对齐核查失败（fail-closed）</span></div>';
      if(msgEl)msgEl.textContent="契约失败 fail-closed："+e.message;
    });
  }
  var api={validateProgressRecordAlignment:validateProgressRecordAlignment,renderProgressRecordAlignment:renderProgressRecordAlignment,callProgressRecordAlignment:callProgressRecordAlignment,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.ProgressRecordAlignment=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("progress-record-alignment"),document.getElementById("progress-record-alignment-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
