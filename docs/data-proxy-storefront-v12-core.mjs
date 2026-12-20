// 数据代理售卖骨架样机 v12（本地样机，未部署/未接总线/未支付/未定金额，productionReady=false）
// 依据 CMD202612200074（掌舵人19:02亲令，图纸v12第十七节）+ CMD068-073 定版口径。
// 九条不漂：唯一供数出口/用户开关宽限态/双渠道+代理商网站/资格双门槛/许可fail-closed/
// 分成60-70封死/平台说了算/售卖形态八件/契约33路由8scope预留。
export const DRAWING={version:'v12',layer:6,node:'对外数据服务/数据代理',pointers:[5,10,12],price:null,productionReady:false};
export const FACADES=['mothership-direct','independent-storefront','distributor-site'];
export const SALE_FORMS=['api-call','derived-indicator','single-package-subscription','membership-deep','distributor-distribution','referral-distribution','raw-redistribution','free-funnel'];
export const CONTRACT={routes:33,scopes:8,status:'reserved-1.0.0'};
// 1) 唯一供数出口：三门面只认代理，面直连货架/注册表/炼金一律拒绝；下游摸不到总线/gw/母舰/大脑。
export function supplyRoute(facade,target){
  if(!FACADES.includes(facade))return{verdict:'fail',allowed:false,reason:'unknown-facade'};
  if(target!=='data-proxy')return{verdict:'fail',allowed:false,reason:'facade-must-use-proxy-only'};
  return{verdict:'pass',allowed:true,via:'data-proxy'};
}
export function buyerKeyScope(key){return key&&key.kind==='buyer'&&key.busRelation==='none'?{verdict:'pass'}:{verdict:'fail',reason:'buyer-key-must-not-touch-bus'};}
// 2) 用户开关：默认关，付费+资格才开；欠费宽限态先限流降档提醒再关（数值占位待定案）。
export function switchState(u){
  if(!u||u.paid!==true||u.qualified!==true)return{state:'off',supply:false};
  if(u.arrears===true)return u.graceExpired===true?{state:'off',supply:false,trace:true}:{state:'grace',supply:true,throttled:true,remind:true};
  return{state:'on',supply:true,selfManage:['keys','scopes','quota','usage']};
}
// 3) 代理商网站：域名页面备案审核+署名透传+母体引流位+不冒充官方，缺一不开。
export function distributorSite(s){
  const need=['domainReviewed','pageReviewed','filingReviewed','attributionPassthrough','mothershipReferralSlot'];
  const missing=need.filter(k=>s?.[k]!==true);
  if(s?.impersonatesOfficial===true)return{verdict:'fail',open:false,reason:'impersonates-official'};
  return missing.length?{verdict:'pending',open:false,missing}:{verdict:'pass',open:true};
}
// 4) 资格双门槛：厂商/开发者 + 一定用户群体数据 + 厂商圈审核；普通开关只自用；引流牌/分发牌分开。
export function distributorQualification(a){
  if(!['vendor','developer'].includes(a?.kind))return{verdict:'fail',endorse:false,reason:'not-vendor-or-developer'};
  if(!(a.userGroupSize>0))return{verdict:'pending',endorse:false,reason:'no-user-group-data'};
  if(a.vendorCircleApproved!==true)return{verdict:'pending',endorse:false,reason:'vendor-circle-review-pending'};
  return{verdict:'pass',endorse:true,licences:{referral:a.referralLicence===true,distribution:true}};
}
export function selfUseOnly(u){return{resale:u?.distributorEndorsed===true};}
// 5) 许可闸 fail-closed：82源合格25，conditional未落地不分发，no永不，署名强制，多源最严；七指标仅粮食1/7直卖。
export function licenceGate(src,qualifiedSet){
  if(src?.licence_status==='no')return{verdict:'fail',distribute:false};
  if(src?.licence_status==='conditional'&&src.conditional_landed!==true)return{verdict:'pending',distribute:false};
  if(!['qualified','conditional'].includes(src?.licence_status))return{verdict:'pending',distribute:false,reason:'unknown-fail-closed'};
  if(qualifiedSet&&!qualifiedSet.has(src.id))return{verdict:'pending',distribute:false,reason:'not-in-qualified-25'};
  if(!src.attribution)return{verdict:'pending',distribute:false,reason:'attribution-required'};
  return{verdict:'pass',distribute:true,attribution:src.attribution};
}
export function licenceGateMulti(list,set){const p=(list||[]).map(s=>licenceGate(s,set));return{distribute:p.length>0&&p.every(x=>x.distribute),parts:p};}
export const ALCHEMY_SEVEN={total:7,directlySellable:['grain'],note:'首发不照抄七指标'};
// 6) 分成60-70封死：平台60-70，代理30-40保生存；破区间须掌舵人亲裁；引流佣金两账分开。
export function revenueShare(rate,helmsmanOverride){
  if(rate==null)return{verdict:'pending',reason:'rate-null-awaiting-decision'};
  if(rate<0.6||rate>0.7)return helmsmanOverride===true?{verdict:'pass',platform:rate,distributor:+(1-rate).toFixed(4),override:true}:{verdict:'fail',reason:'outside-60-70-needs-helmsman'};
  return{verdict:'pass',platform:rate,distributor:+(1-rate).toFixed(4)};
}
export function ledgerAccounts(){return{accounts:['distributor-share','referral-commission'],offsetAllowed:false,concealment:'violation-tier'};}
// 7) 平台说了算：卖什么/形态/卖给谁/收多少/资格/开关平台定；用户意见是输入不是裁决权；私下协议破下限拒绝。
export function platformRule(decision){
  const domains=['what','form','who','price','qualification','switch'];
  if(!domains.includes(decision?.domain))return{verdict:'pending'};
  if(decision.decidedBy!=='platform')return{verdict:'fail',reason:'platform-decides'};
  if(decision.privateDealBreaksFloor===true)return{verdict:'fail',reason:'no-private-deal-below-floor'};
  return{verdict:'pass'};
}
// 8) 售卖形态八件校验；原始再分发仅许可明许。
export function saleForm(form,src){
  if(!SALE_FORMS.includes(form))return{verdict:'fail',reason:'unknown-form'};
  if(form==='raw-redistribution'&&src?.raw_redistribution!==true)return{verdict:'fail',reason:'raw-only-if-licence-explicit'};
  return{verdict:'pass',form};
}
// 9) 契约预留与排法 P0-P3；金额/支付/上线保留域。
export function rollout(){return{phases:['P0-prep','P1-proxy-switch-direct','P2-storefront-distributor-trial','P3-funnel-scale'],contract:CONTRACT,amount:null,payment:null,launchTiming:'helmsman-retained'};}
export function productionReady(){return false;}
