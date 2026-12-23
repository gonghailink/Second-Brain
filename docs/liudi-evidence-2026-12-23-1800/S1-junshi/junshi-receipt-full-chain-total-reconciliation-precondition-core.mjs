// 军师回执全链总对账前置包（S1真功能续，只读本地不放行不接真源不点亮）
// 接口卡五栏：
// 输入：十层回执规格(投递/到场/确认/回送/归档/查询/导出/导入/审计/留存)
//       +对账输入reconcile{layerOverrides,claim}
// 输出：十层总对账(逐层41封/指纹唯一/跨层逐封对版)+对账闸10闸+情景
// 字段：layers[] checks[] totals fingerprint scenarios[]
// 错误态：层缺失/封数漂移/逐封stepId-kind-letterRef-ruler-category漂移/
//       指纹重复/凭证键/已放行已关闭API可卖宣称逐名挡
// 验收数：verify-junshi-receipt-full-chain-total-reconciliation-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：军师+面板。
// 真缺口：十层各判本层流转/留存/逐查/导出/导入/审计/留存——十层拼全链时
// 逐封是否同一封(stepId/kind/letterRef/ruler/category十层对版)、每层指纹
// 是否41唯一、任一层漂移怎样整拒、总对账齐是否等于已放行，此前无一处实算；
// 同名件施工前文件0、开关账「军师回执全链总对账」命中0。本包真调用十层
// specs()聚合对账，不复制各层判定、不改上游本体。executable恒false。
// 82单零预期靠回读判据；首单裁定回执台账外1封待裁，未并入41。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {specs as deliverySpecs,BOUNDARY,OPERATOR,CHANNEL}
 from './junshi-receipt-delivery-precondition-core.mjs';
import {specs as arrivalSpecs} from './junshi-receipt-arrival-precondition-core.mjs';
import {specs as ackSpecs} from './junshi-receipt-confirmation-precondition-core.mjs';
import {specs as returnSpecs} from './junshi-receipt-return-precondition-core.mjs';
import {specs as archiveSpecs,RETENTION_DAYS}
 from './junshi-receipt-archive-precondition-core.mjs';
import {specs as querySpecs} from './junshi-receipt-query-precondition-core.mjs';
import {specs as exportSpecs} from './junshi-receipt-export-precondition-core.mjs';
import {specs as importSpecs} from './junshi-receipt-import-precondition-core.mjs';
import {specs as auditSpecs} from './junshi-receipt-audit-precondition-core.mjs';
import {specs as retentionSpecs}
 from './junshi-receipt-retention-execution-precondition-core.mjs';
import {orders} from './junshi-dispatch-receipt-full-chain-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export {BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS};
export const LAYER_DEFS=[
 ['delivery',deliverySpecs],['arrival',arrivalSpecs],
 ['confirmation',ackSpecs],['return',returnSpecs],['archive',archiveSpecs],
 ['query',querySpecs],['export',exportSpecs],['import',importSpecs],
 ['audit',auditSpecs],['retention',retentionSpecs]];
export const MATCH_FIELDS=['stepId','kind','letterRef','ruler','category'];
const CRED=['token','secret','password','apiKey','credential'];
export function layers(overrides={}){
 return LAYER_DEFS.map(([name,fn])=>{
  let sp=fn().map(r=>({...r}));
  const ov=overrides[name];
  if(ov==='drop-layer')sp=[];
  else if(ov&&typeof ov==='object')
   for(const [i,patch] of Object.entries(ov))
    if(sp[+i])sp[+i]={...sp[+i],...patch};
  return {name,specs:sp,count:sp.length,
   uniqueFingerprints:new Set(sp.map(r=>r.fingerprint)).size,
   commander:sp.filter(r=>r.ruler==='commander').length,
   james:sp.filter(r=>r.ruler==='james').length,
   fingerprint:sha(JSON.stringify(sp.map(r=>r.fingerprint))).slice(0,12)};});}
export function reconcileGate(input={}){
 const rc=(input.reconcile&&typeof input.reconcile==='object')
  ?input.reconcile:{};
 const invalid=[];
 for(const k of CRED){if(k in rc)invalid.push(`credential-key:${k}`);
  if(k in input)invalid.push(`credential-key:${k}`);}
 if(input.claim)invalid.push(`claim:${input.claim}`);
 const ls=layers(rc.layerOverrides||{});
 const base=ls[0].specs;let matched=0,checks=0;
 for(const l of ls){
  if(l.count!==41)invalid.push(`layer-count:${l.name}:${l.count}`);
  if(l.uniqueFingerprints!==l.count)
   invalid.push(`layer-fingerprint-dup:${l.name}`);
  if(l.count===41&&(l.commander!==37||l.james!==4))
   invalid.push(`layer-ruler-split:${l.name}`);}
 for(let i=0;i<41;i++){
  let ok=true;
  for(const f of MATCH_FIELDS){
   const ref=ls.map(l=>l.specs[i]).find(r=>r&&r[f]!==undefined);
   if(!ref)continue;
   for(const l of ls){
    const r=l.specs[i];if(!r||r[f]===undefined)continue;
    checks++;
    if(r[f]!==ref[f]){ok=false;
     invalid.push(`drift:${l.name}:${i}:${f}`);}}}
  if(ok&&ls.every(l=>l.count===41))matched++;}
 const reconciled=invalid.length===0&&matched===41;
 return {valid:invalid.length===0,invalid:[...new Set(invalid)],
  layers:ls.map(({name,count,uniqueFingerprints,commander,james,
   fingerprint})=>({name,count,uniqueFingerprints,commander,james,
   fingerprint})),
  matchedReceipts:matched,checks,reconciled,
  counted:0,completeOrders:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,executable:false};}
export function scenarios(){
 const S=(id,input)=>({id,...reconcileGate(input)});
 const drift=(layer,field)=>({reconcile:{layerOverrides:
  {[layer]:{0:{[field]:'DRIFT'}}}}});
 return [
  S('all-ten-reconciled',{}),
  S('drop-layer',{reconcile:{layerOverrides:{audit:'drop-layer'}}}),
  S('drift-stepId',drift('arrival','stepId')),
  S('drift-kind',drift('confirmation','kind')),
  S('drift-letterRef',drift('return','letterRef')),
  S('drift-ruler',drift('archive','ruler')),
  S('drift-category',drift('query','category')),
  S('drift-export-letterRef',drift('export','letterRef')),
  S('drift-import-ruler',drift('import','ruler')),
  S('drift-audit-stepId',drift('audit','stepId')),
  S('drift-retention-category',drift('retention','category')),
  S('fingerprint-dup',{reconcile:{layerOverrides:
   {delivery:{1:{fingerprint:deliverySpecs()[0].fingerprint}}}}}),
  S('ruler-split-drift',{reconcile:{layerOverrides:
   {delivery:{27:{ruler:'commander'}}}}}),
  S('credential-key',{reconcile:{token:'x'}}),
  S('claim-released',{claim:'released'}),
  S('claim-closed',{claim:'closed'}),
  S('claim-api-for-sale',{claim:'apiForSale'})];}
export function build(){
 const all=orders();const ls=layers();const gate=reconcileGate();
 const sc=scenarios();let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={orders:all.length,expectedReceipts:41,layers:ls.length,
  specsPerLayer:41,totalSpecs:ls.reduce((a,l)=>a+l.count,0),
  commanderReceipts:37,jamesReceipts:4,
  receiptOrders:all.filter(o=>o.expectedReceipts>0).length,
  zeroExpectedOrders:all.filter(o=>o.expectedReceipts===0).length,
  outsideLedgerReceipts:1,matchFields:MATCH_FIELDS.length,
  checks:gate.checks,matchedReceipts:gate.matchedReceipts,
  reconciled:gate.reconciled,gates:10,retentionDays:RETENTION_DAYS,
  specErrors:0,trueDispatched:0,trueCounted:0,completeOrders:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,nextBatchUnlocked:0,
  trueRoadsConnected:0,closed:false,deleted:false};
 const fingerprint=sha(JSON.stringify(ls.map(l=>l.fingerprint))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',
  channel:CHANNEL,matchFields:MATCH_FIELDS,
  layers:gate.layers,scenarios:sc,totals,bodyBytes,fingerprint,
  boundary:BOUNDARY,
  judgement:'receipt-full-chain-total-reconciliation-precondition-awaiting-ruling',
  note:'总对账齐≠已放行≠已点亮≠已关闭≠已接真源;十层逐封stepId/kind/letterRef/ruler/category对版41/41、每层指纹41唯一、指挥官37/James4;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
export function validate(p){
 const e=[];if(!p||typeof p!=='object')return{ok:false,errors:['not-object']};
 const s=JSON.stringify(p);
 for(const w of ['"conclusion":"','荐股','预言'])if(s.includes(w))e.push(`forbidden:${w}`);
 const b=p.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released',
  'dispatched','connectedToTrueSource','flipped','closed'])
  if(b[k]!==false)e.push(`boundary:${k}`);
 if(b.conclusion!==null)e.push('conclusion-not-null');
 if(b.finalRuling!=='james')e.push('final-ruling');
 const t=p.totals||{};
 if(t.orders!==103||t.expectedReceipts!==41||t.layers!==10
  ||t.totalSpecs!==410)e.push('totals');
 if(t.commanderReceipts!==37||t.jamesReceipts!==4)e.push('ruler-split');
 if(t.receiptOrders!==21||t.zeroExpectedOrders!==82)e.push('order-split');
 if(t.matchedReceipts!==41||t.reconciled!==true)e.push('reconciled');
 if(t.trueCounted!==0||t.litDesks!==0||t.closed!==false)e.push('true-state');
 if(!Array.isArray(p.layers)||p.layers.length!==10
  ||p.layers.some(l=>l.count!==41||l.uniqueFingerprints!==41))
  e.push('layers');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==17)e.push('scenarios');
 else{
  const c=p.scenarios.find(x=>x.id==='all-ten-reconciled');
  if(!c||c.reconciled!==true||c.matchedReceipts!==41||c.closed!==false
   ||c.nextBatchUnlocked!==0||c.counted!==0)e.push('all-reconciled');
  const d=p.scenarios.find(x=>x.id==='drift-letterRef');
  if(!d||d.reconciled!==false||d.matchedReceipts!==40)e.push('drift');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--deliver','--ack',
  '--return','--archive','--query','--export','--import','--audit','--flip',
  '--close','--release','--light','--delete','--assess','--reconcile'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读回执全链总对账前置,不对账执行不评估不删除不审计不导入不导出不查询不归档不回送不投递不确认不登记不派发不放行不点亮不关闭');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-receipt-full-chain-total-reconciliation-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-receipt-full-chain-total-reconciliation-precondition-page-2026-12-23.md'),
   `# 军师回执全链总对账(一页,未发送)\n\n十层(投递/到场/确认/回送/归档/查询/导出/导入/审计/留存)逐层41封、指纹41唯一、指挥官37/James4,逐封stepId/kind/letterRef/ruler/category十层对版41/41;任一层漂移/缺层/指纹重复整拒。真计入0、放行路0/5、点亮0/31、真路0、未关闭。总对账齐≠已放行。台账外1封待裁。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  fingerprint:p.fingerprint,bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
