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
  var CHECK_ORDER=["cockpit_final_aligned","package_final_aligned","copy_final_aligned_cost_hidden","columns_20_methods_fully_injected","tiers_terms_package_shape","deploy_blockers_honest_not_ready","pending_reserved_exact","price_null_not_purchasable_not_deployed"];
  var CHECK_ZH={cockpit_final_aligned:"驾驶舱最终验收对齐",package_final_aligned:"套餐定版对齐",copy_final_aligned_cost_hidden:"文案收尾对齐成本不外露",columns_20_methods_fully_injected:"二十栏目方法全注入",tiers_terms_package_shape:"三档四时效套餐形态",deploy_blockers_honest_not_ready:"部署阻断诚实未就绪",pending_reserved_exact:"待办保留项精确",price_null_not_purchasable_not_deployed:"价格待定不可购未部署"};
  function checkRows(r){return "<ul>"+r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" \u2713</li>";}).join("")+"</ul>";}
  function validateCockpitMembershipFinalAcceptance(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false||r.can_deploy!==false)throw new Error("bad_cockpit_membership_final_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.map(function(c){return c&&c.name;}).join()!==CHECK_ORDER.join()||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_cockpit_membership_final_acceptance_response");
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
      " · 驾驶舱/套餐定版/文案三面全过 · 未部署, 价格待定, 部署与开通付费待掌舵人</p>"+checkRows(r)+"</div>";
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
  var api={CHECK_ORDER:CHECK_ORDER,CHECK_ZH:CHECK_ZH,validateCockpitMembershipFinalAcceptance:validateCockpitMembershipFinalAcceptance,renderCockpitMembershipFinalAcceptance:renderCockpitMembershipFinalAcceptance,callCockpitMembershipFinalAcceptance:callCockpitMembershipFinalAcceptance,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.CockpitMembershipFinalAcceptance=api;
    var start=function(){mount(document.getElementById("cockpit-membership-final-acceptance"),document.getElementById("cockpit-membership-final-acceptance-msg"));};
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
  }
})();
