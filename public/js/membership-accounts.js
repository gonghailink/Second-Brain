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
  function renderAccounts(r){
    if(!r.accounts.length) return "<p>暂无会员账号</p>";
    var rows=r.accounts.map(function(a){
      return "<tr><td>"+esc(a.account_id)+"</td><td>"+esc(a.tier_zh)+"</td><td>"+esc(a.status_zh)+"</td><td>开"+a.switch_on_count+" 关"+a.switch_off_count+"</td><td>"+esc(a.expires_at?a.expires_at.slice(0,10):"—")+"</td></tr>";
    }).join("");
    return "<table class=\"member-accounts\"><thead><tr><th>账号</th><th>档位</th><th>开通情况</th><th>开关</th><th>到期</th></tr></thead><tbody>"+rows+"</tbody></table><p>共"+r.total+"个会员，已开通"+r.active_count+"个</p>";
  }
  var api={callAccounts:callAccounts,renderAccounts:renderAccounts};
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipAccounts=api;
    var host=document.getElementById("cockpit-membership-accounts");
    if(host) callAccounts(window.fetch.bind(window)).then(function(r){host.innerHTML=renderAccounts(r);}).catch(function(){var m=document.getElementById("cockpit-membership-accounts-msg"); if(m)m.textContent="会员账号数据异常，已拦截显示";});
  }
})();
