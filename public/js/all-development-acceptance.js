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
    if(r.current_stage!=="cockpit_ui_membership"||r.next_stage!=="deployment")throw new Error("bad_all_development_acceptance_response");
    if(JSON.stringify(r.stages)!==JSON.stringify([{key:"skeleton",status:"done"},{key:"organs",status:"in_progress"},{key:"cockpit_ui_membership",status:"in_progress"},{key:"deployment",status:"pending_reserved"},{key:"income",status:"pending_reserved"}]))throw new Error("bad_all_development_acceptance_response");
    if(JSON.stringify(r.stage_table)!==JSON.stringify([{key:"skeleton",order:1,date:"2026-12-22",status:"done",summary_zh:"20栏目骨架全立, 接口+功能+权限先行",evidence:"docs/skeleton 20栏目",deploy_key:"skeleton",deploy_label_zh:"骨架",deploy_done:true,status_zh:"已完成",deploy_state_zh:"部署顺序已过"},{key:"organs",order:2,date:"2026-12-22",status:"in_progress",summary_zh:"20引擎模块化整合总线已部署确认, 器官继续长",evidence:"gw /engines 掌舵人18:50确认",deploy_key:"organs",deploy_label_zh:"器官",deploy_done:true,status_zh:"进行中",deploy_state_zh:"部署顺序已过"},{key:"cockpit_ui_membership",order:3,date:"2026-12-23",status:"in_progress",summary_zh:"驾驶舱20面板全接+套餐三档定版, UI与公共会员收尾中",evidence:"12:23里程碑+套餐13:06暂定",deploy_key:"ui_membership",deploy_label_zh:"驾驶舱UI+公共会员收尾",deploy_done:false,status_zh:"进行中",deploy_state_zh:"部署顺序未到"},{key:"deployment",order:4,date:"2026-12-23",status:"pending_reserved",summary_zh:"UI+会员收尾后才部署, 等掌舵人点头",evidence:"掌舵人11:15-11:20顺序令",deploy_key:"deploy",deploy_label_zh:"部署",deploy_done:false,status_zh:"待保留",deploy_state_zh:"部署顺序未到"},{key:"income",order:5,date:"2026-12-23",status:"pending_reserved",summary_zh:"部署后开收入, 价格未定付费未接",evidence:"掌舵人12:12先开发",deploy_key:"income",deploy_label_zh:"开收入",deploy_done:false,status_zh:"待保留",deploy_state_zh:"部署顺序未到"}]))throw new Error("bad_all_development_acceptance_response");
    var ds=r.direct_only_summary;
    if(!ds||ds.agent_channel_share_of_recognized!==0||ds.platform_share_of_agent_pct!==null||ds.candidate_final!==false||ds.shares_are_candidate_not_final!==true)throw new Error("bad_all_development_acceptance_response");
    if(JSON.stringify(ds.candidate_shares)!==JSON.stringify({running_costs:40,development_token:30,survival_reserve:20,owner_living_small_share:10,cashout:0}))throw new Error("bad_all_development_acceptance_response");
    if(!Array.isArray(ds.books)||JSON.stringify(ds.books.map(function(x){return [x.key,x.months];}))!==JSON.stringify([["revenue_true_close",null],["revenue_same_ledger",12],["revenue_renewal_ledger",24]]))throw new Error("bad_all_development_acceptance_response");
    if(JSON.stringify(r.stage_status_summary)!==JSON.stringify({"total":5,"done":1,"in_progress":2,"pending_reserved":2,"deploy_passed":2,"deploy_not_yet":3,"current_order":3,"next_order":4,"done_labels_zh":["骨架"],"in_progress_labels_zh":["器官","驾驶舱UI+公共会员收尾"],"pending_labels_zh":["部署","开收入"],"deploy_passed_labels_zh":["骨架","器官"],"deploy_not_yet_labels_zh":["驾驶舱UI+公共会员收尾","部署","开收入"],"current_label_zh":"驾驶舱UI+公共会员收尾","next_label_zh":"部署","summary_segments_zh":["已完成1（骨架）","进行中2（器官、驾驶舱UI+公共会员收尾）","待保留2（部署、开收入）","部署顺序已过2（骨架、器官）","未到3（驾驶舱UI+公共会员收尾、部署、开收入）","当前第3阶段（驾驶舱UI+公共会员收尾）","下一阶段（部署）"],"summary_segment_kinds_zh":["已完成","进行中","待保留","部署顺序已过","部署顺序未到","当前阶段","下一阶段"],"summary_segment_count":7,"summary_segment_kind_distinct_count":7,"summary_segment_kinds_unique":true,"summary_zh":"五阶段：已完成1（骨架） · 进行中2（器官、驾驶舱UI+公共会员收尾） · 待保留2（部署、开收入） · 部署顺序已过2（骨架、器官） · 未到3（驾驶舱UI+公共会员收尾、部署、开收入） · 当前第3阶段（驾驶舱UI+公共会员收尾） · 下一阶段（部署）"}))throw new Error("bad_all_development_acceptance_response");
    if(ds.books.some(function(x){var sh=x.actual_shares_of_platform_net;return !sh||JSON.stringify(sh)!==JSON.stringify({running_costs:0.4,development_token:0.3,survival_reserve:0.2,owner_living_small_share:0.1,cashout:0})||Math.abs(sh.running_costs+sh.development_token+sh.survival_reserve+sh.owner_living_small_share+sh.cashout-1)>=1e-9||x.agent_share_units!==0||x.cashout_units!==0||!(x.platform_net_units>0)||Math.abs(x.running_cost_units+x.development_units+x.survival_reserve_units+x.owner_living_units-x.platform_net_units)>=2e-3||Math.abs(sh.running_costs*x.platform_net_units-x.running_cost_units)>=2e-3||Math.abs(sh.development_token*x.platform_net_units-x.development_units)>=2e-3||Math.abs(sh.survival_reserve*x.platform_net_units-x.survival_reserve_units)>=2e-3||Math.abs(sh.owner_living_small_share*x.platform_net_units-x.owner_living_units)>=2e-3||Math.abs(sh.cashout*x.platform_net_units-x.cashout_units)>=2e-3||!Number.isFinite(x.deferred_reserved_units)||x.deferred_reserved_units<0||!(x.recognized_units>0)||Math.abs(x.recognized_units-x.platform_net_units)>=2e-3||Math.abs(x.deferred_share_of_recognized_plus_deferred-x.deferred_reserved_units/(x.recognized_units+x.deferred_reserved_units))>=1e-4||Math.abs(x.recognized_share_of_recognized_plus_deferred-x.recognized_units/(x.recognized_units+x.deferred_reserved_units))>=1e-4||Math.abs(x.recognized_share_of_recognized_plus_deferred+x.deferred_share_of_recognized_plus_deferred-1)>=2e-4||!Number.isFinite(x.deferred_to_recognized_ratio)||x.deferred_to_recognized_ratio<0||Math.abs(x.deferred_to_recognized_ratio-x.deferred_reserved_units/x.recognized_units)>=1e-4||x.owner_last_smallest!==true||!(x.owner_living_units<x.survival_reserve_units);}))throw new Error("bad_all_development_acceptance_response");
    if(!(ds.books[0].deferred_reserved_units>0)||ds.books[1].deferred_reserved_units!==0||ds.books[2].deferred_reserved_units!==0)throw new Error("bad_all_development_acceptance_response");
    if(r.record_date!=="2026-12-23"||r.settled_count!==10||r.pending_count!==4)throw new Error("bad_all_development_acceptance_response");
    if(!Array.isArray(r.blockers)||r.blockers.length<1||new Set(r.blockers).size!==r.blockers.length||r.blockers.some(function(b){return typeof b!=="string"||!/^(cockpit_final|package_final|progress_alignment|deploy_acceptance):.+/.test(b);}))throw new Error("bad_all_development_acceptance_response");
    if(JSON.stringify(r.face_checks)!==JSON.stringify([{face:"all_development_close",check:"all_development_close_pass"},{face:"mothership_final_acceptance",check:"mothership_final_pass"},{face:"progress_alignment_acceptance",check:"progress_alignment_pass"},{face:"revenue_total_acceptance",check:"revenue_total_honest"},{face:"membership_cockpit_close_check",check:"membership_cockpit_ops_wired"},{face:"membership_close",check:"membership_close_pass"},{face:"revenue_true_close",check:"revenue_true_close_accepted"},{face:"cockpit_close_total_acceptance",check:"cockpit_close_total_pass"},{face:"revenue_same_ledger",check:"revenue_same_ledger_monthly"},{face:"revenue_renewal_ledger",check:"revenue_renewal_ledger_monthly"}]))throw new Error("bad_all_development_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length!==26||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_all_development_acceptance_response");
    var names=r.checks.map(function(c){return c.name;});
    if(JSON.stringify(names)!==JSON.stringify(r.face_checks.map(function(fc){return fc.check;}).concat(["pending_reserved_only","pending_price_all_faces_honest","ten_faces_listed","record_fresh_not_stale","record_settled_blockers_exact","record_cross_face_consistent","stage_order_cross_face_consistent","stage_table_direct_exact","stage_table_dates_evidence_exact","stage_evidence_exposed_exact","stage_status_exposed_exact","stage_status_summary_exposed_exact","revenue_allocation_buckets_direct_only_exact","deploy_after_all_dev_only","no_face_claims_deployed_or_purchasable","price_null_sellable_zero"])))throw new Error("bad_all_development_acceptance_response");
    if(new Set(names).size!==names.length)throw new Error("bad_all_development_acceptance_response");
    if(r.face_checks.some(function(fc){return names.filter(function(n){return n===fc.check;}).length!==1;}))throw new Error("bad_all_development_acceptance_response");
    if(names.filter(function(n){return n==="ten_faces_listed";}).length!==1)throw new Error("bad_all_development_acceptance_response");
    return r;
  }
  var CHECK_ZH={all_development_close_pass:"全部开发收尾",mothership_final_pass:"母舰总验收",progress_alignment_pass:"进展对齐验收",revenue_total_honest:"收入总账诚实",membership_cockpit_ops_wired:"会员驾驶舱接线",membership_close_pass:"会员收尾",revenue_true_close_accepted:"收入真判定收尾",cockpit_close_total_pass:"驾驶舱收尾总核",revenue_same_ledger_monthly:"收入同账逐月",revenue_renewal_ledger_monthly:"收入续费逐月",pending_reserved_only:"待办只剩保留项",pending_price_all_faces_honest:"十面待办价格诚实",ten_faces_listed:"十面清单精确",record_fresh_not_stale:"记录新鲜未过期",record_settled_blockers_exact:"记录收尾阻断精确",record_cross_face_consistent:"记录跨面一致",stage_order_cross_face_consistent:"阶段顺序跨面一致",stage_table_direct_exact:"五阶段表直核",stage_table_dates_evidence_exact:"阶段日期证据精确",stage_evidence_exposed_exact:"阶段证据外露精确",stage_status_exposed_exact:"阶段状态外露精确",stage_status_summary_exposed_exact:"阶段状态汇总外露精确",revenue_allocation_buckets_direct_only_exact:"直营分配桶精确",deploy_after_all_dev_only:"全部开发完才部署",no_face_claims_deployed_or_purchasable:"无面冒充已部署可购",price_null_sellable_zero:"价格待定不可售"};
  function renderAllDevelopmentAcceptance(r){
    validateAllDevelopmentAcceptance(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" · 过</li>";}).join("");
    var BOOK_ZH={revenue_true_close:"真判定账",revenue_same_ledger:"同账12月",revenue_renewal_ledger:"续费24月"};
    var directRows=r.direct_only_summary.books.map(function(x){return "<li>直营证据 · "+esc(BOOK_ZH[x.key]||"未知账")+" · 实际份额运行"+esc(Math.round(x.actual_shares_of_platform_net.running_costs*100))+"%/开发"+esc(Math.round(x.actual_shares_of_platform_net.development_token*100))+"%/储备"+esc(Math.round(x.actual_shares_of_platform_net.survival_reserve*100))+"%/店主"+esc(Math.round(x.actual_shares_of_platform_net.owner_living_small_share*100))+"%/套现"+esc(Math.round(x.actual_shares_of_platform_net.cashout*100))+"%（候选未定版）· 店主最小最后 · 递延 "+esc(x.deferred_reserved_units.toFixed(2))+" · 递延占已确认加递延"+esc(Math.round(x.deferred_share_of_recognized_plus_deferred*100))+"% · 已确认占已确认加递延"+esc(Math.round(x.recognized_share_of_recognized_plus_deferred*100))+"% · 递延相对已确认"+esc(Math.round(x.deferred_to_recognized_ratio*100))+"% · 平台净 "+esc(x.platform_net_units.toFixed(2))+" · 运行40% "+esc(x.running_cost_units.toFixed(2))+" · 开发30% "+esc(x.development_units.toFixed(2))+" · 储备20% "+esc(x.survival_reserve_units.toFixed(2))+" · 店主10% "+esc(x.owner_living_units.toFixed(2))+" · 代理"+esc(x.agent_share_units.toFixed(2))+" · 套现"+esc(x.cashout_units.toFixed(2))+"</li>";}).join("");
    var stageRows=r.stage_table.map(function(x){return "<li>"+esc(x.deploy_label_zh)+"（"+esc(x.date)+" · "+esc(x.status_zh)+" · "+esc(x.deploy_state_zh)+"）："+esc(x.summary_zh)+" · 证据 "+esc(x.evidence)+"</li>";}).join("");
    var ss=r.stage_status_summary;
    var summaryRows=[["已完成"+ss.done,ss.done_labels_zh],["进行中"+ss.in_progress,ss.in_progress_labels_zh],["待保留"+ss.pending_reserved,ss.pending_labels_zh],["部署顺序已过"+ss.deploy_passed,ss.deploy_passed_labels_zh],["部署顺序未到"+ss.deploy_not_yet,ss.deploy_not_yet_labels_zh]].map(function(g){return "<li>阶段汇总 · "+esc(g[0])+"："+g[1].map(esc).join("、")+"</li>";}).join("")+"<li>阶段汇总 · 当前第"+esc(ss.current_order)+"阶段："+esc(ss.current_label_zh)+" · 下一阶段："+esc(ss.next_label_zh)+"</li>"+"<li>阶段汇总总句 · "+esc(ss.summary_zh)+"</li>"+ss.summary_segments_zh.map(function(seg,i){return "<li>阶段汇总分段"+(i+1)+"/"+esc(ss.summary_segment_count)+" · "+esc(ss.summary_segment_kinds_zh[i])+"："+esc(seg)+"</li>";}).join("")+"<li>阶段汇总分段种类 · 共"+esc(ss.summary_segment_kind_distinct_count)+"类各一段</li>";
    return '<div class="all-development-acceptance"><h3>全部开发验收</h3><p>记录 '+esc(r.record_date)+' · 已收尾 '+esc(r.settled_count)+' 件 · 骨架已成（2026-12-22）· 器官在长（2026-12-22） · 当前阶段 驾驶舱与会员收尾 · 下一阶段部署 · 收入待保留 · 全部开发完才部署 · 待掌舵人 '+esc(r.pending_count)+' 件（部署/定价/付费/通话）· 具名阻断 '+esc(r.blockers.length)+' 件 · 直营无代理 · 候选份额未定版（运行40/开发30/储备20/店主10）· 未部署, 价格待定</p><ul>'+summaryRows+"</ul><ul>"+stageRows+"</ul><ul>"+directRows+"</ul><ul>"+rows+"</ul></div>";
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
      el.innerHTML='<div class="row"><span>全部开发验收暂不可用，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent="全部开发验收数据异常，已拦截显示";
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
