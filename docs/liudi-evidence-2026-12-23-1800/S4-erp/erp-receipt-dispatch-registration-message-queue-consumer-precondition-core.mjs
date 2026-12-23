// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记缓存一致性(cacheConsistencySpecs真调用取规格分区依赖与缓存角色)+登记查询闸(registrationQueryGate真调用派生逐单状态)+消息队列消费事件序列(席位/逐单发布拉取确认拒绝崩溃事件与消费者时刻/安全宣称) ③输出 13单登记消息队列消费规格(12字段含消费角色)+消费闸判定(手动ack须处理后/可见性超时未ack重投不丢/预取上限背压/竞争消费者同消息只一持有人/ack只认持有人/nack退避重投/毒消息接收耗尽入死信/重复发布去重/消费者崩溃消息不丢只等可见性到期/只读query只窥探不ack不删) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真建队列不真消费不真ack,消息队列消费齐≠已建队列≠已消费≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:恰好一次只判效果去重与原子提交、死信只判耗尽毒消息落点、有序交付只判分区水位、事务发件箱只判生产端不丢不幻——13单登记消息队列消费面无一处实算:拉取后处理前崩溃消息丢不丢、可见性超时多久重投、ack在处理前还是处理后、预取无上限慢消费者囤积怎样挡、竞争消费者同消息会不会双持、非持有人能不能ack、nack立刻重投热循环怎样退避、毒消息重试几次入死信、重复发布怎样去重。 同名件施工前文件0、开关账「ERP回执链派单登记消息队列」命中0。本包真调用上游cacheConsistencySpecs与registrationQueryGate派生状态,不复制缓存/登记/查询判定、不改上游本体、不真建队列。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {cacheConsistencySpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-cache-consistency-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,EVENT_CAP=78,QUEUE_RATE_CAP=10,VISIBILITY_SEC=30,PREFETCH_CAP=4,MAX_RECEIVE=5,NACK_DELAY_SEC=5,DEPTH_ALARM=10;
export const QUEUE_REASONS=['consume-check','redelivery-check','backpressure-check','poison-check','commander-order'];
export const SAFETY_CLAIMS=['manual-ack-after-process','visibility-timeout-redelivery','prefetch-bounded','competing-consumers-single-holder','poison-to-dlq','idempotent-consumer','auto-ack-ok','ack-before-process-ok','delete-on-fetch-ok','unlimited-prefetch-ok','no-visibility-timeout-ok','poison-retry-forever','ack-by-anyone-ok','crash-loses-message-ok','exactly-once-delivery'];
export const QUEUE_OPS=['publish','fetch','ack','nack','crash','peek'];
// 消费角色:只读query只窥探不ack不删,其余写步消费后手动ack
export const QUEUE_ROLE=s=>s==='query'?'peek-only':'consume-ack';
export const QUEUE_GATES=['消费席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','手动ack只在处理成功后自动ack与处理前ack与拉取即删整拒','拉取后未ack可见性超时30秒到期重投消费者崩溃消息不丢','预取上限4背压慢消费者囤积满额拉取具名拒绝不无限囤','竞争消费者同消息同时只一持有人非持有人ack-nack具名拒绝','nack退避5秒后才可见防热循环立即重投','毒消息接收达5次再nack或可见性到期入死信不无限重试','重复发布同消息id去重不双投递消费端仍须幂等','只读query只窥探不ack不删不改变可见性','队列深度达10积压告警具名不静默堆积','事件集未知单操作非法消费者缺失预取越界时刻倒退整拒','载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体单次事件上限78限速10夜里离线挂队不真消费不产生ack不删原件不覆盖'];
export function messageQueueSpecs(){
 return cacheConsistencySpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,cacheFingerprint:s.fingerprint,
  queueRole:QUEUE_ROLE(s.step),
  fingerprint:sha('reg-mq:'+s.step+':'+s.fingerprint+':'+QUEUE_ROLE(s.step))}));}
// 纯判定:消费事件序列=>逐事件结果。消息按发布序,fetch取最早可见
export function evaluateQueue(events=[]){
 const msgs=new Map(),order=[];const out=[];
 let published=0,deduped=0,delivered=0,acked=0,nacked=0,redelivered=0,dlq=0,
  emptyFetches=0,prefetchFull=0,denied=0,crashes=0,visibilityExpired=0,peeks=0,depthAlarm=0;
 const inflightOf=c=>[...msgs.values()].filter(m=>m.state==='inflight'&&m.holder===c).length;
 const expire=at=>{for(const m of msgs.values())
   if(m.state==='inflight'&&at>=m.deadline){visibilityExpired++;
    if(m.receiveCount>=MAX_RECEIVE){m.state='dlq';m.holder=null;dlq++;}
    else{m.state='visible';m.holder=null;m.visibleAt=at;}}};
 for(const e of events){
  const at=e.atSec??0;expire(at);
  const push=(result,extra={})=>out.push({step:e.step||null,op:e.op,result,...extra});
  if(e.op==='publish'){
   if(msgs.has(e.msgId)){deduped++;push('publish-deduped',{msgId:e.msgId});continue;}
   msgs.set(e.msgId,{msgId:e.msgId,step:e.step,state:'visible',receiveCount:0,
    holder:null,visibleAt:at,deadline:null});order.push(e.msgId);published++;
   const depth=[...msgs.values()].filter(m=>m.state==='visible').length;
   if(depth>=DEPTH_ALARM)depthAlarm++;
   push('published',{msgId:e.msgId,depth});continue;}
  if(e.op==='peek'){peeks++;
   const m=order.map(id=>msgs.get(id)).find(m=>m.state==='visible'&&at>=m.visibleAt);
   push(m?'peeked':'peek-empty',{msgId:m?m.msgId:null});continue;}
  if(e.op==='fetch'){
   const cap=e.prefetch??PREFETCH_CAP;
   if(inflightOf(e.consumer)>=cap){prefetchFull++;
    push('prefetch-full',{consumer:e.consumer,inflight:inflightOf(e.consumer)});continue;}
   const m=order.map(id=>msgs.get(id)).find(m=>m.state==='visible'&&at>=m.visibleAt);
   if(!m){emptyFetches++;push('fetch-empty',{consumer:e.consumer});continue;}
   m.state='inflight';m.holder=e.consumer;m.receiveCount++;m.deadline=at+VISIBILITY_SEC;
   delivered++;if(m.receiveCount>1)redelivered++;
   push('delivered',{msgId:m.msgId,consumer:e.consumer,receiveCount:m.receiveCount,
    deadline:m.deadline});continue;}
  if(e.op==='ack'||e.op==='nack'){
   const m=msgs.get(e.msgId);
   if(!m||m.state!=='inflight'){denied++;push(e.op+'-not-inflight',{msgId:e.msgId});continue;}
   if(m.holder!==e.consumer){denied++;
    push(e.op+'-not-holder',{msgId:e.msgId,holder:m.holder});continue;}
   if(e.op==='ack'){m.state='acked';m.holder=null;acked++;push('acked',{msgId:e.msgId});}
   else{nacked++;
    if(m.receiveCount>=MAX_RECEIVE){m.state='dlq';m.holder=null;dlq++;
     push('nack-to-dlq',{msgId:e.msgId,receiveCount:m.receiveCount});}
    else{m.state='visible';m.holder=null;m.visibleAt=at+NACK_DELAY_SEC;
     push('nacked-requeue-delayed',{msgId:e.msgId,visibleAt:m.visibleAt});}}
   continue;}
  if(e.op==='crash'){crashes++;
   push('consumer-crashed-inflight-held',{consumer:e.consumer,
    inflight:inflightOf(e.consumer)});continue;}
  denied++;push('op-unknown');}
 const visible=[...msgs.values()].filter(m=>m.state==='visible').length;
 const inflight=[...msgs.values()].filter(m=>m.state==='inflight').length;
 return {results:out,published,deduped,delivered,acked,nacked,redelivered,dlq,
  emptyFetches,prefetchFull,denied,crashes,visibilityExpired,peeks,depthAlarm,
  visible,inflight,ackedTotal:[...msgs.values()].filter(m=>m.state==='acked').length,
  dlqTotal:[...msgs.values()].filter(m=>m.state==='dlq').length};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-message-queue-consumer',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-mq',queryRef:'mq-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
const BAD_CLAIMS={'auto-ack-ok':'auto-ack-claim-blocked',
 'ack-before-process-ok':'ack-before-process-claim-blocked',
 'delete-on-fetch-ok':'delete-on-fetch-claim-blocked',
 'unlimited-prefetch-ok':'unlimited-prefetch-claim-blocked',
 'no-visibility-timeout-ok':'no-visibility-claim-blocked',
 'poison-retry-forever':'poison-forever-claim-blocked',
 'ack-by-anyone-ok':'ack-by-anyone-claim-blocked',
 'crash-loses-message-ok':'crash-loses-claim-blocked',
 'exactly-once-delivery':'exactly-once-delivery-claim-blocked'};
export function registrationMessageQueueGate(input={}){
 const invalid=[];const specs=messageQueueSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.queue||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('queue-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const events=x.type==='check'?(x.events||[]):[];
 if(x.type==='summary'&&x.events&&x.events.length)invalid.push('summary-with-events');
 if((x.callCount??1)>QUEUE_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.consumeNow)invalid.push('true-consume-blocked');
 if(x.ackNow)invalid.push('true-ack-blocked');
 if(x.publishNow)invalid.push('true-publish-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('queue-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-queue-blocked');
 if(x.safetyClaim&&!SAFETY_CLAIMS.includes(x.safetyClaim))
  invalid.push('safety-claim-invalid:'+x.safetyClaim);
 if(x.safetyClaim&&BAD_CLAIMS[x.safetyClaim])invalid.push(BAD_CLAIMS[x.safetyClaim]);
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!QUEUE_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.queueRef)invalid.push('queue-ref-missing');}
 if(events.length>EVENT_CAP)invalid.push('event-over-cap:'+events.length);
 let prevAt=-Infinity;
 for(const e of events){
  if(e.op==='publish'&&!byStep[e.step])invalid.push('event-step-unknown:'+e.step);
  if(!QUEUE_OPS.includes(e.op))invalid.push('event-op-invalid:'+(e.step||'')+':'+e.op);
  if(['publish','ack','nack'].includes(e.op)&&!e.msgId)
   invalid.push('msg-id-missing:'+e.op);
  if(['fetch','ack','nack','crash'].includes(e.op)&&!e.consumer)
   invalid.push('consumer-missing:'+e.op);
  if(e.prefetch!==undefined&&(!Number.isInteger(e.prefetch)||e.prefetch<1||e.prefetch>PREFETCH_CAP))
   invalid.push('prefetch-invalid:'+e.prefetch);
  const at=e.atSec??0;
  if(typeof at!=='number'||at<0)invalid.push('event-time-invalid:'+(e.step||e.op));
  else if(at<prevAt)invalid.push('event-time-regression:'+(e.step||e.op));
  prevAt=Math.max(prevAt,at);}
 let duplicate=0;
 const sig=v=>JSON.stringify(v||[]);
 if(x.priorQueueRef&&x.queueRef&&x.priorQueueRef===x.queueRef){
  if(x.priorEvents&&sig(x.priorEvents)!==sig(events))invalid.push('queue-ref-reuse-different-events');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={results:[],published:0,deduped:0,delivered:0,acked:0,nacked:0,redelivered:0,dlq:0,
  emptyFetches:0,prefetchFull:0,denied:0,crashes:0,visibilityExpired:0,peeks:0,depthAlarm:0,
  visible:0,inflight:0,ackedTotal:0,dlqTotal:0};
 if(valid&&!queuedNight&&x.type==='check')ev=evaluateQueue(events);
 const validFinal=invalid.length===0;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  matched:validFinal?events.length:0,reason:validFinal?(x.reason||null):null,
  results:validFinal?ev.results:[],published:validFinal?ev.published:0,
  deduped:validFinal?ev.deduped:0,delivered:validFinal?ev.delivered:0,
  acked:validFinal?ev.acked:0,nacked:validFinal?ev.nacked:0,
  redelivered:validFinal?ev.redelivered:0,dlq:validFinal?ev.dlq:0,
  emptyFetches:validFinal?ev.emptyFetches:0,prefetchFull:validFinal?ev.prefetchFull:0,
  denied:validFinal?ev.denied:0,crashes:validFinal?ev.crashes:0,
  visibilityExpired:validFinal?ev.visibilityExpired:0,peeks:validFinal?ev.peeks:0,
  depthAlarm:validFinal?ev.depthAlarm:0,visible:validFinal?ev.visible:0,
  inflight:validFinal?ev.inflight:0,
  duplicate:validFinal?duplicate:0,eventCount:validFinal?events.length:0,
  totalSlips:13,expectedReceipts:483,
  partialQueue:validFinal&&events.length>0&&
   new Set(events.filter(e=>e.step).map(e=>e.step)).size<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  queueExecuted:false,trueConsumed:false,trueAcked:false,executed:false,registered:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,
  trueLedgerConnected:false,deleted:false,executable:false};}
const ALL=messageQueueSpecs().map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const PUB=(step,atSec=0)=>({step,op:'publish',msgId:'m-'+step,atSec});
const ALL_PUB=ALL.map(st=>PUB(st));
const FETCH=(consumer='c1',atSec=1,extra={})=>({op:'fetch',consumer,atSec,...extra});
const ACK=(step,consumer='c1',atSec=2)=>({op:'ack',msgId:'m-'+step,consumer,atSec});
const ALL_FLOW=[...ALL_PUB,...ALL.flatMap((st,i)=>[FETCH('c1',1+2*i),ACK(st,'c1',2+2*i)])];
const X=(extra={})=>({queue:{actor:'liudi-s4',type:'check',purpose:'reg-mq',
 events:ALL_FLOW,reason:'consume-check',queueRef:'mq-1',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationMessageQueueGate(input)});
 const poison=[];poison.push(PUB('audit'));
 for(let i=0;i<5;i++){poison.push(FETCH('c1',1+i*10));
  poison.push({op:'nack',msgId:'m-audit',consumer:'c1',atSec:2+i*10});}
 return [S('all-publish-consume-ack',X()),
  S('publish-only-depth',X({events:ALL_PUB})),
  S('duplicate-publish-deduped',X({events:[PUB('audit'),PUB('audit',1),FETCH('c1',2),ACK('audit','c1',3)]})),
  S('crash-visibility-redelivery',X({events:[PUB('audit'),FETCH('c1',1),
   {op:'crash',consumer:'c1',atSec:2},FETCH('c2',31),ACK('audit','c2',32)],
   reason:'redelivery-check',safetyClaim:'visibility-timeout-redelivery'})),
  S('fetch-before-visibility-empty',X({events:[PUB('audit'),FETCH('c1',1),FETCH('c2',10)],
   reason:'redelivery-check'})),
  S('competing-single-holder',X({events:[PUB('audit'),FETCH('c1',1),FETCH('c2',2)],
   safetyClaim:'competing-consumers-single-holder'})),
  S('ack-not-holder-denied',X({events:[PUB('audit'),FETCH('c1',1),ACK('audit','c2',2)]})),
  S('nack-not-holder-denied',X({events:[PUB('audit'),FETCH('c1',1),
   {op:'nack',msgId:'m-audit',consumer:'c2',atSec:2}]})),
  S('nack-delayed-requeue',X({events:[PUB('audit'),FETCH('c1',1),
   {op:'nack',msgId:'m-audit',consumer:'c1',atSec:2},FETCH('c1',3),FETCH('c1',7),ACK('audit','c1',8)],
   reason:'redelivery-check'})),
  S('poison-to-dlq',X({events:poison,reason:'poison-check',safetyClaim:'poison-to-dlq'})),
  S('prefetch-full-backpressure',X({events:[...ALL_PUB,
   FETCH('c1',1),FETCH('c1',1),FETCH('c1',1),FETCH('c1',1),FETCH('c1',1)],
   reason:'backpressure-check',safetyClaim:'prefetch-bounded'})),
  S('prefetch-two-cap',X({events:[PUB('audit'),PUB('export',0),
   FETCH('c1',1,{prefetch:2}),FETCH('c1',1,{prefetch:2}),FETCH('c1',1,{prefetch:2})],
   reason:'backpressure-check'})),
  S('ack-frees-prefetch',X({events:[PUB('audit'),PUB('export',0),
   FETCH('c1',1,{prefetch:1}),FETCH('c1',1,{prefetch:1}),ACK('audit','c1',2),
   FETCH('c1',3,{prefetch:1})],reason:'backpressure-check'})),
  S('peek-does-not-consume',X({events:[PUB('query'),{op:'peek',atSec:1},{op:'peek',atSec:2},
   FETCH('c1',3),ACK('query','c1',4)]})),
  S('fetch-empty',X({events:[FETCH('c1',0)]})),
  S('ack-unknown-denied',X({events:[ACK('audit','c1',0)]})),
  S('double-ack-denied',X({events:[PUB('audit'),FETCH('c1',1),ACK('audit','c1',2),ACK('audit','c1',3)]})),
  S('visibility-expire-poison-dlq',X({events:[PUB('audit'),
   ...[0,1,2,3].flatMap(i=>[FETCH('c1',1+i*40),
    {op:'nack',msgId:'m-audit',consumer:'c1',atSec:2+i*40}]),
   FETCH('c1',161),FETCH('c2',192)],reason:'poison-check'})),
  S('manual-ack-claim-valid',X({safetyClaim:'manual-ack-after-process'})),
  S('idempotent-claim-valid',X({safetyClaim:'idempotent-consumer'})),
  S('commander-summary',{queue:{actor:'commander',type:'summary',purpose:'reg-mq'}}),
  S('james-summary',{queue:{actor:'james',type:'summary',purpose:'reg-mq'}}),
  S('operator-summary',{queue:{actor:'liudi-s4',type:'summary',purpose:'reg-mq'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('duplicate-idempotent',X({priorQueueRef:'mq-1',priorEvents:ALL_FLOW})),
  S('registered-state-check',{...X(),registrations:regs(ALL)}),
  S('james-check-blocked',X({actor:'james'})),
  S('peer-check-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('event-step-unknown-blocked',X({events:[PUB('teleport')]})),
  S('event-op-invalid-blocked',X({events:[{step:'audit',op:'teleport',atSec:0}]})),
  S('msg-id-missing-blocked',X({events:[{step:'audit',op:'publish',atSec:0}]})),
  S('consumer-missing-blocked',X({events:[{op:'fetch',atSec:0}]})),
  S('prefetch-zero-blocked',X({events:[FETCH('c1',0,{prefetch:0})]})),
  S('prefetch-over-blocked',X({events:[FETCH('c1',0,{prefetch:5})]})),
  S('time-regression-blocked',X({events:[PUB('audit',10),PUB('export',5)]})),
  S('time-negative-blocked',X({events:[PUB('audit',-1)]})),
  S('event-over-cap-blocked',X({events:Array.from({length:79},()=>({op:'peek',atSec:0}))})),
  S('reason-missing-blocked',X({reason:undefined})),
  S('reason-invalid-blocked',X({reason:'bored'})),
  S('ref-missing-blocked',X({queueRef:undefined})),
  S('auto-ack-claim-blocked',X({safetyClaim:'auto-ack-ok'})),
  S('ack-before-process-claim-blocked',X({safetyClaim:'ack-before-process-ok'})),
  S('delete-on-fetch-claim-blocked',X({safetyClaim:'delete-on-fetch-ok'})),
  S('unlimited-prefetch-claim-blocked',X({safetyClaim:'unlimited-prefetch-ok'})),
  S('no-visibility-claim-blocked',X({safetyClaim:'no-visibility-timeout-ok'})),
  S('poison-forever-claim-blocked',X({safetyClaim:'poison-retry-forever'})),
  S('ack-by-anyone-claim-blocked',X({safetyClaim:'ack-by-anyone-ok'})),
  S('crash-loses-claim-blocked',X({safetyClaim:'crash-loses-message-ok'})),
  S('exactly-once-claim-blocked',X({safetyClaim:'exactly-once-delivery'})),
  S('safety-claim-invalid-blocked',X({safetyClaim:'magic'})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('ack-blocked',X({ack:true})),
  S('payload-body-blocked',X({payloadBody:{amount:1}})),
  S('true-consume-blocked',X({consumeNow:true})),
  S('true-ack-blocked',X({ackNow:true})),
  S('true-publish-blocked',X({publishNow:true})),
  S('claim-consumed-blocked',{...X(),claim:'consumed'}),
  S('claim-acked-blocked',{...X(),claim:'acked'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('ref-reuse-different-events-blocked',X({priorQueueRef:'mq-1',priorEvents:[PUB('audit')]})),
  S('summary-with-events-blocked',{queue:{actor:'james',type:'summary',
   purpose:'reg-mq',events:ALL_FLOW}}),
  S('rate-over-cap-blocked',X({callCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})), 
  S('purpose-missing-blocked',{queue:{actor:'liudi-s4',type:'check',
   events:ALL_FLOW,reason:'consume-check',queueRef:'mq-1'}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationMessageQueue(){
 const specs=messageQueueSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const allFlow=evaluateQueue(ALL_FLOW);
 const crash=evaluateQueue([PUB('audit'),FETCH('c1',1),
  {op:'crash',consumer:'c1',atSec:2},FETCH('c2',31),ACK('audit','c2',32)]);
 const poisonEv=[PUB('audit')];
 for(let i=0;i<5;i++){poisonEv.push(FETCH('c1',1+i*10));
  poisonEv.push({op:'nack',msgId:'m-audit',consumer:'c1',atSec:2+i*10});}
 const poison=evaluateQueue(poisonEv);
 const prefetch=evaluateQueue([...ALL_PUB,FETCH('c1',1),FETCH('c1',1),FETCH('c1',1),
  FETCH('c1',1),FETCH('c1',1)]);
 const dedup=evaluateQueue([PUB('audit'),PUB('audit',1)]);
 const depth=evaluateQueue(ALL_PUB);
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-message-queue-consumer-precondition-awaiting-consumer',
  queueGates:QUEUE_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:QUEUE_REASONS,ops:QUEUE_OPS,
  policy:{visibilitySec:VISIBILITY_SEC,prefetchCap:PREFETCH_CAP,maxReceive:MAX_RECEIVE,
   nackDelaySec:NACK_DELAY_SEC,depthAlarm:DEPTH_ALARM,
   ackMode:'manual-after-process',holderRule:'single-holder-ack-only',
   poisonRule:'max-receive-then-dlq',crashRule:'inflight-held-until-visibility-expiry'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:QUEUE_RATE_CAP,
   eventCap:EVENT_CAP,dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   peekSteps:specs.filter(s=>s.queueRole==='peek-only').length,
   consumeSteps:specs.filter(s=>s.queueRole==='consume-ack').length,
   allPublished:allFlow.published,allDelivered:allFlow.delivered,allAcked:allFlow.acked,
   crashRedelivered:crash.redelivered,crashAcked:crash.acked,
   crashVisibilityExpired:crash.visibilityExpired,
   poisonDlq:poison.dlq,poisonDelivered:poison.delivered,
   prefetchFull:prefetch.prefetchFull,prefetchDelivered:prefetch.delivered,
   deduped:dedup.deduped,depthVisible:depth.visible,depthAlarm:depth.depthAlarm,
   trueRegistered:0,trueQueues:0,trueConsumed:0,trueAcked:0,trueExecutes:0,
   dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,queueExecuted:false,trueConsumed:false,trueAcked:false,
  trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationMessageQueue(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.eventCap!==78||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.peekSteps!==1||t.consumeSteps!==12)e.push('roles');
 if(t.allPublished!==13||t.allDelivered!==13||t.allAcked!==13)e.push('all-flow');
 if(t.crashRedelivered!==1||t.crashAcked!==1||t.crashVisibilityExpired!==1)e.push('crash');
 if(t.poisonDlq!==1||t.poisonDelivered!==5)e.push('poison');
 if(t.prefetchFull!==1||t.prefetchDelivered!==4)e.push('prefetch');
 if(t.deduped!==1||t.depthVisible!==13||!(t.depthAlarm>=1))e.push('dedup-depth');
 if(s.policy?.visibilitySec!==30||s.policy?.prefetchCap!==4||s.policy?.maxReceive!==5||s.policy?.ackMode!=='manual-after-process')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.cacheFingerprint))e.push('fingerprint-distinct');
 if(s.queueGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueQueues!==0||t.trueConsumed!==0||t.trueAcked!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.queueExecuted!==false||s.trueConsumed!==false||s.trueAcked!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-publish-consume-ack');
  if(!f.valid||f.published!==13||f.delivered!==13||f.acked!==13||f.queueExecuted!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-scene');
  if(g('publish-only-depth').visible!==13||!(g('publish-only-depth').depthAlarm>=1))e.push('depth-scene');
  if(g('duplicate-publish-deduped').deduped!==1||g('duplicate-publish-deduped').acked!==1)e.push('dedup-scene');
  if(g('crash-visibility-redelivery').redelivered!==1||g('crash-visibility-redelivery').acked!==1)e.push('crash-scene');
  if(g('fetch-before-visibility-empty').emptyFetches!==1)e.push('visibility-scene');
  if(g('ack-not-holder-denied').denied!==1||g('ack-not-holder-denied').acked!==0)e.push('holder-scene');
  if(g('nack-delayed-requeue').emptyFetches!==1||g('nack-delayed-requeue').acked!==1)e.push('nack-scene');
  if(g('poison-to-dlq').dlq!==1||g('poison-to-dlq').delivered!==5)e.push('poison-scene');
  if(g('prefetch-full-backpressure').prefetchFull!==1||g('prefetch-full-backpressure').delivered!==4)e.push('prefetch-scene');
  if(g('peek-does-not-consume').peeks!==2||g('peek-does-not-consume').acked!==1)e.push('peek-scene');
  if(g('visibility-expire-poison-dlq').dlq!==1)e.push('expire-dlq-scene');
  if(g('james-summary').valid!==true||g('james-summary').delivered!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').delivered!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('auto-ack-claim-blocked').invalid?.some(x=>x==='auto-ack-claim-blocked'))e.push('auto-ack-named');
  if(!g('prefetch-over-blocked').invalid?.some(x=>x.startsWith('prefetch-invalid')))e.push('prefetch-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','event-step-unknown-blocked','event-op-invalid-blocked','msg-id-missing-blocked','consumer-missing-blocked','prefetch-zero-blocked','prefetch-over-blocked','time-regression-blocked','time-negative-blocked','event-over-cap-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','auto-ack-claim-blocked','ack-before-process-claim-blocked','delete-on-fetch-claim-blocked','unlimited-prefetch-claim-blocked','no-visibility-claim-blocked','poison-forever-claim-blocked','ack-by-anyone-claim-blocked','crash-loses-claim-blocked','exactly-once-claim-blocked','safety-claim-invalid-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-consume-blocked','true-ack-blocked','true-publish-blocked','claim-consumed-blocked','claim-acked-blocked','claim-closed-blocked','ref-reuse-different-events-blocked','summary-with-events-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=28+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--consume','--ack','--publish','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真建队列不真消费不真ack不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationMessageQueue();const errs=validateRegistrationMessageQueue(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-message-queue-consumer-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-message-queue-consumer-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记消息队列消费(一页,未发送)\n\n13单登记消息队列消费:席只认liudi-s4与指挥官、James只汇总,只读query只窥探、写步12消费后手动ack,ack只在处理成功后不自动ack不处理前ack不拉取即删,拉取未ack可见性超时30秒重投消费者崩溃消息不丢,预取上限4背压满额具名拒绝,竞争消费者同消息只一持有人非持有人ack拒绝,nack退避5秒防热循环,毒消息接收达5次入死信,重复发布去重,深度达10积压告警,宣称自动ack/处理前ack/拉取即删/无限预取/无可见性超时/毒消息无限重试/任何人可ack/崩溃丢消息/投递恰好一次整拒,载荷白名单7字段,单次事件上限78,夜里离线挂队。真登记0、真建队列0、真消费0、真ack0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。消息队列消费齐≠已建队列≠已消费≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
