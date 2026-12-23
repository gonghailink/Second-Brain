// Cockpit works shelf client (我的作品架渲染). Renders
// backend fields only; malformed payload (non-null price,
// shelf counts disagreeing, unknown kind) refused whole.
(function(){"use strict";
function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;");}
function isStr(v){return typeof v==="string"&&v.length>0;}
var KINDS=["document","spreadsheet","presentation","pdf","image"];
function validItem(i){return i&&KINDS.indexOf(i.kind)>=0&&isStr(i.kind_zh)&&isStr(i.id)&&isStr(i.title)&&Number.isFinite(i.created_at);}
function validShelf(r){
 if(!r||r.ok!==true||r.price!==null||r.purchasable!==false)return false;
 if(!isStr(r.current_tier_zh)||!isStr(r.summary_zh))return false;
 if(!Array.isArray(r.items)||!r.items.every(validItem))return false;
 if(!Array.isArray(r.shelves)||r.shelves.length!==KINDS.length)return false;
 if(!r.counts||typeof r.counts!=="object")return false;
 var sum=0;
 for(var k=0;k<KINDS.length;k++){
  var c=r.counts[KINDS[k]],s=r.shelves[k];
  if(!Number.isInteger(c)||c<0)return false;
  if(!s||s.kind!==KINDS[k]||s.count!==c||!Array.isArray(s.items)||!s.items.every(validItem))return false;
  sum+=c;
 }
 if(sum!==r.total_count)return false;
 return r.truncated===(r.items.length<r.filtered_count);
}
async function callWorksShelf(fetchFn,kind){
 var res=await fetchFn("/cockpit/api/call",{method:"POST",headers:{"content-type":"application/json"},
  body:JSON.stringify({column:"membership-switch",method:"works_shelf",args:kind?["",kind]:[]})});
 var data=await res.json();var result=data&&data.result;
 if(!res.ok||!validShelf(result))throw new Error("bad_works_shelf_response");
 return result;
}
function renderWorksShelf(r){
 var shelves=r.shelves.map(function(s){
  var rows=s.items.length?s.items.map(function(i){
   return "<li>"+esc(i.title)+" · "+new Date(i.created_at).toISOString().slice(0,10)+"</li>";}).join("")
   :"<li>这一架还空着</li>";
  return "<li>"+esc(s.kind_zh)+"（"+s.count+"）<ul>"+rows+"</ul></li>";
 }).join("");
 return "<ul class=\"works-shelf\"><li>作品架 · 当前档位："+esc(r.current_tier_zh)+"</li><li>"+esc(r.summary_zh)+"</li>"+shelves+"</ul>";
}
function mount(host,msg){callWorksShelf(window.fetch.bind(window)).then(function(r){
 host.innerHTML=renderWorksShelf(r);}).catch(function(){
 if(msg)msg.textContent="作品架数据异常，已拦截显示，请稍后重试";});}
var api={callWorksShelf:callWorksShelf,renderWorksShelf:renderWorksShelf};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(typeof window!=="undefined"){window.MembershipWorksShelf=api;
 var host=document.getElementById("cockpit-membership-works-shelf");
 if(host)mount(host,document.getElementById("cockpit-membership-works-shelf-msg"));}
})();
