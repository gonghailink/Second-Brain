// Cockpit+membership final acceptance client 驾驶舱会员收尾
// 总验收: bad payload (price not null / not aligned / deployed
// or can_deploy claimed / column or method drift / pending
// drift) throws fail-closed; mount pulls
// admin-superset/cockpit_membership_final_acceptance through
// /cockpit/api/call. No polling, no keys, never claims
// deployed or purchasable.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateCockpitMembershipFinalAcceptance(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false||r.can_deploy!==false)throw new Error("bad_cockpit_membership_final_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length<8||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_cockpit_membership_final_acceptance_response");
    if(!r.summary||r.summary.columns!==20||r.summary.reachable!==20||r.summary.chart_types!==12)throw new Error("bad_cockpit_membership_final_acceptance_response");
    if(r.summary.methods_injected!==r.summary.methods_total||!(r.summary.methods_total>0))throw new Error("bad_cockpit_membership_final_acceptance_response");
    if(!Array.isArray(r.pending)||r.pending.join()!=="deployment,final_price,payment_opening,call_opening")throw new Error("bad_cockpit_membership_final_acceptance_response");
    return r;
  }
  function renderCockpitMembershipFinalAcceptance(r){
    validateCockpitMembershipFinalAcceptance(r);
    return '<div class="cockpit-membership-final-acceptance"><h3>驾驶舱会员收尾总验收</h3><p>'+
      esc(r.summary.reachable)+"/"+esc(r.summary.columns)+" 栏目可达 · 方法 "+
      esc(r.summary.methods_injected)+"/"+esc(r.summary.methods_total)+
      " · 驾驶舱/套餐定版/文案三面全过 · 未部署, 价格待定, 部署与开通付费待掌舵人</p></div>";
  }
  async function callCockpitMembershipFinalAcceptance(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"cockpit_membership_final_acceptance",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateCockpitMembershipFinalAcceptance(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callCockpitMembershipFinalAcceptance(f).then(function(r){
      el.innerHTML=renderCockpitMembershipFinalAcceptance(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      if(msgEl)msgEl.textContent="驾驶舱会员收尾总验收暂不可用";
    });
  }
  var api={validateCockpitMembershipFinalAcceptance:validateCockpitMembershipFinalAcceptance,renderCockpitMembershipFinalAcceptance:renderCockpitMembershipFinalAcceptance,callCockpitMembershipFinalAcceptance:callCockpitMembershipFinalAcceptance,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.CockpitMembershipFinalAcceptance=api;
    var start=function(){mount(document.getElementById("cockpit-membership-final-acceptance"),document.getElementById("cockpit-membership-final-acceptance-msg"));};
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
  }
})();
