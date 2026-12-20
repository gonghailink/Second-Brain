// 数据代理售卖骨架样机 v13 增量对齐（本地样机，未部署/未接总线/未支付/未定金额，productionReady=false）
// 依据 increment123 c4d0a3a8 图纸v13第十八节总图 + batch542-553；v12骨架 LIUDI077 verify37/0 为基线不重写。
// v13增量：注册表83源/26边合格25不变、M1-M17模块表、P1免费面沙盒先行、代理调用链序、
// 免费面白名单锁值、嵌入只带embed_id、定价提案层不采金额、售卖部双账、附条件闸四类不翻转、粮食首卖五闸。
import * as V12 from './data-proxy-storefront-v12-core.mjs';
export * from './data-proxy-storefront-v12-core.mjs';
export const DRAWING13={version:'v13',blueprintBytes:37464,increment:'123',commit:'c4d0a3a8',layer:6,pointers:[5,10,12],price:null,productionReady:false};
// 注册表口径漂移修正：82/25边 -> 83/26边（who-hidr CC BY-NC-SA入册），付费合格仍25，conditional32，no26。
export const REGISTRY={sources:83,edges:26,alchemy:7,qualified:25,conditional:32,no:26};
export function registryCheck(r){return r&&r.sources===83&&r.qualified===25&&r.conditional===32&&r.no===26&&r.qualified+r.conditional+r.no===r.sources?{verdict:'pass'}:{verdict:'fail',reason:'registry-83-25-32-26'};}
// 模块总表 M1-M17（M8并入M13，M10升M12）。
export const MODULES=['M1-licence-gate','M2-catalog','M3-account','M4-key','M5-metering-quota','M6-transaction','M7-docs-sandbox','M8-into-M13','M9-compliance','M10-to-M12-referral','M11-data-proxy','M13-switch','M14-referral-distribution','M15-distributor-qualification','M16-share-settlement','M17-distributor-site'];
// P0-P3 v13细化：P0条件落地/定价数据包/法律材料；P1免费面+沙盒先开不收钱；P2小范围试先粮食公共领域；P3放大自动分账。
export function rollout13(){return{phases:['P0-conditional-pricingpack-legal','P1-proxy-switch-direct-freeface-sandbox','P2-storefront-distributor-trial-grain-public','P3-funnel-auto-share'],amount:null,payment:null,launchTiming:'helmsman-retained',gates5:true};}
// batch543 代理调用链序：版本->路由->鉴权->许可->开关/scope/配额->供数->计点->信封；拒绝不扣点；管理员绕开关不绕许可。
export const CALL_CHAIN=['version','route','auth','licence','switch-scope-quota','provider','metering','envelope'];
export function proxyCall(stepResults,opts={}){
  for(const s of CALL_CHAIN){
    if(s==='switch-scope-quota'&&opts.admin===true)continue;
    if(stepResults?.[s]!==true)return{verdict:'fail',blockedAt:s,charged:false,busOrBrainAccess:false};
  }
  return{verdict:'pass',charged:true,envelope:['provenance','calibre','conflict','freshness','attribution'],busOrBrainAccess:false};
}
// batch544 免费面：目录白名单、头条锁值、沙盒scope限两件、付费scope挡并给升级入口。
export const FREE_CATALOG_FIELDS=['id','domain','institution','dataset','frequency','coverage','licence','paid_api_eligible','freshness_sla_days'];
export function freeFace(payload){
  const keys=Object.keys(payload||{});
  const leaked=keys.filter(k=>!FREE_CATALOG_FIELDS.includes(k));
  return leaked.length?{verdict:'fail',leaked}:{verdict:'pass',sources:83,qualifiedFlagOnly:true};
}
export function headline(ind){return{name:ind,value:null,locked:true,paidSwitchRequired:true,sellable:ind==='grain'};}
export function sandbox(scope){return['catalog.read','indicator.grain.sample'].includes(scope)?{verdict:'pass',exampleOnly:true,keyHashStored:true,shownOnce:true}:{verdict:'fail',reason:'paid-scope-blocked',upgrade:'open_switch'};}
// batch545 嵌入：只带embed_id+scope永不带Key、不持有数据副本；换域名重新备案旧嵌入失效；关背书/关开关分开。
export function embedSnippet(e){
  if(e?.key)return{verdict:'fail',reason:'embed-must-not-carry-key'};
  if(!e?.embedId||!e?.scope)return{verdict:'pending',reason:'embed-id-scope-required'};
  if(e.attribution!==true||e.referralSlot!==true)return{verdict:'pending',reason:'attribution-referral-required'};
  return{verdict:'pass',holdsDataCopy:false,busOrBrainAccess:false};
}
export function embedCascade(action){return action==='close-endorsement'?{siteSale:false,selfUse:true}:action==='close-switch'?{siteSale:false,selfUse:false,revokeSubKeys:true}:action==='domain-change'?{refile:true,oldEmbedsValid:false}:{verdict:'pending'};}
// batch546 定价只作提案层：金额一律不采，price=null，档位落点待团队定案报掌舵人。
export function pricingPack(){return{status:'proposal_pending_team_ruling',price:null,shareBand:[0.6,0.7],adoptedAmounts:false};}
// batch550 售卖部双账：token×实物 + 数据×钱；无成交不许说在卖。
export function salesDeptLedger(d){return{devLedger:'token-x-artifact',bizLedger:'data-x-money',claimSelling:(d?.deals||0)>0,report2200:true};}
// batch552 附条件闸四类 A13/B5/C13/D1：闸落地不翻转注册表，合并须法律审核+指挥官裁，C/D/未知fail-closed，B禁原文。
export const CONDITIONAL={A:13,B:5,C:13,D:1,total:32,registryFlipped:false};
export function conditionalGate(cls,req={}){
  if(cls==='A')return req.conditionsMet===true?{verdict:'pending',distribute:false,reason:'awaiting-legal-commander-merge'}:{verdict:'pending',distribute:false};
  if(cls==='B')return req.raw===true?{verdict:'fail',distribute:false,reason:'facts-only-no-raw'}:{verdict:'pending',distribute:false};
  return{verdict:'fail',distribute:false,reason:'fail-closed'};
}
// batch553 粮食首卖五闸 + 上架标注缺一不上架；其余六指标不进首发。
export function grainFirstSale(g){
  const gates=['licenceQualified','provider200','metering2pts','rejectNoCharge','auditChainValid'];
  const missing=gates.filter(k=>g?.[k]!==true);
  if(!g?.listingAnnotation)return{verdict:'pending',missing:[...missing,'listing-annotation']};
  return missing.length?{verdict:'pending',missing}:{verdict:'pass',indicator:'grain',price:null};
}
export function productionReady13(){return false;}
export const V12_BASE={verify:'37/0',drawing:V12.DRAWING.version};
