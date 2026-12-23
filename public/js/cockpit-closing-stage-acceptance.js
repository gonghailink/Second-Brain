// Cockpit closing-stage acceptance client 收尾阶段验收: bad
// payload (price not null / deployed or can_deploy claimed /
// stage not pass / stage drift / pending drift) throws
// fail-closed; mount pulls
// admin-superset/cockpit_closing_stage_acceptance through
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
  function validateCockpitClosingStageAcceptance(r){
    if(!r||r.ok!==true||r.stage_pass!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_cockpit_closing_stage_acceptance_response");
    if(r.can_deploy!==false||r.can_open_income!==false||r.sellable!==0||r.transactions!==0)throw new Error("bad_cockpit_closing_stage_acceptance_response");
    if(r.current_stage!=="cockpit_ui_membership"||r.next_stage!=="deployment"||r.deploy_after_all_dev_done!==true)throw new Error("bad_cockpit_closing_stage_acceptance_response");
    if(JSON.stringify(r.pending)!==JSON.stringify(["deployment","final_price","payment_opening","call_opening"]))throw new Error("bad_cockpit_closing_stage_acceptance_response");
    if(JSON.stringify(r.pending_zh)!==JSON.stringify(["部署","定价","付费","通话"]))throw new Error("bad_cockpit_closing_stage_acceptance_response");
    // Exact shape pin (total/grand faces already pin; this face
    // was loose): ghost keys, inflated settled_count, drifted
    // record_date and fake blockers rode the render unchecked.
    if(JSON.stringify(Object.keys(r))!==JSON.stringify(["ok","stage_pass","aligned","current_stage","next_stage","deploy_after_all_dev_done","record_date","settled_count","pending_count","pending","pending_zh","blockers","blocker_count","blockers_zh","checks","can_deploy","can_open_income","sellable","transactions","price","purchasable","deployed"]))throw new Error("bad_cockpit_closing_stage_acceptance_response");
    if(r.record_date!=="2026-12-23"||r.settled_count!==10||r.pending_count!==4)throw new Error("bad_cockpit_closing_stage_acceptance_response");
    if(!Array.isArray(r.blockers)||r.blockers.length<1||new Set(r.blockers).size!==r.blockers.length||r.blockers.some(function(b){return typeof b!=="string"||!/^deploy_acceptance:[a-z_]+:/.test(b)||/[\s\u0000-\u001f]/.test(b)||b.length>160;}))throw new Error("bad_cockpit_closing_stage_acceptance_response");
    if(r.blocker_count!==r.blockers.length||r.blockers_zh!=="部署阻断"+r.blocker_count+"项 · 全部开发完并经掌舵人点头前不部署")throw new Error("bad_cockpit_closing_stage_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.map(function(c){return c&&c.name;}).join()!==CHECK_ORDER.join()||r.checks.some(function(c){return !c||c.pass!==true||JSON.stringify(Object.keys(c))!==JSON.stringify(["name","pass"]);} ))throw new Error("bad_cockpit_closing_stage_acceptance_response");
    return r;
  }
  var CHECK_ZH={mothership_close_pass:"母舰收尾核",cockpit_membership_final_aligned:"驾驶舱会员总验收对齐",deploy_total_not_ready_honest:"部署总核未就绪诚实",stage_order_closing_before_deploy:"收尾阶段在部署前",pending_reserved_exact:"保留待办精确",no_face_claims_deployed_or_purchasable:"无面冒充已部署可购",price_null_sellable_zero:"价格待定不可售"};
  var CHECK_ORDER=Object.keys(CHECK_ZH);
  function renderCockpitClosingStageAcceptance(r){
    validateCockpitClosingStageAcceptance(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" · 过</li>";}).join("");
    return '<div class="cockpit-closing-stage-acceptance"><h3>收尾阶段验收</h3><p>当前阶段 驾驶舱UI+公共会员收尾 · 全部开发完后再部署 · 已收尾 '+esc(r.settled_count)+' 件 · 待掌舵人 '+esc(r.pending_count)+' 件（'+esc(r.pending_zh.join("/"))+'）· 未部署, 价格待定</p><p>'+esc(r.blockers_zh)+'</p><ul>'+rows+"</ul></div>";
  }
  async function callCockpitClosingStageAcceptance(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"cockpit_closing_stage_acceptance",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateCockpitClosingStageAcceptance(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callCockpitClosingStageAcceptance(f).then(function(r){
      el.innerHTML=renderCockpitClosingStageAcceptance(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>收尾阶段验收失败，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent=zhError(e);
    });
  }
  var api={validateCockpitClosingStageAcceptance:validateCockpitClosingStageAcceptance,renderCockpitClosingStageAcceptance:renderCockpitClosingStageAcceptance,callCockpitClosingStageAcceptance:callCockpitClosingStageAcceptance,mount:mount,zhError:zhError,CHECK_ZH:CHECK_ZH,CHECK_ORDER:CHECK_ORDER};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.CockpitClosingStageAcceptance=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("cockpit-closing-stage-acceptance"),document.getElementById("cockpit-closing-stage-acceptance-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
