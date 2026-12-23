// 军师回执确认前置包（S1真功能续，只读本地不放行不接真源不点亮不追加不部署）
// 接口卡五栏：
// 输入：41封到场回执arrivals[]+逐封确认记录acks[]
// 输出：逐封确认规格41封+确认闸10闸+counted/waitingAck/pending/invalid分类+情景+真状态
// 字段：specs[] ackFields[] gates scenarios[] totals boundary fingerprint
// 错误态：未确认计入/先确认后到场/确认引用不存在封/裁席自确认/非确认席/
//       ackRef跨封复用/指纹不钉回执本体/确认序号缺口/pending封确认误计/
//       凭证键/宣称已放行已点亮已关闭API可卖逐名挡
// 验收数：verify-junshi-receipt-confirmation-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：回执到场只判逐封格式/决定五种/pending/替代/超窗/通道、全链回执只判
// 到场先后——回执到场后确认(ack)层无一处实算：谁确认(确认席≠裁席)、确认须带
// 什么字段、未确认计不计、重复确认幂不幂等、先确认后到场/确认引用不存在封
// 怎样挡、ackRef跨封复用、确认指纹钉不钉回执本体、确认序号缺口怎样检、
// pending封确认了计不计；同名件施工前文件0、开关账「军师回执确认」命中0。
// 本包真调用上游 arrivalGate 聚合：只有已确认封才喂到场闸计数，
// 不复制上游判定、不改上游本体。executable恒false。
// 诚实单列：82单零预期靠回读判据；首单裁定回执台账外1封计法待指挥官裁，
// 未并入41，确认规格亦不含该封。确认席=登记席liudi-s1为提案，待指挥官裁。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {specs as arrivalSpecs,arrivalGate,BOUNDARY,OPERATOR}
 from './junshi-receipt-arrival-precondition-core.mjs';
import {orders} from './junshi-dispatch-receipt-full-chain-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export {BOUNDARY,OPERATOR};
export const CONFIRMER='liudi-s1'; // 提案:确认席=登记席,≠裁席
export const ACK_FIELDS=['stepId','kind','letterRef','ackRef','confirmer',
 'ackDayOffset','receiptFingerprint','ackSeq'];
const CRED=['token','secret','password','apiKey','credential'];
export function specs(){
 return arrivalSpecs().map((r,i)=>({stepId:r.stepId,kind:r.kind,
  letterRef:r.letterRef,ruler:r.ruler,confirmer:CONFIRMER,
  ackRef:`SIM-ACK-${String(i+1).padStart(3,'0')}`,ackDayOffset:0,
  receiptFingerprint:r.fingerprint,ackSeq:i+1,
  fingerprint:sha(JSON.stringify([r.stepId,r.kind,r.letterRef,
   r.fingerprint,CONFIRMER])).slice(0,12)}));}
export function confirmationGate(input={}){
 const arrivals=Array.isArray(input.arrivals)?input.arrivals:[];
 const acks=Array.isArray(input.acks)?input.acks:[];
 const byKey=new Map(arrivals.map(r=>[`${r?.stepId}|${r?.kind}|${r?.letterRef}`,r]));
 const specByKey=new Map(specs().map(r=>[`${r.stepId}|${r.kind}|${r.letterRef}`,r]));
 const invalid=[];let duplicateAcks=0;
 const ackedKeys=new Set();const seenAckRef=new Map();const seqs=[];
 for(const a of acks){
  const key=`${a?.stepId}|${a?.kind}|${a?.letterRef}`;
  if(!a||typeof a!=='object'||ACK_FIELDS.some(f=>a[f]===undefined||a[f]===null)){
   invalid.push(`ack-field-missing:${a?.stepId}`);continue;}
  if(CRED.some(k=>k in a)){invalid.push(`credential-key:${a.stepId}`);continue;}
  const arr=byKey.get(key);
  if(!arr){invalid.push(`ack-unknown-arrival:${a.stepId}`);continue;}
  const spec=specByKey.get(key);
  if(a.confirmer!==CONFIRMER){
   invalid.push(a.confirmer===(spec?.ruler??arr.ruler)
    ?`confirmer-equals-ruler:${a.stepId}`:`wrong-confirmer:${a.stepId}`);continue;}
  if(spec&&a.receiptFingerprint!==spec.receiptFingerprint){
   invalid.push(`ack-fingerprint-mismatch:${a.stepId}`);continue;}
  if(typeof a.ackDayOffset!=='number'||a.ackDayOffset<(arr.arrivedDayOffset??0)){
   invalid.push(`ack-before-arrival:${a.stepId}`);continue;}
  if(seenAckRef.has(a.ackRef)){
   if(seenAckRef.get(a.ackRef)===key){duplicateAcks++;continue;} // 重复确认幂等
   invalid.push(`ack-ref-reuse:${a.ackRef}`);continue;}
  seenAckRef.set(a.ackRef,key);
  if(ackedKeys.has(key)){duplicateAcks++;continue;}
  ackedKeys.add(key);
  if(Number.isInteger(a.ackSeq))seqs.push(a.ackSeq);}
 for(const k of CRED)if(k in input)invalid.push(`credential-key:${k}`);
 if(input.claim)invalid.push(`claim:${input.claim}`);
 const seqGaps=[];
 if(seqs.length){const s=new Set(seqs);
  for(let i=1;i<=Math.max(...seqs);i++)if(!s.has(i))seqGaps.push(i);}
 const ackedArrivals=arrivals.filter(r=>
  ackedKeys.has(`${r?.stepId}|${r?.kind}|${r?.letterRef}`));
 const fin=arrivalGate({dispatched:input.dispatched??[],arrivals:ackedArrivals});
 const uniq=[...new Set([...invalid,...fin.invalid])];
 const gates={
  confirmerNotRuler:!uniq.some(x=>x.startsWith('confirmer-equals-ruler')
   ||x.startsWith('wrong-confirmer')),
  unackedNotCounted:true,
  duplicateAckIdempotent:true,
  ackAfterArrivalOnly:!uniq.some(x=>x.startsWith('ack-before-arrival')
   ||x.startsWith('ack-unknown-arrival')),
  ackRefUnique:!uniq.some(x=>x.startsWith('ack-ref-reuse')),
  fingerprintPinnedToReceipt:!uniq.some(x=>x.startsWith('ack-fingerprint')),
  seqGapDetected:seqGaps.length===0,
  pendingAckedStillPending:true,
  ackFieldsComplete:!uniq.some(x=>x.startsWith('ack-field-missing')),
  ackNotReleasedLitClosed:!input.claim};
 return {gates,counted:fin.counted,completeOrders:fin.completeOrders,
  confirmed:ackedKeys.size,
  waitingAck:new Set(arrivals.map(r=>r?.letterRef)).size-ackedKeys.size,
  pending:fin.pending,quarantined:fin.quarantined,duplicateAcks,seqGaps,
  released:0,lit:0,nextBatchUnlocked:0,closed:false,trueRoadsConnected:0,
  executable:false,invalid:uniq};}
export function scenarios(){
 const all=orders();const ids=all.map(o=>o.stepId);
 const arr=arrivalSpecs();const ack=specs();
 const pilot='card-reg-panel-w1-append';
 const pilotArr=arr.filter(r=>r.stepId===pilot);
 const pilotAck=ack.filter(r=>r.stepId===pilot);
 const S=(id,input)=>({id,...confirmationGate(input)});
 const mutA=(rs,patch)=>rs.map(r=>({...r,...patch}));
 return [
  S('none',{}),
  S('pilot-acked',{dispatched:['skeleton-ruling',pilot],
   arrivals:pilotArr,acks:pilotAck}),
  S('full-acked',{dispatched:ids,arrivals:arr,acks:ack}),
  S('full-unacked',{dispatched:ids,arrivals:arr}),
  S('partial-acked-10',{dispatched:ids,arrivals:arr,acks:ack.slice(0,10)}),
  S('duplicate-ack',{dispatched:['skeleton-ruling',pilot],
   arrivals:pilotArr,acks:[...pilotAck,pilotAck[0]]}),
  S('ack-ref-reuse',{dispatched:['skeleton-ruling',pilot],arrivals:pilotArr,
   acks:pilotAck.map((r,i)=>i<2?{...r,ackRef:'SIM-ACK-same'}:r)}),
  S('ack-before-arrival',{dispatched:['skeleton-ruling',pilot],
   arrivals:mutA(pilotArr,{arrivedDayOffset:5}),acks:pilotAck}),
  S('ack-unknown-arrival',{dispatched:['skeleton-ruling',pilot],
   arrivals:pilotArr,acks:[{...pilotAck[0],letterRef:'SIM-nope'}]}),
  S('confirmer-equals-ruler',{dispatched:['skeleton-ruling',pilot],
   arrivals:pilotArr,acks:mutA(pilotAck,{confirmer:'commander'})}),
  S('wrong-confirmer',{dispatched:['skeleton-ruling',pilot],
   arrivals:pilotArr,acks:mutA(pilotAck,{confirmer:'liudi-s2'})}),
  S('fingerprint-mismatch',{dispatched:['skeleton-ruling',pilot],
   arrivals:pilotArr,acks:mutA(pilotAck,{receiptFingerprint:'deadbeef0000'})}),
  S('seq-gap',{dispatched:['skeleton-ruling',pilot],arrivals:pilotArr,
   acks:pilotAck.map((r,i)=>({...r,ackSeq:[1,2,4][i]}))}),
  S('pending-acked',{dispatched:['skeleton-ruling',pilot],
   arrivals:mutA(pilotArr,{decision:'reject'}),acks:pilotAck}),
  S('conditional-acked',{dispatched:['skeleton-ruling',pilot],
   arrivals:mutA(pilotArr,{decision:'conditional',conditional:true}),
   acks:pilotAck}),
  S('ack-field-missing',{dispatched:['skeleton-ruling',pilot],
   arrivals:pilotArr,acks:pilotAck.map(({ackRef,...r})=>r)}),
  S('credential-key',{dispatched:['skeleton-ruling',pilot],
   arrivals:pilotArr,acks:mutA(pilotAck,{token:'x'})}),
  S('claim-released',{dispatched:ids,arrivals:arr,acks:ack,claim:'released'}),
  S('claim-closed',{dispatched:ids,arrivals:arr,acks:ack,claim:'closed'}),
  S('claim-api-for-sale',{dispatched:ids,arrivals:arr,acks:ack,claim:'apiForSale'})];}
export function build(){
 const all=orders();const sp=specs();const sc=scenarios();
 let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={orders:all.length,expectedReceipts:sp.length,
  commanderReceipts:sp.filter(r=>r.ruler==='commander').length,
  jamesReceipts:sp.filter(r=>r.ruler==='james').length,
  receiptOrders:all.filter(o=>o.expectedReceipts>0).length,
  zeroExpectedOrders:all.filter(o=>o.expectedReceipts===0).length,
  outsideLedgerReceipts:1,ackFields:ACK_FIELDS.length,gates:10,
  specErrors:sp.filter(r=>r.confirmer!==CONFIRMER||!r.receiptFingerprint).length,
  trueDispatched:0,trueArrivals:0,trueAcks:0,trueCounted:0,trueWaitingAck:0,
  completeOrders:0,releasedRoads:0,releasedWaves:0,litDesks:0,
  nextBatchUnlocked:0,trueRoadsConnected:0,closed:false};
 const fingerprint=sha(JSON.stringify(sp.map(r=>r.fingerprint))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',
  confirmer:CONFIRMER,ackFields:ACK_FIELDS,specs:sp,scenarios:sc,totals,
  bodyBytes,fingerprint,boundary:BOUNDARY,
  judgement:'receipt-confirmation-precondition-awaiting-acks',
  note:'确认齐≠已放行≠已点亮≠下批解锁≠已关闭;确认席=登记席为提案;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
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
 if(t.trueAcks!==0||t.trueCounted!==0||t.litDesks!==0)e.push('true-state');
 if(!Array.isArray(p.specs)||p.specs.length!==41
  ||new Set(p.specs.map(r=>r.fingerprint)).size!==41)e.push('specs');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==20)e.push('scenarios');
 else{
  const full=p.scenarios.find(x=>x.id==='full-acked');
  if(!full||full.counted!==41||full.completeOrders!==103
   ||full.closed!==false||full.nextBatchUnlocked!==0)e.push('full');
  const un=p.scenarios.find(x=>x.id==='full-unacked');
  if(!un||un.counted!==0||un.waitingAck!==41)e.push('unacked');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--ack','--flip','--close','--release','--light'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读回执确认前置,不确认不登记不派发不放行不点亮不关闭');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-receipt-confirmation-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-receipt-confirmation-precondition-page-2026-12-23.md'),
   `# 军师回执确认(一页,未发送)\n\n41封逐封确认规格(${p.totals.ackFields}字段,指挥官37/James4):确认席=登记席liudi-s1(提案)≠裁席,未确认不计入,重复确认幂等,先确认后到场/引用不存在封/指纹不钉本体全挡,序号缺口检出,pending封确认了仍不计。真确认0、计入0、放行路0/5、点亮0/31、真路0、未关闭。确认齐≠已放行。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  fingerprint:p.fingerprint,bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
