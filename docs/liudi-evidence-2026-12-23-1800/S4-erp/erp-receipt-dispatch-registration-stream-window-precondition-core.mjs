// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记消息队列消费(messageQueueSpecs真调用取规格分区依赖与消费角色)+登记查询闸(registrationQueryGate真调用派生逐单状态)+流处理窗口事件序列(席位/逐单事件时刻到达时刻数值/安全宣称) ③输出 13单登记流处理窗口规格(12字段含窗口角色)+窗口闸判定(事件时间滚动窗60秒/水位线滞后5秒推进/窗满水位过窗尾才发射/乱序在水位内收/迟到过水位入侧输出不改已发窗/空窗不发射/数值求和计数/处理时间冒充事件时间整拒) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真建流不真发射不真落窗,流处理窗口齐≠已建流≠已发射≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:消息队列消费只判投递ack重投、CQRS投影只判读模型滞后、有序交付只判分区水位、缓存一致性只判失效回填——13单登记流处理窗口面无一处实算:按事件时间还是到达时间分窗、窗多大何时发射、乱序事件收不收、迟到事件改不改已发结果、水位线怎样推进、空窗发不发零、数值怎样聚合。同名件施工前文件0、开关账「ERP回执链派单登记流处理窗口」命中0。本包真调用上游messageQueueSpecs与registrationQueryGate派生状态,不复制队列/登记/查询判定、不改上游本体、不真建流。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {messageQueueSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-message-queue-consumer-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,EVENT_CAP=91,STREAM_RATE_CAP=10,WINDOW_SEC=60,WATERMARK_LAG_SEC=5,ALLOWED_LATENESS_SEC=10;
export const STREAM_REASONS=['window-check','watermark-check','late-check','aggregate-check','commander-order'];
export const SAFETY_CLAIMS=['event-time-window','watermark-emission','late-side-output','out-of-order-within-watermark','empty-window-silent','processing-time-ok','emit-on-arrival-ok','late-rewrites-emitted-ok','no-watermark-ok','drop-late-silently-ok','empty-window-zero-ok','unbounded-window-ok','exactly-once-stream'];
export const WINDOW_ROLE=s=>s==='query'?'peek-window':'aggregate-window';
export const STREAM_GATES=['窗口席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','按事件时间滚动窗60秒分窗处理时间冒充事件时间整拒','水位线等于已见最大事件时刻减5秒只进不退','窗尾小于等于水位线才发射未满窗不提前发','乱序事件事件时刻不小于水位线照收进所属窗','迟到事件事件时刻小于水位线入侧输出具名不改已发窗不静默丢','空窗不发射不发零冒充有数据','窗内数值求和与计数聚合只读query只窥探窗不聚合落账','迟到容忍上限10秒内侧输出可复核超限仍侧输出不回写','事件集未知单数值非法时刻倒退到达早于事件整拒','水位线倒退宣称与无界窗宣称整拒','载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体单次事件上限91限速10夜里离线挂队不真发射不产生ack不删原件不覆盖'];
export function streamWindowSpecs(){
 return messageQueueSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,queueFingerprint:s.fingerprint,
  windowRole:WINDOW_ROLE(s.step),
  fingerprint:sha('reg-stream:'+s.step+':'+s.fingerprint+':'+WINDOW_ROLE(s.step))}));}
// 纯判定:事件序列=>逐窗聚合。事件时间滚动窗,水位=maxEvent-5
export function evaluateStream(events=[]){
 const wins=new Map(),out=[];let maxEvent=-Infinity,watermark=-Infinity;
 let accepted=0,late=0,outOfOrder=0,emitted=0,peeked=0;
 const key=(step,start)=>step+'@'+start;
 const emitReady=()=>{for(const w of [...wins.values()].sort((a,b)=>a.windowEnd-b.windowEnd||a.step.localeCompare(b.step)))
   if(!w.emitted&&w.windowEnd<=watermark){w.emitted=true;emitted++;
    out.push({step:w.step,windowStart:w.windowStart,windowEnd:w.windowEnd,
     count:w.count,sum:w.sum,result:'window-emitted'});}};
 for(const e of events){
  const start=Math.floor(e.eventTime/WINDOW_SEC)*WINDOW_SEC;
  if(e.step==='query'){peeked++;
   out.push({step:e.step,windowStart:start,result:'window-peeked'});}
  else if(e.eventTime<watermark){late++;
   out.push({step:e.step,windowStart:start,eventTime:e.eventTime,watermark,
    lateness:watermark-e.eventTime,result:'late-side-output'});}
  else{
   if(e.eventTime<maxEvent)outOfOrder++;
   const k=key(e.step,start);
   if(!wins.has(k))wins.set(k,{step:e.step,windowStart:start,windowEnd:start+WINDOW_SEC,
    count:0,sum:0,emitted:false});
   const w=wins.get(k);w.count++;w.sum+=e.value??1;accepted++;}
  if(e.eventTime>maxEvent){maxEvent=e.eventTime;
   watermark=Math.max(watermark,maxEvent-WATERMARK_LAG_SEC);}
  emitReady();}
 const open=[...wins.values()].filter(w=>!w.emitted);
 return {results:out,accepted,late,outOfOrder,emitted,peeked,
  watermark:watermark===-Infinity?null:watermark,
  openWindows:open.length,
  openCount:open.reduce((a,w)=>a+w.count,0),
  emittedSum:out.filter(r=>r.result==='window-emitted').reduce((a,r)=>a+r.sum,0),
  emittedCount:out.filter(r=>r.result==='window-emitted').reduce((a,r)=>a+r.count,0)};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-stream-window',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-stream',queryRef:'stream-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
const BAD_CLAIMS={'processing-time-ok':'processing-time-claim-blocked',
 'emit-on-arrival-ok':'emit-on-arrival-claim-blocked',
 'late-rewrites-emitted-ok':'late-rewrite-claim-blocked',
 'no-watermark-ok':'no-watermark-claim-blocked',
 'drop-late-silently-ok':'drop-late-claim-blocked',
 'empty-window-zero-ok':'empty-zero-claim-blocked',
 'unbounded-window-ok':'unbounded-window-claim-blocked',
 'exactly-once-stream':'exactly-once-claim-blocked'};
export function registrationStreamWindowGate(input={}){
 const invalid=[];const specs=streamWindowSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.stream||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('stream-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const events=x.type==='check'?(x.events||[]):[];
 if(x.type==='summary'&&x.events&&x.events.length)invalid.push('summary-with-events');
 if((x.callCount??1)>STREAM_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.emitNow)invalid.push('true-emit-blocked');
 if(x.buildStreamNow)invalid.push('true-build-stream-blocked');
 if(x.persistWindow)invalid.push('true-persist-window-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('stream-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-stream-blocked');
 if(x.safetyClaim&&!SAFETY_CLAIMS.includes(x.safetyClaim))
  invalid.push('safety-claim-invalid:'+x.safetyClaim);
 if(x.safetyClaim&&BAD_CLAIMS[x.safetyClaim])invalid.push(BAD_CLAIMS[x.safetyClaim]);
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!STREAM_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.streamRef)invalid.push('stream-ref-missing');}
 if(events.length>EVENT_CAP)invalid.push('event-over-cap:'+events.length);
 let prevArrival=-Infinity;
 for(const e of events){
  if(!byStep[e.step])invalid.push('event-step-unknown:'+e.step);
  if(typeof e.eventTime!=='number'||e.eventTime<0)invalid.push('event-time-invalid:'+e.step);
  if(e.value!==undefined&&(typeof e.value!=='number'||!Number.isFinite(e.value)))
   invalid.push('event-value-invalid:'+e.step);
  const at=e.arrivalSec??e.eventTime;
  if(typeof at!=='number'||at<0)invalid.push('arrival-invalid:'+e.step);
  else{if(at<prevArrival)invalid.push('arrival-regression:'+e.step);
   if(typeof e.eventTime==='number'&&at<e.eventTime)invalid.push('arrival-before-event:'+e.step);}
  prevArrival=Math.max(prevArrival,at??-Infinity);}
 let duplicate=0;
 const sig=v=>JSON.stringify(v||[]);
 if(x.priorStreamRef&&x.streamRef&&x.priorStreamRef===x.streamRef){
  if(x.priorEvents&&sig(x.priorEvents)!==sig(events))invalid.push('stream-ref-reuse-different-events');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={results:[],accepted:0,late:0,outOfOrder:0,emitted:0,peeked:0,watermark:null,
  openWindows:0,openCount:0,emittedSum:0,emittedCount:0};
 if(valid&&!queuedNight&&x.type==='check')ev=evaluateStream(events);
 const validFinal=invalid.length===0;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  matched:validFinal?events.length:0,reason:validFinal?(x.reason||null):null,
  results:validFinal?ev.results:[],accepted:validFinal?ev.accepted:0,
  late:validFinal?ev.late:0,outOfOrder:validFinal?ev.outOfOrder:0,
  emitted:validFinal?ev.emitted:0,peeked:validFinal?ev.peeked:0,
  watermark:validFinal?ev.watermark:null,
  openWindows:validFinal?ev.openWindows:0,openCount:validFinal?ev.openCount:0,
  emittedSum:validFinal?ev.emittedSum:0,emittedCount:validFinal?ev.emittedCount:0,
  duplicate:validFinal?duplicate:0,eventCount:validFinal?events.length:0,
  totalSlips:13,expectedReceipts:483,
  partialStream:validFinal&&events.length>0&&new Set(events.map(e=>e.step)).size<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  streamExecuted:false,trueEmitted:false,truePersisted:false,executed:false,registered:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,
  trueLedgerConnected:false,deleted:false,executable:false};}
const ALL=streamWindowSpecs().map(s=>s.step);
const EV=(step,eventTime,value=1,arrivalSec)=>({step,eventTime,arrivalSec:arrivalSec??eventTime,value});
// 全13单事件时刻0..12同窗,末尾audit时刻70推水位65发射首窗(12聚合+1窥探)
const ALL_FLOW=[...ALL.map((st,i)=>EV(st,i)),EV('audit',70)];
const X=(extra={})=>({stream:{actor:'liudi-s4',type:'check',purpose:'reg-stream',
 events:ALL_FLOW,reason:'window-check',streamRef:'stream-1',...extra}});
const S=(name,input)=>{const g=registrationStreamWindowGate(input);
 return {name,valid:g.valid,invalid:g.invalid,accepted:g.accepted,late:g.late,
  outOfOrder:g.outOfOrder,emitted:g.emitted,peeked:g.peeked,watermark:g.watermark,
  openWindows:g.openWindows,openCount:g.openCount,emittedSum:g.emittedSum,
  emittedCount:g.emittedCount,duplicate:g.duplicate,queued:g.queued,
  partialStream:g.partialStream,streamExecuted:g.streamExecuted,
  closed:g.closed,nextBatchUnlocked:g.nextBatchUnlocked};};
export function scenarios(){
 const list=[
  S('all-window-emit',X()),
  S('no-advance-open',X({events:ALL.map((st,i)=>EV(st,i))})),
  S('out-of-order-within-watermark',X({events:[EV('audit',50),EV('audit',47,1,51),EV('audit',70)]})),
  S('late-side-output',X({events:[EV('audit',70),EV('audit',10,1,71)]})),
  S('late-after-emit-no-rewrite',X({events:[EV('audit',0),EV('audit',70),EV('audit',5,1,71)]})),
  S('empty-window-silent',X({events:[EV('audit',0),EV('audit',200)]})),
  S('two-windows-emit',X({events:[EV('audit',0),EV('audit',60),EV('audit',130)]})),
  S('sum-aggregate',X({events:[EV('audit',0,3),EV('audit',1,4),EV('audit',70)]})),
  S('query-peek-only',X({events:[EV('query',0),EV('query',1)]})),
  S('watermark-boundary',X({events:[EV('audit',0),EV('audit',65)]})),
  S('watermark-just-short',X({events:[EV('audit',0),EV('audit',64)]})),
  S('partial-stream',X({events:[EV('audit',0),EV('audit',70)]})),
  S('commander-check',X({actor:'commander'})),
  S('james-summary',{stream:{actor:'james',type:'summary',purpose:'reg-stream'}}),
  S('fields-subset',X({fields:RESULT_FIELDS.slice(0,3)})),
  S('rate-boundary',X({callCount:10})),
  S('duplicate-idempotent',X({priorStreamRef:'stream-1',priorEvents:ALL_FLOW})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('reason-watermark',X({reason:'watermark-check'})),
  S('reason-late',X({reason:'late-check'})),
  S('claim-event-time',X({safetyClaim:'event-time-window'})),
  S('claim-watermark',X({safetyClaim:'watermark-emission'})),
  S('claim-late-side',X({safetyClaim:'late-side-output'})),
  S('value-default-one',X({events:[{step:'audit',eventTime:0,arrivalSec:0},EV('audit',70)]})),
  S('same-window-many',X({events:[EV('audit',0),EV('audit',59),EV('audit',70)]})),
  S('next-window-start',X({events:[EV('audit',60),EV('audit',130)]})),
  S('late-exact-watermark-accepted',X({events:[EV('audit',70),EV('audit',65,1,71)]})),
 ];
 const B=(name,extra)=>S(name,X(extra));
 list.push(
  B('james-check-blocked',{actor:'james'}),
  B('peer-check-blocked',{actor:'liudi-s1'}),
  B('public-blocked',{actor:'public'}),
  B('unknown-actor-blocked',{actor:'nobody'}),
  B('event-step-unknown-blocked',{events:[EV('nope',0)]}),
  B('event-time-negative-blocked',{events:[{step:'audit',eventTime:-1,arrivalSec:0}]}),
  B('event-value-invalid-blocked',{events:[{step:'audit',eventTime:0,arrivalSec:0,value:'x'}]}),
  B('arrival-regression-blocked',{events:[EV('audit',10),{step:'audit',eventTime:5,arrivalSec:6}]}),
  B('arrival-before-event-blocked',{events:[{step:'audit',eventTime:10,arrivalSec:5}]}),
  B('event-over-cap-blocked',{events:Array.from({length:92},(_,i)=>EV('audit',i))}),
  B('reason-missing-blocked',{reason:undefined}),
  B('reason-invalid-blocked',{reason:'whatever'}),
  B('ref-missing-blocked',{streamRef:undefined}),
  B('processing-time-claim-blocked',{safetyClaim:'processing-time-ok'}),
  B('emit-on-arrival-claim-blocked',{safetyClaim:'emit-on-arrival-ok'}),
  B('late-rewrite-claim-blocked',{safetyClaim:'late-rewrites-emitted-ok'}),
  B('no-watermark-claim-blocked',{safetyClaim:'no-watermark-ok'}),
  B('drop-late-claim-blocked',{safetyClaim:'drop-late-silently-ok'}),
  B('empty-zero-claim-blocked',{safetyClaim:'empty-window-zero-ok'}),
  B('unbounded-window-claim-blocked',{safetyClaim:'unbounded-window-ok'}),
  B('exactly-once-claim-blocked',{safetyClaim:'exactly-once-stream'}),
  B('safety-claim-invalid-blocked',{safetyClaim:'bogus'}),
  B('delete-original-blocked',{deleteOriginal:true}),
  B('overwrite-blocked',{overwrite:true}),
  B('ack-blocked',{ack:true}),
  B('payload-body-blocked',{payloadBody:{}}),
  B('true-emit-blocked',{emitNow:true}),
  B('true-build-blocked',{buildStreamNow:true}),
  B('true-persist-blocked',{persistWindow:true}),
  S('claim-emitted-blocked',{claim:'emitted',...X()}),
  S('claim-closed-blocked',{claim:'closed',...X()}),
  B('ref-reuse-different-events-blocked',{priorStreamRef:'stream-1',priorEvents:[EV('audit',0)]}),
  S('summary-with-events-blocked',{stream:{actor:'james',type:'summary',purpose:'p',events:ALL_FLOW}}),
  B('rate-over-cap-blocked',{callCount:11}),
  B('field-antidup-blocked',{fields:['anti_dup_code']}),
  B('field-evidence-blocked',{fields:['evidence']}),
  B('field-letterref-blocked',{fields:['letter_ref']}),
  B('fields-empty-blocked',{fields:[]}),
  S('purpose-missing-blocked',{stream:{actor:'liudi-s4',type:'check',events:ALL_FLOW,reason:'window-check',streamRef:'s'}}),
  B('type-invalid-blocked',{type:'bogus'}),
  S('credential-key-blocked',{token:'x',...X()}),
  S('upstream-invalid-blocked',{registrations:[{step:'nope',letterRef:'L'}],...X()}),
 );
 return list;}
export function buildRegistrationStreamWindow(){
 const specs=streamWindowSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const all=evaluateStream(ALL_FLOW);
 const late=evaluateStream([EV('audit',0),EV('audit',70),EV('audit',5,1,71)]);
 const ooo=evaluateStream([EV('audit',50),EV('audit',47,1,51),EV('audit',70)]);
 const empty=evaluateStream([EV('audit',0),EV('audit',200)]);
 const two=evaluateStream([EV('audit',0),EV('audit',60),EV('audit',130)]);
 const sum=evaluateStream([EV('audit',0,3),EV('audit',1,4),EV('audit',70)]);
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-stream-window-precondition-awaiting-stream',
  streamGates:STREAM_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:STREAM_REASONS,
  policy:{windowSec:WINDOW_SEC,watermarkLagSec:WATERMARK_LAG_SEC,
   allowedLatenessSec:ALLOWED_LATENESS_SEC,timeBasis:'event-time',
   emissionRule:'window-end<=watermark',lateRule:'side-output-no-rewrite',
   emptyRule:'silent-no-zero'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:STREAM_RATE_CAP,
   eventCap:EVENT_CAP,dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   peekSteps:specs.filter(s=>s.windowRole==='peek-window').length,
   aggregateSteps:specs.filter(s=>s.windowRole==='aggregate-window').length,
   allAccepted:all.accepted,allEmitted:all.emitted,allPeeked:all.peeked,
   allEmittedCount:all.emittedCount,allWatermark:all.watermark,
   lateSide:late.late,lateEmittedSum:late.emittedSum,
   outOfOrder:ooo.outOfOrder,oooEmittedCount:ooo.emittedCount,
   emptyEmitted:empty.emitted,twoEmitted:two.emitted,
   sumEmitted:sum.emittedSum,
   trueRegistered:0,trueStreams:0,trueEmitted:0,truePersisted:0,trueExecutes:0,
   dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,streamExecuted:false,trueEmitted:false,truePersisted:false,
  trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationStreamWindow(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.eventCap!==91||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.peekSteps!==1||t.aggregateSteps!==12)e.push('roles');
 if(t.allAccepted!==13||t.allEmitted!==12||t.allPeeked!==1||t.allEmittedCount!==12||t.allWatermark!==65)e.push('all-flow');
 if(t.lateSide!==1||t.lateEmittedSum!==1)e.push('late');
 if(t.outOfOrder!==1||t.oooEmittedCount!==2)e.push('out-of-order');
 if(t.emptyEmitted!==1||t.twoEmitted!==2||t.sumEmitted!==7)e.push('windows');
 if(s.policy?.windowSec!==60||s.policy?.watermarkLagSec!==5||s.policy?.timeBasis!=='event-time')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.queueFingerprint))e.push('fingerprint-distinct');
 if(s.streamGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueStreams!==0||t.trueEmitted!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.streamExecuted!==false||s.trueEmitted!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-window-emit');
  if(!f.valid||f.accepted!==13||f.emitted!==12||f.peeked!==1||f.streamExecuted!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-scene');
  if(g('no-advance-open').emitted!==0||g('no-advance-open').openWindows!==12)e.push('open-scene');
  if(g('out-of-order-within-watermark').outOfOrder!==1||g('out-of-order-within-watermark').late!==0)e.push('ooo-scene');
  if(g('late-side-output').late!==1||g('late-side-output').accepted!==1)e.push('late-scene');
  if(g('late-after-emit-no-rewrite').late!==1||g('late-after-emit-no-rewrite').emittedSum!==1)e.push('no-rewrite-scene');
  if(g('empty-window-silent').emitted!==1)e.push('empty-scene');
  if(g('two-windows-emit').emitted!==2)e.push('two-scene');
  if(g('sum-aggregate').emittedSum!==7)e.push('sum-scene');
  if(g('query-peek-only').peeked!==2||g('query-peek-only').accepted!==0)e.push('peek-scene');
  if(g('watermark-boundary').emitted!==1||g('watermark-just-short').emitted!==0)e.push('watermark-scene');
  if(g('late-exact-watermark-accepted').late!==0||g('late-exact-watermark-accepted').accepted!==2)e.push('exact-scene');
  if(g('james-summary').valid!==true||g('james-summary').emitted!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').emitted!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('processing-time-claim-blocked').invalid?.some(x=>x==='processing-time-claim-blocked'))e.push('processing-named');
  if(!g('event-over-cap-blocked').invalid?.some(x=>x.startsWith('event-over-cap')))e.push('cap-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','event-step-unknown-blocked','event-time-negative-blocked','event-value-invalid-blocked','arrival-regression-blocked','arrival-before-event-blocked','event-over-cap-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','processing-time-claim-blocked','emit-on-arrival-claim-blocked','late-rewrite-claim-blocked','no-watermark-claim-blocked','drop-late-claim-blocked','empty-zero-claim-blocked','unbounded-window-claim-blocked','exactly-once-claim-blocked','safety-claim-invalid-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-emit-blocked','true-build-blocked','true-persist-blocked','claim-emitted-blocked','claim-closed-blocked','ref-reuse-different-events-blocked','summary-with-events-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=28+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--emit','--build-stream','--persist','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真建流不真发射不真落窗不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationStreamWindow();const errs=validateRegistrationStreamWindow(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-stream-window-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-stream-window-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记流处理窗口(一页,未发送)\n\n13单登记流处理窗口:席只认liudi-s4与指挥官、James只汇总,只读query只窥探、写步12聚合,按事件时间滚动窗60秒分窗不按处理时间,水位线为最大事件时刻减5秒只进不退,窗尾过水位才发射,乱序在水位内照收,迟到过水位入侧输出具名不改已发窗不静默丢,空窗不发零,宣称处理时间分窗/到达即发/迟到改已发/无水位线/静默丢迟到/空窗发零/无界窗/流恰好一次整拒,载荷白名单7字段,单次事件上限91,夜里离线挂队。真登记0、真建流0、真发射0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。流处理窗口齐≠已建流≠已发射≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
