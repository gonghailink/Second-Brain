// Development progress client: bad payload (price not null /
// claims deployed / order scrambled) throws fail-closed.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  var ORDER="skeleton,organs,cockpit_ui,public_membership,deployment,income";
  function validateDevelopmentProgress(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false)throw new Error("bad_development_progress_response");
    if(r.deployed!==false||r.sellable!==0)throw new Error("bad_development_progress_response");
    if(!Array.isArray(r.stages)||r.stages.map(function(s){return s&&s.key;}).join()!==ORDER)throw new Error("bad_development_progress_response");
    if(r.stages.slice(4).some(function(s){return s.status!=="pending_reserved";}))throw new Error("bad_development_progress_response");
    if(!Array.isArray(r.checks)||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_development_progress_response");
    return r;
  }
  function renderDevelopmentProgress(r){
    validateDevelopmentProgress(r);
    var label={done:"已成",in_progress:"进行中",pending_reserved:"待掌舵人"};
    var rows=r.stages.map(function(s){
      return '<div class="row"><span>'+esc(s.label_zh)+" · "+esc(s.note_zh)+'</span><span>'+esc(label[s.status]||s.status)+"</span></div>";
    }).join("");
    return '<div class="development-progress"><h3>开发进展记录</h3><p>'+esc(r.record_date)+" 进展: 已成 "+r.done_count+" / 进行中 "+r.in_progress_count+" / 待掌舵人 "+r.pending_count+", 未部署, 价格待定</p>"+rows+"</div>";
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
