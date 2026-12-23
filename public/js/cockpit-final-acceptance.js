// Cockpit final acceptance client 驾驶舱最终验收: bad payload
// (price not null / not aligned / deployed claimed / column or
// chart drift / any check failing) throws fail-closed; mount
// pulls admin-superset/cockpit_final_acceptance through
// /cockpit/api/call and renders the one verdict. No polling,
// no keys, never claims deployed or purchasable.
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
  function validateCockpitFinalAcceptance(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_cockpit_final_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length<12||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_cockpit_final_acceptance_response");
    if(!r.summary||r.summary.columns!==20||r.summary.reachable!==20||r.summary.chart_types!==12)throw new Error("bad_cockpit_final_acceptance_response");
    if(r.summary.methods_injected!==r.summary.methods_total||!(r.summary.methods_total>0))throw new Error("bad_cockpit_final_acceptance_response");
    if(!Array.isArray(r.pending)||r.pending.indexOf("deployment")<0||r.pending.indexOf("final_price")<0)throw new Error("bad_cockpit_final_acceptance_response");
    return r;
  }
  function renderCockpitFinalAcceptance(r){
    validateCockpitFinalAcceptance(r);
    return '<div class="cockpit-final-acceptance"><h3>驾驶舱最终验收</h3><p>'+
      esc(r.summary.reachable)+"/"+esc(r.summary.columns)+" 栏目可达 · 方法 "+
      esc(r.summary.methods_injected)+"/"+esc(r.summary.methods_total)+
      " · 十二图 · 套餐定版已对齐 · 未部署, 价格待定, 开通付费待掌舵人</p></div>";
  }
  async function callCockpitFinalAcceptance(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"cockpit_final_acceptance",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateCockpitFinalAcceptance(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callCockpitFinalAcceptance(f).then(function(r){
      el.innerHTML=renderCockpitFinalAcceptance(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>驾驶舱最终验收失败，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent=zhError(e);
    });
  }
  var api={validateCockpitFinalAcceptance:validateCockpitFinalAcceptance,renderCockpitFinalAcceptance:renderCockpitFinalAcceptance,callCockpitFinalAcceptance:callCockpitFinalAcceptance,mount:mount,zhError:zhError};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.CockpitFinalAcceptance=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("cockpit-final-acceptance"),document.getElementById("cockpit-final-acceptance-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
