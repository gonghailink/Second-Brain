// 会员信息账号栏目渲染：管理员看每个会员开通情况。
(function () {
  "use strict";
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  // Frontend mirror of the backend row-honesty gate: a polluted
  // payload must not render reserved switches opened, duplicate
  // accounts double-counted, or an unknown tier as 高级. The
  // reserved list mirrors RESERVED_SWITCHES in
  // membership-tier-switch-core.ts (frontend cannot import it).
  var RESERVED={matrix:1,call:1,strategist_api:1,matrix_social:1,matrix_group_chat:1};
  function validDate(v){return v===null||(typeof v==="string"&&isFinite(Date.parse(v)));}
  function valid(r){
    if(!r||r.ok!==true||r.price!==null||r.sellable!==0||r.charging!==false
      ||!Array.isArray(r.accounts)||r.total!==r.accounts.length) return false;
    var seen={},counts={active:0,inactive:0,grace:0,expired:0},tiers={free:0,entry:0,medium:0,advanced:0};
    for(var i=0;i<r.accounts.length;i++){
      var a=r.accounts[i];
      if(!a||typeof a.account_id!=="string"||!a.account_id.trim()
        ||a.account_id!==a.account_id.trim()||seen[a.account_id]) return false;
      seen[a.account_id]=1;
      if(a.tier===null){if(a.tier_zh!=="档位未知")return false;}
      else if(TIER_ZH[a.tier]){if(a.tier_zh!==TIER_ZH[a.tier])return false;tiers[a.tier]++;}
      else return false;
      if(!STATUS_ZH[a.status]||a.status_zh!==STATUS_ZH[a.status]) return false;
      counts[a.status]++;
      if(!validDate(a.expires_at)||!validDate(a.grace_until)) return false;
      if(!Array.isArray(a.switches)) return false;
      var feats={},on=0;
      for(var j=0;j<a.switches.length;j++){
        var sw=a.switches[j];
        if(!sw||typeof sw.feature!=="string"||!sw.feature.trim()
          ||sw.feature!==sw.feature.trim()||feats[sw.feature]
          ||typeof sw.on!=="boolean") return false;
        feats[sw.feature]=1;
        if(RESERVED[sw.feature]){
          if(sw.on!==false||sw.reserved!==true||sw.state_zh!=="预留关闭") return false;
        }else{
          if(sw.reserved===true) return false;
          if(sw.state_zh!==(sw.on?"已开通":"未开通")) return false;
          if(sw.on) on++;
        }
      }
      if(a.switch_on_count!==on||a.switch_off_count!==a.switches.length-on) return false;
      if(a.tier_switches!==null){
        if(!Array.isArray(a.tier_switches)) return false;
        var ts={};
        for(var k=0;k<a.tier_switches.length;k++){
          var f=a.tier_switches[k];
          if(typeof f!=="string"||!f.trim()||f!==f.trim()||ts[f]||RESERVED[f]) return false;
          ts[f]=1;
        }
      }
    }
    if(r.active_count!==counts.active||r.inactive_count!==counts.inactive
      ||r.grace_count!==counts.grace||r.expired_count!==counts.expired) return false;
    if(!Array.isArray(r.tier_summary)||r.tier_summary.length!==4) return false;
    for(var m=0;m<4;m++){
      var t=r.tier_summary[m];
      if(!t||tiers[t.tier]!==t.count) return false;
    }
    return true;
  }
  async function callAccounts(fetchFn,offset,query,tier,status){
    var res=await fetchFn("/cockpit/api/call",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({column:"membership-switch",method:"member_accounts",args:[50,offset||0,String(query||"").trim().slice(0,128),TIER_ZH[tier]?tier:"",STATUS_ZH[status]?status:""]})});
    var data=await res.json(); var result=data&&data.result;
    if(!res.ok||!valid(result)) throw new Error("bad_member_accounts_response");
    return result;
  }
  var TIER_ZH={free:"免费",entry:"入门",medium:"中级",advanced:"高级"};
  var STATUS_ZH={active:"已开通",inactive:"未开通",grace:"宽限中",expired:"已到期"};
  function filterAccounts(r,q,tier,status){
    q=String(q||"").trim().toLowerCase();
    return r.accounts.filter(function(a){
      if(tier&&a.tier!==tier) return false;
      if(status&&a.status!==status) return false;
      if(q&&String(a.account_id).toLowerCase().indexOf(q)<0&&String(a.name||"").toLowerCase().indexOf(q)<0) return false;
      return true;
    });
  }
  function renderAccounts(r,q,tier,status){
    // Never drop the controls on an empty result: a filtered
    // zero-result page must keep search/tier/status so the admin
    // can clear the filter instead of being trapped on a dead end.
    var summary=(r.tier_summary||[]).map(function(t){return esc(TIER_ZH[t.tier]||t.tier)+" "+t.count;}).join(" · ")||"—";
    var list=filterAccounts(r,q,tier,status);
    var rows=list.map(function(a){
      var detail=(a.switches||[]).map(function(sw){return esc(sw.feature)+"："+esc(sw.state_zh);}).join("；")||"无开关记录";
      detail+="｜档位开关："+(Array.isArray(a.tier_switches)?(a.tier_switches.map(esc).join("、")||"无"):"待读入");
      return "<tr data-account=\""+esc(a.account_id)+"\"><td>"+esc(a.account_id)+"</td><td>"+esc(a.name||"—")+"</td><td>"+esc(a.tier_zh)+"</td><td>"+esc(a.status_zh)+"</td><td>开"+a.switch_on_count+" 关"+a.switch_off_count+"</td><td>"+esc(a.expires_at?a.expires_at.slice(0,10):"—")+"</td><td>"+esc(a.grace_until?a.grace_until.slice(0,10):"—")+"</td></tr>"
        +"<tr class=\"member-account-detail\" hidden><td colspan=\"7\">"+detail+"</td></tr>";
    }).join("");
    var opts='<option value="">全部档位</option>'+Object.keys(TIER_ZH).map(function(t){return '<option value="'+t+'"'+(tier===t?" selected":"")+">"+TIER_ZH[t]+"</option>";}).join("");
    var sopts='<option value="">全部状态</option>'+Object.keys(STATUS_ZH).map(function(s){return '<option value="'+s+'"'+(status===s?" selected":"")+">"+STATUS_ZH[s]+"</option>";}).join("");
    return '<p class="member-tier-summary">已加载汇总：'+summary+"</p>"
      +'<label>搜索账号 <input type="search" data-member-search value="'+esc(q||"")+'"></label> '
      +'<label>档位 <select data-member-tier>'+opts+"</select></label> "
      +'<label>状态 <select data-member-status>'+sopts+"</select></label>"
      +"<table class=\"member-accounts\"><thead><tr><th>账号</th><th>名称</th><th>档位</th><th>开通情况</th><th>开关</th><th>到期</th><th>宽限</th></tr></thead><tbody>"+(rows||'<tr><td colspan="7">无符合账号</td></tr>')+"</tbody></table>"
      +"<p>已加载"+(r.total||0)+"个会员，已开通"+(r.active_count||0)+"个，当前显示"+list.length+"个。点行看开关详情。"
      +(r.query?'（全库搜索：'+esc(r.query)+'）':"")
      +(r.tier_filter?'（全库档位筛选：'+esc(TIER_ZH[r.tier_filter]||r.tier_filter)+'）':"")
      +(r.status_filter?'（全库状态筛选：'+esc(STATUS_ZH[r.status_filter]||r.status_filter)+'）':"")
      +(r.has_more?' 还有更多会员未加载。<button type="button" data-member-more>加载更多</button>':"")+"</p>";
  }
  function mergeAccounts(r,next){
    var seen={},accounts=[];
    r.accounts.concat(next.accounts).forEach(function(a){if(!seen[a.account_id]){seen[a.account_id]=1;accounts.push(a);}});
    var summary=Object.keys(TIER_ZH).map(function(tier){return {tier:tier,count:accounts.filter(function(a){return a.tier===tier;}).length};});
    return {ok:true,price:null,sellable:0,charging:false,accounts:accounts,tier_summary:summary,
      total:accounts.length,active_count:accounts.filter(function(a){return a.status==="active";}).length,
      grace_count:accounts.filter(function(a){return a.status==="grace";}).length,
      inactive_count:accounts.filter(function(a){return a.status==="inactive";}).length,
      expired_count:accounts.filter(function(a){return a.status==="expired";}).length,
      has_more:next.has_more===true,next_offset:next.next_offset,query:next.query||r.query||null,tier_filter:next.tier_filter||r.tier_filter||null,status_filter:next.status_filter||r.status_filter||null};
  }
  var api={validAccounts:valid,callAccounts:callAccounts,renderAccounts:renderAccounts,filterAccounts:filterAccounts,mergeAccounts:mergeAccounts};
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  if(typeof window!=="undefined"){
    window.MembershipAccounts=api;
    var host=document.getElementById("cockpit-membership-accounts");
    if(host) callAccounts(window.fetch.bind(window)).then(function(r){
      host.innerHTML=renderAccounts(r);
      var searchTimer=null,searchSeq=0;
      host.addEventListener("input",function(e){
        var q=host.querySelector("[data-member-search]"),t=host.querySelector("[data-member-tier]"),st=host.querySelector("[data-member-status]");
        if(e.target!==q&&e.target!==t&&e.target!==st) return;
        var qv=q?q.value:"",tv=t?t.value:"",sv=st?st.value:"",pos=q?q.selectionStart:0;
        host.innerHTML=renderAccounts(r,qv,tv,sv);
        var nq=host.querySelector("[data-member-search]");
        if(nq&&e.target===q){nq.focus();try{nq.setSelectionRange(pos,pos);}catch(_){}}
        if(e.target===t||e.target===st){
          var tseq=++searchSeq;
          callAccounts(window.fetch.bind(window),0,qv,tv,sv).then(function(next){
            if(tseq!==searchSeq) return;
            r=next;host.innerHTML=renderAccounts(r,qv,tv,sv);
          }).catch(function(){});
          return;
        }
        if(e.target!==q) return;
        // Search all members server-side (debounced); local filter
        // alone would miss everyone past the loaded page.
        clearTimeout(searchTimer); var seq=++searchSeq;
        searchTimer=setTimeout(function(){
          callAccounts(window.fetch.bind(window),0,qv,tv,sv).then(function(next){
            if(seq!==searchSeq) return;
            r=next;host.innerHTML=renderAccounts(r,qv,tv,sv);
            var sq=host.querySelector("[data-member-search]");
            if(sq){sq.focus();try{sq.setSelectionRange(pos,pos);}catch(_){}}
          }).catch(function(){});
        },300);
      });
      host.addEventListener("click",function(e){
        if(e.target.closest&&e.target.closest("[data-member-more]")){
          e.target.disabled=true;
          callAccounts(window.fetch.bind(window),r.next_offset,r.query||"",r.tier_filter||"",r.status_filter||"").then(function(next){
            r=mergeAccounts(r,next);host.innerHTML=renderAccounts(r,r.query||"",r.tier_filter||"",r.status_filter||"");
          }).catch(function(){e.target.disabled=false;});
          return;
        }
        var tr=e.target.closest?e.target.closest("tr[data-account]"):null;
        if(tr&&tr.nextElementSibling) tr.nextElementSibling.hidden=!tr.nextElementSibling.hidden;
      });
    }).catch(function(){var m=document.getElementById("cockpit-membership-accounts-msg"); if(m)m.textContent="会员账号数据异常，已拦截显示";});
  }
})();
