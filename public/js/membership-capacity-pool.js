// Capacity pool client: admin-only unified CF pool metering.
// Bad price / separate-pool claim / burned paid capacity throws
// fail-closed; non-admin (admin_only) shows 暂不可用 honestly.
// Usage source not wired yet: mount meters an empty pool and
// labels it, never fakes usage.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function bad(){throw new Error("bad_capacity_pool_response");}
  function int0(n){return typeof n==="number"&&Number.isInteger(n)&&n>=0;}
  // Exact response shape: ghost sellable/can_deploy/transactions
  // keys (top level or nested) rode through and rendered as if
  // this face claimed sale/deployment. Declared keys only,
  // fail-closed; price=null, purchasable=false pinned below.
  var TOP_KEYS=["ok","pool_scope","paid_users_separate_pool","per_user_quota","allocation","logical_committed_bytes",
    "physical_used_bytes","physical_reserved_bytes","oversubscription_ratio","repo_count","repos_by_tier",
    "used_bytes_by_tier","used_share_by_tier","pool_share_by_tier","avg_used_bytes_by_tier","dominant_tier",
    "dominant_tiers","dominant_tie","dominant_used_bytes","dominant_margin_bytes","runner_up_tiers",
    "runner_up_used_bytes","dominant_margin_share_of_used","non_dominant_used_bytes",
    "dominant_margin_vs_rest_bytes","dominant_exceeds_rest","non_dominant_tiers","non_dominant_share_of_used",
    "non_dominant_share_of_pool","dominant_share_of_pool","dominant_tiers_combined_used_bytes",
    "dominant_tiers_combined_share_of_pool","dominant_tiers_combined_share_of_used",
    "dominant_margin_vs_rest_share_of_used","outside_dominant_tiers","outside_dominant_used_bytes",
    "outside_dominant_share_of_used","outside_dominant_share_of_pool",
    "dominant_tiers_combined_margin_vs_outside_bytes","dominant_tiers_combined_margin_vs_outside_share_of_used",
    "dominant_tiers_combined_margin_vs_outside_share_of_pool",
    "dominant_tiers_combined_margin_vs_outside_share_of_outside",
    "dominant_tiers_combined_margin_vs_outside_share_of_combined","dominant_tiers_combined_exceeds_outside",
    "non_dominant_breakdown","outside_dominant_breakdown","repo_headroom","logical_vs_pool_ratio","used_bytes",
    "pool_free_bytes","pool_free_bytes_configured","pool_max_repos","pool_max_repos_configured",
    "pool_free_ops_per_day_configured","pool_repo_cap_bytes_configured","free_quota_bytes",
    "free_quota_bytes_configured","pool_warn_ratio","pool_warn_ratio_configured","headroom_bytes","overage_bytes",
    "utilization_ratio","ops_used_today","ops_budget_per_day","ops_headroom_today","ops_state","repos_state",
    "warn_threshold_bytes","ops_warn_threshold_today","repo_warn_threshold","warn_buffer_bytes",
    "ops_warn_buffer_today","repo_warn_buffer","warn_buffer_share","warn_threshold_share","warn_no_early_legs",
    "warn_no_early_count","warn_buffer_remaining_bytes","ops_warn_buffer_remaining_today",
    "repo_warn_buffer_remaining","warn_buffer_consumed_share","warn_buffer_exhausted_legs",
    "warn_buffer_exhausted_count","warn_buffer_remaining_share","warn_buffer_most_consumed_leg",
    "warn_buffer_most_consumed_share","warn_buffer_least_consumed_leg","warn_buffer_least_consumed_share",
    "warn_buffer_untouched_legs","warn_buffer_untouched_count","warn_buffer_partial_legs",
    "warn_buffer_partial_count","warn_headroom_bytes","ops_warn_headroom_today","repo_warn_headroom",
    "warn_excess_bytes","ops_warn_excess_today","repo_warn_excess","warn_legs_past","warn_legs_past_count",
    "warn_excess_share","warn_worst_leg","warn_worst_excess_share","warn_legs_past_share","warn_legs_remaining",
    "warn_legs_remaining_count","warn_headroom_share","warn_closest_leg","warn_closest_headroom_share","state",
    "admission_new_free_repo","admission_blockers","admission_queue_guidance","admission_queue_summary",
    "pool_repo_cap_bytes","largest_repo_bytes","repos_at_cap","paid_coverage_required","paid_coverage_legs",
    "paid_coverage_summary_zh","overage_storage_cents_per_gb_month",
    "overage_storage_cents_per_gb_month_configured","overage_ops_cents_per_thousand",
    "overage_ops_cents_per_thousand_configured","overage_storage_cost_cents_per_month","ops_overage_today",
    "ops_overage_cost_cents_today","overage_total_estimated_cents_per_month","overage_ops_cost_cents_per_month",
    "overage_storage_cost_share_of_total","overage_ops_cost_share_of_total","overage_dominant_cost_leg",
    "overage_cost_summary_zh","monthly_revenue_cents","overage_income_coverage_state","overage_income_covered",
    "overage_income_coverage_ratio","overage_income_shortfall_cents_per_month",
    "overage_income_surplus_cents_per_month","overage_cost_share_of_revenue","overage_income_net_cents_per_month",
    "overage_income_net_cents_per_year","overage_break_even_monthly_revenue_cents",
    "overage_break_even_cents_per_expanded_repo_month","overage_income_shortfall_cents_per_expanded_repo_month",
    "monthly_revenue_cents_per_expanded_repo","overage_income_surplus_cents_per_expanded_repo_month",
    "overage_income_net_cents_per_expanded_repo_month",
    "overage_break_even_whole_cents_per_expanded_repo_month",
    "overage_income_shortfall_whole_cents_per_expanded_repo_month",
    "overage_break_even_whole_cents_collected_cents_per_month",
    "overage_break_even_whole_cents_rounding_surplus_cents_per_month",
    "overage_income_shortfall_whole_cents_collected_cents_per_month",
    "overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month",
    "overage_break_even_expanded_repo_count","overage_additional_expanded_repos_needed","overage_expanded_repo_margin","overage_expanded_repo_margin_share","overage_revenue_cushion_share","overage_cost_cushion_share","overage_storage_leg_alone_income_covered","overage_storage_leg_alone_shortfall_cents_per_month","overage_ops_leg_alone_income_covered","overage_ops_leg_alone_shortfall_cents_per_month","overage_storage_leg_alone_surplus_cents_per_month","overage_ops_leg_alone_surplus_cents_per_month","overage_storage_leg_alone_coverage_ratio","overage_ops_leg_alone_coverage_ratio",
    "overage_income_coverage_summary_zh",
    "paid_capacity_burned","price","purchasable"];
  var TIER_KEYS=["free","expanded","admin"];
  var LEG_KEYS=["pool","ops","repos"];
  var QS_KEYS=["admission_capacity_now","admission_capacity_limiting_legs","admission_capacity_after_ops_reset","admission_capacity_after_ops_reset_limiting_legs","admission_capacity_gain_after_ops_reset","admission_capacity_gain_share_of_tomorrow","admission_capacity_gain_growth_vs_now","admission_capacity_gain_growth_state","queued","blocker_count","actions","all_blockers_must_clear","upgrade_alone_admits","retry_next_day_alone_admits","space_shortfall_bytes","repo_slots_to_free","clearing_horizon","ops_excess_today","ops_reduction_needed_today","blockers_after_ops_reset","blockers_after_release_or_upgrade","admits_after_ops_reset","admits_after_release_or_upgrade","remaining_after_ops_reset","remaining_after_release_or_upgrade"];
  function exactKeys(o,keys){
    if(!o||typeof o!=="object"||Array.isArray(o))return false;
    var ks=Object.keys(o);
    return ks.length===keys.length&&ks.every(function(k,i){return k===keys[i];});
  }
  function validateCapacityPool(r){
    if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)bad();
    if(!exactKeys(r,TOP_KEYS))bad();
    if(!exactKeys(r.repos_by_tier,TIER_KEYS)||!exactKeys(r.used_bytes_by_tier,TIER_KEYS)||
       !exactKeys(r.used_share_by_tier,TIER_KEYS)||!exactKeys(r.pool_share_by_tier,TIER_KEYS)||
       !exactKeys(r.avg_used_bytes_by_tier,TIER_KEYS))bad();
    if(!exactKeys(r.warn_buffer_share,LEG_KEYS)||!exactKeys(r.warn_threshold_share,LEG_KEYS)||
       !exactKeys(r.warn_buffer_consumed_share,LEG_KEYS)||
       !exactKeys(r.warn_buffer_remaining_share,LEG_KEYS)||
       !exactKeys(r.warn_excess_share,LEG_KEYS)||
       !exactKeys(r.warn_headroom_share,LEG_KEYS))bad();
    if(!exactKeys(r.admission_queue_summary,QS_KEYS)||
       !exactKeys(r.admission_queue_summary.remaining_after_ops_reset,
         ["space_shortfall_bytes","repo_slots_to_free"])||
       !exactKeys(r.admission_queue_summary.remaining_after_release_or_upgrade,
         ["ops_excess_today","ops_reduction_needed_today"]))bad();
    if(!Array.isArray(r.admission_queue_guidance)||
       r.admission_queue_guidance.some(function(g){
         return !exactKeys(g,["blocker","action","retry"]);}))bad();
    if(!Array.isArray(r.non_dominant_breakdown)||
       r.non_dominant_breakdown.some(function(b){
         return !exactKeys(b,["tier","used_bytes","share_of_used","share_of_rest","share_of_pool"]);})||
       !Array.isArray(r.outside_dominant_breakdown)||
       r.outside_dominant_breakdown.some(function(b){
         return !exactKeys(b,["tier","used_bytes","share_of_used","share_of_outside","share_of_pool"]);}))bad();
    if(r.pool_scope!=="cf_account_unified"||r.paid_users_separate_pool!==false)bad();
    if(r.allocation!=="pooled_logical_reuse"||r.physical_reserved_bytes!==0||r.paid_capacity_burned!==false)bad();
    if(r.per_user_quota!=="logical_membership_tier")bad();
    if(!int0(r.pool_free_bytes)||r.pool_free_bytes===0||r.pool_free_bytes>1000000000000000||typeof r.pool_free_bytes_configured!=="boolean"||!int0(r.used_bytes)||r.used_bytes>9007199254740991||!int0(r.headroom_bytes))bad();
    if(r.physical_used_bytes!==r.used_bytes||!int0(r.overage_bytes))bad();
    if(r.headroom_bytes!==Math.max(r.pool_free_bytes-r.used_bytes,0))bad();
    if(r.overage_bytes!==Math.max(r.used_bytes-r.pool_free_bytes,0))bad();
    if(typeof r.utilization_ratio!=="number"||!Number.isFinite(r.utilization_ratio)||
       Math.abs(r.utilization_ratio-r.used_bytes/r.pool_free_bytes)>1e-9)bad();
    if(typeof r.pool_warn_ratio!=="number"||!Number.isFinite(r.pool_warn_ratio)||r.pool_warn_ratio<=0||r.pool_warn_ratio>1||typeof r.pool_warn_ratio_configured!=="boolean")bad();
    var wantState=r.overage_bytes>0?"over_free_pool":r.utilization_ratio>=r.pool_warn_ratio?"warn":"ok";
    if(r.state!==wantState)bad();
    if(!int0(r.repo_count)||!int0(r.ops_used_today)||r.ops_used_today>1000000000||!int0(r.ops_budget_per_day)||r.ops_budget_per_day===0||r.ops_budget_per_day>1000000000000||typeof r.pool_free_ops_per_day_configured!=="boolean")bad();
    if(!int0(r.pool_max_repos)||r.pool_max_repos===0||r.pool_max_repos>1000000000||typeof r.pool_max_repos_configured!=="boolean"||!int0(r.free_quota_bytes)||r.free_quota_bytes===0||r.free_quota_bytes>1000000000000000||typeof r.free_quota_bytes_configured!=="boolean"||typeof r.pool_repo_cap_bytes_configured!=="boolean")bad();
    var t=r.repos_by_tier;
    if(!t||!int0(t.free)||!int0(t.expanded)||!int0(t.admin)||
       t.free+t.expanded+t.admin!==r.repo_count)bad();
    if(r.logical_committed_bytes!==null&&(!int0(r.logical_committed_bytes)||r.logical_committed_bytes>9007199254740991))bad();
    var u=r.used_bytes_by_tier;
    if(!u||!int0(u.free)||!int0(u.expanded)||!int0(u.admin)||
       u.free+u.expanded+u.admin!==r.used_bytes)bad();
    if(r.repo_headroom!==Math.max(r.pool_max_repos-r.repo_count,0))bad();
    if(r.ops_headroom_today!==Math.max(r.ops_budget_per_day-r.ops_used_today,0))bad();
    var wantOps=r.ops_used_today>=r.ops_budget_per_day?"exhausted":r.ops_used_today>=r.ops_budget_per_day*r.pool_warn_ratio?"warn":"ok";
    if(r.ops_state!==wantOps)bad();
    var wantRepos=r.repo_count>=r.pool_max_repos?"full":r.repo_count>=r.pool_max_repos*r.pool_warn_ratio?"warn":"ok";
    if(r.repos_state!==wantRepos)bad();
    if(r.warn_threshold_bytes!==Math.ceil(r.pool_free_bytes*r.pool_warn_ratio)||r.ops_warn_threshold_today!==Math.ceil(r.ops_budget_per_day*r.pool_warn_ratio)||r.repo_warn_threshold!==Math.ceil(r.pool_max_repos*r.pool_warn_ratio))bad();
    if(r.warn_buffer_bytes!==r.pool_free_bytes-r.warn_threshold_bytes||r.ops_warn_buffer_today!==r.ops_budget_per_day-r.ops_warn_threshold_today||r.repo_warn_buffer!==r.pool_max_repos-r.repo_warn_threshold)bad();
    var wantBufShare={pool:r.warn_buffer_bytes/r.pool_free_bytes,ops:r.ops_warn_buffer_today/r.ops_budget_per_day,repos:r.repo_warn_buffer/r.pool_max_repos};
    var wantThrShare={pool:r.warn_threshold_bytes/r.pool_free_bytes,ops:r.ops_warn_threshold_today/r.ops_budget_per_day,repos:r.repo_warn_threshold/r.pool_max_repos};
    if(!r.warn_buffer_share||!r.warn_threshold_share||["pool","ops","repos"].some(function(k){return typeof r.warn_buffer_share[k]!=="number"||Math.abs(r.warn_buffer_share[k]-wantBufShare[k])>1e-9||typeof r.warn_threshold_share[k]!=="number"||Math.abs(r.warn_threshold_share[k]-wantThrShare[k])>1e-9;}))bad();
    var wantNoEarly=[];if(r.warn_threshold_bytes>=r.pool_free_bytes)wantNoEarly.push("pool");if(r.ops_warn_threshold_today>=r.ops_budget_per_day)wantNoEarly.push("ops");if(r.repo_warn_threshold>=r.pool_max_repos)wantNoEarly.push("repos");
    if(JSON.stringify(r.warn_no_early_legs)!==JSON.stringify(wantNoEarly)||r.warn_no_early_count!==wantNoEarly.length)bad();
    var wantBufRem={pool:Math.max(r.warn_buffer_bytes-Math.max(r.used_bytes-r.warn_threshold_bytes,0),0),ops:Math.max(r.ops_warn_buffer_today-Math.max(r.ops_used_today-r.ops_warn_threshold_today,0),0),repos:Math.max(r.repo_warn_buffer-Math.max(r.repo_count-r.repo_warn_threshold,0),0)};
    if(r.warn_buffer_remaining_bytes!==wantBufRem.pool||r.ops_warn_buffer_remaining_today!==wantBufRem.ops||r.repo_warn_buffer_remaining!==wantBufRem.repos)bad();
    var wantConsumed={pool:r.warn_buffer_bytes>0?Math.max(r.used_bytes-r.warn_threshold_bytes,0)/r.warn_buffer_bytes:null,ops:r.ops_warn_buffer_today>0?Math.max(r.ops_used_today-r.ops_warn_threshold_today,0)/r.ops_warn_buffer_today:null,repos:r.repo_warn_buffer>0?Math.max(r.repo_count-r.repo_warn_threshold,0)/r.repo_warn_buffer:null};
    if(!r.warn_buffer_consumed_share||["pool","ops","repos"].some(function(k){return wantConsumed[k]===null?r.warn_buffer_consumed_share[k]!==null:typeof r.warn_buffer_consumed_share[k]!=="number"||Math.abs(r.warn_buffer_consumed_share[k]-wantConsumed[k])>1e-9;}))bad();
    var wantExhausted=[];if(r.used_bytes>=r.pool_free_bytes)wantExhausted.push("pool");if(r.ops_used_today>=r.ops_budget_per_day)wantExhausted.push("ops");if(r.repo_count>=r.pool_max_repos)wantExhausted.push("repos");
    if(JSON.stringify(r.warn_buffer_exhausted_legs)!==JSON.stringify(wantExhausted)||r.warn_buffer_exhausted_count!==wantExhausted.length)bad();
    var wantBufRemShare={pool:r.warn_buffer_bytes>0?wantBufRem.pool/r.warn_buffer_bytes:null,ops:r.ops_warn_buffer_today>0?wantBufRem.ops/r.ops_warn_buffer_today:null,repos:r.repo_warn_buffer>0?wantBufRem.repos/r.repo_warn_buffer:null};
    if(!r.warn_buffer_remaining_share||["pool","ops","repos"].some(function(k){return wantBufRemShare[k]===null?r.warn_buffer_remaining_share[k]!==null:typeof r.warn_buffer_remaining_share[k]!=="number"||Math.abs(r.warn_buffer_remaining_share[k]-wantBufRemShare[k])>1e-9;}))bad();
    var wantMost=null,wantMostShare=0;["pool","ops","repos"].forEach(function(k){if(wantConsumed[k]!==null&&wantConsumed[k]>wantMostShare){wantMost=k;wantMostShare=wantConsumed[k];}});
    if(r.warn_buffer_most_consumed_leg!==wantMost||typeof r.warn_buffer_most_consumed_share!=="number"||Math.abs(r.warn_buffer_most_consumed_share-wantMostShare)>1e-9)bad();
    var wantLeast=null,wantLeastShare=null;["pool","ops","repos"].forEach(function(k){if(wantConsumed[k]!==null&&(wantLeastShare===null||wantConsumed[k]<wantLeastShare)){wantLeast=k;wantLeastShare=wantConsumed[k];}});
    if(r.warn_buffer_least_consumed_leg!==wantLeast||(wantLeastShare===null?r.warn_buffer_least_consumed_share!==null:typeof r.warn_buffer_least_consumed_share!=="number"||Math.abs(r.warn_buffer_least_consumed_share-wantLeastShare)>1e-9))bad();
    var wantUntouched=[];if(r.warn_buffer_bytes>0&&r.used_bytes<=r.warn_threshold_bytes)wantUntouched.push("pool");if(r.ops_warn_buffer_today>0&&r.ops_used_today<=r.ops_warn_threshold_today)wantUntouched.push("ops");if(r.repo_warn_buffer>0&&r.repo_count<=r.repo_warn_threshold)wantUntouched.push("repos");
    if(JSON.stringify(r.warn_buffer_untouched_legs)!==JSON.stringify(wantUntouched)||r.warn_buffer_untouched_count!==wantUntouched.length)bad();
    var wantPartial=[];if(r.warn_buffer_bytes>0&&r.used_bytes>r.warn_threshold_bytes&&r.used_bytes<r.pool_free_bytes)wantPartial.push("pool");if(r.ops_warn_buffer_today>0&&r.ops_used_today>r.ops_warn_threshold_today&&r.ops_used_today<r.ops_budget_per_day)wantPartial.push("ops");if(r.repo_warn_buffer>0&&r.repo_count>r.repo_warn_threshold&&r.repo_count<r.pool_max_repos)wantPartial.push("repos");
    if(JSON.stringify(r.warn_buffer_partial_legs)!==JSON.stringify(wantPartial)||r.warn_buffer_partial_count!==wantPartial.length)bad();
    if(r.warn_headroom_bytes!==Math.max(Math.ceil(r.pool_free_bytes*r.pool_warn_ratio)-r.used_bytes,0))bad();
    if(r.ops_warn_headroom_today!==Math.max(Math.ceil(r.ops_budget_per_day*r.pool_warn_ratio)-r.ops_used_today,0))bad();
    if(r.repo_warn_headroom!==Math.max(Math.ceil(r.pool_max_repos*r.pool_warn_ratio)-r.repo_count,0))bad();
    if(r.warn_excess_bytes!==Math.max(r.used_bytes-Math.ceil(r.pool_free_bytes*r.pool_warn_ratio),0))bad();
    if(r.ops_warn_excess_today!==Math.max(r.ops_used_today-Math.ceil(r.ops_budget_per_day*r.pool_warn_ratio),0))bad();
    if(r.repo_warn_excess!==Math.max(r.repo_count-Math.ceil(r.pool_max_repos*r.pool_warn_ratio),0))bad();
    var wantPast=[];if(r.used_bytes>=Math.ceil(r.pool_free_bytes*r.pool_warn_ratio))wantPast.push("pool");if(r.ops_used_today>=Math.ceil(r.ops_budget_per_day*r.pool_warn_ratio))wantPast.push("ops");if(r.repo_count>=Math.ceil(r.pool_max_repos*r.pool_warn_ratio))wantPast.push("repos");
    if(JSON.stringify(r.warn_legs_past)!==JSON.stringify(wantPast)||r.warn_legs_past_count!==wantPast.length)bad();
    var wantShare={pool:r.warn_excess_bytes/r.pool_free_bytes,ops:r.ops_warn_excess_today/r.ops_budget_per_day,repos:r.repo_warn_excess/r.pool_max_repos};
    if(!r.warn_excess_share||["pool","ops","repos"].some(function(k){return typeof r.warn_excess_share[k]!=="number"||Math.abs(r.warn_excess_share[k]-wantShare[k])>1e-9;}))bad();
    var wantWorst=wantPast.length===0?null:wantPast.reduce(function(a,b){return wantShare[b]>wantShare[a]?b:a;});
    if(r.warn_worst_leg!==wantWorst||typeof r.warn_worst_excess_share!=="number"||Math.abs(r.warn_worst_excess_share-Math.max(wantShare.pool,wantShare.ops,wantShare.repos))>1e-9)bad();
    var wantRemaining=["pool","ops","repos"].filter(function(k){return wantPast.indexOf(k)<0;});
    var wantHeadShare={pool:r.warn_headroom_bytes/r.pool_free_bytes,ops:r.ops_warn_headroom_today/r.ops_budget_per_day,repos:r.repo_warn_headroom/r.pool_max_repos};
    var wantClosest=wantRemaining.length===0?null:wantRemaining.reduce(function(a,b){return wantHeadShare[b]<wantHeadShare[a]?b:a;});
    if(typeof r.warn_legs_past_share!=="number"||Math.abs(r.warn_legs_past_share-wantPast.length/3)>1e-9||
       JSON.stringify(r.warn_legs_remaining)!==JSON.stringify(wantRemaining)||
       r.warn_legs_remaining_count!==wantRemaining.length||
       !r.warn_headroom_share||["pool","ops","repos"].some(function(k){return typeof r.warn_headroom_share[k]!=="number"||Math.abs(r.warn_headroom_share[k]-wantHeadShare[k])>1e-9;})||
       r.warn_closest_leg!==wantClosest||
       (wantClosest===null?r.warn_closest_headroom_share!==null:
         typeof r.warn_closest_headroom_share!=="number"||Math.abs(r.warn_closest_headroom_share-wantHeadShare[wantClosest])>1e-9))bad();
    var wantOver=(r.logical_committed_bytes!==null&&r.used_bytes>0)?
      r.logical_committed_bytes/r.used_bytes:null;
    if(wantOver===null?r.oversubscription_ratio!==null:
       typeof r.oversubscription_ratio!=="number"||
       Math.abs(r.oversubscription_ratio-wantOver)>1e-9)bad();
    var wantVs=r.logical_committed_bytes!==null?
      r.logical_committed_bytes/r.pool_free_bytes:null;
    if(wantVs===null?r.logical_vs_pool_ratio!==null:
       typeof r.logical_vs_pool_ratio!=="number"||
       Math.abs(r.logical_vs_pool_ratio-wantVs)>1e-9)bad();
    var tiers=["free","expanded","admin"];
    for(var i=0;i<3;i++){var k=tiers[i];
      var wantUsed=r.used_bytes>0?u[k]/r.used_bytes:0;
      if(!r.used_share_by_tier||typeof r.used_share_by_tier[k]!=="number"||
         Math.abs(r.used_share_by_tier[k]-wantUsed)>1e-9)bad();
      if(!r.pool_share_by_tier||typeof r.pool_share_by_tier[k]!=="number"||
         Math.abs(r.pool_share_by_tier[k]-u[k]/r.pool_free_bytes)>1e-9)bad();
      var wantAvg=t[k]>0?u[k]/t[k]:null;
      if(!r.avg_used_bytes_by_tier||(wantAvg===null?r.avg_used_bytes_by_tier[k]!==null:
         typeof r.avg_used_bytes_by_tier[k]!=="number"||
         Math.abs(r.avg_used_bytes_by_tier[k]-wantAvg)>1e-9))bad();
    }
    var maxUsed=Math.max(u.free,u.expanded,u.admin);
    var wantTiers=r.used_bytes===0?[]:tiers.filter(function(k){return u[k]===maxUsed;});
    // dominant_tier must be tiers[0], not an arbitrary winner.
    if(r.dominant_tier!==(wantTiers[0]||null))bad();
    if(!Array.isArray(r.dominant_tiers)||
       r.dominant_tiers.length!==wantTiers.length||
       r.dominant_tiers.some(function(k,i){return k!==wantTiers[i];})||
       r.dominant_tie!==(wantTiers.length>1))bad();
    var sortedUsed=[u.free,u.expanded,u.admin].sort(function(a,b){return b-a;});
    if(r.used_bytes===0?(r.dominant_used_bytes!==null||r.dominant_margin_bytes!==null):
       (r.dominant_used_bytes!==sortedUsed[0]||
        r.dominant_margin_bytes!==sortedUsed[0]-sortedUsed[1]))bad();
    var wantRunner=r.used_bytes===0?[]:tiers.filter(function(k){
      return u[k]===sortedUsed[1]&&wantTiers.indexOf(k)<0;});
    if(!Array.isArray(r.runner_up_tiers)||
       r.runner_up_tiers.length!==wantRunner.length||
       r.runner_up_tiers.some(function(k,i){return k!==wantRunner[i];}))bad();
    if(r.used_bytes===0?(r.runner_up_used_bytes!==null||
         r.dominant_margin_share_of_used!==null):
       (r.runner_up_used_bytes!==sortedUsed[1]||
        typeof r.dominant_margin_share_of_used!=="number"||
        Math.abs(r.dominant_margin_share_of_used-
          (sortedUsed[0]-sortedUsed[1])/r.used_bytes)>1e-9))bad();
    if(r.used_bytes===0?(r.non_dominant_used_bytes!==null||
         r.dominant_margin_vs_rest_bytes!==null||r.dominant_exceeds_rest!==null):
       (r.non_dominant_used_bytes!==r.used_bytes-sortedUsed[0]||
        r.dominant_margin_vs_rest_bytes!==sortedUsed[0]-(r.used_bytes-sortedUsed[0])||
        r.dominant_exceeds_rest!==(sortedUsed[0]>r.used_bytes-sortedUsed[0])))bad();
    var wantRest=r.used_bytes===0?[]:tiers.filter(function(k){return k!==wantTiers[0];});
    if(!Array.isArray(r.non_dominant_tiers)||
       r.non_dominant_tiers.length!==wantRest.length||
       r.non_dominant_tiers.some(function(k,i){return k!==wantRest[i];}))bad();
    if(r.used_bytes===0?(r.non_dominant_share_of_used!==null||
         r.non_dominant_share_of_pool!==null||
         r.dominant_share_of_pool!==null||
         r.dominant_tiers_combined_used_bytes!==null||
         r.dominant_tiers_combined_share_of_pool!==null||
         r.dominant_tiers_combined_share_of_used!==null||
         r.dominant_margin_vs_rest_share_of_used!==null):
       (typeof r.non_dominant_share_of_used!=="number"||
        Math.abs(r.non_dominant_share_of_used-(r.used_bytes-sortedUsed[0])/r.used_bytes)>1e-9||
        typeof r.non_dominant_share_of_pool!=="number"||
        Math.abs(r.non_dominant_share_of_pool-(r.used_bytes-sortedUsed[0])/r.pool_free_bytes)>1e-9||
        typeof r.dominant_share_of_pool!=="number"||
        Math.abs(r.dominant_share_of_pool-sortedUsed[0]/r.pool_free_bytes)>1e-9||
        r.dominant_tiers_combined_used_bytes!==sortedUsed[0]*wantTiers.length||
        typeof r.dominant_tiers_combined_share_of_pool!=="number"||
        Math.abs(r.dominant_tiers_combined_share_of_pool-
          sortedUsed[0]*wantTiers.length/r.pool_free_bytes)>1e-9||
        typeof r.dominant_tiers_combined_share_of_used!=="number"||
        Math.abs(r.dominant_tiers_combined_share_of_used-
          sortedUsed[0]*wantTiers.length/r.used_bytes)>1e-9||
        typeof r.dominant_margin_vs_rest_share_of_used!=="number"||
        Math.abs(r.dominant_margin_vs_rest_share_of_used-
          (sortedUsed[0]-(r.used_bytes-sortedUsed[0]))/r.used_bytes)>1e-9))bad();
    var wantOutside=r.used_bytes===0?[]:tiers.filter(function(k){return wantTiers.indexOf(k)<0;});
    var combinedUsed=sortedUsed[0]*wantTiers.length;
    var outsideUsed=r.used_bytes-combinedUsed;
    if(!Array.isArray(r.outside_dominant_tiers)||
       r.outside_dominant_tiers.length!==wantOutside.length||
       r.outside_dominant_tiers.some(function(k,i){return k!==wantOutside[i];}))bad();
    if(r.used_bytes===0?(r.outside_dominant_used_bytes!==null||
         r.outside_dominant_share_of_used!==null||
         r.outside_dominant_share_of_pool!==null||
         r.dominant_tiers_combined_margin_vs_outside_bytes!==null||
         r.dominant_tiers_combined_margin_vs_outside_share_of_used!==null||
         r.dominant_tiers_combined_margin_vs_outside_share_of_pool!==null||
         r.dominant_tiers_combined_margin_vs_outside_share_of_outside!==null||
         r.dominant_tiers_combined_margin_vs_outside_share_of_combined!==null||
         r.dominant_tiers_combined_exceeds_outside!==null):
       (r.outside_dominant_used_bytes!==outsideUsed||
        typeof r.outside_dominant_share_of_used!=="number"||
        Math.abs(r.outside_dominant_share_of_used-outsideUsed/r.used_bytes)>1e-9||
        typeof r.outside_dominant_share_of_pool!=="number"||
        Math.abs(r.outside_dominant_share_of_pool-outsideUsed/r.pool_free_bytes)>1e-9||
        r.dominant_tiers_combined_margin_vs_outside_bytes!==combinedUsed-outsideUsed||
        typeof r.dominant_tiers_combined_margin_vs_outside_share_of_used!=="number"||
        Math.abs(r.dominant_tiers_combined_margin_vs_outside_share_of_used-
          (combinedUsed-outsideUsed)/r.used_bytes)>1e-9||
        typeof r.dominant_tiers_combined_margin_vs_outside_share_of_pool!=="number"||
        Math.abs(r.dominant_tiers_combined_margin_vs_outside_share_of_pool-
          (combinedUsed-outsideUsed)/r.pool_free_bytes)>1e-9||
        (outsideUsed>0?(typeof r.dominant_tiers_combined_margin_vs_outside_share_of_outside!=="number"||
          Math.abs(r.dominant_tiers_combined_margin_vs_outside_share_of_outside-
            (combinedUsed-outsideUsed)/outsideUsed)>1e-9):
          r.dominant_tiers_combined_margin_vs_outside_share_of_outside!==null)||
        typeof r.dominant_tiers_combined_margin_vs_outside_share_of_combined!=="number"||
        Math.abs(r.dominant_tiers_combined_margin_vs_outside_share_of_combined-
          (combinedUsed-outsideUsed)/combinedUsed)>1e-9||
        r.dominant_tiers_combined_exceeds_outside!==(combinedUsed>outsideUsed)))bad();
    if(!Array.isArray(r.non_dominant_breakdown)||
       r.non_dominant_breakdown.length!==wantRest.length||
       r.non_dominant_breakdown.some(function(b,i){var k=wantRest[i];
         return !b||b.tier!==k||b.used_bytes!==r.used_bytes_by_tier[k]||
           typeof b.share_of_used!=="number"||
           Math.abs(b.share_of_used-(r.used_bytes===0?0:r.used_bytes_by_tier[k]/r.used_bytes))>1e-9||
           ((r.used_bytes-sortedUsed[0])>0?
             (typeof b.share_of_rest!=="number"||
              Math.abs(b.share_of_rest-r.used_bytes_by_tier[k]/(r.used_bytes-sortedUsed[0]))>1e-9):
             b.share_of_rest!==null)||
           typeof b.share_of_pool!=="number"||
           Math.abs(b.share_of_pool-r.used_bytes_by_tier[k]/r.pool_free_bytes)>1e-9;}))bad();
    if(!Array.isArray(r.outside_dominant_breakdown)||
       r.outside_dominant_breakdown.length!==wantOutside.length||
       r.outside_dominant_breakdown.some(function(b,i){var k=wantOutside[i];
         return !b||b.tier!==k||b.used_bytes!==r.used_bytes_by_tier[k]||
           typeof b.share_of_used!=="number"||
           Math.abs(b.share_of_used-r.used_bytes_by_tier[k]/r.used_bytes)>1e-9||
           (outsideUsed>0?
             (typeof b.share_of_outside!=="number"||
              Math.abs(b.share_of_outside-r.used_bytes_by_tier[k]/outsideUsed)>1e-9):
             b.share_of_outside!==null)||
           typeof b.share_of_pool!=="number"||
           Math.abs(b.share_of_pool-r.used_bytes_by_tier[k]/r.pool_free_bytes)>1e-9;}))bad();
    var wantAdm=r.repo_count<r.pool_max_repos&&r.headroom_bytes>=r.free_quota_bytes&&r.ops_used_today<r.ops_budget_per_day;
    if(r.admission_new_free_repo!==wantAdm)bad();
    var wantBlockers=[];
    if(r.repo_count>=r.pool_max_repos)wantBlockers.push("repo_count_full");
    if(r.pool_free_bytes-r.used_bytes<r.free_quota_bytes)wantBlockers.push("headroom_below_free_quota");
    if(r.ops_used_today>=r.ops_budget_per_day)wantBlockers.push("ops_exhausted");
    if(!Array.isArray(r.admission_blockers)||
       r.admission_blockers.length!==wantBlockers.length||
       r.admission_blockers.some(function(b,i){return b!==wantBlockers[i];}))bad();
    var wantGuidance=wantBlockers.map(function(b){return b==="ops_exhausted"?
      {blocker:b,action:"retry_next_day",retry:"ops_daily_reset"}:
      {blocker:b,action:"upgrade_or_wait",retry:"after_space_release"};});
    if(!Array.isArray(r.admission_queue_guidance)||
       r.admission_queue_guidance.length!==wantGuidance.length||
       r.admission_queue_guidance.some(function(g,i){return !g||g.blocker!==wantGuidance[i].blocker||
         g.action!==wantGuidance[i].action||g.retry!==wantGuidance[i].retry;}))bad();
    var qs=r.admission_queue_summary;
    var capLegs=[["repo_slots",Math.max(r.pool_max_repos-r.repo_count,0)],
      ["space",Math.floor(r.headroom_bytes/r.free_quota_bytes)],
      ["ops_today",Math.max(r.ops_budget_per_day-r.ops_used_today,0)]];
    var wantCap=Math.min(capLegs[0][1],capLegs[1][1],capLegs[2][1]);
    var wantCapLegs=capLegs.filter(function(l){return l[1]===wantCap;}).map(function(l){return l[0];});
    if(!qs||qs.admission_capacity_now!==wantCap||
       JSON.stringify(qs.admission_capacity_limiting_legs)!==JSON.stringify(wantCapLegs))bad();
    var capLegsReset=[capLegs[0],capLegs[1],["ops_today",r.ops_budget_per_day]];
    var wantCapReset=Math.min(capLegsReset[0][1],capLegsReset[1][1],capLegsReset[2][1]);
    var wantCapResetLegs=capLegsReset.filter(function(l){return l[1]===wantCapReset;}).map(function(l){return l[0];});
    if(qs.admission_capacity_after_ops_reset!==wantCapReset||
       JSON.stringify(qs.admission_capacity_after_ops_reset_limiting_legs)!==JSON.stringify(wantCapResetLegs)||
       qs.admission_capacity_gain_after_ops_reset!==wantCapReset-wantCap||
       qs.admission_capacity_gain_share_of_tomorrow!==(wantCapReset>0?(wantCapReset-wantCap)/wantCapReset:null)||
       qs.admission_capacity_gain_growth_vs_now!==(wantCap>0?(wantCapReset-wantCap)/wantCap:null)||
       qs.admission_capacity_gain_growth_state!==(wantCap>0?"computed":wantCapReset>0?"from_zero":"still_zero"))bad();
    var wantActions=[];wantGuidance.forEach(function(g){if(wantActions.indexOf(g.action)<0)wantActions.push(g.action);});
    if(!qs||qs.queued!==(wantBlockers.length>0)||qs.blocker_count!==wantBlockers.length||
       JSON.stringify(qs.actions)!==JSON.stringify(wantActions)||
       qs.all_blockers_must_clear!==(wantBlockers.length>1)||
       qs.upgrade_alone_admits!==(wantBlockers.length>0&&wantBlockers.indexOf("ops_exhausted")<0)||
       qs.retry_next_day_alone_admits!==(wantBlockers.length===1&&wantBlockers[0]==="ops_exhausted")||
       qs.space_shortfall_bytes!==(wantBlockers.indexOf("headroom_below_free_quota")>=0?r.free_quota_bytes-(r.pool_free_bytes-r.used_bytes):0)||
       qs.repo_slots_to_free!==(wantBlockers.indexOf("repo_count_full")>=0?r.repo_count-(r.pool_max_repos-1):0)||
       qs.clearing_horizon!==(wantBlockers.length===0?"none":
         wantBlockers.indexOf("ops_exhausted")>=0&&wantBlockers.length>1?"next_day_and_release":
         wantBlockers.indexOf("ops_exhausted")>=0?"next_day_reset":"release_or_upgrade")||
       qs.ops_excess_today!==Math.max(r.ops_used_today-r.ops_budget_per_day,0)||
       qs.ops_reduction_needed_today!==Math.max(r.ops_used_today-(r.ops_budget_per_day-1),0)||
       JSON.stringify(qs.blockers_after_ops_reset)!==JSON.stringify(wantBlockers.filter(function(b){return b!=="ops_exhausted";}))||
       JSON.stringify(qs.blockers_after_release_or_upgrade)!==JSON.stringify(wantBlockers.filter(function(b){return b==="ops_exhausted";}))||
       qs.admits_after_ops_reset!==wantBlockers.every(function(b){return b==="ops_exhausted";})||
       qs.admits_after_release_or_upgrade!==(wantBlockers.indexOf("ops_exhausted")<0)||
       !qs.remaining_after_ops_reset||
       qs.remaining_after_ops_reset.space_shortfall_bytes!==(wantBlockers.indexOf("headroom_below_free_quota")>=0?r.free_quota_bytes-(r.pool_free_bytes-r.used_bytes):0)||
       qs.remaining_after_ops_reset.repo_slots_to_free!==(wantBlockers.indexOf("repo_count_full")>=0?r.repo_count-(r.pool_max_repos-1):0)||
       !qs.remaining_after_release_or_upgrade||
       qs.remaining_after_release_or_upgrade.ops_excess_today!==(wantBlockers.indexOf("ops_exhausted")>=0?Math.max(r.ops_used_today-r.ops_budget_per_day,0):0)||
       qs.remaining_after_release_or_upgrade.ops_reduction_needed_today!==(wantBlockers.indexOf("ops_exhausted")>=0?Math.max(r.ops_used_today-(r.ops_budget_per_day-1),0):0))bad();
    if(!int0(r.overage_storage_cents_per_gb_month)||r.overage_storage_cents_per_gb_month>1000000||typeof r.overage_storage_cents_per_gb_month_configured!=="boolean"||!int0(r.overage_ops_cents_per_thousand)||r.overage_ops_cents_per_thousand>1000000||typeof r.overage_ops_cents_per_thousand_configured!=="boolean")bad();
    var wantStorageCost=r.overage_bytes/1e9*r.overage_storage_cents_per_gb_month;
    var wantOpsOver=Math.max(r.ops_used_today-r.ops_budget_per_day,0);
    var wantOpsCost=wantOpsOver/1000*r.overage_ops_cents_per_thousand;
    if(typeof r.overage_storage_cost_cents_per_month!=="number"||Math.abs(r.overage_storage_cost_cents_per_month-wantStorageCost)>1e-9||r.ops_overage_today!==wantOpsOver||typeof r.ops_overage_cost_cents_today!=="number"||Math.abs(r.ops_overage_cost_cents_today-wantOpsCost)>1e-9||typeof r.overage_total_estimated_cents_per_month!=="number"||Math.abs(r.overage_total_estimated_cents_per_month-(wantStorageCost+wantOpsCost*30))>1e-9)bad();
    var wantCostZh=r.overage_bytes===0&&r.ops_used_today<=r.ops_budget_per_day?"无超额成本 · 免费池内":wantStorageCost+wantOpsCost*30===0?"有超额但费率全免 · 超额成本0美分 · 无需收入覆盖":"超额成本估算每月约"+(wantStorageCost+wantOpsCost*30).toFixed(1)+"美分 · 需收入覆盖（估算非账单）";
    if(r.overage_cost_summary_zh!==wantCostZh)bad();
    var wantCost=wantStorageCost+wantOpsCost*30;
    var wantLegs=[];if(wantStorageCost>0)wantLegs.push("storage");if(wantOpsCost>0)wantLegs.push("ops");
    var wantCovSummary=wantLegs.length===2?"需付费覆盖 · 储存超额+操作超额":wantLegs[0]==="storage"?"需付费覆盖 · 储存超额":wantLegs[0]==="ops"?"需付费覆盖 · 操作超额":"无需付费覆盖 · 无超额成本";
    if(r.paid_coverage_required!==(wantLegs.length>0)||JSON.stringify(r.paid_coverage_legs)!==JSON.stringify(wantLegs)||r.paid_coverage_summary_zh!==wantCovSummary)bad();
    if(!(r.monthly_revenue_cents===null||(int0(r.monthly_revenue_cents)&&r.monthly_revenue_cents<=1000000000000)))bad();
    var wantCovState=wantCost===0?"no_overage_cost":r.monthly_revenue_cents===null?"revenue_unknown":r.monthly_revenue_cents>=wantCost?"covered":"shortfall";
    var wantCovered=wantCost===0?true:r.monthly_revenue_cents===null?null:r.monthly_revenue_cents>=wantCost;
    var wantRatio=r.monthly_revenue_cents===null||wantCost===0?null:r.monthly_revenue_cents/wantCost;
    var wantShort=r.monthly_revenue_cents===null?null:Math.max(wantCost-r.monthly_revenue_cents,0);
    var wantSurplus=r.monthly_revenue_cents===null?null:Math.max(r.monthly_revenue_cents-wantCost,0);
    var wantCovZh=wantCost===0?"无超额成本 · 无需收入覆盖":r.monthly_revenue_cents===null?"超额成本需收入覆盖 · 月收入未知":r.monthly_revenue_cents>=wantCost?"收入已覆盖超额成本 · 每月余"+(r.monthly_revenue_cents-wantCost).toFixed(1)+"美分":"收入未覆盖超额成本 · 每月缺"+(wantCost-r.monthly_revenue_cents).toFixed(1)+"美分";
    if(r.overage_income_coverage_state!==wantCovState||r.overage_income_covered!==wantCovered||r.overage_income_coverage_summary_zh!==wantCovZh)bad();
    if(wantRatio===null?r.overage_income_coverage_ratio!==null:typeof r.overage_income_coverage_ratio!=="number"||Math.abs(r.overage_income_coverage_ratio-wantRatio)>1e-9)bad();
    if(wantShort===null?r.overage_income_shortfall_cents_per_month!==null:typeof r.overage_income_shortfall_cents_per_month!=="number"||Math.abs(r.overage_income_shortfall_cents_per_month-wantShort)>1e-9)bad();
    if(wantSurplus===null?r.overage_income_surplus_cents_per_month!==null:typeof r.overage_income_surplus_cents_per_month!=="number"||Math.abs(r.overage_income_surplus_cents_per_month-wantSurplus)>1e-9)bad();
    // Income burden (cost share / signed net / break-even) was
    // backend-only: tampered or missing values rendered as if
    // true. Pin exact vs revenue+cost, nulls honest.
    var wantShareRev=r.monthly_revenue_cents===null||r.monthly_revenue_cents===0?null:wantCost/r.monthly_revenue_cents;
    var wantNet=r.monthly_revenue_cents===null?null:r.monthly_revenue_cents-wantCost;
    if(wantShareRev===null?r.overage_cost_share_of_revenue!==null:typeof r.overage_cost_share_of_revenue!=="number"||Math.abs(r.overage_cost_share_of_revenue-wantShareRev)>1e-9)bad();
    if(wantNet===null?(r.overage_income_net_cents_per_month!==null||r.overage_income_net_cents_per_year!==null):typeof r.overage_income_net_cents_per_month!=="number"||Math.abs(r.overage_income_net_cents_per_month-wantNet)>1e-9||typeof r.overage_income_net_cents_per_year!=="number"||Math.abs(r.overage_income_net_cents_per_year-wantNet*12)>1e-9)bad();
    if(r.overage_break_even_monthly_revenue_cents!==Math.ceil(wantCost))bad();
    // Per-paid-repo break-even/shortfall: pin exact vs cost and
    // expanded count, nulls honest (no paid repos / unknown).
    var wantPerRepo=wantCost===0?0:r.repos_by_tier.expanded===0?null:wantCost/r.repos_by_tier.expanded;
    var wantShortPerRepo=r.monthly_revenue_cents===null||r.repos_by_tier.expanded===0?null:wantShort/r.repos_by_tier.expanded;
    if(wantPerRepo===null?r.overage_break_even_cents_per_expanded_repo_month!==null:typeof r.overage_break_even_cents_per_expanded_repo_month!=="number"||Math.abs(r.overage_break_even_cents_per_expanded_repo_month-wantPerRepo)>1e-9)bad();
    if(wantShortPerRepo===null?r.overage_income_shortfall_cents_per_expanded_repo_month!==null:typeof r.overage_income_shortfall_cents_per_expanded_repo_month!=="number"||Math.abs(r.overage_income_shortfall_cents_per_expanded_repo_month-wantShortPerRepo)>1e-9)bad();
    var wantRevPerRepo=r.monthly_revenue_cents===null||r.repos_by_tier.expanded===0?null:r.monthly_revenue_cents/r.repos_by_tier.expanded;
    var wantSurplusPerRepo=r.monthly_revenue_cents===null||r.repos_by_tier.expanded===0?null:wantSurplus/r.repos_by_tier.expanded;
    var wantNetPerRepo=r.monthly_revenue_cents===null||r.repos_by_tier.expanded===0?null:wantNet/r.repos_by_tier.expanded;
    if(wantRevPerRepo===null?r.monthly_revenue_cents_per_expanded_repo!==null:typeof r.monthly_revenue_cents_per_expanded_repo!=="number"||Math.abs(r.monthly_revenue_cents_per_expanded_repo-wantRevPerRepo)>1e-9)bad();
    if(wantSurplusPerRepo===null?r.overage_income_surplus_cents_per_expanded_repo_month!==null:typeof r.overage_income_surplus_cents_per_expanded_repo_month!=="number"||Math.abs(r.overage_income_surplus_cents_per_expanded_repo_month-wantSurplusPerRepo)>1e-9)bad();
    if(wantNetPerRepo===null?r.overage_income_net_cents_per_expanded_repo_month!==null:typeof r.overage_income_net_cents_per_expanded_repo_month!=="number"||Math.abs(r.overage_income_net_cents_per_expanded_repo_month-wantNetPerRepo)>1e-9)bad();
    // Per-leg monthly cost/share/dominant: storage monthly vs
    // ops daily asymmetry hid which leg eats income. Pin exact.
    var wantOpsMonthly=wantOpsCost*30;
    var wantStorageShare=wantCost===0?null:wantStorageCost/wantCost;
    var wantOpsShare=wantCost===0?null:wantOpsMonthly/wantCost;
    var wantDominantLeg=wantCost===0?null:wantStorageCost>=wantOpsMonthly?"storage":"ops";
    if(typeof r.overage_ops_cost_cents_per_month!=="number"||Math.abs(r.overage_ops_cost_cents_per_month-wantOpsMonthly)>1e-9)bad();
    if(wantStorageShare===null?r.overage_storage_cost_share_of_total!==null:typeof r.overage_storage_cost_share_of_total!=="number"||Math.abs(r.overage_storage_cost_share_of_total-wantStorageShare)>1e-9)bad();
    if(wantOpsShare===null?r.overage_ops_cost_share_of_total!==null:typeof r.overage_ops_cost_share_of_total!=="number"||Math.abs(r.overage_ops_cost_share_of_total-wantOpsShare)>1e-9)bad();
    if(r.overage_dominant_cost_leg!==wantDominantLeg)bad();
    var wantWholePerRepo=wantCost===0?0:r.repos_by_tier.expanded===0?null:Math.ceil(wantCost/r.repos_by_tier.expanded);
    var wantShortWholePerRepo=r.monthly_revenue_cents===null||r.repos_by_tier.expanded===0?null:Math.ceil(wantShort/r.repos_by_tier.expanded);
    if(r.overage_break_even_whole_cents_per_expanded_repo_month!==wantWholePerRepo)bad();
    if(r.overage_income_shortfall_whole_cents_per_expanded_repo_month!==wantShortWholePerRepo)bad();
    // Whole-cent collected total + rounding surplus: pin exact
    // vs whole per repo x expanded and cost, nulls honest.
    var wantCollected=wantCost===0?0:r.repos_by_tier.expanded===0?null:wantWholePerRepo*r.repos_by_tier.expanded;
    var wantRoundingSurplus=wantCollected===null?null:wantCollected-wantCost;
    if(r.overage_break_even_whole_cents_collected_cents_per_month!==wantCollected)bad();
    if(wantRoundingSurplus===null?r.overage_break_even_whole_cents_rounding_surplus_cents_per_month!==null:typeof r.overage_break_even_whole_cents_rounding_surplus_cents_per_month!=="number"||Math.abs(r.overage_break_even_whole_cents_rounding_surplus_cents_per_month-wantRoundingSurplus)>1e-9)bad();
    // Shortfall whole-cent collected/surplus: pin exact vs
    // shortfall-whole per repo x expanded and exact shortfall.
    var wantShortCollected=wantShortWholePerRepo===null?null:wantShortWholePerRepo*r.repos_by_tier.expanded;
    var wantShortRoundingSurplus=wantShortCollected===null?null:wantShortCollected-wantShort;
    if(r.overage_income_shortfall_whole_cents_collected_cents_per_month!==wantShortCollected)bad();
    if(wantShortRoundingSurplus===null?r.overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month!==null:typeof r.overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month!=="number"||Math.abs(r.overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month-wantShortRoundingSurplus)>1e-9)bad();
    // Break-even repo count at current per-repo revenue: pin
    // exact vs cost/revenue/expanded, nulls honest.
    var wantBreakEvenCount=wantCost===0?0:r.monthly_revenue_cents===null||r.repos_by_tier.expanded===0||r.monthly_revenue_cents===0?null:Math.ceil(wantCost/(r.monthly_revenue_cents/r.repos_by_tier.expanded));
    var wantAdditionalCount=wantBreakEvenCount===null?null:Math.max(wantBreakEvenCount-r.repos_by_tier.expanded,0);
    if(r.overage_break_even_expanded_repo_count!==wantBreakEvenCount)bad();
    if(r.overage_additional_expanded_repos_needed!==wantAdditionalCount)bad();
    var wantRepoMargin=wantCost===0?r.repos_by_tier.expanded:wantBreakEvenCount===null?null:r.repos_by_tier.expanded-wantBreakEvenCount;
    if(r.overage_expanded_repo_margin!==wantRepoMargin)bad();
    var wantRepoMarginShare=r.repos_by_tier.expanded===0||wantRepoMargin===null?null:wantRepoMargin/r.repos_by_tier.expanded;
    if(wantRepoMarginShare===null?r.overage_expanded_repo_margin_share!==null:typeof r.overage_expanded_repo_margin_share!=="number"||Math.abs(r.overage_expanded_repo_margin_share-wantRepoMarginShare)>1e-9)bad();
    var wantCushionShare=r.monthly_revenue_cents===null||r.monthly_revenue_cents===0?null:wantNet/r.monthly_revenue_cents;
    if(wantCushionShare===null?r.overage_revenue_cushion_share!==null:typeof r.overage_revenue_cushion_share!=="number"||Math.abs(r.overage_revenue_cushion_share-wantCushionShare)>1e-9)bad();
    var wantCostCushionShare=r.monthly_revenue_cents===null||wantCost===0?null:wantNet/wantCost;
    if(wantCostCushionShare===null?r.overage_cost_cushion_share!==null:typeof r.overage_cost_cushion_share!=="number"||Math.abs(r.overage_cost_cushion_share-wantCostCushionShare)>1e-9)bad();
    var wantStorageLegCost=r.overage_storage_cost_cents_per_month,wantOpsLegCost=r.overage_ops_cost_cents_per_month;
    var wantStorageLegCovered=wantStorageLegCost===0?true:r.monthly_revenue_cents===null?null:r.monthly_revenue_cents>=wantStorageLegCost;
    var wantStorageLegShort=wantStorageLegCost===0?0:r.monthly_revenue_cents===null?null:Math.max(wantStorageLegCost-r.monthly_revenue_cents,0);
    var wantOpsLegCovered=wantOpsLegCost===0?true:r.monthly_revenue_cents===null?null:r.monthly_revenue_cents>=wantOpsLegCost;
    var wantOpsLegShort=wantOpsLegCost===0?0:r.monthly_revenue_cents===null?null:Math.max(wantOpsLegCost-r.monthly_revenue_cents,0);
    if(r.overage_storage_leg_alone_income_covered!==wantStorageLegCovered||r.overage_ops_leg_alone_income_covered!==wantOpsLegCovered)bad();
    if(wantStorageLegShort===null?r.overage_storage_leg_alone_shortfall_cents_per_month!==null:typeof r.overage_storage_leg_alone_shortfall_cents_per_month!=="number"||Math.abs(r.overage_storage_leg_alone_shortfall_cents_per_month-wantStorageLegShort)>1e-9)bad();
    if(wantOpsLegShort===null?r.overage_ops_leg_alone_shortfall_cents_per_month!==null:typeof r.overage_ops_leg_alone_shortfall_cents_per_month!=="number"||Math.abs(r.overage_ops_leg_alone_shortfall_cents_per_month-wantOpsLegShort)>1e-9)bad();
    var wantStorageLegSurplus=r.monthly_revenue_cents===null?null:Math.max(r.monthly_revenue_cents-wantStorageLegCost,0);
    var wantOpsLegSurplus=r.monthly_revenue_cents===null?null:Math.max(r.monthly_revenue_cents-wantOpsLegCost,0);
    if(wantStorageLegSurplus===null?r.overage_storage_leg_alone_surplus_cents_per_month!==null:typeof r.overage_storage_leg_alone_surplus_cents_per_month!=="number"||Math.abs(r.overage_storage_leg_alone_surplus_cents_per_month-wantStorageLegSurplus)>1e-9)bad();
    if(wantOpsLegSurplus===null?r.overage_ops_leg_alone_surplus_cents_per_month!==null:typeof r.overage_ops_leg_alone_surplus_cents_per_month!=="number"||Math.abs(r.overage_ops_leg_alone_surplus_cents_per_month-wantOpsLegSurplus)>1e-9)bad();
    var wantStorageLegRatio=r.monthly_revenue_cents===null||wantStorageLegCost===0?null:r.monthly_revenue_cents/wantStorageLegCost;
    var wantOpsLegRatio=r.monthly_revenue_cents===null||wantOpsLegCost===0?null:r.monthly_revenue_cents/wantOpsLegCost;
    if(wantStorageLegRatio===null?r.overage_storage_leg_alone_coverage_ratio!==null:typeof r.overage_storage_leg_alone_coverage_ratio!=="number"||Math.abs(r.overage_storage_leg_alone_coverage_ratio-wantStorageLegRatio)>1e-9)bad();
    if(wantOpsLegRatio===null?r.overage_ops_leg_alone_coverage_ratio!==null:typeof r.overage_ops_leg_alone_coverage_ratio!=="number"||Math.abs(r.overage_ops_leg_alone_coverage_ratio-wantOpsLegRatio)>1e-9)bad();
    if(!int0(r.pool_repo_cap_bytes)||r.pool_repo_cap_bytes===0||r.pool_repo_cap_bytes>1000000000000000)bad();
    if(!int0(r.largest_repo_bytes)||r.largest_repo_bytes>r.pool_repo_cap_bytes||
       (r.repo_count===0&&r.largest_repo_bytes!==0)||(r.used_bytes===0&&r.largest_repo_bytes!==0)||
       r.largest_repo_bytes>r.used_bytes)bad();
    if(!int0(r.repos_at_cap)||r.repos_at_cap>r.repo_count||
       (r.repos_at_cap>0)!==(r.largest_repo_bytes===r.pool_repo_cap_bytes)||
       r.repos_at_cap*r.pool_repo_cap_bytes>r.used_bytes)bad();
    return r;
  }
  function renderCapacityPool(r){
    validateCapacityPool(r);
    var mb=function(n){return (n/1000000).toFixed(1)+"MB";};
    var gb=function(n){return n>=1e9?(n/1e9).toFixed(2)+"GB":mb(n);};
    var stateZh={ok:"正常",warn:"接近上限",over_free_pool:"已超免费池·需付费覆盖"}[r.state];
    var t=r.repos_by_tier;
    var tierZh={free:"免费",expanded:"付费",admin:"管理员"};
    // Tie truth comes from the backend (dominant_tiers, validated
    // exact above): every tier at the max is 并列最大, not only
    // the fixed-order dominant_tier winner. Zero used is [].
    var tiedTiers=r.dominant_tiers;
    var restLabel=r.dominant_tier===null?"":"其余档（"+r.non_dominant_breakdown.map(function(b){return tierZh[b.tier]+" "+mb(b.used_bytes)+" 占已用 "+(b.share_of_used*100).toFixed(1)+"% 占其余档 "+(b.share_of_rest===null?"—":(b.share_of_rest*100).toFixed(1)+"%")+" 占免费池 "+(b.share_of_pool*100).toFixed(1)+"%";}).join(" · ")+"）合计 "+mb(r.non_dominant_used_bytes)+" · 占已用 "+(r.non_dominant_share_of_used*100).toFixed(1)+"% · 占免费池 "+(r.non_dominant_share_of_pool*100).toFixed(1)+"% · 对余档差占已用 "+(r.dominant_margin_vs_rest_share_of_used*100).toFixed(1)+"% · "+(r.dominant_exceeds_rest?"已超过其余档合计":"未超过其余档合计");
    var dominantLabel=r.dominant_tier===null?"暂无用量":
      tiedTiers.length>1?tiedTiers.map(function(k){return tierZh[k];}).join(" · ")+" 并列最大（各占已用 "+(r.used_share_by_tier[r.dominant_tier]*100).toFixed(1)+"% · 各占免费池 "+(r.dominant_share_of_pool*100).toFixed(1)+"% · 并列最大合计占免费池 "+(r.dominant_tiers_combined_share_of_pool*100).toFixed(1)+"% · 合计占已用 "+(r.dominant_tiers_combined_share_of_used*100).toFixed(1)+"% · 并列外其余档（"+(r.outside_dominant_breakdown.length?r.outside_dominant_breakdown.map(function(b){return tierZh[b.tier]+" "+mb(b.used_bytes)+" 占已用 "+(b.share_of_used*100).toFixed(1)+"% 占并列外 "+(b.share_of_outside===null?"—":(b.share_of_outside*100).toFixed(1)+"%")+" 占免费池 "+(b.share_of_pool*100).toFixed(1)+"%";}).join(" · "):"无")+"）合计 "+mb(r.outside_dominant_used_bytes)+" · 占已用 "+(r.outside_dominant_share_of_used*100).toFixed(1)+"% · 占免费池 "+(r.outside_dominant_share_of_pool*100).toFixed(1)+"% · 合计对并列外差 "+mb(r.dominant_tiers_combined_margin_vs_outside_bytes)+" · 占已用 "+(r.dominant_tiers_combined_margin_vs_outside_share_of_used*100).toFixed(1)+"% · 占免费池 "+(r.dominant_tiers_combined_margin_vs_outside_share_of_pool*100).toFixed(1)+"% · 占并列外 "+(r.dominant_tiers_combined_margin_vs_outside_share_of_outside===null?"—":(r.dominant_tiers_combined_margin_vs_outside_share_of_outside*100).toFixed(1)+"%")+" · 占并列合计 "+(r.dominant_tiers_combined_margin_vs_outside_share_of_combined*100).toFixed(1)+"% · "+(r.dominant_tiers_combined_exceeds_outside?"已超过并列外合计":"未超过并列外合计")+" · "+restLabel+"）":
      tierZh[r.dominant_tier]+"（占已用 "+(r.used_share_by_tier[r.dominant_tier]*100).toFixed(1)+"% · 占免费池 "+(r.dominant_share_of_pool*100).toFixed(1)+"% · 领先第二名"+r.runner_up_tiers.map(function(k){return tierZh[k];}).join(" · ")+" "+mb(r.dominant_margin_bytes)+" · 领先幅度占已用 "+(r.dominant_margin_share_of_used*100).toFixed(1)+"% · "+restLabel+"）";
    var rows=[
      ["免费统一容量池",mb(r.pool_free_bytes)+(r.pool_free_bytes_configured?"（管理员设置）":"（默认）")],
      ["已用（用量待用户仓接线）",mb(r.used_bytes)],
      ["剩余空间",mb(r.headroom_bytes)],
      ["利用率",(r.utilization_ratio*100).toFixed(1)+"% · "+stateZh],
      ["预警线",(r.pool_warn_ratio*100).toFixed(1)+"%"+(r.pool_warn_ratio_configured?"（管理员设置）":"（默认）")+"（空间"+mb(r.warn_threshold_bytes)+" · 今日操作"+r.ops_warn_threshold_today+"次 · 仓数量"+r.repo_warn_threshold+"个）"],
      ["预警缓冲","空间"+mb(r.warn_buffer_bytes)+"（占预算"+(r.warn_buffer_share.pool*100).toFixed(1)+"%）· 今日操作"+r.ops_warn_buffer_today+"次（占预算"+(r.warn_buffer_share.ops*100).toFixed(1)+"%）· 仓数量"+r.repo_warn_buffer+"个（占预算"+(r.warn_buffer_share.repos*100).toFixed(1)+"%）"+(r.warn_no_early_count===0?"":" · 无提前预警："+r.warn_no_early_legs.map(function(l){return {pool:"空间",ops:"今日操作",repos:"仓数量"}[l];}).join("、")+"预警线已等于满额")+" · 缓冲剩余空间"+mb(r.warn_buffer_remaining_bytes)+(r.warn_buffer_consumed_share.pool===null?"（无缓冲）":"（已吃"+(r.warn_buffer_consumed_share.pool*100).toFixed(1)+"%）")+" · 今日操作"+r.ops_warn_buffer_remaining_today+"次"+(r.warn_buffer_consumed_share.ops===null?"（无缓冲）":"（已吃"+(r.warn_buffer_consumed_share.ops*100).toFixed(1)+"%）")+" · 仓数量"+r.repo_warn_buffer_remaining+"个"+(r.warn_buffer_consumed_share.repos===null?"（无缓冲）":"（已吃"+(r.warn_buffer_consumed_share.repos*100).toFixed(1)+"%）")+(r.warn_buffer_exhausted_count===0?"":" · 缓冲已吃完："+r.warn_buffer_exhausted_legs.map(function(l){return {pool:"空间",ops:"今日操作",repos:"仓数量"}[l];}).join("、"))+(r.warn_buffer_partial_count===0?"":" · 缓冲区中："+r.warn_buffer_partial_legs.map(function(l){return {pool:"空间",ops:"今日操作",repos:"仓数量"}[l];}).join("、"))+(r.warn_buffer_untouched_count===0?"":" · 缓冲未动："+r.warn_buffer_untouched_legs.map(function(l){return {pool:"空间",ops:"今日操作",repos:"仓数量"}[l];}).join("、"))+(r.warn_buffer_most_consumed_leg===null?" · 缓冲未被吃":" · 缓冲最吃紧："+{pool:"空间",ops:"今日操作",repos:"仓数量"}[r.warn_buffer_most_consumed_leg]+"已吃"+(r.warn_buffer_most_consumed_share*100).toFixed(1)+"%")+(r.warn_buffer_least_consumed_leg===null?" · 缓冲无提前预警":" · 缓冲最宽松："+{pool:"空间",ops:"今日操作",repos:"仓数量"}[r.warn_buffer_least_consumed_leg]+"已吃"+(r.warn_buffer_least_consumed_share*100).toFixed(1)+"%")],
      ["距预警线","空间还差 "+mb(r.warn_headroom_bytes)+" · 今日操作还差 "+r.ops_warn_headroom_today+" 次 · 仓数量还差 "+r.repo_warn_headroom+" 个（仓数量"+({ok:"正常",warn:"接近上限",full:"已满"})[r.repos_state]+"）"],
      ["已过预警线",r.warn_legs_past_count===0?"无":r.warn_legs_past.map(function(l){return {pool:"空间已过 "+mb(r.warn_excess_bytes),ops:"今日操作已过 "+r.ops_warn_excess_today+" 次",repos:"仓数量已过 "+r.repo_warn_excess+" 个"}[l]+"（占预算"+(r.warn_excess_share[l]*100).toFixed(1)+"%）";}).join(" · ")+"（共"+r.warn_legs_past_count+"腿 · 最重"+({pool:"空间",ops:"今日操作",repos:"仓数量"})[r.warn_worst_leg]+"已过预算"+(r.warn_worst_excess_share*100).toFixed(1)+"%）"],
      ["未过预警线",r.warn_legs_remaining_count===0?"无（已过3/3腿）":r.warn_legs_remaining.map(function(l){return {pool:"空间",ops:"今日操作",repos:"仓数量"}[l];}).join("、")+"（已过"+r.warn_legs_past_count+"/3腿 · 最近预警"+({pool:"空间",ops:"今日操作",repos:"仓数量"})[r.warn_closest_leg]+"距预警线占预算"+(r.warn_closest_headroom_share*100).toFixed(1)+"%）"],
      ["超额",mb(r.overage_bytes)+" · "+r.paid_coverage_summary_zh],
      ["超额成本",r.overage_cost_summary_zh+" · 储存超额成本每月"+r.overage_storage_cost_cents_per_month.toFixed(1)+"美分（占"+(r.overage_storage_cost_share_of_total===null?"—":(r.overage_storage_cost_share_of_total*100).toFixed(1)+"%")+"）· 操作超额成本每月"+r.overage_ops_cost_cents_per_month.toFixed(1)+"美分（占"+(r.overage_ops_cost_share_of_total===null?"—":(r.overage_ops_cost_share_of_total*100).toFixed(1)+"%")+"）"+(r.overage_dominant_cost_leg===null?"":" · 主成本腿"+(r.overage_dominant_cost_leg==="storage"?"储存":"操作"))+"（储存"+r.overage_storage_cents_per_gb_month+"美分/GB·月"+(r.overage_storage_cents_per_gb_month_configured?"管理员设置":"默认")+" · 操作"+r.overage_ops_cents_per_thousand+"美分/千次"+(r.overage_ops_cents_per_thousand_configured?"管理员设置":"默认")+"）"],
      ["收入覆盖",r.overage_income_coverage_summary_zh+(r.monthly_revenue_cents===null?"":"（月收入"+r.monthly_revenue_cents+"美分"+(r.overage_income_coverage_ratio===null?"":" · 覆盖"+(r.overage_income_coverage_ratio*100).toFixed(1)+"%")+"）")+" · 超额成本占月收入"+(r.overage_cost_share_of_revenue===null?"—":(r.overage_cost_share_of_revenue*100).toFixed(1)+"%")+" · 每月净额"+(r.overage_income_net_cents_per_month===null?"未知":r.overage_income_net_cents_per_month.toFixed(1)+"美分（每年"+r.overage_income_net_cents_per_year.toFixed(1)+"美分）")+" · 盈亏平衡月收入"+r.overage_break_even_monthly_revenue_cents+"美分 · 每付费仓需贡献"+(r.overage_break_even_cents_per_expanded_repo_month===null?"无付费仓":r.overage_break_even_cents_per_expanded_repo_month.toFixed(1)+"美分/月 · 每付费仓需贡献整"+r.overage_break_even_whole_cents_per_expanded_repo_month+"美分/月 · 整美分全池实收"+r.overage_break_even_whole_cents_collected_cents_per_month+"美分/月（取整余"+r.overage_break_even_whole_cents_rounding_surplus_cents_per_month.toFixed(1)+"美分）")+(r.overage_income_shortfall_cents_per_expanded_repo_month===null||r.overage_income_shortfall_cents_per_expanded_repo_month===0?"":"（每付费仓还缺"+r.overage_income_shortfall_cents_per_expanded_repo_month.toFixed(1)+"美分 · 每付费仓还缺整"+r.overage_income_shortfall_whole_cents_per_expanded_repo_month+"美分 · 还缺整美分全池补齐"+r.overage_income_shortfall_whole_cents_collected_cents_per_month+"美分/月（补齐取整余"+r.overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month.toFixed(1)+"美分））")+(r.monthly_revenue_cents_per_expanded_repo===null?"":" · 每付费仓月收入"+r.monthly_revenue_cents_per_expanded_repo.toFixed(1)+"美分 · 每付费仓净额"+r.overage_income_net_cents_per_expanded_repo_month.toFixed(1)+"美分")+(r.overage_break_even_expanded_repo_count===null?"":" · 按现每付费仓收入需"+r.overage_break_even_expanded_repo_count+"个付费仓覆盖（还差"+r.overage_additional_expanded_repos_needed+"个 · 付费仓余量"+r.overage_expanded_repo_margin+"个"+(r.overage_expanded_repo_margin_share===null?"":" · 付费仓余量占付费仓"+(r.overage_expanded_repo_margin_share*100).toFixed(1)+"%")+"）")+(r.overage_revenue_cushion_share===null?"":r.overage_revenue_cushion_share>=0?" · 收入可跌"+(r.overage_revenue_cushion_share*100).toFixed(1)+"%仍覆盖":" · 收入需增"+(-r.overage_revenue_cushion_share*100).toFixed(1)+"%才覆盖")+(r.overage_cost_cushion_share===null?"":r.overage_cost_cushion_share>=0?" · 成本可涨"+(r.overage_cost_cushion_share*100).toFixed(1)+"%仍覆盖":" · 成本需降"+(-r.overage_cost_cushion_share*100).toFixed(1)+"%才覆盖")+" · 单腿对照"+(r.overage_storage_leg_alone_income_covered===null?"储存腿未知":r.overage_storage_leg_alone_income_covered?"储存腿已覆盖"+(r.overage_storage_leg_alone_surplus_cents_per_month===null?"":"（余"+r.overage_storage_leg_alone_surplus_cents_per_month.toFixed(1)+"美分）"):"储存腿还缺"+r.overage_storage_leg_alone_shortfall_cents_per_month.toFixed(1)+"美分")+(r.overage_storage_leg_alone_coverage_ratio===null?"":" · 储存腿覆盖"+(r.overage_storage_leg_alone_coverage_ratio*100).toFixed(1)+"%")+" · "+(r.overage_ops_leg_alone_income_covered===null?"操作腿未知":r.overage_ops_leg_alone_income_covered?"操作腿已覆盖"+(r.overage_ops_leg_alone_surplus_cents_per_month===null?"":"（余"+r.overage_ops_leg_alone_surplus_cents_per_month.toFixed(1)+"美分）"):"操作腿还缺"+r.overage_ops_leg_alone_shortfall_cents_per_month.toFixed(1)+"美分")+(r.overage_ops_leg_alone_coverage_ratio===null?"":" · 操作腿覆盖"+(r.overage_ops_leg_alone_coverage_ratio*100).toFixed(1)+"%")],
      ["逻辑承诺",r.logical_committed_bytes===null?"待接线":gb(r.logical_committed_bytes)],
      ["超订倍数",r.oversubscription_ratio===null?"待接线":r.oversubscription_ratio.toFixed(1)+"x（逻辑/物理·池化复用）"],
      ["仓数量",r.repo_count+" / "+r.pool_max_repos+(r.pool_max_repos_configured?"（管理员设置）":"（默认）")+"（免费仓 "+t.free+" · 付费仓 "+t.expanded+" · 管理员仓 "+t.admin+"）"],
      ["分档用量","免费 "+mb(r.used_bytes_by_tier.free)+" · 付费 "+mb(r.used_bytes_by_tier.expanded)+" · 管理员 "+mb(r.used_bytes_by_tier.admin)],
      ["分档占比","免费 "+(r.used_share_by_tier.free*100).toFixed(1)+"% · 付费 "+(r.used_share_by_tier.expanded*100).toFixed(1)+"% · 管理员 "+(r.used_share_by_tier.admin*100).toFixed(1)+"%（占已用）"],
      ["分档占池","免费 "+(r.pool_share_by_tier.free*100).toFixed(1)+"% · 付费 "+(r.pool_share_by_tier.expanded*100).toFixed(1)+"% · 管理员 "+(r.pool_share_by_tier.admin*100).toFixed(1)+"%（占免费池）"],
      ["分档仓均","免费 "+(r.avg_used_bytes_by_tier.free===null?"无仓":mb(r.avg_used_bytes_by_tier.free))+" · 付费 "+(r.avg_used_bytes_by_tier.expanded===null?"无仓":mb(r.avg_used_bytes_by_tier.expanded))+" · 管理员 "+(r.avg_used_bytes_by_tier.admin===null?"无仓":mb(r.avg_used_bytes_by_tier.admin))],
      ["最大用量档",dominantLabel],
      ["逻辑/免费池",r.logical_vs_pool_ratio===null?"待接线":r.logical_vs_pool_ratio.toFixed(1)+"x"],
      ["今日操作",r.ops_used_today+" / "+r.ops_budget_per_day+(r.pool_free_ops_per_day_configured?"（管理员设置）":"（默认）")],
      ["免费额度",mb(r.free_quota_bytes)+(r.free_quota_bytes_configured?"（管理员设置）":"（默认）")],
      ["操作余量",r.ops_headroom_today+"（"+({ok:"正常",warn:"接近上限",exhausted:"已耗尽"})[r.ops_state]+"）"],
      ["仓余量",r.repo_headroom+" 个"],
      ["最大单仓",mb(r.largest_repo_bytes)+" / 单仓上限 "+mb(r.pool_repo_cap_bytes)+(r.pool_repo_cap_bytes_configured?"（管理员设置）":"（默认）")+(r.repos_at_cap>0?" · 已达单仓上限 "+r.repos_at_cap+" 个":"")],
      ["新免费仓准入",r.admission_new_free_repo?"可建":"排队"],
      ["现在可建","现在可建免费仓 "+r.admission_queue_summary.admission_capacity_now+" 个 · 受限于"+r.admission_queue_summary.admission_capacity_limiting_legs.map(function(l){return {repo_slots:"仓位",space:"剩余空间",ops_today:"今日操作"}[l];}).join("、")],
      ["明日可建","明日重置后可建免费仓 "+r.admission_queue_summary.admission_capacity_after_ops_reset+" 个 · 明日比现在多建 "+r.admission_queue_summary.admission_capacity_gain_after_ops_reset+" 个 · 增量占明日可建 "+(r.admission_queue_summary.admission_capacity_gain_share_of_tomorrow===null?"无明日可建":(r.admission_queue_summary.admission_capacity_gain_share_of_tomorrow*100).toFixed(1)+"%")+" · 增量相对现在涨幅 "+(r.admission_queue_summary.admission_capacity_gain_growth_vs_now===null?(r.admission_queue_summary.admission_capacity_gain_growth_state==="from_zero"?"从0涨起":"明日仍为0"):(r.admission_queue_summary.admission_capacity_gain_growth_vs_now*100).toFixed(1)+"%")+" · 受限于"+r.admission_queue_summary.admission_capacity_after_ops_reset_limiting_legs.map(function(l){return {repo_slots:"仓位",space:"剩余空间",ops_today:"今日操作"}[l];}).join("、")],
      ["排队原因",r.admission_blockers.length===0?"无":r.admission_blockers.map(function(b){return {repo_count_full:"仓数量已满",headroom_below_free_quota:"剩余空间不足免费额度",ops_exhausted:"今日操作已耗尽"}[b];}).join(" · ")],
      ["排队下一步",r.admission_queue_summary.actions.length===0?"无":r.admission_queue_summary.actions.map(function(a){return {upgrade_or_wait:"升级会员或等空间释放后重试",retry_next_day:"明日操作重置后重试"}[a];}).join(" · ")],
      ["排队判定",!r.admission_queue_summary.queued?"无需排队":r.admission_queue_summary.all_blockers_must_clear?"多个原因须全部解除 · 单做一项仍排队":r.admission_queue_summary.retry_next_day_alone_admits?"明日重置即可重试":"升级或等释放即可"],
      ["排队时限",{none:"无需排队",next_day_reset:"明日重置后可重试 · 今日操作须降 "+r.admission_queue_summary.ops_reduction_needed_today+" 次",release_or_upgrade:"等"+r.admission_queue_summary.blockers_after_ops_reset.map(function(b){return {repo_count_full:"仓位释放",headroom_below_free_quota:"剩余空间释放"}[b];}).join("、")+"或升级后可重试",next_day_and_release:"明日重试仍排队 · 明日重置后仍剩："+r.admission_queue_summary.blockers_after_ops_reset.map(function(b){return {repo_count_full:"仓数量已满",headroom_below_free_quota:"剩余空间不足免费额度"}[b];}).join("、")+" · 须全部解除"}[r.admission_queue_summary.clearing_horizon]],
      ["排队缺口",!r.admission_queue_summary.queued?"无":(r.admission_queue_summary.space_shortfall_bytes>0?"还差空间 "+mb(r.admission_queue_summary.space_shortfall_bytes):"")+(r.admission_queue_summary.space_shortfall_bytes>0&&r.admission_queue_summary.repo_slots_to_free>0?" · ":"")+(r.admission_queue_summary.repo_slots_to_free>0?"还差仓位 "+r.admission_queue_summary.repo_slots_to_free+" 个":"")||"今日操作已耗尽"],
      ["剩余腿",!r.admission_queue_summary.queued?"无":"明日重置后"+(r.admission_queue_summary.admits_after_ops_reset?"可准入":"仍排队（还差空间 "+mb(r.admission_queue_summary.remaining_after_ops_reset.space_shortfall_bytes)+" · 还差仓位 "+r.admission_queue_summary.remaining_after_ops_reset.repo_slots_to_free+" 个）")+" · 释放或升级后"+(r.admission_queue_summary.admits_after_release_or_upgrade?"可准入":"仍排队（今日操作须降 "+r.admission_queue_summary.remaining_after_release_or_upgrade.ops_reduction_needed_today+" 次 · 只能等明日重置）")],
    ].map(function(p){return '<div class="row"><span>'+esc(p[0])+"</span><span>"+esc(p[1])+"</span></div>";}).join("");
    var pct=Math.min(r.utilization_ratio*100,100);
    var scale=r.utilization_ratio>1?1/r.utilization_ratio:1;
    var segs=["free","expanded","admin"].map(function(k){
      var w=r.pool_share_by_tier[k]*100*scale;
      return '<div class="capacity-bar-seg capacity-bar-seg-'+k+'" style="width:'+w.toFixed(1)+'%" title="'+tierZh[k]+"占池 "+(r.pool_share_by_tier[k]*100).toFixed(1)+'%"></div>';
    }).join("");
    // Legend: seg colors alone do not say which tier is which;
    // % alone hides bytes/repos/dominant/headroom, and over-pool
    // legend % sums past 100 while segs are scaled to fit.
    // Legend labels every tied tier 并列最大 (see tiedTiers above),
    // so the reader sees who is tied with whom. Overage item
    // carries its pool % and exact bar scale, not just "按比例缩放".
    var legend='<div class="capacity-legend">'+["free","expanded","admin"].map(function(k){
      var dom=tiedTiers.indexOf(k)>=0;
      return '<span class="capacity-legend-item'+(dom?" capacity-legend-dominant":"")+'"><span class="capacity-legend-swatch capacity-bar-seg-'+k+'" aria-hidden="true"></span>'+tierZh[k]+"占池 "+(r.pool_share_by_tier[k]*100).toFixed(1)+"% · "+mb(r.used_bytes_by_tier[k])+" · "+t[k]+"仓"+(dom?(tiedTiers.length>1?" · 并列最大":" · 最大"):"")+"</span>";
    }).join("")+
      '<span class="capacity-legend-item"><span class="capacity-legend-swatch capacity-legend-swatch-headroom" aria-hidden="true"></span>剩余 '+(r.headroom_bytes/r.pool_free_bytes*100).toFixed(1)+"% · "+mb(r.headroom_bytes)+"</span>"+
      (r.overage_bytes>0?'<span class="capacity-legend-item">超额 '+mb(r.overage_bytes)+" · 超额占池 "+(r.overage_bytes/r.pool_free_bytes*100).toFixed(1)+"% · 条按比例缩放至 "+(scale*100).toFixed(1)+"% 显示</span>":"")+
      "</div>";
    var bar='<div class="capacity-bar capacity-bar-'+r.state+'" role="progressbar" aria-label="容量池利用率" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct.toFixed(1)+'" aria-valuetext="'+pct.toFixed(1)+"% · "+stateZh+'">'+segs+"</div>"+legend;
    var mini=function(label,used,cap,state){
      var mp=Math.min(used/cap*100,100);
      var miniZh={ok:"正常",warn:"接近上限",over_free_pool:"已达上限"}[state];
      return '<div class="capacity-mini"><span class="capacity-mini-label">'+esc(label)+'</span><div class="capacity-mini-bar capacity-bar-'+state+'" role="progressbar" aria-label="'+esc(label)+'利用率" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+mp.toFixed(1)+'" aria-valuetext="'+mp.toFixed(1)+"% · "+miniZh+'"><div class="capacity-mini-fill" style="width:'+mp.toFixed(1)+'%"></div></div><span class="capacity-mini-pct">'+mp.toFixed(1)+"%</span></div>";
    };
    var minis=mini("今日操作",r.ops_used_today,r.ops_budget_per_day,r.ops_state==="exhausted"?"over_free_pool":r.ops_state)+
      mini("仓数量",r.repo_count,r.pool_max_repos,r.repos_state==="full"?"over_free_pool":r.repos_state);
    return '<div class="capacity-pool"><h3>统一容量池 · 各仓分开、容量共用</h3>'+bar+minis+rows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "capacity_pool", args: [[], 0] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderCapacityPool(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "统一容量池暂不可用";
    }
  }
  var api={validateCapacityPool:validateCapacityPool,renderCapacityPool:renderCapacityPool,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipCapacityPool=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-capacity-pool");
      if (el) mount(el, document.getElementById("cockpit-membership-capacity-pool-msg"));
    });
  }
})();
