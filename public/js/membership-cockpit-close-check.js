// Membership+cockpit close check client 会员系统与驾驶舱UI
// 收尾核查: bad payload (price not null / not aligned /
// deployed or sellable claimed / ops unwired / pending drift)
// throws fail-closed; mount pulls
// admin-superset/membership_cockpit_close_check through
// /cockpit/api/call. No polling, no keys, never claims
// deployed or purchasable.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateMembershipCockpitCloseCheck(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false||r.can_deploy!==false||r.sellable!==0)throw new Error("bad_membership_cockpit_close_check_response");
    if(!Array.isArray(r.checks)||r.checks.length<8||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_membership_cockpit_close_check_response");
    if(!r.summary||r.summary.columns!==20||r.summary.reachable!==20||r.summary.chart_types!==12)throw new Error("bad_membership_cockpit_close_check_response");
    if(r.summary.membership_ops_wired!==r.summary.membership_ops_total||!(r.summary.membership_ops_total>=10))throw new Error("bad_membership_cockpit_close_check_response");
    if(r.summary.cockpit_ui_wired!==r.summary.cockpit_ui_total||!(r.summary.cockpit_ui_total>0))throw new Error("bad_membership_cockpit_close_check_response");
    if(!Array.isArray(r.pending)||r.pending.join()!=="deployment,final_price,payment_opening,call_opening")throw new Error("bad_membership_cockpit_close_check_response");
    return r;
  }
  function renderMembershipCockpitCloseCheck(r){
    validateMembershipCockpitCloseCheck(r);
    return '<div class="membership-cockpit-close-check"><h3>会员系统与驾驶舱UI收尾核查</h3><p>'+
      esc(r.summary.reachable)+"/"+esc(r.summary.columns)+" 栏目可达 · 会员运营面 "+
      esc(r.summary.membership_ops_wired)+"/"+esc(r.summary.membership_ops_total)+
      " · 驾驶舱UI面 "+esc(r.summary.cockpit_ui_wired)+"/"+esc(r.summary.cockpit_ui_total)+
      " · 未部署, 价格待定, 部署与开通付费待掌舵人</p></div>";
  }
  async function callMembershipCockpitCloseCheck(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"membership_cockpit_close_check",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateMembershipCockpitCloseCheck(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callMembershipCockpitCloseCheck(f).then(function(r){
      el.innerHTML=renderMembershipCockpitCloseCheck(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      if(msgEl)msgEl.textContent="会员系统与驾驶舱UI收尾核查暂不可用";
    });
  }
  var api={validateMembershipCockpitCloseCheck:validateMembershipCockpitCloseCheck,renderMembershipCockpitCloseCheck:renderMembershipCockpitCloseCheck,callMembershipCockpitCloseCheck:callMembershipCockpitCloseCheck,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipCockpitCloseCheck=api;
    var start=function(){mount(document.getElementById("membership-cockpit-close-check"),document.getElementById("membership-cockpit-close-check-msg"));};
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
  }
})();
