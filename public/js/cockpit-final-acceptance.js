// Cockpit final acceptance client 驾驶舱最终验收: bad payload
// (price not null / not aligned / deployed claimed / column or
// chart drift / any check failing) throws fail-closed; mount
// pulls admin-superset/cockpit_final_acceptance through
// /cockpit/api/call and renders the one verdict. No polling,
// no keys, never claims deployed or purchasable.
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
  var CHECK_ORDER=["columns_20_whitelist_panel_match","admin_superset_no_inversion_complete","panel_nodes_20_gw_route_contract","panel_no_direct_db_no_keys","chart_twelve_types","chart_shape_recommend_covers_twelve","chart_two_source_kinds_whitelisted","package_final_acceptance_aligned","membership_switch_package_faces_whitelisted","presence_true_signal_two_seats","weather_honest_source_no_fake_temp","call_off_reserved_placeholder_only","price_null_not_purchasable_not_deployed"];
  var CHECK_ZH={columns_20_whitelist_panel_match:"二十栏目白名单面板一致",admin_superset_no_inversion_complete:"管理员超集无倒挂完整",panel_nodes_20_gw_route_contract:"二十面板节点总线路由契约",panel_no_direct_db_no_keys:"面板不直连库不持钥匙",chart_twelve_types:"十二图齐全",chart_shape_recommend_covers_twelve:"形状推荐覆盖十二图",chart_two_source_kinds_whitelisted:"线图两类数据源白名单",package_final_acceptance_aligned:"套餐定版验收对齐",membership_switch_package_faces_whitelisted:"会员开关套餐面白名单",presence_true_signal_two_seats:"两席在场真信号",weather_honest_source_no_fake_temp:"天气诚实源不假温度",call_off_reserved_placeholder_only:"通话关闭预留仅占位",price_null_not_purchasable_not_deployed:"价格待定不可购未部署"};
  function checkRows(r){return "<ul>"+r.checks.map(function(c){return "<li>"+esc(CHECK_ZH[c.name]||"未知核查")+" \u2713</li>";}).join("")+"</ul>";}
  function validateCockpitFinalAcceptance(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.purchasable!==false||r.deployed!==false)throw new Error("bad_cockpit_final_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.map(function(c){return c&&c.name;}).join()!==CHECK_ORDER.join()||r.checks.some(function(c){return !c||c.pass!==true;}))throw new Error("bad_cockpit_final_acceptance_response");
    if(!r.summary||r.summary.columns!==20||r.summary.reachable!==20||r.summary.chart_types!==12)throw new Error("bad_cockpit_final_acceptance_response");
    if(r.summary.methods_injected!==r.summary.methods_total||!(r.summary.methods_total>0))throw new Error("bad_cockpit_final_acceptance_response");
    if(!Array.isArray(r.pending)||r.pending.indexOf("deployment")<0||r.pending.indexOf("final_price")<0)throw new Error("bad_cockpit_final_acceptance_response");
    return r;
  }
  function renderCockpitFinalAcceptance(r){
    validateCockpitFinalAcceptance(r);
    return '<div class="cockpit-final-acceptance"><h3>驾驶舱最终验收</h3><p>'+
      esc(r.summary.reachable)+"/"+esc(r.summary.columns)+" 栏目可达 · 方法 "+
      esc(r.summary.methods_injected)+"/"+esc(r.summary.methods_total)+
      " · 十二图 · 套餐定版已对齐 · 未部署, 价格待定, 开通付费待掌舵人</p>"+checkRows(r)+"</div>";
  }
  async function callCockpitFinalAcceptance(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{
      method:"POST",
      headers:{"content-type":"application/json"},
      body:JSON.stringify({column:"admin-superset",method:"cockpit_final_acceptance",args:[]}),
    });
    var j=await res.json();
    if(!j.ok)throw new Error(j.error||j.reason||res.status);
    return validateCockpitFinalAcceptance(j.result);
  }
  function mount(el,msgEl,fetchFn){
    if(!el)return;
    var f=fetchFn||fetch;
    callCockpitFinalAcceptance(f).then(function(r){
      el.innerHTML=renderCockpitFinalAcceptance(r);
      if(msgEl)msgEl.textContent="";
    }).catch(function(e){
      el.innerHTML='<div class="row"><span>驾驶舱最终验收失败，已拦截显示</span></div>';
      if(msgEl)msgEl.textContent=zhError(e);
    });
  }
  var api={CHECK_ORDER:CHECK_ORDER,CHECK_ZH:CHECK_ZH,validateCockpitFinalAcceptance:validateCockpitFinalAcceptance,renderCockpitFinalAcceptance:renderCockpitFinalAcceptance,callCockpitFinalAcceptance:callCockpitFinalAcceptance,mount:mount,zhError:zhError};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.CockpitFinalAcceptance=api;
    if(typeof document!=="undefined"){
      var boot=function(){mount(document.getElementById("cockpit-final-acceptance"),document.getElementById("cockpit-final-acceptance-msg"));};
      if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
    }
  }
})();
