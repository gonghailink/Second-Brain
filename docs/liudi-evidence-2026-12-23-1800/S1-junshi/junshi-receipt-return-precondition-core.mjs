// 军师回执回送前置包（S1真功能续，只读本地不放行不接真源不点亮不追加不部署）
// 接口卡五栏：
// 输入：41封到场回执arrivals[]+确认acks[]+投递deliveries[]+逐封回送记录returns[]+夜里/离线标记
// 输出：逐封回送规格41封+回送闸10闸+returned/queued/counted/invalid分类+情景+真状态
// 字段：specs[] returnFields[] returnReasons[] gates scenarios[] totals boundary fingerprint
// 错误态：已计入封回送/未确认抢先回送/缺席封回送/裁席自退自收/回送至非裁席/
//       聊天通道/回送因非法或与状态不符/回送环超限/returnRef跨封复用/
//       指纹不钉回执本体/重发新信未声明/夜里离线抢送/凭证键/宣称逐名挡
// 验收数：verify-junshi-receipt-return-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：回执投递只判发送侧、到场只判逐封格式/决定五种/pending/替代/超窗、
// 确认只判ack层——带条件/驳回/缓办/改批pending封、投递invalid隔离封、超窗封
// 怎样回送裁席重裁，谁回送/回送至谁/字段指纹/通道/已计入与未确认能不能回送/
// 回送环上限/重发新信旧封作废/重复幂等/夜里离线挂队，此前无一处实算；
// 同名件施工前文件0、开关账「军师回执回送」命中0。本包真调用上游
// deliveryGate聚合全链计入并逐封判可回送集(pending/expired/invalid-delivery)，
// 不复制上游计入判定、不改上游本体。executable恒false。
// 诚实单列：82单零预期靠回读判据；首单裁定回执台账外1封计法待指挥官裁，
// 未并入41，回送规格亦不含该封。回送席=登记席/通道唯一/环上限2次为提案。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {specs as arrivalSpecs,CHANNEL,BOUNDARY,OPERATOR,EXPIRY_DAYS}
 from './junshi-receipt-arrival-precondition-core.mjs';
import {specs as ackSpecs}
 from './junshi-receipt-confirmation-precondition-core.mjs';
import {specs as deliverySpecs,deliveryGate,MAX_ATTEMPTS}
 from './junshi-receipt-delivery-precondition-core.mjs';
import {orders} from './junshi-dispatch-receipt-full-chain-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export {BOUNDARY,OPERATOR,CHANNEL};
export const MAX_LOOP=2; // 提案:回送环上限2次,超限挂人工
export const RETURN_REASONS=['conditional','rejected','deferred','amended',
 'invalid-delivery','expired','attempt-over-max'];
export const RETURN_FIELDS=['stepId','kind','letterRef','returnRef','returner',
 'returnTo','channel','reason','loop','receiptFingerprint',
 'resendNewLetterRef'];
const CRED=['token','secret','password','apiKey','credential'];
const keyOf=r=>`${r?.stepId}|${r?.kind}|${r?.letterRef}`;
export function specs(){
 return deliverySpecs().map((r,i)=>({stepId:r.stepId,kind:r.kind,
  letterRef:r.letterRef,ruler:r.ruler,returner:OPERATOR,returnTo:r.ruler,
  channel:CHANNEL,returnRef:`SIM-RTN-${String(i+1).padStart(3,'0')}`,
  reason:'conditional',loop:1,receiptFingerprint:r.receiptFingerprint,
  resendNewLetterRef:true,
  fingerprint:sha(JSON.stringify([r.stepId,r.kind,r.letterRef,
   r.fingerprint,OPERATOR,r.ruler,CHANNEL])).slice(0,12)}));}
// 逐封可回送分类:只判回送资格,计入数仍由上游deliveryGate聚合
function classify(arr,dlv,acked){
 if(!dlv)return {returnable:false,why:'return-before-delivery'};
 if(!acked)return {returnable:false,why:'return-before-ack'};
 if(Number.isInteger(dlv.attempt)&&dlv.attempt>MAX_ATTEMPTS)
  return {returnable:true,reason:'attempt-over-max'};
 if(dlv.sender!==arr.ruler||dlv.channel!==CHANNEL
  ||arr.channel!==CHANNEL)
  return {returnable:true,reason:'invalid-delivery'};
 if(arr.decision==='conditional'||arr.conditional===true)
  return {returnable:true,reason:'conditional'};
 if(arr.decision==='reject')return {returnable:true,reason:'rejected'};
 if(arr.decision==='deferred')return {returnable:true,reason:'deferred'};
 if(arr.decision==='amended')return {returnable:true,reason:'amended'};
 if(arr.decision==='approve'&&(arr.arrivedDayOffset??0)>EXPIRY_DAYS)
  return {returnable:true,reason:'expired'};
 if(arr.decision==='approve')return {returnable:false,why:'return-counted-receipt'};
 return {returnable:true,reason:'invalid-delivery'};}
export function returnGate(input={}){
 const arrivals=Array.isArray(input.arrivals)?input.arrivals:[];
 const deliveries=Array.isArray(input.deliveries)?input.deliveries:[];
 const acks=Array.isArray(input.acks)?input.acks:[];
 const returns=Array.isArray(input.returns)?input.returns:[];
 const arrBy=new Map(arrivals.map(r=>[keyOf(r),r]));
 const dlvBy=new Map(deliveries.map(r=>[keyOf(r),r]));
 const ackKeys=new Set(acks.map(keyOf));
 const specBy=new Map(specs().map(r=>[keyOf(r),r]));
 const invalid=[];let duplicateReturns=0,queued=0;
 const returnedKeys=new Set();const seenRef=new Map();
 for(const r of returns){
  const key=keyOf(r);
  if(!r||typeof r!=='object'
   ||RETURN_FIELDS.some(f=>r[f]===undefined||r[f]===null)){
   invalid.push(`return-field-missing:${r?.stepId}`);continue;}
  if(CRED.some(k=>k in r)){invalid.push(`credential-key:${r.stepId}`);continue;}
  const arr=arrBy.get(key);
  if(!arr){invalid.push(`return-unknown-receipt:${r.stepId}`);continue;}
  const spec=specBy.get(key);
  if(r.returner!==OPERATOR){
   invalid.push(r.returner===spec.ruler
    ?`ruler-self-return:${r.stepId}`:`wrong-returner:${r.stepId}`);continue;}
  if(r.returnTo!==spec.ruler){
   invalid.push(`return-to-wrong:${r.stepId}`);continue;}
  if(r.channel!==CHANNEL){invalid.push(`channel:${r.stepId}:${r.channel}`);continue;}
  if(!RETURN_REASONS.includes(r.reason)){
   invalid.push(`return-reason-invalid:${r.stepId}:${r.reason}`);continue;}
  if(!Number.isInteger(r.loop)||r.loop<1||r.loop>MAX_LOOP){
   invalid.push(`return-loop-over-max:${r.stepId}`);continue;}
  if(r.receiptFingerprint!==spec.receiptFingerprint){
   invalid.push(`return-fingerprint-mismatch:${r.stepId}`);continue;}
  if(r.resendNewLetterRef!==true){
   invalid.push(`resend-new-letter-undeclared:${r.stepId}`);continue;}
  const cls=classify(arr,dlvBy.get(key),ackKeys.has(key));
  if(!cls.returnable){invalid.push(`${cls.why}:${r.stepId}`);continue;}
  if(cls.reason!==r.reason){
   invalid.push(`return-reason-mismatch:${r.stepId}:${r.reason}!=${cls.reason}`);
   continue;}
  if(input.night||input.offline){queued++;continue;} // 夜里/离线挂队不新送
  if(seenRef.has(r.returnRef)){
   if(seenRef.get(r.returnRef)===key){duplicateReturns++;continue;}
   invalid.push(`return-ref-reuse:${r.returnRef}`);continue;}
  seenRef.set(r.returnRef,key);
  if(returnedKeys.has(key)){duplicateReturns++;continue;}
  returnedKeys.add(key);}
 for(const k of CRED)if(k in input)invalid.push(`credential-key:${k}`);
 if(input.claim)invalid.push(`claim:${input.claim}`);
 const fin=deliveryGate({dispatched:input.dispatched??[],arrivals,acks,
  deliveries});
 const uniq=[...new Set([...invalid,...fin.invalid])];
 const gates={
  returnerIsRegistrar:!uniq.some(x=>x.startsWith('ruler-self-return')
   ||x.startsWith('wrong-returner')),
  returnToRulerOnly:!uniq.some(x=>x.startsWith('return-to-wrong')),
  channelOnlyMeshRepo:!uniq.some(x=>x.startsWith('channel:')),
  reasonSevenMatchesState:!uniq.some(x=>x.startsWith('return-reason-')),
  countedReceiptNotReturned:!uniq.some(x=>x.startsWith('return-counted')),
  ackBeforeReturn:!uniq.some(x=>x.startsWith('return-before-')),
  loopWithinMax:!uniq.some(x=>x.startsWith('return-loop-over-max')),
  duplicateReturnIdempotent:true,
  resendNewLetterOldVoid:!uniq.some(x=>x.startsWith('resend-new-letter')),
  returnNotReleasedLitClosed:!input.claim};
 return {gates,counted:fin.counted,completeOrders:fin.completeOrders,
  returned:returnedKeys.size,queued,pending:fin.pending,
  duplicateReturns,released:0,lit:0,nextBatchUnlocked:0,closed:false,
  trueRoadsConnected:0,executable:false,invalid:uniq};}
export function scenarios(){
 const all=orders();const ids=all.map(o=>o.stepId);
 const arr=arrivalSpecs();const ack=ackSpecs();const dlv=deliverySpecs();
 const rtn=specs();const pilot='card-reg-panel-w1-append';
 const pA=arr.filter(r=>r.stepId===pilot);
 const pK=ack.filter(r=>r.stepId===pilot);
 const pD=dlv.filter(r=>r.stepId===pilot);
 const pR=rtn.filter(r=>r.stepId===pilot);
 const base={dispatched:['skeleton-ruling',pilot],arrivals:pA,acks:pK,
  deliveries:pD};
 const S=(id,input)=>({id,...returnGate(input)});
 const mut=(rs,patch)=>rs.map(r=>({...r,...patch}));
 const pend=(decision,extra={})=>({...base,
  arrivals:mut(pA,{decision,...extra}),
  returns:mut(pR,{reason:decision==='reject'?'rejected':decision})});
 return [
  S('none',{}),
  S('full-no-return',{dispatched:ids,arrivals:arr,acks:ack,deliveries:dlv}),
  S('conditional-return',pend('conditional',{conditional:true})),
  S('rejected-return',pend('reject')),
  S('deferred-return',pend('deferred')),
  S('amended-return',pend('amended')),
  S('expired-return',{...base,arrivals:mut(pA,{arrivedDayOffset:31}),
   acks:mut(pK,{ackDayOffset:31}),returns:mut(pR,{reason:'expired'})}),
  S('invalid-delivery-return',{...base,
   deliveries:mut(pD,{channel:'chat-relay'}),
   returns:mut(pR,{reason:'invalid-delivery'})}),
  S('attempt-over-max-return',{...base,deliveries:mut(pD,{attempt:4}),
   returns:mut(pR,{reason:'attempt-over-max'})}),
  S('counted-return-blocked',{...base,returns:pR}),
  S('unacked-return-blocked',{...base,acks:[],
   arrivals:mut(pA,{decision:'conditional',conditional:true}),returns:pR}),
  S('absent-return-blocked',{dispatched:base.dispatched,returns:pR}),
  S('duplicate-return',{...pend('conditional',{conditional:true}),
   returns:[...pR,pR[0]]}),
  S('return-ref-reuse',{...pend('conditional',{conditional:true}),
   returns:pR.map((r,i)=>i<2?{...r,returnRef:'SIM-RTN-same'}:r)}),
  S('loop-second',{...pend('conditional',{conditional:true}),
   returns:mut(pR,{loop:2})}),
  S('loop-over-max',{...pend('conditional',{conditional:true}),
   returns:mut(pR,{loop:3})}),
  S('night-queued',{...pend('conditional',{conditional:true}),night:true}),
  S('offline-queued',{...pend('conditional',{conditional:true}),offline:true}),
  S('chat-channel-return',{...pend('conditional',{conditional:true}),
   returns:mut(pR,{channel:'chat-relay'})}),
  S('ruler-self-return',{...pend('conditional',{conditional:true}),
   returns:mut(pR,{returner:'commander'})}),
  S('wrong-returner',{...pend('conditional',{conditional:true}),
   returns:mut(pR,{returner:'liudi-s2'})}),
  S('return-to-wrong',{...pend('conditional',{conditional:true}),
   returns:mut(pR,{returnTo:'james'})}),
  S('reason-invalid',{...pend('conditional',{conditional:true}),
   returns:mut(pR,{reason:'whatever'})}),
  S('reason-mismatch',{...pend('conditional',{conditional:true}),
   returns:mut(pR,{reason:'rejected'})}),
  S('fingerprint-mismatch',{...pend('conditional',{conditional:true}),
   returns:mut(pR,{receiptFingerprint:'deadbeef0000'})}),
  S('resend-undeclared',{...pend('conditional',{conditional:true}),
   returns:mut(pR,{resendNewLetterRef:false})}),
  S('return-field-missing',{...pend('conditional',{conditional:true}),
   returns:pR.map(({returnRef,...r})=>r)}),
  S('credential-key',{...pend('conditional',{conditional:true}),
   returns:mut(pR,{token:'x'})}),
  S('claim-released',{dispatched:ids,arrivals:arr,acks:ack,deliveries:dlv,
   claim:'released'}),
  S('claim-closed',{dispatched:ids,arrivals:arr,acks:ack,deliveries:dlv,
   claim:'closed'}),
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
  outsideLedgerReceipts:1,returnFields:RETURN_FIELDS.length,
  returnReasons:RETURN_REASONS.length,gates:10,maxLoop:MAX_LOOP,
  specErrors:sp.filter(r=>r.returner!==OPERATOR||r.returnTo!==r.ruler
   ||r.channel!==CHANNEL).length,
  trueDispatched:0,trueReturns:0,trueCounted:0,trueQueued:0,
  completeOrders:0,releasedRoads:0,releasedWaves:0,litDesks:0,
  nextBatchUnlocked:0,trueRoadsConnected:0,closed:false};
 const fingerprint=sha(JSON.stringify(sp.map(r=>r.fingerprint))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',
  channel:CHANNEL,maxLoop:MAX_LOOP,returnFields:RETURN_FIELDS,
  returnReasons:RETURN_REASONS,specs:sp,scenarios:sc,totals,bodyBytes,
  fingerprint,boundary:BOUNDARY,
  judgement:'receipt-return-precondition-awaiting-returns',
  note:'回送≠终裁≠已放行≠已点亮≠下批解锁≠已关闭;回送席=登记席退回裁席/通道唯一/环上限2次为提案;重发须新letterRef旧封作废;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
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
 if(t.trueReturns!==0||t.trueCounted!==0||t.litDesks!==0)e.push('true-state');
 if(!Array.isArray(p.specs)||p.specs.length!==41
  ||new Set(p.specs.map(r=>r.fingerprint)).size!==41)e.push('specs');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==31)e.push('scenarios');
 else{
  const full=p.scenarios.find(x=>x.id==='full-no-return');
  if(!full||full.counted!==41||full.completeOrders!==103
   ||full.returned!==0||full.closed!==false
   ||full.nextBatchUnlocked!==0)e.push('full');
  const cond=p.scenarios.find(x=>x.id==='conditional-return');
  if(!cond||cond.returned!==3||cond.counted!==0)e.push('conditional');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--deliver','--ack',
  '--return','--flip','--close','--release','--light'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读回执回送前置,不回送不投递不确认不登记不派发不放行不点亮不关闭');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-receipt-return-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-receipt-return-precondition-page-2026-12-23.md'),
   `# 军师回执回送(一页,未发送)\n\n41封逐封回送规格(${p.totals.returnFields}字段,指挥官37/James4):回送席=登记席liudi-s1退回裁席、裁席自退自收不算,通道信即门铃仓内信件(提案)、聊天转述不算回送,回送因7种(带条件/驳回/缓办/改批/投递无效/超窗/重试超限),环上限2次(提案)超限挂人工,已计入与未确认封不回送,重发须新letterRef旧封作废,夜里/离线挂队,重复回送幂等。真回送0、计入0、放行路0/5、点亮0/31、真路0、未关闭。回送≠终裁。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  fingerprint:p.fingerprint,bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
