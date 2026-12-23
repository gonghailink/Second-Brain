// Mothership total acceptance client 母舰验收总核: bad payload
// (price not null / deployed or can_deploy claimed / total not
// pass / pending drift) throws fail-closed; mount pulls
// admin-superset/mothership_total_acceptance. No polling, no keys.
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
  function validateMothershipTotalAcceptance(r){
    if(!r||r.ok!==true||r.total_pass!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_mothership_total_acceptance_response");
    if(r.can_deploy!==false||r.can_open_income!==false||r.sellable!==0||r.transactions!==0)throw new Error("bad_mothership_total_acceptance_response");
    if(JSON.stringify(r.pending)!==JSON.stringify(["deployment","final_price","payment_opening","call_opening"]))throw new Error("bad_mothership_total_acceptance_response");
    if(!Array.isArray(r.faces)||r.faces.length!==6||r.pending_count!==4)throw new Error("bad_mothership_total_acceptance_response");
    if(!Array.isArray(r.blockers)||r.blockers.length<1)throw new Error("bad_mothership_total_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length<13||r.checks.some(function(c){return !c||c.pass!==true;})||!r.checks.some(function(c){return c.name==="revenue_monthly_rows_reverified";})||!r.checks.some(function(c){return c.name==="revenue_monthly_rows_exact_phase";}))throw new Error("bad_mothership_total_acceptance_response");
    return r;
  }
  function renderMothershipTotalAcceptance(r){
    validateMothershipTotalAcceptance(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(c.name)+" · 过</li>";}).join("");
    return '<div class="mothership-total-acceptance"><h3>母舰验收总核</h3><p>记录 '+esc(r.record_date)+' · 六面真跑全过 · 待掌舵人 '+esc(r.pending_count)+' 件（部署/定价/付费/通话）· 全部开发完再部署, 未部署, 价格待定</p><ul>'+rows+"</ul></div>";
  }
  async function callMothershipTotalAcceptance(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"mothership_total_acceptance",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateMothershipTotalAcceptance(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callMothershipTotalAcceptance(f).then(function(r){
      el.innerHTML=renderMothershipTotalAcceptance(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>母舰验收总核失败，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent=zhError(e);
    });
  }
  var api={validateMothershipTotalAcceptance:validateMothershipTotalAcceptance,renderMothershipTotalAcceptance:renderMothershipTotalAcceptance,callMothershipTotalAcceptance:callMothershipTotalAcceptance,mount:mount,zhError:zhError};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MothershipTotalAcceptance=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("mothership-total-acceptance"),document.getElementById("mothership-total-acceptance-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
