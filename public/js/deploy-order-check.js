// Deploy order check client: bad payload (price not null /
// deployed claimed / stage order drift / can_deploy while
// ui_membership open) throws fail-closed.
(function () {
  "use strict";
  var ORDER = ["skeleton", "organs", "ui_membership", "deploy", "income"];
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateDeployOrderCheck(r){
    if(!r||r.ok!==true||r.order_ok!==true||r.deployed!==false||r.price!==null||r.purchasable!==false)throw new Error("bad_deploy_order_check_response");
    if(!Array.isArray(r.stages)||r.stages.length!==5)throw new Error("bad_deploy_order_check_response");
    if(r.stages.map(function(s){return s&&s.key;}).join()!==ORDER.join())throw new Error("bad_deploy_order_check_response");
    for(var i=1;i<5;i++){if(r.stages[i].done===true&&r.stages[i-1].done!==true)throw new Error("bad_deploy_order_check_response");}
    var ui=r.stages[2];
    if(r.can_deploy===true&&ui.done!==true)throw new Error("bad_deploy_order_check_response");
    if(r.can_open_income===true)throw new Error("bad_deploy_order_check_response");
    if(r.stages.some(function(s){return !s||typeof s.label_zh!=="string"||typeof s.done!=="boolean";}))throw new Error("bad_deploy_order_check_response");
    return r;
  }
  function renderDeployOrderCheck(r){
    validateDeployOrderCheck(r);
    var rows=r.stages.map(function(s){
      return '<div class="row"><span>'+esc(s.label_zh)+'</span><span>'+(s.done?"已完成":"未到")+'</span></div>';
    }).join("");
    return '<div class="deploy-order-check"><h3>部署顺序核查: 骨架→器官→驾驶舱UI+会员收尾→部署→开收入, 不许跳序</h3><p>本地核查, 未部署, 价格待定</p>'+rows+"</div>";
  }
  var api={validateDeployOrderCheck:validateDeployOrderCheck,renderDeployOrderCheck:renderDeployOrderCheck};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined")window.DeployOrderCheck=api;
})();
