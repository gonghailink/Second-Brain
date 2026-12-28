// Term acceptance client: bad payload (price not null /
// not aligned / check failing / term drift) throws fail-closed.
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  var CHECK_ORDER=["four_terms_1_3_6_12","annual_pay10_use12_all_faces","quarter_semi_discount_pending","prepaid_future_money","longer_term_better_value","expiry_periods_match_terms","reminders_30_7_3_1_0","no_auto_renew_no_auto_charge","price_locked_raise_at_renewal","expiry_readonly_no_delete","price_null_everywhere"];
  var CHECK_ZH={four_terms_1_3_6_12:"四档时效",annual_pay10_use12_all_faces:"年付付10用12",quarter_semi_discount_pending:"季半年折扣待定价",prepaid_future_money:"预付先收未来钱",longer_term_better_value:"周期越长越划算",expiry_periods_match_terms:"到期周期对齐",reminders_30_7_3_1_0:"到期提醒",no_auto_renew_no_auto_charge:"不自动续费扣款",price_locked_raise_at_renewal:"期内锁价续费才调",expiry_readonly_no_delete:"到期只读不删",price_null_everywhere:"价格待定"};
  var WANT=[["monthly",1,1],["quarterly",null,3],["semiannual",null,6],["annual",10,12]];
  function validateTermAcceptance(r){
    if(!r||r.ok!==true||r.aligned!==true||r.price!==null||r.sellable!==0||r.purchasable!==false)throw new Error("bad_term_acceptance_response");
    if(!Array.isArray(r.checks)||r.checks.length!==CHECK_ORDER.length||r.checks.some(function(c,i){return !c||c.pass!==true||c.name!==CHECK_ORDER[i];}))throw new Error("bad_term_acceptance_response");
    if(!Array.isArray(r.terms)||r.terms.length!==4)throw new Error("bad_term_acceptance_response");
    for(var i=0;i<4;i++){var t=r.terms[i];if(!t||t.term!==WANT[i][0]||t.months_paid!==WANT[i][1]||t.months_granted!==WANT[i][2]||t.price!==null||t.sellable!==0||t.purchasable!==false)throw new Error("bad_term_acceptance_response");}
    if(JSON.stringify(r.reminder_days_before)!=="[30,7,3,1,0]"||r.grace_days!==7)throw new Error("bad_term_acceptance_response");
    return r;
  }
  function renderTermAcceptance(r){
    validateTermAcceptance(r);
    var rows=r.terms.map(function(t){
      var note=t.term==="annual"?"付10用12 · 先收未来钱":t.months_paid===null?"折扣待定价":"基础档";
      return '<div class="row"><span>'+esc(t.label_zh)+" · "+note+'</span><span>价格待定</span></div>';
    }).join("");
    var checkRows=r.checks.map(function(c){return '<div class="row"><span>'+esc(CHECK_ZH[c.name]||"未知核查")+'</span><span>过</span></div>';}).join("");
    return '<div class="term-acceptance"><h3>套餐时效完整验收</h3><p>月付/三个月付/半年付/年付四档已对齐验收, 周期越长越划算, 最终价格待定</p>'+rows+checkRows+"</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "term_acceptance", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderTermAcceptance(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "套餐时效完整验收暂不可用";
    }
  }
  var api={validateTermAcceptance:validateTermAcceptance,renderTermAcceptance:renderTermAcceptance, mount: mount, CHECK_ORDER: CHECK_ORDER, CHECK_ZH: CHECK_ZH};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipTermAcceptance=api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-term-acceptance");
      if (el) mount(el, document.getElementById("cockpit-membership-term-acceptance-msg"));
    });
  }
})();
