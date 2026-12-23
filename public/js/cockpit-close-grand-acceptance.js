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
  function validateCockpitCloseGrandAcceptance(r){
    if(!r||r.ok!==true||r.grand_pass!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(r.can_deploy!==false||r.can_open_income!==false||r.sellable!==0||r.transactions!==0)throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(r.current_stage!=="cockpit_ui_membership"||r.next_stage!=="deployment"||r.deploy_after_all_dev_done!==true)throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(JSON.stringify(r.pending)!==JSON.stringify(["deployment","final_price","payment_opening","call_opening"]))throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(!r.summary||r.summary.columns!==20||r.summary.membership_ops_wired!==r.summary.membership_ops_total||r.summary.cockpit_ui_wired!==r.summary.cockpit_ui_total)throw new Error("bad_cockpit_close_grand_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length<16||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_cockpit_close_grand_acceptance_response");
    return r;
  }
  function renderCockpitCloseGrandAcceptance(r){
    validateCockpitCloseGrandAcceptance(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(c.name)+" · 过</li>";}).join("");
    return '<div class="cockpit-close-grand-acceptance"><h3>收尾大总核</h3><p>当前阶段 驾驶舱UI+公共会员收尾 · 全部开发完后再部署 · 会员运营 '+esc(r.summary.membership_ops_wired)+'/'+esc(r.summary.membership_ops_total)+' · 驾驶舱UI '+esc(r.summary.cockpit_ui_wired)+'/'+esc(r.summary.cockpit_ui_total)+' · 待掌舵人 4 件（部署/定价/付费/通话）· 未部署, 价格待定</p><ul>'+rows+"</ul></div>";
  }
  async function callCockpitCloseGrandAcceptance(fetchFn){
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
  var api={validateCockpitCloseGrandAcceptance:validateCockpitCloseGrandAcceptance,renderCockpitCloseGrandAcceptance:renderCockpitCloseGrandAcceptance,callCockpitCloseGrandAcceptance:callCockpitCloseGrandAcceptance,mount:mount,zhError:zhError};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.CockpitCloseGrandAcceptance=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("cockpit-close-grand-acceptance"),document.getElementById("cockpit-close-grand-acceptance-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
