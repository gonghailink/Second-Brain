// Panel deploy checklist client: bad payload (price not null /
// deployed claimed / ready while blockers remain / gate drift)
// throws fail-closed; never renders a deployed claim.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validatePanelDeployChecklist(r){
    if(!r||r.ok!==true||r.deployed!==false||r.price!==null||r.purchasable!==false)throw new Error("bad_panel_deploy_checklist_response");
    if(!Array.isArray(r.items)||r.items.length<11||!Array.isArray(r.blockers))throw new Error("bad_panel_deploy_checklist_response");
    var open=r.items.filter(function(i){return !i||i.done!==true;}).map(function(i){return i&&i.key;});
    if(open.join()!==r.blockers.join())throw new Error("bad_panel_deploy_checklist_response");
    if(r.ready_to_deploy!==(r.blockers.length===0))throw new Error("bad_panel_deploy_checklist_response");
    if(r.items.some(function(i){return !i||typeof i.key!=="string"||typeof i.label_zh!=="string"||typeof i.done!=="boolean";}))throw new Error("bad_panel_deploy_checklist_response");
    return r;
  }
  function renderPanelDeployChecklist(r){
    validatePanelDeployChecklist(r);
    var rows=r.items.map(function(i){
      return '<div class="row"><span>'+esc(i.label_zh)+'</span><span>'+(i.done?"已过":"待办")+'</span></div>';
    }).join("");
    var head=r.ready_to_deploy?"部署前核查: 全部过闸, 等掌舵人下令部署":"部署前核查: 未就绪, 还有"+r.blockers.length+"项待办";
    return '<div class="panel-deploy-checklist"><h3>'+head+'</h3><p>本地核查清单, 未部署, 价格待定</p>'+rows+"</div>";
  }
  var api={validatePanelDeployChecklist:validatePanelDeployChecklist,renderPanelDeployChecklist:renderPanelDeployChecklist};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined")window.PanelDeployChecklist=api;
})();
