// 茶艺创作中心（本地样机）：只存茶艺短形状与选茶叶/温杯投茶/冲泡品鉴就绪形状，不存图稿正文/客户名单/证件号/金额/账号，不代做不冒充茶艺师不真发送，不出仿制冒充原创处方
export const FREE_LIMIT=40;
const KINDS=['daily','work','exhibition','contest','gallery','other'];
const STATES=['idea','planned','doing','blocked','done','cancelled'];
const PARTNER=['solo','crew','talent','remote','mixed','unknown'];
const READY=['ready','pending','unknown'];
const YESNO=['yes','no','unknown'];
const PRIORITY=['routine','soon','urgent','unknown'];
const CRITICAL_KINDS=['exhibition','contest','gallery'];
const FORBIDDEN=['address','phone','email','contractNo','amount','price','fee','account','card','password','secret','token','apiKey','credential','body','content','idCard','passport','location','bank','gps','designText','clientList','captionText','workUrl','referenceUrl'];
function scanForbidden(v){
  if(!v||typeof v!=='object')return null;
  for(const [k,val] of Object.entries(v)){
    const lk=k.toLowerCase();
    if(FORBIDDEN.some(f=>lk.includes(f.toLowerCase())))return k;
    const hit=scanForbidden(val); if(hit)return hit;
  }
  return null;
}
export function validateTea(s){
  if(!s||typeof s!=='object')return{ok:false,reason:'缺茶艺形状'};
  const bad=scanForbidden(s);
  if(bad)return{ok:false,reason:'拒绝存图稿正文/客户名单/证件号/金额/账号类字段：'+bad};
  if(!s.id||!s.ownerId)return{ok:false,reason:'须编号与主人'};
  if(!s.name||typeof s.name!=='string'||s.name.length>40)return{ok:false,reason:'名称只许短形状'};
  if(!s.placeShape||typeof s.placeShape!=='string'||s.placeShape.length>20)return{ok:false,reason:'地点只许短形状称呼，不存真实地址'};
  if(!KINDS.includes(s.kind))return{ok:false,reason:'种类未知不猜'};
  if(!STATES.includes(s.state))return{ok:false,reason:'状态未知不猜'};
  if(!PARTNER.includes(s.guideKind))return{ok:false,reason:'指导对象种类未知不猜，填 unknown 明示'};
  if(!Number.isFinite(s.dueInDays)||s.dueInDays<-365||s.dueInDays>3650)return{ok:false,reason:'展览倒计时天数须实数（负数=已过日子），未知不垫数'};
  if(!READY.includes(s.materialReady))return{ok:false,reason:'选茶叶就绪未知不猜，填 unknown 明示，只记核没核形状不存正文'};
  if(!READY.includes(s.craftReady))return{ok:false,reason:'温杯投茶就绪未知不猜，填 unknown 明示，只记核没核形状'};
  if(!READY.includes(s.finishReady))return{ok:false,reason:'冲泡品鉴就绪未知不猜，填 unknown 明示，只记核没核形状'};
  if(!YESNO.includes(s.budgetShape))return{ok:false,reason:'预算形状须明示 yes/no/unknown，只记设没设不记金额'};
  if(!PRIORITY.includes(s.priority))return{ok:false,reason:'优先程度未知不猜，填 unknown 明示'};
  if(typeof s.critical!=='boolean')return{ok:false,reason:'是否关键件须明示'};
  if(['planned','doing'].includes(s.state)&&s.guideKind==='unknown')
    return{ok:false,reason:'已排期/进行中须点名指导对象种类，不冒充已准备'};
  if(CRITICAL_KINDS.includes(s.kind)&&s.critical!==true)
    return{ok:false,reason:'公开展览/茶艺比赛/茶艺馆展须明示关键件，不降格'};
  if(CRITICAL_KINDS.includes(s.kind)&&['planned','doing'].includes(s.state)&&s.materialReady==='unknown')
    return{ok:false,reason:'关键件已排期须先明示选茶叶就绪形状，不冒充可开工'};
  if(['exhibition','contest'].includes(s.kind)&&['planned','doing'].includes(s.state)&&s.craftReady==='unknown')
    return{ok:false,reason:'公开展览/茶艺比赛已排期须先明示温杯投茶就绪形状，未明示不冒充已备稿'};
  if(s.state==='done'&&s.finishReady==='unknown'&&CRITICAL_KINDS.includes(s.kind))
    return{ok:false,reason:'关键件做完冲泡品鉴形状未明示不冒充办妥'};
  return{ok:true};
}
const NEXT={idea:['planned','cancelled'],planned:['doing','blocked','cancelled'],
  doing:['blocked','done'],blocked:['planned','doing','cancelled'],done:[],cancelled:[]};
export function transition(s,to,opts={}){
  const v=validateTea(s); if(!v.ok)return v;
  if(!STATES.includes(to))return{ok:false,reason:'目标状态未知'};
  if(!NEXT[s.state].includes(to))return{ok:false,reason:'状态不跳步不复活：'+s.state+'→'+to+' 不许'};
  if(to==='planned'&&opts.ownerConfirmed!==true)
    return{ok:false,reason:'标已排期须主人逐件确认，不冒充已开工'};
  if(to==='doing'&&opts.ownerConfirmed!==true)
    return{ok:false,reason:'开始做茶艺须主人确认，本中心不代做不冒充茶艺师'};
  if(to==='blocked'&&!opts.reason)
    return{ok:false,reason:'卡住须写清卡在哪，不静默停摆'};
  if(to==='done'){
    if(!opts.evidenceShape)return{ok:false,reason:'做完须回读确认形状，不静默关闭'};
    if(s.critical&&opts.finishChecked!==true)
      return{ok:false,reason:'关键件做完须核冲泡品鉴确认形状，未核不许关闭'};
    if(s.kind==='exhibition'&&opts.rightsChecked!==true)
      return{ok:false,reason:'公开展览做完须核茶艺作权利确认形状，未核不许关闭，本中心不代交'};
    if(s.kind==='contest'&&opts.venueChecked!==true)
      return{ok:false,reason:'茶艺比赛做完须核赛场核对确认形状，未核不许关闭'};
    if(s.kind==='gallery'&&opts.finishMaterialChecked!==true)
      return{ok:false,reason:'茶艺馆展做完须核冲泡品鉴材料形状，未核不许关闭，不存客户名单'};
  }
  if(to==='cancelled'&&['planned','blocked'].includes(s.state)&&!opts.reason)
    return{ok:false,reason:'取消已排期/卡住件须写理由，真取消须主人确认，钱面主人亲办'};
  return{ok:true,task:{...s,state:to},executes:0,sends:0,
    note:'只改本地形状，真温杯投茶/展览须主人亲办，本中心不代做不冒充茶艺师不真发送'};
}
export function verdictOf(s){
  const v=validateTea(s); if(!v.ok)return'不过';
  if(['done','cancelled'].includes(s.state))return'过';
  if(s.priority==='urgent'||s.priority==='unknown')return'待补';
  if(s.dueInDays<0||s.state==='blocked')return'待补';
  if(s.dueInDays<=14&&s.state==='idea')return'待补';
  if(s.dueInDays<=7&&s.materialReady!=='ready')return'待补';
  if(s.dueInDays<=3&&s.craftReady!=='ready')return'待补';
  if(s.critical&&s.dueInDays<=30&&s.budgetShape!=='yes')return'待补';
  if(s.critical&&s.dueInDays<=30&&s.guideKind==='unknown')return'待补';
  return'过';
}
export function readinessChecklist(s){
  const v=validateTea(s); if(!v.ok)return v;
  const items=[
    {item:'指导对象种类',status:s.guideKind!=='unknown'?'ready':'pending'},
    {item:'选茶叶形状',status:s.materialReady},
    {item:'温杯投茶形状',status:s.craftReady},
    {item:'冲泡品鉴形状',status:s.finishReady},
    {item:'预算形状',status:s.budgetShape==='yes'?'ready':'pending'},
  ];
  return{ok:true,items,verdict:items.some(i=>i.status!=='ready')?'待补':'过',
    note:'只出就绪清单不代交，缺项判待补不垫数；公开展览茶艺比赛茶艺馆展关键件先处理'};
}
export function listMine(items,ownerId){
  if(!Array.isArray(items)||!ownerId)return{ok:false,reason:'须清单与主人，只看自己的茶艺作件'};
  const mine=items.filter(s=>s&&s.ownerId===ownerId);
  for(const s of mine){const v=validateTea(s); if(!v.ok)return{ok:false,reason:v.reason};}
  const live=mine.filter(s=>!['done','cancelled'].includes(s.state));
  return{ok:true,items:mine.map(s=>({id:s.id,name:s.name,placeShape:s.placeShape,kind:s.kind,state:s.state,
      dueInDays:s.dueInDays,priority:s.priority,critical:s.critical,verdict:verdictOf(s)})),
    activeCount:live.length,overFreeLimit:live.length>FREE_LIMIT,
    verdict:live.some(s=>verdictOf(s)==='待补')?'待补':'过',
    note:live.length>FREE_LIMIT?'超出基础免费 40 件，超量收费未定版不冒充可收费':'基础免费内'};
}
export function teaReminders(items,ownerId,opts={}){
  const l=listMine(items,ownerId); if(!l.ok)return l;
  const horizon=Number.isFinite(opts.horizonDays)?opts.horizonDays:30;
  const due=l.items.filter(s=>!['done','cancelled'].includes(s.state)&&(s.dueInDays<=horizon||s.priority==='urgent'||s.state==='blocked'))
    .sort((a,b)=>((b.critical?1:0)-(a.critical?1:0))||((a.priority==='urgent'?0:1)-(b.priority==='urgent'?0:1))||a.dueInDays-b.dueInDays);
  return{ok:true,reminders:due,sends:0,
    verdict:due.length?'待补':'过',
    note:due.length?'只提醒主人核选茶叶温杯投茶冲泡品鉴形状与展览倒计时，关键件先处理，不代做不冒充茶艺师':'窗口内无茶艺作件到期，不垫数'};
}
export function planReschedule(s,opts={}){
  const v=validateTea(s); if(!v.ok)return v;
  if(['done','cancelled','doing'].includes(s.state))return{ok:false,reason:'已结束/进行中不改期计划'};
  if(!opts.reason)return{ok:false,reason:'改期计划须理由'};
  if(!Number.isFinite(opts.newDueInDays)||opts.newDueInDays<0)return{ok:false,reason:'新倒计时天数须非负实数，未知不垫数'};
  if(CRITICAL_KINDS.includes(s.kind)&&opts.newDueInDays>s.dueInDays&&opts.ownerConfirmed!==true)
    return{ok:false,reason:'关键茶艺改期延后须主人明示知悉错过展览窗口风险，不悄悄拖过'};
  return{ok:true,plan:{id:s.id,newDueInDays:opts.newDueInDays,reasonShape:'已登记'},
    executes:0,verdict:'待补',
    note:'只出改期计划，真改期须主人确认，未确认前判待补'};
}
export function panorama(items){
  if(!Array.isArray(items))return{ok:false,reason:'缺清单'};
  const counts={}; for(const st of STATES)counts[st]=0;
  for(const s of items){const v=validateTea(s); if(!v.ok)return{ok:false,reason:v.reason}; counts[s.state]++;}
  return{ok:true,counts,total:items.length,note:'管理员全景只计数，不看他人茶艺事项名称'};
}
export function productionReady(){return false;}
