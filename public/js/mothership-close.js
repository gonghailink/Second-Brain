// Cockpit acceptance close client 母舰收尾总核: bad payload
// (price not null / deployed or can_deploy claimed / close not
// pass / pending drift / ready claimed) throws fail-closed;
// mount pulls admin-superset/mothership_close through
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
  function validateMothershipClose(r){
    if(!r||r.ok!==true||r.close_pass!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_mothership_close_response");
    if(r.can_deploy!==false||r.can_open_income!==false||r.sellable!==0||r.transactions!==0)throw new Error("bad_mothership_close_response");
    if(JSON.stringify(r.pending)!==JSON.stringify(["deployment","final_price","payment_opening","call_opening"]))throw new Error("bad_mothership_close_response");
    if(!(r.settled_count>=8)||r.pending_count!==4)throw new Error("bad_mothership_close_response");
    if(JSON.stringify(r.pending_zh)!==JSON.stringify(["部署","定价","付费","通话"]))throw new Error("bad_mothership_close_response");
    if(!Array.isArray(r.blockers)||r.blockers.length<1)throw new Error("bad_mothership_close_response");
    if(r.blocker_count!==r.blockers.length||r.blockers_zh!=="部署阻断"+r.blocker_count+"项 · 全部开发完并经掌舵人点头前不部署")throw new Error("bad_mothership_close_response");
    if(r.shares_are_candidate_not_final!==true||JSON.stringify(r.candidate_shares)!==JSON.stringify({running_costs:40,development_token:30,survival_reserve:20,owner_living_small_share:10,cashout:0}))throw new Error("bad_mothership_close_response");
    if(!Array.isArray(r.checks)||r.checks.map(function(c){return c&&c.name;}).join()!==CHECK_ORDER.join()||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_mothership_close_response");
    return r;
  }
  var CHECK_ZH={cockpit_close_pass:"驾驶舱收尾核",package_final_aligned:"套餐定版验收对齐",revenue_sample_accepted:"收入样本验收",copy_final_aligned:"文案定版对齐",revenue_same_ledger_monthly:"收入同账逐月",revenue_same_ledger_rows_reverified:"收入同账逐行复核",pending_reserved_only:"待办只剩保留项",deploy_not_ready_honest:"部署未就绪诚实",no_face_claims_deployed_or_purchasable:"无面冒充已部署可购",price_null_sellable_zero:"价格待定不可售"};
  var CHECK_ORDER=Object.keys(CHECK_ZH);
  function renderMothershipClose(r){
    validateMothershipClose(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" · 过</li>";}).join("");
    return '<div class="mothership-close"><h3>母舰收尾总核</h3><p>记录 '+esc(r.record_date)+' · 已收尾 '+esc(r.settled_count)+' 件 · 待掌舵人 '+esc(r.pending_count)+' 件（'+esc(r.pending_zh.join("/"))+'）· '+esc(r.blockers_zh)+' · 收尾总核过 · 候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版) · 未部署, 价格待定</p><ul>'+rows+"</ul></div>";
  }
  async function callMothershipClose(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"mothership_close",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateMothershipClose(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callMothershipClose(f).then(function(r){
      el.innerHTML=renderMothershipClose(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>母舰收尾总核失败，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent=zhError(e);
    });
  }
  var api={validateMothershipClose:validateMothershipClose,renderMothershipClose:renderMothershipClose,callMothershipClose:callMothershipClose,mount:mount,zhError:zhError,CHECK_ZH:CHECK_ZH,CHECK_ORDER:CHECK_ORDER};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MothershipClose=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("mothership-close"),document.getElementById("mothership-close-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
