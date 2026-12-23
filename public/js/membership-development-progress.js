// Development progress client: bad payload (price not null /
// claims deployed / order scrambled) throws fail-closed.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  var ORDER="skeleton,organs,cockpit_ui,public_membership,deployment,income";
  var STATUS_ZH={done:"已成",in_progress:"进行中",pending_reserved:"待掌舵人"};
  var CHECK_ORDER="order_never_scrambled,no_stage_skips_ahead,package_record_aligned,deployment_pending_matches_record,package_four_tiers_current,every_stage_labelled";
  function validateDevelopmentProgress(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_development_progress_response");
    if(r.deployed!==false||r.sellable!==0)throw new Error("bad_development_progress_response");
    if(!Array.isArray(r.stages)||r.stages.map(function(s){return s&&s.key;}).join()!==ORDER)throw new Error("bad_development_progress_response");
    if(r.stages.slice(4).some(function(s){return s.status!=="pending_reserved";}))throw new Error("bad_development_progress_response");
    if(!Array.isArray(r.checks)||r.checks.map(function(c){return c&&c.name;}).join()!==CHECK_ORDER||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_development_progress_response");
    if(r.stages.some(function(s){return STATUS_ZH[s.status]!==s.status_zh;}))throw new Error("bad_development_progress_response");
    var done=r.stages.filter(function(s){return s.status==="done";}).length;
    var prog=r.stages.filter(function(s){return s.status==="in_progress";}).length;
    var pend=r.stages.filter(function(s){return s.status==="pending_reserved";}).length;
    if(done+prog+pend!==r.stages.length||r.done_count!==done||r.in_progress_count!==prog||r.pending_count!==pend)throw new Error("bad_development_progress_response");
    if(r.summary_zh!=="已成 "+done+" / 进行中 "+prog+" / 待掌舵人 "+pend)throw new Error("bad_development_progress_response");
    var current=r.stages.filter(function(s){return s.status==="in_progress";});
    var blockers=r.stages.slice(0,4).filter(function(s){return s.status!=="done";});
    var names=function(xs){return xs.length?xs.map(function(s){return s.label_zh;}).join("、"):"无";};
    if(!Array.isArray(r.current_stage_keys)||r.current_stage_keys.join()!==current.map(function(s){return s.key;}).join())throw new Error("bad_development_progress_response");
    if(!Array.isArray(r.deployment_blocker_keys)||r.deployment_blocker_keys.join()!==blockers.map(function(s){return s.key;}).join())throw new Error("bad_development_progress_response");
    if(r.current_stages_zh!==names(current)||r.deployment_blockers_zh!==names(blockers))throw new Error("bad_development_progress_response");
    if(r.frontier_zh!=="当前进行中："+names(current)+"；部署前置未成："+names(blockers))throw new Error("bad_development_progress_response");
    return r;
  }
  function renderDevelopmentProgress(r){
    validateDevelopmentProgress(r);
    var rows=r.stages.map(function(s){
      return '<div class="row"><span>'+esc(s.label_zh)+" · "+esc(s.note_zh)+'</span><span>'+esc(s.status_zh)+"</span></div>";
    }).join("");
    return '<div class="development-progress"><h3>开发进展记录</h3><p>'+esc(r.record_date)+" 进展: "+esc(r.summary_zh)+", 未部署, 价格待定</p><p>"+esc(r.frontier_zh)+"</p>"+rows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "development_progress", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderDevelopmentProgress(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "开发进展记录暂不可用";
    }
  }
  var api={validateDevelopmentProgress:validateDevelopmentProgress,renderDevelopmentProgress:renderDevelopmentProgress,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipDevelopmentProgress=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-development-progress");
      if (el) mount(el, document.getElementById("cockpit-membership-development-progress-msg"));
    });
  }
})();
