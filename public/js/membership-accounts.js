// 会员信息账号栏目渲染：管理员看每个会员开通情况。
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function valid(r){return r&&r.ok===true&&r.price===null&&Array.isArray(r.accounts)&&r.total===r.accounts.length;}
  async function callAccounts(fetchFn){
    var res=await fetchFn("/cockpit/api/call",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({column:"membership-switch",method:"member_accounts",args:[]})});
    var data=await res.json(); var result=data&&data.result;
    if(!res.ok||!valid(result)) throw new Error("bad_member_accounts_response");
    return result;
  }
  var TIER_ZH={free:"免费",entry:"入门",medium:"中级",advanced:"高级"};
  function filterAccounts(r,q,tier){
    q=String(q||"").trim().toLowerCase();
    return r.accounts.filter(function(a){
      if(tier&&a.tier!==tier) return false;
      if(q&&String(a.account_id).toLowerCase().indexOf(q)<0&&String(a.name||"").toLowerCase().indexOf(q)<0) return false;
      return true;
    });
  }
  function renderAccounts(r,q,tier){
    if(!r.accounts.length) return "<p>暂无会员账号</p>";
    var summary=(r.tier_summary||[]).map(function(t){return esc(TIER_ZH[t.tier]||t.tier)+" "+t.count;}).join(" · ");
    var list=filterAccounts(r,q,tier);
    var rows=list.map(function(a){
      var detail=(a.switches||[]).map(function(sw){return esc(sw.feature)+"："+esc(sw.state_zh);}).join("；")||"无开关记录";
      detail+="｜档位开关："+(Array.isArray(a.tier_switches)?(a.tier_switches.map(esc).join("、")||"无"):"待读入");
      return "<tr data-account=\""+esc(a.account_id)+"\"><td>"+esc(a.account_id)+"</td><td>"+esc(a.name||"—")+"</td><td>"+esc(a.tier_zh)+"</td><td>"+esc(a.status_zh)+"</td><td>开"+a.switch_on_count+" 关"+a.switch_off_count+"</td><td>"+esc(a.expires_at?a.expires_at.slice(0,10):"—")+"</td><td>"+esc(a.grace_until?a.grace_until.slice(0,10):"—")+"</td></tr>"
        +"<tr class=\"member-account-detail\" hidden><td colspan=\"7\">"+detail+"</td></tr>";
    }).join("");
    var opts='<option value="">全部档位</option>'+Object.keys(TIER_ZH).map(function(t){return '<option value="'+t+'"'+(tier===t?" selected":"")+">"+TIER_ZH[t]+"</option>";}).join("");
    return '<p class="member-tier-summary">'+summary+"</p>"
      +'<label>搜索账号 <input type="search" data-member-search value="'+esc(q||"")+'"></label> '
      +'<label>档位 <select data-member-tier>'+opts+"</select></label>"
      +"<table class=\"member-accounts\"><thead><tr><th>账号</th><th>名称</th><th>档位</th><th>开通情况</th><th>开关</th><th>到期</th><th>宽限</th></tr></thead><tbody>"+(rows||'<tr><td colspan="7">无符合账号</td></tr>')+"</tbody></table>"
      +"<p>共"+r.total+"个会员，已开通"+r.active_count+"个，当前显示"+list.length+"个。点行看开关详情。</p>";
  }
  var api={callAccounts:callAccounts,renderAccounts:renderAccounts,filterAccounts:filterAccounts};
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipAccounts=api;
    var host=document.getElementById("cockpit-membership-accounts");
    if(host) callAccounts(window.fetch.bind(window)).then(function(r){
      host.innerHTML=renderAccounts(r);
      host.addEventListener("input",function(e){
        var q=host.querySelector("[data-member-search]"),t=host.querySelector("[data-member-tier]");
        if(e.target===q||e.target===t){var pos=q?q.selectionStart:0;host.innerHTML=renderAccounts(r,q?q.value:"",t?t.value:"");
          var nq=host.querySelector("[data-member-search]");if(nq&&e.target===q){nq.focus();try{nq.setSelectionRange(pos,pos);}catch(_){}}}
      });
      host.addEventListener("click",function(e){
        var tr=e.target.closest?e.target.closest("tr[data-account]"):null;
        if(tr&&tr.nextElementSibling) tr.nextElementSibling.hidden=!tr.nextElementSibling.hidden;
      });
    }).catch(function(){var m=document.getElementById("cockpit-membership-accounts-msg"); if(m)m.textContent="会员账号数据异常，已拦截显示";});
  }
})();
