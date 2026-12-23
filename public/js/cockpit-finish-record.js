// Cockpit finish record client 驾驶舱收尾记录: bad payload
// (price not null / deployed claimed / pending drift / any check
// failing) throws fail-closed; mount pulls
// admin-superset/cockpit_finish_record through /cockpit/api/call
// and renders the dated ledger. No polling, no keys, never
// claims deployed or purchasable.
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
  var CHECK_ORDER=["final_acceptance_aligned","record_pending_matches_acceptance","package_record_aligned","package_four_tiers_current","settled_at_least_8","every_entry_dated_sourced","no_duplicate_keys","price_null_not_deployed"];
  var CHECK_ZH={final_acceptance_aligned:"最终验收对齐",record_pending_matches_acceptance:"记录待办与验收一致",package_record_aligned:"套餐记录对齐",package_four_tiers_current:"套餐四档现行",settled_at_least_8:"已收尾至少八件",every_entry_dated_sourced:"每条有日期有来源",no_duplicate_keys:"无重复键",price_null_not_deployed:"价格待定未部署"};
  function checkRows(r){return "<ul>"+r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" \u2713</li>";}).join("")+"</ul>";}
  function validateCockpitFinishRecord(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_cockpit_finish_record_response");
    if(r.record_date!=="2026-12-23")throw new Error("bad_cockpit_finish_record_response");
    if(!Array.isArray(r.checks)||r.checks.map(function(c){return c&&c.name;}).join()!==CHECK_ORDER.join()||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_cockpit_finish_record_response");
    if(!Array.isArray(r.entries)||r.entries.length<12)throw new Error("bad_cockpit_finish_record_response");
    var pending=r.entries.filter(function(e){return e&&e.status==="pending_reserved";}).map(function(e){return e.key;});
    if(pending.join()!=="deployment,final_price,payment_opening,call_opening")throw new Error("bad_cockpit_finish_record_response");
    if(!(r.settled_count>=8)||r.pending_count!==4)throw new Error("bad_cockpit_finish_record_response");
    return r;
  }
  function renderCockpitFinishRecord(r){
    validateCockpitFinishRecord(r);
    var rows=r.entries.map(function(e){
      return "<li>"+esc(e.date)+" · "+esc(e.ruling_zh)+"（"+esc(e.source)+"）"+
        (e.status==="pending_reserved"?" · 待掌舵人":" · 已收尾")+"</li>";
    }).join("");
    return '<div class="cockpit-finish-record"><h3>驾驶舱收尾记录</h3><p>'+
      esc(r.settled_count)+" 件已收尾 · "+esc(r.pending_count)+
      " 件待掌舵人（部署/定价/付费/通话）· 未部署, 价格待定</p><ul>"+rows+"</ul>"+checkRows(r)+"</div>";
  }
  async function callCockpitFinishRecord(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"cockpit_finish_record",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateCockpitFinishRecord(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callCockpitFinishRecord(f).then(function(r){
      el.innerHTML=renderCockpitFinishRecord(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>驾驶舱收尾记录失败，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent=zhError(e);
    });
  }
  var api={CHECK_ORDER:CHECK_ORDER,CHECK_ZH:CHECK_ZH,validateCockpitFinishRecord:validateCockpitFinishRecord,renderCockpitFinishRecord:renderCockpitFinishRecord,callCockpitFinishRecord:callCockpitFinishRecord,mount:mount,zhError:zhError};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.CockpitFinishRecord=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("cockpit-finish-record"),document.getElementById("cockpit-finish-record-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
