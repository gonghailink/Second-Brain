// Mothership acceptance closeout client 母舰验收收尾: bad
// payload (price not null / deployed or can_deploy claimed /
// closeout not pass / pending drift) throws fail-closed; mount
// pulls admin-superset/mothership_acceptance_closeout through
// /cockpit/api/call. No polling, no keys.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateMothershipAcceptanceCloseout(r){
    if(!r||r.ok!==true||r.closeout_pass!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_mothership_acceptance_closeout_response");
    if(r.can_deploy!==false||r.can_open_income!==false||r.sellable!==0||r.transactions!==0)throw new Error("bad_mothership_acceptance_closeout_response");
    if(JSON.stringify(r.pending)!==JSON.stringify(["deployment","final_price","payment_opening","call_opening"]))throw new Error("bad_mothership_acceptance_closeout_response");
    if(!(r.settled_count>=8)||r.pending_count!==4)throw new Error("bad_mothership_acceptance_closeout_response");
    if(!Array.isArray(r.blockers)||r.blockers.length<1)throw new Error("bad_mothership_acceptance_closeout_response");
    if(!Array.isArray(r.checks)||r.checks.length<8||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_mothership_acceptance_closeout_response");
    return r;
  }
  function renderMothershipAcceptanceCloseout(r){
    validateMothershipAcceptanceCloseout(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(c.name)+" · 过</li>";}).join("");
    return '<div class="mothership-acceptance-closeout"><h3>母舰验收收尾</h3><p>记录 '+esc(r.record_date)+' · 已收尾 '+esc(r.settled_count)+' 件 · 待掌舵人 '+esc(r.pending_count)+' 件（部署/定价/付费/通话）· 验收收尾过 · 全部开发完再部署, 未部署, 价格待定</p><ul>'+rows+"</ul></div>";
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
      el.innerHTML='<div class="row"><span>母舰验收收尾失败（fail-closed）</span></div>';
      if(msgEl)msgEl.textContent="契约失败 fail-closed："+e.message;
    });
  }
  var api={validateMothershipAcceptanceCloseout:validateMothershipAcceptanceCloseout,renderMothershipAcceptanceCloseout:renderMothershipAcceptanceCloseout,callMothershipAcceptanceCloseout:callMothershipAcceptanceCloseout,mount:mount};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MothershipAcceptanceCloseout=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("mothership-acceptance-closeout"),document.getElementById("mothership-acceptance-closeout-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
