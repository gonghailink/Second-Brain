// Membership close client 会员收尾总核: bad payload (price
// not null / deployed or purchasable claimed / close not pass
// / pending drift / sellable nonzero) throws fail-closed;
// mount pulls membership-switch/membership_close through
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
  function validateMembershipClose(r){
    if(!r||r.ok!==true||r.close_pass!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_membership_close_response");
    if(r.sellable!==0||r.can_open_income!==false)throw new Error("bad_membership_close_response");
    if(JSON.stringify(r.pending)!==JSON.stringify(["final_price","payment_opening","deployment"]))throw new Error("bad_membership_close_response");
    if(r.current_stage!=="cockpit_ui_membership")throw new Error("bad_membership_close_response");
    if(!Array.isArray(r.checks)||r.checks.length<16||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_membership_close_response");
    return r;
  }
  function renderMembershipClose(r){
    validateMembershipClose(r);
    var rows=r.checks.map(function(c){return "<li>"+esc(c.name)+" · 过</li>";}).join("");
    return '<div class="membership-close"><h3>会员收尾总核</h3><p>记录 '+esc(r.record_date)+' · 套餐/文案/收入/进展/运营接线七面一判定 · 待掌舵人定价/付费/部署 · 未部署, 价格待定</p><ul>'+rows+"</ul></div>";
  }
  async function callMembershipClose(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"membership-switch",method:"membership_close",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateMembershipClose(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callMembershipClose(f).then(function(r){
      el.innerHTML=renderMembershipClose(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>会员收尾总核失败，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent=zhError(e);
    });
  }
  var api={validateMembershipClose:validateMembershipClose,renderMembershipClose:renderMembershipClose,callMembershipClose:callMembershipClose,mount:mount,zhError:zhError};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipClose=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("cockpit-membership-close"),document.getElementById("cockpit-membership-close-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
