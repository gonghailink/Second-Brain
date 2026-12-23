// All-development acceptance client 全部开发验收: bad payload
// (price not null / deployed or can_deploy claimed / acceptance
// not pass / pending drift) throws fail-closed; mount pulls
// admin-superset/all_development_acceptance. No polling, no keys.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateAllDevelopmentAcceptance(r){
    if(!r||r.ok!==true||r.acceptance_pass!==true||r.aligned!==true||r.development_complete!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_all_development_acceptance_response");
    if(r.can_deploy!==false||r.can_open_income!==false||r.sellable!==0||r.transactions!==0)throw new Error("bad_all_development_acceptance_response");
    if(JSON.stringify(r.pending)!==JSON.stringify(["deployment","final_price","payment_opening","call_opening"]))throw new Error("bad_all_development_acceptance_response");
    if(JSON.stringify(r.faces)!==JSON.stringify(["all_development_close","mothership_final_acceptance","progress_alignment_acceptance","revenue_total_acceptance","membership_cockpit_close_check","membership_close","revenue_true_close","cockpit_close_total_acceptance","revenue_same_ledger","revenue_renewal_ledger"]))throw new Error("bad_all_development_acceptance_response");
    if(!(r.settled_count>=8)||r.pending_count!==4)throw new Error("bad_all_development_acceptance_response");
    if(!Array.isArray(r.blockers)||r.blockers.length<1)throw new Error("bad_all_development_acceptance_response");
    if(JSON.stringify(r.face_checks)!==JSON.stringify([{face:"all_development_close",check:"all_development_close_pass"},{face:"mothership_final_acceptance",check:"mothership_final_pass"},{face:"progress_alignment_acceptance",check:"progress_alignment_pass"},{face:"revenue_total_acceptance",check:"revenue_total_honest"},{face:"membership_cockpit_close_check",check:"membership_cockpit_ops_wired"},{face:"membership_close",check:"membership_close_pass"},{face:"revenue_true_close",check:"revenue_true_close_accepted"},{face:"cockpit_close_total_acceptance",check:"cockpit_close_total_pass"},{face:"revenue_same_ledger",check:"revenue_same_ledger_monthly"},{face:"revenue_renewal_ledger",check:"revenue_renewal_ledger_monthly"}]))throw new Error("bad_all_development_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length!==17||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_all_development_acceptance_response");
    var names=r.checks.map(function(c){return c.name;});
    if(JSON.stringify(names)!==JSON.stringify(r.face_checks.map(function(fc){return fc.check;}).concat(["pending_reserved_only","pending_price_all_faces_honest","ten_faces_listed","record_fresh_not_stale","deploy_after_all_dev_only","no_face_claims_deployed_or_purchasable","price_null_sellable_zero"])))throw new Error("bad_all_development_acceptance_response");
    if(new Set(names).size!==names.length)throw new Error("bad_all_development_acceptance_response");
    if(r.face_checks.some(function(fc){return names.filter(function(n){return n===fc.check;}).length!==1;}))throw new Error("bad_all_development_acceptance_response");
    if(names.filter(function(n){return n==="ten_faces_listed";}).length!==1)throw new Error("bad_all_development_acceptance_response");
    return r;
  }
  function renderAllDevelopmentAcceptance(r){
    validateAllDevelopmentAcceptance(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(c.name)+" · 过</li>";}).join("");
    return '<div class="all-development-acceptance"><h3>全部开发验收</h3><p>记录 '+esc(r.record_date)+' · 已收尾 '+esc(r.settled_count)+' 件 · 全部开发完才部署 · 待掌舵人 '+esc(r.pending_count)+' 件（部署/定价/付费/通话）· 未部署, 价格待定</p><ul>'+rows+"</ul></div>";
  }
  async function callAllDevelopmentAcceptance(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"all_development_acceptance",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateAllDevelopmentAcceptance(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callAllDevelopmentAcceptance(f).then(function(r){
      el.innerHTML=renderAllDevelopmentAcceptance(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>全部开发验收失败（fail-closed）</span></div>';
      if(msgEl)msgEl.textContent="契约失败 fail-closed："+e.message;
    });
  }
  var api={validateAllDevelopmentAcceptance:validateAllDevelopmentAcceptance,renderAllDevelopmentAcceptance:renderAllDevelopmentAcceptance,callAllDevelopmentAcceptance:callAllDevelopmentAcceptance,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.AllDevelopmentAcceptance=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("all-development-acceptance"),document.getElementById("all-development-acceptance-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
