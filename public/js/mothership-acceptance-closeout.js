// Mothership acceptance closeout client 母舰验收收尾: bad
// payload (price not null / deployed or can_deploy claimed /
// closeout not pass / pending drift) throws fail-closed; mount
// pulls admin-superset/mothership_acceptance_closeout through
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
  function validateMothershipAcceptanceCloseout(r){
    if(!r||r.ok!==true||r.closeout_pass!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_mothership_acceptance_closeout_response");
    if(r.can_deploy!==false||r.can_open_income!==false||r.sellable!==0||r.transactions!==0)throw new Error("bad_mothership_acceptance_closeout_response");
    if(JSON.stringify(r.pending)!==JSON.stringify(["deployment","final_price","payment_opening","call_opening"]))throw new Error("bad_mothership_acceptance_closeout_response");
    if(!(r.settled_count>=8)||r.pending_count!==4)throw new Error("bad_mothership_acceptance_closeout_response");
    if(!Array.isArray(r.blockers)||r.blockers.length<1)throw new Error("bad_mothership_acceptance_closeout_response");
    if(JSON.stringify(r.pending_zh)!==JSON.stringify(["部署","定价","付费","通话"]))throw new Error("bad_mothership_acceptance_closeout_response");
    if(r.blocker_count!==r.blockers.length||r.blockers_zh!=="部署阻断"+r.blockers.length+"项 · 全部开发完并经掌舵人点头前不部署")throw new Error("bad_mothership_acceptance_closeout_response");
    if(r.shares_are_candidate_not_final!==true||JSON.stringify(r.candidate_shares)!==JSON.stringify({running_costs:40,development_token:30,survival_reserve:20,owner_living_small_share:10,cashout:0}))throw new Error("bad_mothership_acceptance_closeout_response");
    if(!Array.isArray(r.checks)||r.checks.map(function(c){return c&&c.name;}).join()!==CHECK_ORDER.join()||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_mothership_acceptance_closeout_response");
    return r;
  }
  var CHECK_ZH={mothership_final_pass:"母舰总验收核",deploy_total_honest_blocked:"部署总核诚实拦截",package_total_aligned:"套餐总核对齐",revenue_renewal_ledger_monthly:"收入续费逐月",revenue_same_ledger_monthly:"收入同账逐月",pending_reserved_only:"待办只剩保留项",no_face_claims_deployed_or_purchasable:"无面冒充已部署可购",price_null_sellable_zero:"价格待定不可售"};
  var CHECK_ORDER=Object.keys(CHECK_ZH);
  function renderMothershipAcceptanceCloseout(r){
    validateMothershipAcceptanceCloseout(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" · 过</li>";}).join("");
    return '<div class="mothership-acceptance-closeout"><h3>母舰验收收尾</h3><p>记录 '+esc(r.record_date)+' · 已收尾 '+esc(r.settled_count)+' 件 · 待掌舵人 '+esc(r.pending_count)+' 件（'+esc(r.pending_zh.join("/"))+'）· '+esc(r.blockers_zh)+' · 验收收尾过 · 候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版) · 全部开发完再部署, 未部署, 价格待定</p><ul>'+rows+"</ul></div>";
  }
  async function callMothershipAcceptanceCloseout(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"mothership_acceptance_closeout",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateMothershipAcceptanceCloseout(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callMothershipAcceptanceCloseout(f).then(function(r){
      el.innerHTML=renderMothershipAcceptanceCloseout(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>母舰验收收尾失败，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent=zhError(e);
    });
  }
  var api={validateMothershipAcceptanceCloseout:validateMothershipAcceptanceCloseout,renderMothershipAcceptanceCloseout:renderMothershipAcceptanceCloseout,callMothershipAcceptanceCloseout:callMothershipAcceptanceCloseout,mount:mount,zhError:zhError,CHECK_ZH:CHECK_ZH,CHECK_ORDER:CHECK_ORDER};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MothershipAcceptanceCloseout=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("mothership-acceptance-closeout"),document.getElementById("mothership-acceptance-closeout-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
