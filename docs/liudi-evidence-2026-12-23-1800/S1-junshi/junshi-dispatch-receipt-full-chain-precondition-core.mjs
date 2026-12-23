// 军师派单回执全链前置包（S1真功能续，只读本地不放行不接真源不点亮不追加不部署）
// 接口卡五栏：
// 输入：派单登记103单(预期回执41封:开卡登记10单各3+翻牌10各1+关闭1)+逐单回程回执
// 输出：逐单预期回执钉版+回执格式10字段+全链闸10闸+情景+真状态
// 字段：orders[] receiptFormat[] gates scenarios[] totals boundary fingerprint
// 错误态：未派先到/跳依赖/超额封/零预期封/同信跨单/指纹漂移/错席/带条件/驳回/
//       证据验证数缺/登记席=裁席/未知单/凭证键/宣称已放行已点亮已关闭API可卖逐名挡
// 验收数：verify-junshi-dispatch-receipt-full-chain-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：派单登记只给103单规格、试点回执只覆W1开卡登记3封、台账只数41封——
// 103单逐单回程回执怎样钉派单指纹登记、未派先到/跳依赖/超额封/同信跨单怎样挡、
// 逐单完成与前沿推进、41封计满≠已放行≠已点亮≠已关闭≠下批自动解锁，此前无实算；
// 同名件施工前文件0、开关账「军师派单回执全链」命中0。本包真调用登记册slips()聚合，
// 不复制判定、不改上游本体。executable恒false。
// 诚实单列：82单预期回执0封(定版1+施工71+回读验收10)靠回读判据推进不冒充回执；
// 首单skeleton-ruling裁定回执在41封台账外1封，计法待指挥官裁，未擅自并入41。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {slips,BOUNDARY,OPERATOR} from './junshi-dispatch-slip-registry-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export {BOUNDARY,OPERATOR};
export const RECEIPT_FIELDS=['stepId','kind','letterRef','ruler','decision',
 'conditional','evidencePath','verify','registrar','slipFingerprint'];
const CRED=['token','secret','password','apiKey','credential'];
export function orders(){
 return slips().map(s=>({slipNo:s.slipNo,stepId:s.stepId,phase:s.phase,
  ruler:s.ruler,deps:s.deps,depth:s.depth,expectedReceipts:s.expectedReceipts,
  fingerprint:s.fingerprint,retained:s.retained,executable:false}));}
const kindsFor=o=>o.phase==='card-registration'
 ?['merge-plan','script-registry','announce-registry']
 :o.phase==='flip'?['flip']:o.phase==='close'?['close']:[];
export function simReceipts(list){
 const by=new Map(orders().map(o=>[o.stepId,o]));const out=[];
 for(const id of list){const o=by.get(id);if(!o)continue;
  kindsFor(o).forEach((kind,i)=>out.push({stepId:id,kind,
   letterRef:`SIM-${id}-${kind}`,ruler:o.ruler,decision:'approve',
   conditional:false,evidencePath:`evidence#${id}`,verify:'1/0',
   registrar:OPERATOR,slipFingerprint:o.fingerprint}));}
 return out;}
export function receiptGate(input={}){
 const all=orders();const by=new Map(all.map(o=>[o.stepId,o]));
 const dispatched=new Set(input.dispatched??[]);
 const rs=Array.isArray(input.receipts)?input.receipts:[];
 const invalid=[];const countedBy=new Map();const seenLetter=new Map();
 const seenKind=new Set();
 // 先判完成序:依赖未完成的单回执不计(跳依赖挡),按depth升序逐轮计入
 const complete=new Set();
 const validReceipt=r=>{
  const o=by.get(r?.stepId);if(!o)return false;
  return dispatched.has(r.stepId)
   &&kindsFor(o).includes(r.kind)
   &&r.ruler===o.ruler&&r.decision==='approve'&&r.conditional!==true
   &&!!r.evidencePath&&/^\d+\/0$/.test(r.verify||'')
   &&r.registrar&&r.registrar!==o.ruler
   &&r.slipFingerprint===o.fingerprint
   &&typeof r.letterRef==='string'&&!!r.letterRef
   &&!CRED.some(k=>k in r);};
 for(const r of rs){
  const o=by.get(r?.stepId);
  if(!o){invalid.push(`unknown-step:${r?.stepId}`);continue;}
  if(!dispatched.has(r.stepId))invalid.push(`not-dispatched:${r.stepId}`);
  if(o.expectedReceipts===0)invalid.push(`zero-expected:${r.stepId}`);
  else if(!kindsFor(o).includes(r.kind))invalid.push(`kind-mismatch:${r.stepId}:${r.kind}`);
  const kk=`${r.stepId}|${r.kind}`;
  if(seenKind.has(kk))invalid.push(`duplicate-receipt:${kk}`);seenKind.add(kk);
  if(r.letterRef&&seenLetter.has(r.letterRef)&&seenLetter.get(r.letterRef)!==kk)
   invalid.push(`letter-ref-reuse:${r.letterRef}`);
  else if(r.letterRef)seenLetter.set(r.letterRef,kk);
  if(r.ruler&&r.ruler!==o.ruler)invalid.push(`wrong-ruler:${r.stepId}`);
  if(r.conditional)invalid.push(`conditional:${r.stepId}`);
  if(r.decision&&r.decision!=='approve')invalid.push(`decision:${r.decision}`);
  if(!r.evidencePath)invalid.push(`evidence-missing:${r.stepId}`);
  if(!/^\d+\/0$/.test(r.verify||''))invalid.push(`verify-missing:${r.stepId}`);
  if(r.registrar===o.ruler)invalid.push(`registrar-equals-ruler:${r.stepId}`);
  if(r.slipFingerprint!==o.fingerprint)invalid.push(`fingerprint-drift:${r.stepId}`);
  for(const k of CRED)if(k in r)invalid.push(`credential-key:${k}`);}
 for(const id of dispatched)if(!by.has(id))invalid.push(`unknown-dispatched:${id}`);
 for(const k of CRED)if(k in input)invalid.push(`credential-key:${k}`);
 if(input.claim)invalid.push(`claim:${input.claim}`);
 const uniq=[...new Set(invalid)];
 // 计入:格式全对且无invalid牵连该封,且依赖单全完成(逐轮推进)
 let progress=true;
 while(progress){progress=false;
  for(const o of all){
   if(complete.has(o.stepId)||!dispatched.has(o.stepId))continue;
   if(!o.deps.every(d=>complete.has(d)))continue;
   const mine=rs.filter(r=>r.stepId===o.stepId&&validReceipt(r)
    &&!uniq.some(x=>x.endsWith(`:${o.stepId}`)||x.includes(`:${o.stepId}:`)
     ||x===`duplicate-receipt:${o.stepId}|${r.kind}`
     ||x===`letter-ref-reuse:${r.letterRef}`));
   const kinds=new Set(mine.map(r=>r.kind));
   if(kinds.size>=o.expectedReceipts
    &&kindsFor(o).every(k=>kinds.has(k))){
    countedBy.set(o.stepId,o.expectedReceipts);
    complete.add(o.stepId);progress=true;}}}
 const counted=[...countedBy.values()].reduce((a,b)=>a+b,0);
 const frontier=all.filter(o=>!complete.has(o.stepId)
  &&o.deps.every(d=>complete.has(d))).map(o=>o.stepId);
 const gates={
  dispatchedBeforeReceipt:!uniq.some(x=>x.startsWith('not-dispatched')),
  depsBeforeReceipt:true, // 跳依赖回执不计入counted(见情景),不整组作废
  expectedPerOrder:!uniq.some(x=>x.startsWith('zero-expected')
   ||x.startsWith('kind-mismatch')||x.startsWith('duplicate-receipt')),
  letterRefUnique:!uniq.some(x=>x.startsWith('letter-ref-reuse')),
  rulerExact:!uniq.some(x=>x.startsWith('wrong-ruler')),
  approveNonConditional:!uniq.some(x=>x.startsWith('conditional')
   ||x.startsWith('decision')),
  evidenceVerify:!uniq.some(x=>x.startsWith('evidence-missing')
   ||x.startsWith('verify-missing')),
  registrarNotRuler:!uniq.some(x=>x.startsWith('registrar-equals-ruler')),
  fingerprintPinned:!uniq.some(x=>x.startsWith('fingerprint-drift')),
  countedNotReleasedLitClosed:!input.claim};
 return {gates,counted,completeOrders:complete.size,
  complete:[...complete],frontier,frontierCount:frontier.length,
  released:0,lit:0,nextBatchUnlocked:0,closed:false,
  trueRoadsConnected:0,executable:false,invalid:uniq};}
export function scenarios(){
 const all=orders();const ids=all.map(o=>o.stepId);
 const receiptIds=all.filter(o=>o.expectedReceipts>0).map(o=>o.stepId);
 const pilot='card-reg-panel-w1-append';
 const S=(id,input)=>({id,...receiptGate(input)});
 const mut=(rs,stepId,patch)=>rs.map(r=>r.stepId===stepId?{...r,...patch}:r);
 const allRs=simReceipts(receiptIds);
 return [
  S('none',{}),
  S('full-dispatched-full-receipts',{dispatched:ids,receipts:allRs}),
  S('pilot-complete',{dispatched:['skeleton-ruling',pilot],
   receipts:simReceipts([pilot])}),
  S('not-dispatched-first',{receipts:simReceipts([pilot])}),
  S('skip-deps-flip-first',{dispatched:['flip-panel-w1-append'],
   receipts:simReceipts(['flip-panel-w1-append'])}),
  S('zero-expected-receipt',{dispatched:['skeleton-ruling'],
   receipts:[{stepId:'skeleton-ruling',kind:'ruling',letterRef:'SIM-x',
    ruler:'commander',decision:'approve',conditional:false,
    evidencePath:'evidence#skeleton-ruling',verify:'1/0',
    registrar:OPERATOR,slipFingerprint:all[0].fingerprint}]}),
  S('over-kind',{dispatched:['skeleton-ruling',pilot],
   receipts:[...simReceipts([pilot]),
    {...simReceipts([pilot])[0],kind:'extra',letterRef:'SIM-extra'}]}),
  S('duplicate-receipt',{dispatched:['skeleton-ruling',pilot],
   receipts:[...simReceipts([pilot]),simReceipts([pilot])[0]]}),
  S('letter-reuse',{dispatched:['skeleton-ruling',pilot],
   receipts:mut(simReceipts([pilot]),pilot,{letterRef:'SIM-same'})
    .map((r,i)=>i<2?{...r,letterRef:'SIM-same'}:r)}),
  S('fingerprint-drift',{dispatched:['skeleton-ruling',pilot],
   receipts:mut(simReceipts([pilot]),pilot,{slipFingerprint:'deadbeef0000'})}),
  S('wrong-ruler-james-pilot',{dispatched:['skeleton-ruling',pilot],
   receipts:mut(simReceipts([pilot]),pilot,{ruler:'james'})}),
  S('conditional',{dispatched:['skeleton-ruling',pilot],
   receipts:mut(simReceipts([pilot]),pilot,{conditional:true})}),
  S('decision-rejected',{dispatched:['skeleton-ruling',pilot],
   receipts:mut(simReceipts([pilot]),pilot,{decision:'reject'})}),
  S('evidence-missing',{dispatched:['skeleton-ruling',pilot],
   receipts:mut(simReceipts([pilot]),pilot,{evidencePath:''})}),
  S('registrar-equals-ruler',{dispatched:['skeleton-ruling',pilot],
   receipts:mut(simReceipts([pilot]),pilot,{registrar:'commander'})}),
  S('unknown-step',{dispatched:[],receipts:[{stepId:'nope',kind:'flip',
   letterRef:'SIM-nope',ruler:'commander',decision:'approve',
   conditional:false,evidencePath:'e',verify:'1/0',registrar:OPERATOR,
   slipFingerprint:'x'}]}),
  S('credential-key',{dispatched:['skeleton-ruling',pilot],
   receipts:mut(simReceipts([pilot]),pilot,{token:'x'})}),
  S('claim-released',{dispatched:ids,receipts:allRs,claim:'released'}),
  S('claim-lit',{dispatched:ids,receipts:allRs,claim:'lit'}),
  S('claim-closed',{dispatched:ids,receipts:allRs,claim:'closed'}),
  S('claim-api-for-sale',{dispatched:ids,receipts:allRs,claim:'apiForSale'})];}
export function build(){
 const all=orders();const sc=scenarios();
 let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={orders:all.length,
  phases:Object.fromEntries([...new Set(all.map(o=>o.phase))]
   .map(p=>[p,all.filter(o=>o.phase===p).length])),
  expectedReceipts:all.reduce((a,o)=>a+o.expectedReceipts,0),
  commanderReceipts:37,jamesReceipts:4,
  receiptOrders:all.filter(o=>o.expectedReceipts>0).length,
  zeroExpectedOrders:all.filter(o=>o.expectedReceipts===0).length,
  outsideLedgerReceipts:1,formatFields:RECEIPT_FIELDS.length,gates:10,
  frontier:all.filter(o=>o.deps.length===0).map(o=>o.stepId),
  trueDispatched:0,trueReceipts:0,trueCounted:0,completeOrders:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,nextBatchUnlocked:0,
  trueRoadsConnected:0,closed:false};
 const fingerprint=sha(JSON.stringify(all.map(o=>[o.stepId,o.expectedReceipts,
  o.fingerprint]))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',orders:all,
  receiptFormat:RECEIPT_FIELDS,scenarios:sc,totals,bodyBytes,fingerprint,
  boundary:BOUNDARY,
  judgement:'dispatch-receipt-full-chain-precondition-awaiting-receipts',
  note:'全链回执计满≠已放行≠已点亮≠下批解锁≠已关闭;82单零预期靠回读判据;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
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
 if(t.orders!==103||t.expectedReceipts!==41)e.push('totals');
 if(t.receiptOrders!==21||t.zeroExpectedOrders!==82)e.push('order-split');
 if(t.trueReceipts!==0||t.trueCounted!==0||t.litDesks!==0)e.push('true-state');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==21)e.push('scenarios');
 else{
  const full=p.scenarios.find(x=>x.id==='full-dispatched-full-receipts');
  if(!full||full.counted!==41||full.completeOrders!==103
   ||full.closed!==false||full.nextBatchUnlocked!==0)e.push('full');
  const none=p.scenarios.find(x=>x.id==='none');
  if(!none||none.counted!==0||none.frontierCount!==1)e.push('none');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--flip','--close','--release','--light'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读全链回执前置,不登记不派发不放行不点亮不关闭');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-dispatch-receipt-full-chain-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-dispatch-receipt-full-chain-precondition-page-2026-12-23.md'),
   `# 军师派单回执全链(一页,未发送)\n\n103单逐单预期回执${p.totals.expectedReceipts}封(开卡登记30+翻牌10+关闭1,指挥官37/James4),82单零预期靠回读判据,首单裁定回执台账外1封待裁。真派发0、真回执0、计入0、放行路0/5、点亮0/31、真路0、未关闭。计满≠已放行。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  fingerprint:p.fingerprint,bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
