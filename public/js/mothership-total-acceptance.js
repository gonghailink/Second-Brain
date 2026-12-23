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
  function zhText(m,fallback){var s=String(m==null?"":m).replace(/\bbad_[a-z0-9_]+\b/g," ").replace(/\b[A-Z][A-Z0-9_]{2,}\b/g," ").replace(/fail-closed/gi," ").replace(/\s+/g," ").replace(/^[\s:：,，;；-]+|[\s:：,，;；-]+$/g,"").trim();if(/[\u4e00-\u9fff]/.test(s))return s.slice(0,120);return fallback;}
  function zhError(e){var m=e&&e.message?String(e.message):"";if(/^(bad_|invalid_)/.test(m))return "母舰验收总核数据异常，已拦截显示，请稍后重试";return zhText(m,"网络或服务异常，请稍后重试");}
  var FACES=["mothership_acceptance_closeout","all_development_acceptance","membership_cockpit_close_check","membership_close","revenue_renewal_ledger","revenue_same_ledger"];
  var CHECK_ZH={closeout_pass:"母舰收尾核",all_development_acceptance_pass:"全部开发验收核",membership_cockpit_wired:"会员驾驶舱接线核",membership_close_pass:"会员收尾核",revenue_renewal_ledger_monthly:"收入续费逐月核",revenue_same_ledger_monthly:"收入同账逐月核",revenue_monthly_rows_reverified:"收入逐行复核",revenue_monthly_rows_exact_phase:"收入逐行精确阶段钉",revenue_allocation_buckets_exact:"收入分配桶精确钉",revenue_allocation_buckets_direct_only_exact:"直营分配桶精确钉",owner_actual_share_total:"店主实际份额总核",same_ledger_all_bucket_actual_shares_total:"同账全桶实际份额总核",pending_reserved_only:"待掌舵人事项核",record_consistent:"记录一致核",deploy_honestly_blocked:"部署诚实拦截核",no_face_claims_deployed_or_purchasable:"未部署不可购核",price_null_sellable_zero:"价格待定不可售核"};
  var CHECK_ORDER=Object.keys(CHECK_ZH);
  function validateMothershipTotalAcceptance(r){
    if(!r||r.ok!==true||r.total_pass!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_mothership_total_acceptance_response");
    if(r.can_deploy!==false||r.can_open_income!==false||r.sellable!==0||r.transactions!==0)throw new Error("bad_mothership_total_acceptance_response");
    if(JSON.stringify(r.pending)!==JSON.stringify(["deployment","final_price","payment_opening","call_opening"]))throw new Error("bad_mothership_total_acceptance_response");
    if(JSON.stringify(r.faces)!==JSON.stringify(FACES)||r.pending_count!==4)throw new Error("bad_mothership_total_acceptance_response");
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(r.record_date||""))||!Number.isInteger(r.settled_count)||r.settled_count<1)throw new Error("bad_mothership_total_acceptance_response");
    if(!Array.isArray(r.blockers)||r.blockers.length<1||r.blockers.some(function(b){return typeof b!=="string"||!b;}))throw new Error("bad_mothership_total_acceptance_response");
    if(JSON.stringify(r.pending_zh)!==JSON.stringify(["部署","定价","付费","通话"]))throw new Error("bad_mothership_total_acceptance_response");
    if(r.blocker_count!==r.blockers.length||r.blockers_zh!=="部署阻断"+r.blockers.length+"项 · 全部开发完并经掌舵人点头前不部署")throw new Error("bad_mothership_total_acceptance_response");
    var os=r.owner_share_summary;
    var OS_KEYS=["same_ledger_share","renewal_share","books_agree","same_ledger_owner_share_max","renewal_owner_share_max","same_ledger_owner_last_smallest","renewal_owner_last_smallest","shares_are_candidate_not_final"];
    if(!os||typeof os!=="object"||Array.isArray(os)||JSON.stringify(Object.keys(os))!==JSON.stringify(OS_KEYS)||os.same_ledger_share!==0.1||os.renewal_share!==0.1||os.books_agree!==true||os.same_ledger_owner_share_max!==0.2||os.renewal_owner_share_max!==0.2||os.same_ledger_owner_last_smallest!==true||os.renewal_owner_last_smallest!==true||os.shares_are_candidate_not_final!==true)throw new Error("bad_mothership_total_acceptance_response");
    var oh=r.owner_cap_headroom_summary;
    var OH_KEYS=["same_ledger_headroom","renewal_headroom","same_ledger_cap_utilization","renewal_cap_utilization","same_ledger_headroom_to_share_ratio","renewal_headroom_to_share_ratio","same_ledger_cap_to_share_ratio","renewal_cap_to_share_ratio","cap_to_share_ratio_delta","headroom_to_share_ratio_delta","headroom_delta","cap_utilization_delta","headroom_delta_relative","cap_utilization_delta_relative","cap_utilization_delta_direction","headroom_delta_direction","cap_to_share_ratio_delta_relative","headroom_to_share_ratio_delta_relative","cap_to_share_ratio_delta_direction","headroom_to_share_ratio_delta_direction","cap_to_share_ratio_multiple","headroom_to_share_ratio_multiple","cap_to_share_ratio_multiple_direction","headroom_to_share_ratio_multiple_direction","ratio_multiples_agree","books_agree","shares_are_candidate_not_final"];
    if(!oh||typeof oh!=="object"||Array.isArray(oh)||JSON.stringify(Object.keys(oh))!==JSON.stringify(OH_KEYS)||Math.abs(oh.same_ledger_headroom-0.1)>1e-9||Math.abs(oh.renewal_headroom-0.1)>1e-9||Math.abs(oh.same_ledger_cap_utilization-0.5)>1e-9||Math.abs(oh.renewal_cap_utilization-0.5)>1e-9||Math.abs(oh.same_ledger_headroom_to_share_ratio-1)>1e-9||Math.abs(oh.renewal_headroom_to_share_ratio-1)>1e-9||Math.abs(oh.same_ledger_cap_to_share_ratio-2)>1e-9||Math.abs(oh.renewal_cap_to_share_ratio-2)>1e-9||oh.cap_to_share_ratio_delta!==0||oh.headroom_to_share_ratio_delta!==0||oh.headroom_delta!==0||oh.cap_utilization_delta!==0||oh.headroom_delta_relative!==0||oh.cap_utilization_delta_relative!==0||oh.cap_utilization_delta_direction!=="equal"||oh.headroom_delta_direction!=="equal"||oh.cap_to_share_ratio_delta_relative!==0||oh.headroom_to_share_ratio_delta_relative!==0||oh.cap_to_share_ratio_delta_direction!=="equal"||oh.headroom_to_share_ratio_delta_direction!=="equal"||oh.cap_to_share_ratio_multiple!==1||oh.headroom_to_share_ratio_multiple!==1||oh.cap_to_share_ratio_multiple_direction!=="equal"||oh.headroom_to_share_ratio_multiple_direction!=="equal"||oh.ratio_multiples_agree!==true||oh.books_agree!==true||oh.shares_are_candidate_not_final!==true)throw new Error("bad_mothership_total_acceptance_response");
    if(typeof r.owner_share_of_platform_net!=="number"||Math.abs(r.owner_share_of_platform_net-0.1)>2e-4||r.owner_share_max!==0.2||r.owner_share_of_platform_net>r.owner_share_max+1e-9||r.shares_are_candidate_not_final!==true)throw new Error("bad_mothership_total_acceptance_response");
    var wantShares={running_costs:0.4,development_token:0.3,survival_reserve:0.2,owner_living_small_share:0.1,cashout:0};
    var sharesOk=function(s){return !!s&&typeof s==="object"&&!Array.isArray(s)&&JSON.stringify(Object.keys(s))===JSON.stringify(Object.keys(wantShares))&&Object.keys(wantShares).every(function(k){return typeof s[k]==="number"&&isFinite(s[k])&&Math.abs(s[k]-wantShares[k])<=2e-4;})&&Math.abs(Object.keys(wantShares).reduce(function(t,k){return t+s[k];},0)-1)<=2e-4;};
    var ds=r.direct_only_summary;
    var DS_KEYS=["same_ledger_agent_share_units","renewal_agent_share_units","same_ledger_platform_share_of_agent_pct","renewal_platform_share_of_agent_pct","same_ledger_platform_equals_recognized","renewal_platform_equals_recognized","books_agree","summary_zh"];
    if(!ds||typeof ds!=="object"||Array.isArray(ds)||JSON.stringify(Object.keys(ds))!==JSON.stringify(DS_KEYS)||ds.same_ledger_agent_share_units!==0||ds.renewal_agent_share_units!==0||ds.same_ledger_platform_share_of_agent_pct!==null||ds.renewal_platform_share_of_agent_pct!==null||ds.same_ledger_platform_equals_recognized!==true||ds.renewal_platform_equals_recognized!==true||ds.books_agree!==true||ds.summary_zh!=="直营双账代理份额0 · 平台全额 · 分成率诚实空")throw new Error("bad_mothership_total_acceptance_response");
    if(JSON.stringify(r.candidate_shares)!==JSON.stringify({running_costs:40,development_token:30,survival_reserve:20,owner_living_small_share:10,cashout:0}))throw new Error("bad_mothership_total_acceptance_response");
    if(!sharesOk(r.same_ledger_actual_shares)||!sharesOk(r.renewal_ledger_actual_shares))throw new Error("bad_mothership_total_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length!==CHECK_ORDER.length||r.checks.some(function(c,i){return !c||c.pass!==true||c.name!==CHECK_ORDER[i];}))throw new Error("bad_mothership_total_acceptance_response");
    return r;
  }
  function renderMothershipTotalAcceptance(r){
    validateMothershipTotalAcceptance(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核")+" · 过</li>";}).join("");
    return '<div class="mothership-total-acceptance"><h3>母舰验收总核</h3><p>记录 '+esc(r.record_date)+' · 六面真跑全过 · 待掌舵人 '+esc(r.pending_count)+' 件（'+esc(r.pending_zh.join("/"))+'）· '+esc(r.blockers_zh)+' · 全部开发完再部署, 未部署, 价格待定 · 候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版) · 同账全桶实际份额 运行40% · 开发30% · 储备20% · 店主10% · 套现0%（双账店主份额 同账'+Math.round(r.owner_share_summary.same_ledger_share*100)+'% · 续费'+Math.round(r.owner_share_summary.renewal_share*100)+'% · 双账店主上限'+Math.round(r.owner_share_summary.same_ledger_owner_share_max*100)+'%，最小最后，候选非定版）· 双账店主上限余量 同账'+Math.round(r.owner_cap_headroom_summary.same_ledger_headroom*100)+'% · 续费'+Math.round(r.owner_cap_headroom_summary.renewal_headroom*100)+'%（占上限'+Math.round(r.owner_cap_headroom_summary.same_ledger_cap_utilization*100)+'% · 续费占上限'+Math.round(r.owner_cap_headroom_summary.renewal_cap_utilization*100)+'% · 余量为份额'+String(Math.round(r.owner_cap_headroom_summary.same_ledger_headroom_to_share_ratio*100)/100).replace(/\.0+$/,"")+'倍 · 续费余量为份额'+String(Math.round(r.owner_cap_headroom_summary.renewal_headroom_to_share_ratio*100)/100).replace(/\.0+$/,"")+'倍 · 上限为份额'+String(Math.round(r.owner_cap_headroom_summary.same_ledger_cap_to_share_ratio*100)/100).replace(/\.0+$/,"")+'倍 · 续费上限为份额'+String(Math.round(r.owner_cap_headroom_summary.renewal_cap_to_share_ratio*100)/100).replace(/\.0+$/,"")+'倍 · 续费上限倍数差'+String(Math.round(r.owner_cap_headroom_summary.cap_to_share_ratio_delta*100)/100).replace(/\.0+$/,"")+'倍 · 续费余量倍数差'+String(Math.round(r.owner_cap_headroom_summary.headroom_to_share_ratio_delta*100)/100).replace(/\.0+$/,"")+'倍 · 续费余量差'+Math.round(r.owner_cap_headroom_summary.headroom_delta*100)+'% · 续费占上限差'+Math.round(r.owner_cap_headroom_summary.cap_utilization_delta*100)+'% · 续费余量相对差'+Math.round(r.owner_cap_headroom_summary.headroom_delta_relative*100)+'% · 续费占上限相对差'+Math.round(r.owner_cap_headroom_summary.cap_utilization_delta_relative*100)+'% · 占上限差方向'+(r.owner_cap_headroom_summary.cap_utilization_delta_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.cap_utilization_delta_direction==='renewal_higher'?'续费更高':'续费更低')+' · 余量差方向'+(r.owner_cap_headroom_summary.headroom_delta_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.headroom_delta_direction==='renewal_higher'?'续费更高':'续费更低')+' · 续费上限倍数相对差'+Math.round(r.owner_cap_headroom_summary.cap_to_share_ratio_delta_relative*100)+'% · 续费余量倍数相对差'+Math.round(r.owner_cap_headroom_summary.headroom_to_share_ratio_delta_relative*100)+'% · 上限倍数差方向'+(r.owner_cap_headroom_summary.cap_to_share_ratio_delta_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.cap_to_share_ratio_delta_direction==='renewal_higher'?'续费更高':'续费更低')+' · 余量倍数差方向'+(r.owner_cap_headroom_summary.headroom_to_share_ratio_delta_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.headroom_to_share_ratio_delta_direction==='renewal_higher'?'续费更高':'续费更低')+' · 续费上限倍数比'+r.owner_cap_headroom_summary.cap_to_share_ratio_multiple+'倍 · 续费余量倍数比'+r.owner_cap_headroom_summary.headroom_to_share_ratio_multiple+'倍'+' · 续费上限倍数方向'+(r.owner_cap_headroom_summary.cap_to_share_ratio_multiple_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.cap_to_share_ratio_multiple_direction==='renewal_higher'?'续费更高':'续费更低')+' · 续费余量倍数方向'+(r.owner_cap_headroom_summary.headroom_to_share_ratio_multiple_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.headroom_to_share_ratio_multiple_direction==='renewal_higher'?'续费更高':'续费更低')+' · 上限余量倍数'+(r.owner_cap_headroom_summary.ratio_multiples_agree?'一致':'不一致')+'）· '+esc(r.direct_only_summary.summary_zh)+'</p><ul>'+rows+"</ul></div>";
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
