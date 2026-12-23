// Cockpit finish record client 驾驶舱收尾记录: bad payload
// (price not null / deployed claimed / pending drift / any check
// failing) throws fail-closed; mount pulls
// admin-superset/cockpit_finish_record through /cockpit/api/call
// and renders the dated ledger. No polling, no keys, never
// claims deployed or purchasable.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateCockpitFinishRecord(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_cockpit_finish_record_response");
    if(r.record_date!=="2026-12-23")throw new Error("bad_cockpit_finish_record_response");
    if(!Array.isArray(r.checks)||r.checks.length<6||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_cockpit_finish_record_response");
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
      " 件待掌舵人（部署/定价/付费/通话）· 未部署, 价格待定</p><ul>"+rows+"</ul></div>";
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
      el.innerHTML='<div class="row"><span>驾驶舱收尾记录失败（fail-closed）</span></div>';
      if(msgEl)msgEl.textContent="契约失败 fail-closed："+e.message;
    });
  }
  var api={validateCockpitFinishRecord:validateCockpitFinishRecord,renderCockpitFinishRecord:renderCockpitFinishRecord,callCockpitFinishRecord:callCockpitFinishRecord,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.CockpitFinishRecord=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("cockpit-finish-record"),document.getElementById("cockpit-finish-record-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
