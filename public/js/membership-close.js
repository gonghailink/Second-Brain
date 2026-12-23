// Membership close client 会员收尾总核: bad payload (price
// not null / deployed or purchasable claimed / close not pass
// / pending drift / sellable nonzero) throws fail-closed;
// mount pulls membership-switch/membership_close through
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
  function validateMembershipClose(r){
    if(!r||r.ok!==true||r.close_pass!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_membership_close_response");
    if(r.sellable!==0||r.can_open_income!==false)throw new Error("bad_membership_close_response");
    if(JSON.stringify(r.pending)!==JSON.stringify(["final_price","payment_opening","deployment"]))throw new Error("bad_membership_close_response");
    if(r.current_stage!=="cockpit_ui_membership")throw new Error("bad_membership_close_response");
    if(!Array.isArray(r.checks)||r.checks.map(function(c){return c&&c.name;}).join()!==CHECK_ORDER.join()||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_membership_close_response");
    if(!r.checks.some(function(c){return c.name==="revenue_owner_actual_share_reverified";}))throw new Error("bad_membership_close_response");
    if(!r.checks.some(function(c){return c.name==="revenue_all_bucket_actual_shares_reverified";}))throw new Error("bad_membership_close_response");
    if(r.owner_share_of_platform_net!==0.1||r.owner_share_max!==0.2||r.owner_share_of_platform_net>r.owner_share_max)throw new Error("bad_membership_close_response");
    var os=r.owner_share_summary;
    var OS_KEYS=["same_ledger_share","renewal_share","books_agree","same_ledger_owner_share_max","renewal_owner_share_max","same_ledger_owner_last_smallest","renewal_owner_last_smallest","shares_are_candidate_not_final"];
    if(!os||typeof os!=="object"||Array.isArray(os)||JSON.stringify(Object.keys(os))!==JSON.stringify(OS_KEYS)||os.same_ledger_share!==0.1||os.renewal_share!==0.1||os.books_agree!==true||os.same_ledger_owner_share_max!==0.2||os.renewal_owner_share_max!==0.2||os.same_ledger_owner_last_smallest!==true||os.renewal_owner_last_smallest!==true||os.shares_are_candidate_not_final!==true)throw new Error("bad_membership_close_response");
    var oh=r.owner_cap_headroom_summary;
    var OH_KEYS=["same_ledger_headroom","renewal_headroom","same_ledger_cap_utilization","renewal_cap_utilization","same_ledger_headroom_to_share_ratio","renewal_headroom_to_share_ratio","same_ledger_cap_to_share_ratio","renewal_cap_to_share_ratio","cap_to_share_ratio_delta","headroom_to_share_ratio_delta","headroom_delta","cap_utilization_delta","headroom_delta_relative","cap_utilization_delta_relative","cap_utilization_delta_direction","headroom_delta_direction","cap_to_share_ratio_delta_relative","headroom_to_share_ratio_delta_relative","cap_to_share_ratio_delta_direction","headroom_to_share_ratio_delta_direction","cap_to_share_ratio_multiple","headroom_to_share_ratio_multiple","cap_to_share_ratio_multiple_direction","headroom_to_share_ratio_multiple_direction","ratio_multiples_agree","books_agree","shares_are_candidate_not_final"];
    if(!oh||typeof oh!=="object"||Array.isArray(oh)||JSON.stringify(Object.keys(oh))!==JSON.stringify(OH_KEYS)||Math.abs(oh.same_ledger_headroom-0.1)>1e-9||Math.abs(oh.renewal_headroom-0.1)>1e-9||Math.abs(oh.same_ledger_cap_utilization-0.5)>1e-9||Math.abs(oh.renewal_cap_utilization-0.5)>1e-9||Math.abs(oh.same_ledger_headroom_to_share_ratio-1)>1e-9||Math.abs(oh.renewal_headroom_to_share_ratio-1)>1e-9||Math.abs(oh.same_ledger_cap_to_share_ratio-2)>1e-9||Math.abs(oh.renewal_cap_to_share_ratio-2)>1e-9||oh.cap_to_share_ratio_delta!==0||oh.headroom_to_share_ratio_delta!==0||oh.headroom_delta!==0||oh.cap_utilization_delta!==0||oh.headroom_delta_relative!==0||oh.cap_utilization_delta_relative!==0||oh.cap_utilization_delta_direction!=="equal"||oh.headroom_delta_direction!=="equal"||oh.cap_to_share_ratio_delta_relative!==0||oh.headroom_to_share_ratio_delta_relative!==0||oh.cap_to_share_ratio_delta_direction!=="equal"||oh.headroom_to_share_ratio_delta_direction!=="equal"||oh.cap_to_share_ratio_multiple!==1||oh.headroom_to_share_ratio_multiple!==1||oh.cap_to_share_ratio_multiple_direction!=="equal"||oh.headroom_to_share_ratio_multiple_direction!=="equal"||oh.ratio_multiples_agree!==true||oh.books_agree!==true||oh.shares_are_candidate_not_final!==true)throw new Error("bad_membership_close_response");
    var ash=r.actual_shares_of_platform_net;
    if(!ash||typeof ash!=="object"||Array.isArray(ash)||JSON.stringify(Object.keys(ash))!==JSON.stringify(["running_costs","development_token","survival_reserve","owner_living_small_share","cashout"])||ash.running_costs!==0.4||ash.development_token!==0.3||ash.survival_reserve!==0.2||ash.owner_living_small_share!==0.1||ash.cashout!==0)throw new Error("bad_membership_close_response");
    var cs=r.candidate_shares;
    if(!cs||typeof cs!=="object"||Array.isArray(cs)||JSON.stringify(Object.keys(cs))!==JSON.stringify(["running_costs","development_token","survival_reserve","owner_living_small_share","cashout"])||cs.running_costs!==40||cs.development_token!==30||cs.survival_reserve!==20||cs.owner_living_small_share!==10||cs.cashout!==0)throw new Error("bad_membership_close_response");
    if(r.shares_are_candidate_not_final!==true)throw new Error("bad_membership_close_response");
    return r;
  }
  var CHECK_ZH={package_final_aligned:"套餐定版验收对齐",copy_final_aligned:"文案定版对齐",revenue_ledger_accepted:"收入账本验收",progress_acceptance_aligned:"进展验收对齐",pending_agree_all_faces:"各面待办一致",no_face_claims_purchasable_or_deployed:"无面冒充可购已部署",package_close_aligned:"套餐收尾对齐",revenue_six_faces_accepted:"收入六面验收",newer_faces_pending_honest:"新面待办诚实",membership_ops_wired:"会员操作接线",revenue_monthly_ledgers_accepted:"收入逐月账本验收",revenue_monthly_rows_reverified:"收入逐行复核",revenue_monthly_allocation_from_final_row:"收入分配末行派生",revenue_monthly_allocation_buckets_reverified:"收入分配桶复核",revenue_monthly_allocation_shares_reverified:"收入分配份额复核",revenue_owner_actual_share_reverified:"店主实际份额复核",revenue_all_bucket_actual_shares_reverified:"全桶实际份额复核",price_null_sellable_zero:"价格待定不可售"};
  var CHECK_ORDER=Object.keys(CHECK_ZH);
  function renderMembershipClose(r){
    validateMembershipClose(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" · 过</li>";}).join("");
    return '<div class="membership-close"><h3>会员收尾总核</h3><p>记录 '+esc(r.record_date)+' · 套餐/文案/收入/进展/运营接线七面一判定 · 店主实际占平台净'+Math.round(r.owner_share_of_platform_net*1000)/10+'% · 候选份额运行'+r.candidate_shares.running_costs+'%/开发'+r.candidate_shares.development_token+'%/储备'+r.candidate_shares.survival_reserve+'%/店主'+r.candidate_shares.owner_living_small_share+'%/套现'+r.candidate_shares.cashout+'% · 实际份额运行'+Math.round(r.actual_shares_of_platform_net.running_costs*1000)/10+'%/开发'+Math.round(r.actual_shares_of_platform_net.development_token*1000)/10+'%/储备'+Math.round(r.actual_shares_of_platform_net.survival_reserve*1000)/10+'%/店主'+Math.round(r.actual_shares_of_platform_net.owner_living_small_share*1000)/10+'%/套现0%（双账店主上限20%，最小最后，候选非定版）· 双账店主上限余量 同账'+Math.round(r.owner_cap_headroom_summary.same_ledger_headroom*100)+'% · 续费'+Math.round(r.owner_cap_headroom_summary.renewal_headroom*100)+'%（占上限'+Math.round(r.owner_cap_headroom_summary.same_ledger_cap_utilization*100)+'% · 续费占上限'+Math.round(r.owner_cap_headroom_summary.renewal_cap_utilization*100)+'% · 余量为份额'+String(Math.round(r.owner_cap_headroom_summary.same_ledger_headroom_to_share_ratio*100)/100).replace(/\.0+$/,"")+'倍 · 续费余量为份额'+String(Math.round(r.owner_cap_headroom_summary.renewal_headroom_to_share_ratio*100)/100).replace(/\.0+$/,"")+'倍 · 上限为份额'+String(Math.round(r.owner_cap_headroom_summary.same_ledger_cap_to_share_ratio*100)/100).replace(/\.0+$/,"")+'倍 · 续费上限为份额'+String(Math.round(r.owner_cap_headroom_summary.renewal_cap_to_share_ratio*100)/100).replace(/\.0+$/,"")+'倍 · 续费上限倍数差'+String(Math.round(r.owner_cap_headroom_summary.cap_to_share_ratio_delta*100)/100).replace(/\.0+$/,"")+'倍 · 续费余量倍数差'+String(Math.round(r.owner_cap_headroom_summary.headroom_to_share_ratio_delta*100)/100).replace(/\.0+$/,"")+'倍 · 续费余量差'+Math.round(r.owner_cap_headroom_summary.headroom_delta*100)+'% · 续费占上限差'+Math.round(r.owner_cap_headroom_summary.cap_utilization_delta*100)+'% · 续费余量相对差'+Math.round(r.owner_cap_headroom_summary.headroom_delta_relative*100)+'% · 续费占上限相对差'+Math.round(r.owner_cap_headroom_summary.cap_utilization_delta_relative*100)+'% · 占上限差方向'+(r.owner_cap_headroom_summary.cap_utilization_delta_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.cap_utilization_delta_direction==='renewal_higher'?'续费更高':'续费更低')+' · 余量差方向'+(r.owner_cap_headroom_summary.headroom_delta_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.headroom_delta_direction==='renewal_higher'?'续费更高':'续费更低')+' · 续费上限倍数相对差'+Math.round(r.owner_cap_headroom_summary.cap_to_share_ratio_delta_relative*100)+'% · 续费余量倍数相对差'+Math.round(r.owner_cap_headroom_summary.headroom_to_share_ratio_delta_relative*100)+'% · 上限倍数差方向'+(r.owner_cap_headroom_summary.cap_to_share_ratio_delta_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.cap_to_share_ratio_delta_direction==='renewal_higher'?'续费更高':'续费更低')+' · 余量倍数差方向'+(r.owner_cap_headroom_summary.headroom_to_share_ratio_delta_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.headroom_to_share_ratio_delta_direction==='renewal_higher'?'续费更高':'续费更低')+' · 续费上限倍数比'+r.owner_cap_headroom_summary.cap_to_share_ratio_multiple+'倍 · 续费余量倍数比'+r.owner_cap_headroom_summary.headroom_to_share_ratio_multiple+'倍'+' · 续费上限倍数方向'+(r.owner_cap_headroom_summary.cap_to_share_ratio_multiple_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.cap_to_share_ratio_multiple_direction==='renewal_higher'?'续费更高':'续费更低')+' · 续费余量倍数方向'+(r.owner_cap_headroom_summary.headroom_to_share_ratio_multiple_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.headroom_to_share_ratio_multiple_direction==='renewal_higher'?'续费更高':'续费更低')+' · 上限余量倍数'+(r.owner_cap_headroom_summary.ratio_multiples_agree?'一致':'不一致')+'） · 待掌舵人定价/付费/部署 · 未部署, 价格待定</p><ul>'+rows+"</ul></div>";
  }
  async function callMembershipClose(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"membership-switch",method:"membership_close",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateMembershipClose(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callMembershipClose(f).then(function(r){
      el.innerHTML=renderMembershipClose(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>会员收尾总核失败，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent=zhError(e);
    });
  }
  var api={validateMembershipClose:validateMembershipClose,renderMembershipClose:renderMembershipClose,callMembershipClose:callMembershipClose,mount:mount,zhError:zhError,CHECK_ZH:CHECK_ZH,CHECK_ORDER:CHECK_ORDER};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipClose=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("cockpit-membership-close"),document.getElementById("cockpit-membership-close-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
