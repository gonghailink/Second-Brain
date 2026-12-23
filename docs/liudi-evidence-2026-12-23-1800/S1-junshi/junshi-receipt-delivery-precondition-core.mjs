// 军师回执投递前置包（S1真功能续，只读本地不放行不接真源不点亮不追加不部署）
// 接口卡五栏：
// 输入：41封到场回执arrivals[]+确认acks[]+逐封投递记录deliveries[]+夜里/离线标记
// 输出：逐封投递规格41封+投递闸10闸+counted/queued/pending/invalid分类+情景+真状态
// 字段：specs[] deliveryFields[] gates scenarios[] totals boundary fingerprint
// 错误态：登记席自投自收/非裁席投递/聊天通道/未派先投/投递引用不存在封/
//       deliveryRef跨封复用/指纹不钉回执本体/重试超限/投递序号缺口/
//       夜里离线抢投/凭证键/宣称已放行已点亮已关闭API可卖逐名挡
// 验收数：verify-junshi-receipt-delivery-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：回执到场只判逐封格式/决定五种/pending/替代/超窗/通道、确认只判
// ack层——回执投递(发送侧)无一处实算：谁能投递(裁席发信vs登记席自投自收)、
// 投递字段/指纹钉版、通道(信即门铃仓内信件vs聊天转述)、重复投递/重试上限
// 幂等、未派先投隔离、夜里不新投/离线挂队不连环重试、投递序号缺口、
// pending封投递了计不计；同名件施工前文件0、开关账「军师回执投递」命中0。
// 本包真调用上游 confirmationGate 聚合：只有有效投递封才喂确认闸计数，
// 不复制上游判定、不改上游本体。executable恒false。
// 诚实单列：82单零预期靠回读判据；首单裁定回执台账外1封计法待指挥官裁，
// 未并入41，投递规格亦不含该封。投递席=裁席/通道唯一/重试上限3次为提案。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {specs as arrivalSpecs,CHANNEL,BOUNDARY,OPERATOR}
 from './junshi-receipt-arrival-precondition-core.mjs';
import {specs as ackSpecs,confirmationGate}
 from './junshi-receipt-confirmation-precondition-core.mjs';
import {orders} from './junshi-dispatch-receipt-full-chain-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export {BOUNDARY,OPERATOR,CHANNEL};
export const MAX_ATTEMPTS=3; // 提案:重试上限3次,超限挂人工
export const DELIVERY_FIELDS=['stepId','kind','letterRef','deliveryRef',
 'sender','channel','attempt','deliveryDayOffset','receiptFingerprint',
 'deliverySeq'];
const CRED=['token','secret','password','apiKey','credential'];
export function specs(){
 return arrivalSpecs().map((r,i)=>({stepId:r.stepId,kind:r.kind,
  letterRef:r.letterRef,ruler:r.ruler,sender:r.ruler,channel:CHANNEL,
  deliveryRef:`SIM-DLV-${String(i+1).padStart(3,'0')}`,attempt:1,
  deliveryDayOffset:0,receiptFingerprint:r.fingerprint,deliverySeq:i+1,
  fingerprint:sha(JSON.stringify([r.stepId,r.kind,r.letterRef,
   r.fingerprint,r.ruler,CHANNEL])).slice(0,12)}));}
export function deliveryGate(input={}){
 const arrivals=Array.isArray(input.arrivals)?input.arrivals:[];
 const deliveries=Array.isArray(input.deliveries)?input.deliveries:[];
 const dispatched=new Set(input.dispatched??[]);
 const byKey=new Map(arrivals.map(r=>[`${r?.stepId}|${r?.kind}|${r?.letterRef}`,r]));
 const specByKey=new Map(specs().map(r=>[`${r.stepId}|${r.kind}|${r.letterRef}`,r]));
 const invalid=[];let duplicateDeliveries=0,queued=0;
 const deliveredKeys=new Set();const seenRef=new Map();const seqs=[];
 for(const d of deliveries){
  const key=`${d?.stepId}|${d?.kind}|${d?.letterRef}`;
  if(!d||typeof d!=='object'
   ||DELIVERY_FIELDS.some(f=>d[f]===undefined||d[f]===null)){
   invalid.push(`delivery-field-missing:${d?.stepId}`);continue;}
  if(CRED.some(k=>k in d)){invalid.push(`credential-key:${d.stepId}`);continue;}
  const arr=byKey.get(key);
  if(!arr){invalid.push(`delivery-unknown-receipt:${d.stepId}`);continue;}
  const spec=specByKey.get(key);
  if(d.sender!==spec.ruler){
   invalid.push(d.sender===OPERATOR
    ?`registrar-self-delivery:${d.stepId}`:`wrong-sender:${d.stepId}`);continue;}
  if(d.channel!==CHANNEL){invalid.push(`channel:${d.stepId}:${d.channel}`);continue;}
  if(!dispatched.has(d.stepId)){
   invalid.push(`delivery-before-dispatch:${d.stepId}`);continue;}
  if(d.receiptFingerprint!==spec.receiptFingerprint){
   invalid.push(`delivery-fingerprint-mismatch:${d.stepId}`);continue;}
  if(!Number.isInteger(d.attempt)||d.attempt<1||d.attempt>MAX_ATTEMPTS){
   invalid.push(`attempt-over-max:${d.stepId}`);continue;}
  if(typeof d.deliveryDayOffset!=='number'
   ||d.deliveryDayOffset>(arr.arrivedDayOffset??0)){
   invalid.push(`delivery-after-arrival:${d.stepId}`);continue;}
  if(input.night||input.offline){queued++;continue;} // 夜里/离线挂队不新投
  if(seenRef.has(d.deliveryRef)){
   if(seenRef.get(d.deliveryRef)===key){duplicateDeliveries++;continue;}
   invalid.push(`delivery-ref-reuse:${d.deliveryRef}`);continue;}
  seenRef.set(d.deliveryRef,key);
  if(deliveredKeys.has(key)){duplicateDeliveries++;continue;}
  deliveredKeys.add(key);
  if(Number.isInteger(d.deliverySeq))seqs.push(d.deliverySeq);}
 for(const k of CRED)if(k in input)invalid.push(`credential-key:${k}`);
 if(input.claim)invalid.push(`claim:${input.claim}`);
 const seqGaps=[];
 if(seqs.length){const s=new Set(seqs);
  for(let i=1;i<=Math.max(...seqs);i++)if(!s.has(i))seqGaps.push(i);}
 const deliveredArrivals=arrivals.filter(r=>
  deliveredKeys.has(`${r?.stepId}|${r?.kind}|${r?.letterRef}`));
 const fin=confirmationGate({dispatched:input.dispatched??[],
  arrivals:deliveredArrivals,acks:input.acks??[]});
 const uniq=[...new Set([...invalid,...fin.invalid])];
 const gates={
  senderIsRuler:!uniq.some(x=>x.startsWith('registrar-self-delivery')
   ||x.startsWith('wrong-sender')),
  channelOnlyMeshRepo:!uniq.some(x=>x.startsWith('channel:')),
  dispatchBeforeDelivery:!uniq.some(x=>x.startsWith('delivery-before-dispatch')),
  fingerprintPinnedToReceipt:!uniq.some(x=>x.startsWith('delivery-fingerprint')),
  attemptWithinMax:!uniq.some(x=>x.startsWith('attempt-over-max')),
  duplicateDeliveryIdempotent:true,
  deliveryRefUnique:!uniq.some(x=>x.startsWith('delivery-ref-reuse')),
  nightOfflineQueued:!(input.night||input.offline)||deliveredKeys.size===0,
  seqGapDetected:seqGaps.length===0,
  deliveryNotReleasedLitClosed:!input.claim};
 return {gates,counted:fin.counted,completeOrders:fin.completeOrders,
  delivered:deliveredKeys.size,queued,pending:fin.pending,
  waitingAck:fin.waitingAck,duplicateDeliveries,seqGaps,
  released:0,lit:0,nextBatchUnlocked:0,closed:false,trueRoadsConnected:0,
  executable:false,invalid:uniq};}
export function scenarios(){
 const all=orders();const ids=all.map(o=>o.stepId);
 const arr=arrivalSpecs();const ack=ackSpecs();const dlv=specs();
 const pilot='card-reg-panel-w1-append';
 const pA=arr.filter(r=>r.stepId===pilot);
 const pK=ack.filter(r=>r.stepId===pilot);
 const pD=dlv.filter(r=>r.stepId===pilot);
 const base={dispatched:['skeleton-ruling',pilot],arrivals:pA,acks:pK};
 const S=(id,input)=>({id,...deliveryGate(input)});
 const mut=(rs,patch)=>rs.map(r=>({...r,...patch}));
 return [
  S('none',{}),
  S('pilot-delivered',{...base,deliveries:pD}),
  S('full-delivered',{dispatched:ids,arrivals:arr,acks:ack,deliveries:dlv}),
  S('full-undelivered',{dispatched:ids,arrivals:arr,acks:ack}),
  S('partial-delivered-10',{dispatched:ids,arrivals:arr,acks:ack,
   deliveries:dlv.slice(0,10)}),
  S('duplicate-delivery',{...base,deliveries:[...pD,pD[0]]}),
  S('retry-second',{...base,deliveries:mut(pD,{attempt:2})}),
  S('attempt-over-max',{...base,deliveries:mut(pD,{attempt:4})}),
  S('registrar-self-delivery',{...base,deliveries:mut(pD,{sender:OPERATOR})}),
  S('wrong-sender',{...base,deliveries:mut(pD,{sender:'liudi-s2'})}),
  S('chat-channel',{...base,deliveries:mut(pD,{channel:'chat-relay'})}),
  S('delivery-before-dispatch',{dispatched:[],arrivals:pA,acks:pK,deliveries:pD}),
  S('delivery-unknown-receipt',{...base,
   deliveries:[{...pD[0],letterRef:'SIM-nope'}]}),
  S('delivery-ref-reuse',{...base,
   deliveries:pD.map((r,i)=>i<2?{...r,deliveryRef:'SIM-DLV-same'}:r)}),
  S('fingerprint-mismatch',{...base,
   deliveries:mut(pD,{receiptFingerprint:'deadbeef0000'})}),
  S('seq-gap',{...base,
   deliveries:pD.map((r,i)=>({...r,deliverySeq:[1,2,4][i]}))}),
  S('night-queued',{...base,deliveries:pD,night:true}),
  S('offline-queued',{...base,deliveries:pD,offline:true}),
  S('pending-delivered',{dispatched:base.dispatched,
   arrivals:mut(pA,{decision:'reject'}),acks:pK,deliveries:pD}),
  S('conditional-delivered',{dispatched:base.dispatched,
   arrivals:mut(pA,{decision:'conditional',conditional:true}),
   acks:pK,deliveries:pD}),
  S('delivery-field-missing',{...base,
   deliveries:pD.map(({deliveryRef,...r})=>r)}),
  S('credential-key',{...base,deliveries:mut(pD,{token:'x'})}),
  S('claim-released',{dispatched:ids,arrivals:arr,acks:ack,
   deliveries:dlv,claim:'released'}),
  S('claim-closed',{dispatched:ids,arrivals:arr,acks:ack,
   deliveries:dlv,claim:'closed'}),
  S('claim-api-for-sale',{dispatched:ids,arrivals:arr,acks:ack,
   deliveries:dlv,claim:'apiForSale'})];}
export function build(){
 const all=orders();const sp=specs();const sc=scenarios();
 let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={orders:all.length,expectedReceipts:sp.length,
  commanderReceipts:sp.filter(r=>r.ruler==='commander').length,
  jamesReceipts:sp.filter(r=>r.ruler==='james').length,
  receiptOrders:all.filter(o=>o.expectedReceipts>0).length,
  zeroExpectedOrders:all.filter(o=>o.expectedReceipts===0).length,
  outsideLedgerReceipts:1,deliveryFields:DELIVERY_FIELDS.length,gates:10,
  maxAttempts:MAX_ATTEMPTS,
  specErrors:sp.filter(r=>r.sender!==r.ruler||r.channel!==CHANNEL).length,
  trueDispatched:0,trueDeliveries:0,trueCounted:0,trueQueued:0,
  completeOrders:0,releasedRoads:0,releasedWaves:0,litDesks:0,
  nextBatchUnlocked:0,trueRoadsConnected:0,closed:false};
 const fingerprint=sha(JSON.stringify(sp.map(r=>r.fingerprint))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',
  channel:CHANNEL,maxAttempts:MAX_ATTEMPTS,deliveryFields:DELIVERY_FIELDS,
  specs:sp,scenarios:sc,totals,bodyBytes,fingerprint,boundary:BOUNDARY,
  judgement:'receipt-delivery-precondition-awaiting-deliveries',
  note:'投递齐≠已放行≠已点亮≠下批解锁≠已关闭;投递席=裁席/通道唯一/重试上限3次为提案;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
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
 if(t.commanderReceipts!==37||t.jamesReceipts!==4)e.push('ruler-split');
 if(t.receiptOrders!==21||t.zeroExpectedOrders!==82)e.push('order-split');
 if(t.trueDeliveries!==0||t.trueCounted!==0||t.litDesks!==0)e.push('true-state');
 if(!Array.isArray(p.specs)||p.specs.length!==41
  ||new Set(p.specs.map(r=>r.fingerprint)).size!==41)e.push('specs');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==25)e.push('scenarios');
 else{
  const full=p.scenarios.find(x=>x.id==='full-delivered');
  if(!full||full.counted!==41||full.completeOrders!==103
   ||full.closed!==false||full.nextBatchUnlocked!==0)e.push('full');
  const un=p.scenarios.find(x=>x.id==='full-undelivered');
  if(!un||un.counted!==0||un.delivered!==0)e.push('undelivered');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--deliver','--ack','--flip','--close','--release','--light'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读回执投递前置,不投递不确认不登记不派发不放行不点亮不关闭');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-receipt-delivery-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-receipt-delivery-precondition-page-2026-12-23.md'),
   `# 军师回执投递(一页,未发送)\n\n41封逐封投递规格(${p.totals.deliveryFields}字段,指挥官37/James4):投递席=裁席、登记席自投自收不算,通道信即门铃仓内信件(提案)、聊天转述不算投递,重试上限3次(提案)超限挂人工,未派先投隔离,夜里/离线挂队不新投,重复投递幂等,序号缺口检出。真投递0、计入0、放行路0/5、点亮0/31、真路0、未关闭。投递齐≠已放行。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  fingerprint:p.fingerprint,bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
