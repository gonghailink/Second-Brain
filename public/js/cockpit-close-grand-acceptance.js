// Cockpit closing-stage acceptance client 收尾大总核: bad
// payload (price not null / deployed or can_deploy claimed /
// stage not pass / stage drift / pending drift) throws
// fail-closed; mount pulls
// admin-superset/cockpit_close_grand_acceptance through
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
  var CHECK_ORDER=["close_total_pass","membership_close_pass","membership_cockpit_check_aligned","all_development_acceptance_pass","mothership_total_pass","revenue_renewal_ledger_accepted","revenue_same_ledger_monthly","revenue_allocation_buckets_exact","revenue_allocation_buckets_direct_only_exact","revenue_owner_actual_share_grand_direct","revenue_all_bucket_actual_shares_grand_direct","capacity_pool_unified_direct","capacity_pool_admission_headroom_direct","capacity_pool_admission_boundary_direct","capacity_pool_admission_blockers_direct","capacity_pool_admission_guidance_direct","capacity_pool_admission_queue_summary_direct","pending_cross_face_consistent","stage_before_deploy","no_face_claims_deployed_or_purchasable","price_null_sellable_zero"];
  var CHECK_ZH={close_total_pass:"收尾总核",membership_close_pass:"会员收尾",membership_cockpit_check_aligned:"会员驾驶舱接线",all_development_acceptance_pass:"全部开发验收",mothership_total_pass:"母舰总核",revenue_renewal_ledger_accepted:"收入续费逐月",revenue_same_ledger_monthly:"收入同账逐月",revenue_allocation_buckets_exact:"收入分配桶精确",revenue_allocation_buckets_direct_only_exact:"直营分配桶精确",revenue_owner_actual_share_grand_direct:"店主份额大总核直核",revenue_all_bucket_actual_shares_grand_direct:"同账全桶份额大总核直核",capacity_pool_unified_direct:"容量池统一",capacity_pool_admission_headroom_direct:"容量准入余量",capacity_pool_admission_boundary_direct:"容量准入边界",capacity_pool_admission_blockers_direct:"容量准入阻断具名",capacity_pool_admission_guidance_direct:"容量排队指引",capacity_pool_admission_queue_summary_direct:"容量排队综合判定",pending_cross_face_consistent:"待定件跨面一致",stage_before_deploy:"部署前阶段",no_face_claims_deployed_or_purchasable:"无面冒称已部署可购",price_null_sellable_zero:"价格待定不可售"};
  function validateCockpitCloseGrandAcceptance(r){
    if(!r||r.ok!==true||r.grand_pass!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(r.can_deploy!==false||r.can_open_income!==false||r.sellable!==0||r.transactions!==0)throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(r.current_stage!=="cockpit_ui_membership"||r.next_stage!=="deployment"||r.deploy_after_all_dev_done!==true)throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(JSON.stringify(r.pending)!==JSON.stringify(["deployment","final_price","payment_opening","call_opening"]))throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(JSON.stringify(r.pending_zh)!==JSON.stringify(["部署","定价","付费","通话"]))throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(!Array.isArray(r.blockers)||r.blocker_count!==r.blockers.length||r.blockers_zh!=="部署阻断"+r.blocker_count+"项 · 全部开发完并经掌舵人点头前不部署")throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(!r.summary||r.summary.columns!==20||r.summary.membership_ops_wired!==r.summary.membership_ops_total||r.summary.cockpit_ui_wired!==r.summary.cockpit_ui_total)throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(r.owner_share_of_platform_net!==0.1||r.owner_share_max!==0.2||r.owner_last_smallest!==true)throw new Error("bad_cockpit_close_grand_acceptance_response");
    var os=r.owner_share_summary;
    var osKeys=["same_ledger_share","renewal_share","books_agree","owner_share_max","owner_last_smallest","same_ledger_owner_share_max","renewal_owner_share_max","same_ledger_owner_last_smallest","renewal_owner_last_smallest","shares_are_candidate_not_final"];
    if(!os||typeof os!=="object"||Array.isArray(os)||JSON.stringify(Object.keys(os))!==JSON.stringify(osKeys))throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(!os||os.same_ledger_share!==0.1||os.renewal_share!==0.1||os.books_agree!==true||os.owner_share_max!==0.2||os.owner_last_smallest!==true||os.same_ledger_owner_share_max!==0.2||os.renewal_owner_share_max!==0.2||os.same_ledger_owner_last_smallest!==true||os.renewal_owner_last_smallest!==true||os.shares_are_candidate_not_final!==true)throw new Error("bad_cockpit_close_grand_acceptance_response");
    var oh=r.owner_cap_headroom_summary;
    var ohKeys=["same_ledger_headroom","renewal_headroom","same_ledger_cap_utilization","renewal_cap_utilization","same_ledger_headroom_to_share_ratio","renewal_headroom_to_share_ratio","same_ledger_cap_to_share_ratio","renewal_cap_to_share_ratio","cap_to_share_ratio_delta","headroom_to_share_ratio_delta","headroom_delta","cap_utilization_delta","headroom_delta_relative","cap_utilization_delta_relative","cap_utilization_delta_direction","headroom_delta_direction","cap_to_share_ratio_delta_relative","headroom_to_share_ratio_delta_relative","cap_to_share_ratio_delta_direction","headroom_to_share_ratio_delta_direction","cap_to_share_ratio_multiple","headroom_to_share_ratio_multiple","cap_to_share_ratio_multiple_direction","headroom_to_share_ratio_multiple_direction","ratio_multiples_agree","books_agree","shares_are_candidate_not_final"];
    if(!oh||typeof oh!=="object"||Array.isArray(oh)||JSON.stringify(Object.keys(oh))!==JSON.stringify(ohKeys))throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(Math.abs(oh.same_ledger_headroom-0.1)>1e-9||Math.abs(oh.renewal_headroom-0.1)>1e-9||Math.abs(oh.same_ledger_cap_utilization-0.5)>1e-9||Math.abs(oh.renewal_cap_utilization-0.5)>1e-9||Math.abs(oh.same_ledger_headroom_to_share_ratio-1)>1e-9||Math.abs(oh.renewal_headroom_to_share_ratio-1)>1e-9||Math.abs(oh.same_ledger_cap_to_share_ratio-2)>1e-9||Math.abs(oh.renewal_cap_to_share_ratio-2)>1e-9||oh.cap_to_share_ratio_delta!==0||oh.headroom_to_share_ratio_delta!==0||oh.headroom_delta!==0||oh.cap_utilization_delta!==0||oh.headroom_delta_relative!==0||oh.cap_utilization_delta_relative!==0||oh.cap_utilization_delta_direction!=="equal"||oh.headroom_delta_direction!=="equal"||oh.cap_to_share_ratio_delta_relative!==0||oh.headroom_to_share_ratio_delta_relative!==0||oh.cap_to_share_ratio_delta_direction!=="equal"||oh.headroom_to_share_ratio_delta_direction!=="equal"||oh.cap_to_share_ratio_multiple!==1||oh.headroom_to_share_ratio_multiple!==1||oh.cap_to_share_ratio_multiple_direction!=="equal"||oh.headroom_to_share_ratio_multiple_direction!=="equal"||oh.ratio_multiples_agree!==true||oh.books_agree!==true||oh.shares_are_candidate_not_final!==true)throw new Error("bad_cockpit_close_grand_acceptance_response");
    var wantShares={running_costs:0.4,development_token:0.3,survival_reserve:0.2,owner_living_small_share:0.1,cashout:0};
    var sharesOk=function(sh){return !!sh&&typeof sh==="object"&&!Array.isArray(sh)&&JSON.stringify(Object.keys(sh))===JSON.stringify(Object.keys(wantShares))&&Object.keys(wantShares).every(function(k){return typeof sh[k]==="number"&&isFinite(sh[k])&&Math.abs(sh[k]-wantShares[k])<=2e-4;})&&Math.abs(Object.keys(wantShares).reduce(function(t,k){return t+sh[k];},0)-1)<=2e-4;};
    if(JSON.stringify(r.candidate_shares)!==JSON.stringify({running_costs:40,development_token:30,survival_reserve:20,owner_living_small_share:10,cashout:0}))throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(!sharesOk(r.same_ledger_actual_shares)||!sharesOk(r.renewal_ledger_actual_shares)||JSON.stringify(r.same_ledger_actual_shares)!==JSON.stringify(r.renewal_ledger_actual_shares)||r.shares_are_candidate_not_final!==true)throw new Error("bad_cockpit_close_grand_acceptance_response");
    var tg=r.tomorrow_gain_summary;
    var tgWant={exact_quota:[1,1,0,0,0,"computed"],ops_exhausted:[0,23,23,1,null,"from_zero"],all_blocked:[0,0,0,null,null,"still_zero"],ops_990:[10,23,13,13/23,1.3,"computed"],ops_999:[1,23,22,22/23,22,"computed"]};
    var tgKeys=["capacity_now","capacity_after_ops_reset","gain","gain_share_of_tomorrow","growth_vs_now","growth_state"];
    if(!tg||typeof tg!=="object"||Array.isArray(tg)||Object.keys(tg).length!==Object.keys(tgWant).length||!Object.keys(tgWant).every(function(k){var v=tg[k];return !!v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===tgKeys.length&&tgKeys.every(function(f,i){var w=tgWant[k][i];return w===null?v[f]===null:typeof w==="number"?typeof v[f]==="number"&&isFinite(v[f])&&Math.abs(v[f]-w)<=1e-9:v[f]===w;});}))throw new Error("bad_cockpit_close_grand_acceptance_response");    if(!Array.isArray(r.checks)||r.checks.length!==CHECK_ORDER.length||r.checks.some(function(c,i){return !c||c.pass!==true||c.name!==CHECK_ORDER[i];}))throw new Error("bad_cockpit_close_grand_acceptance_response");
    return r;
  }
  function renderCockpitCloseGrandAcceptance(r){
    validateCockpitCloseGrandAcceptance(r);
    var pct=function(x){return String(Math.round(x*10000)/100).replace(/\.0+$/,"")+"%";};
    var rows=r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" · 过</li>";}).join("");
    return '<div class="cockpit-close-grand-acceptance"><h3>收尾大总核</h3><p>当前阶段 驾驶舱UI+公共会员收尾 · 全部开发完后再部署 · 会员运营 '+esc(r.summary.membership_ops_wired)+'/'+esc(r.summary.membership_ops_total)+' · 驾驶舱UI '+esc(r.summary.cockpit_ui_wired)+'/'+esc(r.summary.cockpit_ui_total)+' · 待掌舵人 '+esc(r.pending_zh.length)+' 件（'+esc(r.pending_zh.join("/"))+'）· '+esc(r.blockers_zh)+' · 候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版) · 同账全桶实际份额 运行'+pct(r.same_ledger_actual_shares.running_costs)+' · 开发'+pct(r.same_ledger_actual_shares.development_token)+' · 储备'+pct(r.same_ledger_actual_shares.survival_reserve)+' · 店主实际占平台净'+pct(r.same_ledger_actual_shares.owner_living_small_share)+' · 套现'+pct(r.same_ledger_actual_shares.cashout)+' · 续费全桶实际份额 运行'+pct(r.renewal_ledger_actual_shares.running_costs)+' · 开发'+pct(r.renewal_ledger_actual_shares.development_token)+' · 储备'+pct(r.renewal_ledger_actual_shares.survival_reserve)+' · 店主'+pct(r.renewal_ledger_actual_shares.owner_living_small_share)+' · 套现'+pct(r.renewal_ledger_actual_shares.cashout)+'（双账店主份额 同账'+pct(r.owner_share_summary.same_ledger_share)+' · 续费'+pct(r.owner_share_summary.renewal_share)+' · 双账店主上限 同账'+pct(r.owner_share_summary.same_ledger_owner_share_max)+' · 续费'+pct(r.owner_share_summary.renewal_owner_share_max)+'，最小最后，双账店主份额/上限/最小最后一致，候选非定版）· 双账店主上限余量 同账'+pct(r.owner_cap_headroom_summary.same_ledger_headroom)+' · 续费'+pct(r.owner_cap_headroom_summary.renewal_headroom)+'（占上限'+pct(r.owner_cap_headroom_summary.same_ledger_cap_utilization)+' · 续费占上限'+pct(r.owner_cap_headroom_summary.renewal_cap_utilization)+' · 余量为份额'+String(Math.round(r.owner_cap_headroom_summary.same_ledger_headroom_to_share_ratio*100)/100).replace(/\.0+$/,"")+'倍 · 续费余量为份额'+String(Math.round(r.owner_cap_headroom_summary.renewal_headroom_to_share_ratio*100)/100).replace(/\.0+$/,"")+'倍 · 上限为份额'+String(Math.round(r.owner_cap_headroom_summary.same_ledger_cap_to_share_ratio*100)/100).replace(/\.0+$/,"")+'倍 · 续费上限为份额'+String(Math.round(r.owner_cap_headroom_summary.renewal_cap_to_share_ratio*100)/100).replace(/\.0+$/,"")+'倍 · 续费上限倍数差'+String(Math.round(r.owner_cap_headroom_summary.cap_to_share_ratio_delta*100)/100).replace(/\.0+$/,"")+'倍 · 续费余量倍数差'+String(Math.round(r.owner_cap_headroom_summary.headroom_to_share_ratio_delta*100)/100).replace(/\.0+$/,"")+'倍 · 续费余量差'+Math.round(r.owner_cap_headroom_summary.headroom_delta*100)+'% · 续费占上限差'+Math.round(r.owner_cap_headroom_summary.cap_utilization_delta*100)+'% · 续费余量相对差'+Math.round(r.owner_cap_headroom_summary.headroom_delta_relative*100)+'% · 续费占上限相对差'+Math.round(r.owner_cap_headroom_summary.cap_utilization_delta_relative*100)+'% · 占上限差方向'+(r.owner_cap_headroom_summary.cap_utilization_delta_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.cap_utilization_delta_direction==='renewal_higher'?'续费更高':'续费更低')+' · 余量差方向'+(r.owner_cap_headroom_summary.headroom_delta_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.headroom_delta_direction==='renewal_higher'?'续费更高':'续费更低')+' · 续费上限倍数相对差'+Math.round(r.owner_cap_headroom_summary.cap_to_share_ratio_delta_relative*100)+'% · 续费余量倍数相对差'+Math.round(r.owner_cap_headroom_summary.headroom_to_share_ratio_delta_relative*100)+'% · 上限倍数差方向'+(r.owner_cap_headroom_summary.cap_to_share_ratio_delta_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.cap_to_share_ratio_delta_direction==='renewal_higher'?'续费更高':'续费更低')+' · 余量倍数差方向'+(r.owner_cap_headroom_summary.headroom_to_share_ratio_delta_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.headroom_to_share_ratio_delta_direction==='renewal_higher'?'续费更高':'续费更低')+' · 续费上限倍数比'+r.owner_cap_headroom_summary.cap_to_share_ratio_multiple+'倍 · 续费余量倍数比'+r.owner_cap_headroom_summary.headroom_to_share_ratio_multiple+'倍'+' · 续费上限倍数方向'+(r.owner_cap_headroom_summary.cap_to_share_ratio_multiple_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.cap_to_share_ratio_multiple_direction==='renewal_higher'?'续费更高':'续费更低')+' · 续费余量倍数方向'+(r.owner_cap_headroom_summary.headroom_to_share_ratio_multiple_direction==='equal'?'两账相同':r.owner_cap_headroom_summary.headroom_to_share_ratio_multiple_direction==='renewal_higher'?'续费更高':'续费更低')+' · 上限余量倍数'+(r.owner_cap_headroom_summary.ratio_multiples_agree?'一致':'不一致')+'）· 明日增量状态 恰额度现在1明日1增0 · 操作耗尽现在0明日23从0涨起 · 全堵现在0明日0明日仍为0 · 操作990现在10明日23增13涨幅130% · 操作999现在1明日23增22涨幅2200% · 未部署, 价格待定</p><ul>'+rows+"</ul></div>";  }  async function callCockpitCloseGrandAcceptance(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"cockpit_close_grand_acceptance",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateCockpitCloseGrandAcceptance(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callCockpitCloseGrandAcceptance(f).then(function(r){
      el.innerHTML=renderCockpitCloseGrandAcceptance(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>收尾大总核失败，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent=zhError(e);
    });
  }
  var api={validateCockpitCloseGrandAcceptance:validateCockpitCloseGrandAcceptance,renderCockpitCloseGrandAcceptance:renderCockpitCloseGrandAcceptance,callCockpitCloseGrandAcceptance:callCockpitCloseGrandAcceptance,mount:mount,zhError:zhError,CHECK_ZH:CHECK_ZH};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.CockpitCloseGrandAcceptance=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("cockpit-close-grand-acceptance"),document.getElementById("cockpit-close-grand-acceptance-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
