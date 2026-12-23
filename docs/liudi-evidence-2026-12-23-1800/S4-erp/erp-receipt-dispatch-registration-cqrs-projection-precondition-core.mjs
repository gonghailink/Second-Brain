// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记事件溯源(eventSourcingSpecs真调用取规格分区与依赖)+登记查询闸(registrationQueryGate真调用派生逐单状态)+CQRS投影请求(席位/事件条目单号聚合序号事件类型/投影名与检查点/一致性级别与读己之写令牌版本/重建模式与新旧投影检查点/查询目标) ③输出 13单登记CQRS投影规格(12字段含分区名与读模型)+CQRS投影闸判定(命令侧与查询侧分离查询不改状态不直读写库/投影按序应用重复去重缺口停序不跳过/最终一致滞后具名披露不冒充新鲜/读己之写令牌未达水位陈旧具名/强一致须追平流版本/多投影检查点独立最慢者定新鲜度/蓝绿重建新投影追平才可切换/毒事件停序或入死信须声明) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真建投影不真重建不真执行,CQRS投影齐≠已建投影≠已切换≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:事件溯源只判事件流为真相源与重放折叠重建、事务发件箱只判事件不丢不幻发出、有序交付只判分区序号水位、恰好一次只判消费端去重效果——13单登记CQRS读模型投影面无一处实算:命令与查询怎样分离、查询能不能顺手改状态或直读写库冒充投影、投影重复收到同一事件会不会重复计数、序号缺口投影跳过还是停序、最终一致下读到旧数据怎样具名披露、刚写完立刻读读不到怎样用令牌判陈旧、多个投影检查点不齐以谁定新鲜度、投影重建期间旧投影继续服务新投影没追平能不能切换、毒事件堵投影停还是跳。同名件施工前文件0、开关账「ERP回执链派单登记CQRS」命中0。本包真调用上游eventSourcingSpecs与registrationQueryGate派生状态,不复制事件溯源/登记/查询判定、不改上游本体、不真建投影不真重建。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {eventSourcingSpecs,RESULT_FIELDS,EVENT_TYPES} from './erp-receipt-dispatch-registration-event-sourcing-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,EVENT_CAP=39,CQRS_RATE_CAP=10;
export const PROJECTION_LAG_ALERT=5,REBUILD_CUTOVER_MIN_LAG=0;
export const CQRS_REASONS=['projection-lag-check','read-your-writes-check','rebuild-cutover-check','consistency-check','commander-order'];
export const PROJECTIONS=['registration-by-state','registration-by-step','registration-by-partition'];
export const CONSISTENCY_LEVELS=['eventual','read-your-writes','strong'];
export const REBUILD_MODES=['none','blue-green','in-place'];
export const POISON_POLICIES=['halt','dead-letter'];
export const CQRS_GATES=['CQRS席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','命令侧与查询侧分离查询只读投影不改状态不直读写库冒充投影整拒','投影按流序号按序应用重复事件按检查点去重不重复计数','序号缺口投影停序等待不跳过缺口后续不先行应用','最终一致滞后具名披露响应带检查点与滞后宣称新鲜而滞后整拒','读己之写须带版本令牌投影水位未达令牌陈旧具名不冒充已读到','强一致须投影追平流版本未追平等待具名不静默降级','多投影检查点独立推进新鲜度以最慢投影为准不取最快冒充','蓝绿重建旧投影继续服务新投影追平流版本才可切换未追平切换整拒','原地重建服务中断须声明不冒充无中断重建','毒事件停序或入死信须声明不静默跳过不静默丢弃','投影载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体单次事件上限39条限速10次夜里离线挂队不建投影不重建不产生ack不删原件不覆盖'];
export function cqrsProjectionSpecs(){
 return eventSourcingSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,eventSourcingFingerprint:s.fingerprint,
  readModel:'registration-by-state',
  fingerprint:sha('reg-cqrs-projection:'+s.step+':'+s.fingerprint)}));}
// 纯判定:单投影应用事件流。检查点后按序应用,重复(序号<=检查点或已应用)去重,缺口停序,毒事件按策略停/入死信
const TO={'registration-proposed':'proposed','registration-registered':'registered',
 'registration-completed':'completed'};
export function evaluateProjection({events=[],checkpoint=0,poisonPolicy='halt',projectUpTo=null}={}){
 const sorted=[...events].sort((a,b)=>a.seqNo-b.seqNo);
 const streamVersion=sorted.length?Math.max(...sorted.map(e=>e.seqNo)):0;
 let cp=checkpoint,applied=0,deduped=0,corrections=0,state='unregistered';
 const gaps=[],poison=[],deadLettered=[];let haltedAt=null;
 const seen=new Set();
 for(const e of sorted){
  if(projectUpTo!==null&&e.seqNo>projectUpTo)continue;
  if(e.seqNo<=cp||seen.has(e.seqNo)){deduped++;continue;}
  if(e.seqNo>cp+1){for(let i=cp+1;i<e.seqNo;i++)gaps.push(i);haltedAt=e.seqNo;break;}
  if(!EVENT_TYPES.includes(e.eventType)){
   poison.push(e.seqNo);
   if(poisonPolicy==='dead-letter'){deadLettered.push(e.seqNo);cp=e.seqNo;seen.add(e.seqNo);continue;}
   haltedAt=e.seqNo;break;}
  if(e.eventType==='registration-corrected')corrections++;else state=TO[e.eventType];
  applied++;cp=e.seqNo;seen.add(e.seqNo);}
 const lag=Math.max(0,streamVersion-cp);
 return {state,corrections,applied,deduped,gaps,poison,deadLettered,haltedAt,
  checkpointBefore:checkpoint,checkpointAfter:cp,streamVersion,lag,
  caughtUp:cp>=streamVersion,fresh:lag===0};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-cqrs-projection',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-cqrs',queryRef:'cqrs-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
export function registrationCqrsProjectionGate(input={}){
 const invalid=[];const specs=cqrsProjectionSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.cqrs||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('cqrs-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const events=x.type==='check'?(x.events||[]):[];
 if(x.type==='summary'&&x.events&&x.events.length)invalid.push('summary-with-events');
 if((x.callCount??1)>CQRS_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.buildNow)invalid.push('true-build-blocked');
 if(x.rebuildNow)invalid.push('true-rebuild-blocked');
 if(x.cutoverNow)invalid.push('true-cutover-blocked');
 if(x.execute)invalid.push('true-execute-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('cqrs-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-projection-blocked');
 // 读写分离:查询不改状态、不直读写库
 if(x.queryMutates)invalid.push('query-mutates-state-blocked');
 if(x.queryReadsWriteStore)invalid.push('query-reads-write-store-blocked');
 const projection=x.projection||'registration-by-state';
 if(!PROJECTIONS.includes(projection))invalid.push('projection-unknown:'+projection);
 const consistency=x.consistency||'eventual';
 if(!CONSISTENCY_LEVELS.includes(consistency))invalid.push('consistency-invalid:'+consistency);
 const rebuildMode=x.rebuildMode||'none';
 if(!REBUILD_MODES.includes(rebuildMode))invalid.push('rebuild-mode-invalid:'+rebuildMode);
 const poisonPolicy=x.poisonPolicy||'halt';
 if(!POISON_POLICIES.includes(poisonPolicy))invalid.push('poison-policy-invalid:'+poisonPolicy);
 if(x.poisonSkipSilent)invalid.push('poison-silent-skip-blocked');
 const checkpoint=x.checkpoint??0;
 if(!Number.isInteger(checkpoint)||checkpoint<0)invalid.push('checkpoint-invalid:'+x.checkpoint);
 const token=x.minVersionToken??null;
 if(token!==null&&(!Number.isInteger(token)||token<0))invalid.push('min-version-token-invalid:'+x.minVersionToken);
 if(consistency==='read-your-writes'&&token===null&&x.type==='check')
  invalid.push('read-your-writes-token-missing');
 const projectUpTo=x.projectUpTo??null;
 if(projectUpTo!==null&&(!Number.isInteger(projectUpTo)||projectUpTo<0))invalid.push('project-up-to-invalid:'+x.projectUpTo);
 const newCheckpoint=x.newProjectionCheckpoint??null;
 if(newCheckpoint!==null&&(!Number.isInteger(newCheckpoint)||newCheckpoint<0))
  invalid.push('new-checkpoint-invalid:'+x.newProjectionCheckpoint);
 const otherCheckpoints=x.otherProjectionCheckpoints||null;
 if(otherCheckpoints!==null){
  if(typeof otherCheckpoints!=='object'||Array.isArray(otherCheckpoints))
   invalid.push('other-checkpoints-invalid');
  else for(const [k,v] of Object.entries(otherCheckpoints)){
   if(!PROJECTIONS.includes(k))invalid.push('other-projection-unknown:'+k);
   if(!Number.isInteger(v)||v<0)invalid.push('other-checkpoint-invalid:'+k+':'+v);}}
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!CQRS_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.cqrsRef)invalid.push('cqrs-ref-missing');
  if(!events.length)invalid.push('events-empty');}
 if(events.length>EVENT_CAP)invalid.push('event-over-cap:'+events.length);
 let matched=0;const idOwner=new Map();
 for(const e of events){
  if(!e||typeof e!=='object'){invalid.push('event-not-object');continue;}
  for(const k of CRED)if(k in e)invalid.push('credential-key:'+k);
  if(!byStep[e.step]){invalid.push('event-step-unknown:'+e.step);continue;}
  matched++;
  if(!e.aggregateId)invalid.push('aggregate-missing:'+e.step);
  if(!Number.isInteger(e.seqNo)||e.seqNo<1)invalid.push('seq-no-invalid:'+e.step+':'+e.seqNo);
  if(!e.eventId||typeof e.eventId!=='string')invalid.push('event-id-missing:'+e.step);
  else{const owner=e.step+':'+e.aggregateId+':'+e.seqNo;
   if(idOwner.has(e.eventId)&&idOwner.get(e.eventId)!==owner)
    invalid.push('event-id-reuse-different-owner:'+e.eventId);
   idOwner.set(e.eventId,owner);}}
 let duplicate=0;
 const sig=es=>JSON.stringify((es||[]).map(e=>e.step+':'+e.eventId).sort());
 if(x.priorCqrsRef&&x.cqrsRef&&x.priorCqrsRef===x.cqrsRef){
  if(x.priorEvents&&sig(x.priorEvents)!==sig(events))
   invalid.push('cqrs-ref-reuse-different-events');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={state:null,corrections:0,applied:0,deduped:0,gaps:[],poison:[],deadLettered:[],
  haltedAt:null,checkpointBefore:checkpoint,checkpointAfter:checkpoint,streamVersion:0,
  lag:0,caughtUp:false,fresh:false};
 if(valid&&!queuedNight&&x.type==='check')
  ev=evaluateProjection({events,checkpoint,poisonPolicy,projectUpTo});
 // 新鲜度宣称与滞后对版:滞后>0宣称fresh整拒
 if(valid&&x.type==='check'&&x.freshnessClaim==='fresh'&&ev.lag>0)
  invalid.push('fresh-claim-while-lagging:lag-'+ev.lag);
 if(x.freshnessClaim&&!['fresh','eventual-disclosed'].includes(x.freshnessClaim))
  invalid.push('freshness-claim-invalid:'+x.freshnessClaim);
 // 强一致宣称未追平整拒;强一致模式未追平等待具名(不整拒)
 if(valid&&x.type==='check'&&x.consistencyClaim==='strong'&&!ev.caughtUp)
  invalid.push('strong-claim-while-lagging:lag-'+ev.lag);
 if(x.consistencyClaim&&!['strong','eventual'].includes(x.consistencyClaim))
  invalid.push('consistency-claim-invalid:'+x.consistencyClaim);
 // 蓝绿切换宣称:新投影未追平流版本整拒
 if(valid&&x.type==='check'&&x.cutoverClaim==='ready'
  &&(newCheckpoint===null||newCheckpoint<ev.streamVersion))
  invalid.push('cutover-claim-before-caught-up:new-'+newCheckpoint+'-stream-'+ev.streamVersion);
 if(x.cutoverClaim&&!['ready','building'].includes(x.cutoverClaim))
  invalid.push('cutover-claim-invalid:'+x.cutoverClaim);
 // 原地重建宣称无中断整拒
 if(rebuildMode==='in-place'&&x.rebuildClaim==='zero-downtime')
  invalid.push('in-place-zero-downtime-claim-blocked');
 if(x.rebuildClaim&&!['zero-downtime','downtime-declared'].includes(x.rebuildClaim))
  invalid.push('rebuild-claim-invalid:'+x.rebuildClaim);
 const validFinal=invalid.length===0;
 const stale=validFinal&&token!==null&&ev.checkpointAfter<token;
 const waitRequired=validFinal&&consistency==='strong'&&!ev.caughtUp;
 const lagAlert=validFinal&&ev.lag>=PROJECTION_LAG_ALERT;
 // 多投影新鲜度以最慢为准
 let slowestCheckpoint=validFinal?ev.checkpointAfter:null;
 if(validFinal&&otherCheckpoints)
  slowestCheckpoint=Math.min(ev.checkpointAfter,...Object.values(otherCheckpoints));
 const cutoverAllowed=validFinal&&rebuildMode==='blue-green'
  &&newCheckpoint!==null&&newCheckpoint>=ev.streamVersion;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  matched:validFinal?matched:0,reason:validFinal?(x.reason||null):null,
  projection:validFinal?projection:null,consistency:validFinal?consistency:null,
  state:validFinal?ev.state:null,corrections:ev.corrections,applied:ev.applied,
  deduped:ev.deduped,gaps:ev.gaps,poison:ev.poison,deadLettered:ev.deadLettered,
  haltedAt:ev.haltedAt,checkpointBefore:ev.checkpointBefore,checkpointAfter:ev.checkpointAfter,
  streamVersion:ev.streamVersion,lag:ev.lag,caughtUp:validFinal?ev.caughtUp:false,
  fresh:validFinal?ev.fresh:false,stale:!!stale,waitRequired:!!waitRequired,
  lagAlert:!!lagAlert,slowestCheckpoint,cutoverAllowed:!!cutoverAllowed,
  duplicate:validFinal?duplicate:0,
  stepCount:ev.applied,totalSlips:13,expectedReceipts:483,
  partialProjection:ev.applied>0&&ev.applied<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  projectionBuilt:false,rebuilt:false,cutOver:false,executed:false,registered:false,dispatched:0,counted:0,
  closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,trueLedgerConnected:false,
  deleted:false,executable:false};}
const ALL=cqrsProjectionSpecs().map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const E=(step,seqNo,eventType,extra={})=>({step,aggregateId:'agg-main',seqNo,eventType,
 eventId:'evt-'+step+'-'+seqNo,...extra});
const LIFE=[E('dispatch',1,'registration-proposed'),E('delivery',2,'registration-registered'),
 E('arrival',3,'registration-completed')];
const LONG=[...LIFE,E('confirmation',4,'registration-corrected'),E('return',5,'registration-corrected'),
 E('archive',6,'registration-corrected'),E('query',7,'registration-corrected'),
 E('export',8,'registration-corrected')];
const X=(extra={})=>({cqrs:{actor:'liudi-s4',type:'check',purpose:'reg-cqrs',
 events:LIFE,reason:'projection-lag-check',cqrsRef:'cqrs-1',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationCqrsProjectionGate(input)});
 return [S('lifecycle-projection-completed',X()),
  S('proposed-only',X({events:[E('dispatch',1,'registration-proposed')]})),
  S('checkpoint-resume',X({checkpoint:2,events:[LIFE[2]]})),
  S('duplicate-deduped',X({checkpoint:3,events:LIFE})),
  S('duplicate-in-stream-deduped',X({events:[...LIFE,LIFE[2]]})),
  S('gap-halts-projection',X({events:[E('dispatch',1,'registration-proposed'),
   E('arrival',3,'registration-completed'),E('confirmation',4,'registration-corrected')]})),
  S('lag-disclosed-eventual',X({events:LONG,checkpoint:0,projectUpTo:3,freshnessClaim:'eventual-disclosed'})),
  S('lag-alert',X({events:LONG,checkpoint:0,projectUpTo:0,projection:'registration-by-step'})),
  S('caught-up-fresh-claim-ok',X({freshnessClaim:'fresh'})),
  S('read-your-writes-met',X({consistency:'read-your-writes',minVersionToken:3,
   reason:'read-your-writes-check'})),
  S('read-your-writes-stale-named',X({consistency:'read-your-writes',minVersionToken:5,
   reason:'read-your-writes-check'})),
  S('strong-caught-up',X({consistency:'strong',reason:'consistency-check'})),
  S('strong-wait-required',X({consistency:'strong',events:LONG,checkpoint:0,projectUpTo:3,
   reason:'consistency-check'})),
  S('multi-projection-slowest',X({otherProjectionCheckpoints:
   {'registration-by-step':3,'registration-by-partition':1}})),
  S('blue-green-cutover-allowed',X({rebuildMode:'blue-green',newProjectionCheckpoint:3,
   cutoverClaim:'ready',reason:'rebuild-cutover-check'})),
  S('blue-green-building',X({rebuildMode:'blue-green',newProjectionCheckpoint:1,
   cutoverClaim:'building',reason:'rebuild-cutover-check'})),
  S('in-place-downtime-declared',X({rebuildMode:'in-place',rebuildClaim:'downtime-declared',
   reason:'rebuild-cutover-check'})),
  S('poison-halts',X({events:[E('dispatch',1,'registration-proposed'),
   E('delivery',2,'registration-exploded'),E('arrival',3,'registration-completed')]})),
  S('poison-dead-lettered',X({poisonPolicy:'dead-letter',
   events:[E('dispatch',1,'registration-proposed'),
   E('delivery',2,'registration-exploded'),E('arrival',3,'registration-completed')]})),
  S('commander-summary',{cqrs:{actor:'commander',type:'summary',purpose:'reg-cqrs'}}),
  S('james-summary',{cqrs:{actor:'james',type:'summary',purpose:'reg-cqrs'}}),
  S('operator-summary',{cqrs:{actor:'liudi-s4',type:'summary',purpose:'reg-cqrs'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('duplicate-idempotent',X({priorCqrsRef:'cqrs-1',priorEvents:LIFE})),
  S('registered-state-check',{...X(),registrations:regs(ALL)}),
  S('partial-three-steps',X({events:[E('archive',1,'registration-proposed'),
   E('query',2,'registration-registered'),E('export',3,'registration-completed')]})),
  S('james-check-blocked',X({actor:'james'})),
  S('peer-check-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('events-empty-blocked',X({events:[]})),
  S('event-unknown-blocked',X({events:[E('teleport',1,'registration-proposed')]})),
  S('aggregate-missing-blocked',X({events:[E('dispatch',1,'registration-proposed',{aggregateId:undefined})]})),
  S('seq-zero-blocked',X({events:[E('dispatch',0,'registration-proposed')]})),
  S('event-id-missing-blocked',X({events:[E('dispatch',1,'registration-proposed',{eventId:undefined})]})),
  S('event-id-reuse-blocked',X({events:[E('dispatch',1,'registration-proposed'),
   E('delivery',2,'registration-registered',{eventId:'evt-dispatch-1'})]})),
  S('reason-missing-blocked',X({reason:undefined})),
  S('reason-invalid-blocked',X({reason:'bored'})),
  S('ref-missing-blocked',X({cqrsRef:undefined})),
  S('query-mutates-blocked',X({queryMutates:true})),
  S('query-write-store-blocked',X({queryReadsWriteStore:true})),
  S('projection-unknown-blocked',X({projection:'registration-by-mood'})),
  S('consistency-invalid-blocked',X({consistency:'linearizable-ish'})),
  S('ryw-token-missing-blocked',X({consistency:'read-your-writes'})),
  S('token-negative-blocked',X({consistency:'read-your-writes',minVersionToken:-1})),
  S('fresh-claim-lagging-blocked',X({events:LONG,checkpoint:0,projectUpTo:3,freshnessClaim:'fresh'})),
  S('strong-claim-lagging-blocked',X({events:LONG,checkpoint:0,projectUpTo:3,consistencyClaim:'strong'})),
  S('cutover-early-blocked',X({rebuildMode:'blue-green',newProjectionCheckpoint:1,
   cutoverClaim:'ready'})),
  S('in-place-zero-downtime-blocked',X({rebuildMode:'in-place',rebuildClaim:'zero-downtime'})),
  S('poison-silent-skip-blocked',X({poisonSkipSilent:true})),
  S('poison-policy-invalid-blocked',X({poisonPolicy:'ignore'})),
  S('checkpoint-negative-blocked',X({checkpoint:-1})),
  S('other-projection-unknown-blocked',X({otherProjectionCheckpoints:{'by-mood':1}})),
  S('event-over-cap-blocked',X({events:Array.from({length:40},
   (_,i)=>E('dispatch',i+1,'registration-corrected'))})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('ack-blocked',X({ack:true})),
  S('payload-body-blocked',X({payloadBody:{amount:1}})),
  S('true-build-blocked',X({buildNow:true})),
  S('true-rebuild-blocked',X({rebuildNow:true})),
  S('true-cutover-blocked',X({cutoverNow:true})),
  S('true-execute-blocked',X({execute:true})),
  S('claim-projected-blocked',{...X(),claim:'projected'}),
  S('claim-cutover-blocked',{...X(),claim:'cut-over'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('ref-reuse-different-events-blocked',X({priorCqrsRef:'cqrs-1',
   priorEvents:[E('archive',1,'registration-proposed')]})),
  S('summary-with-events-blocked',{cqrs:{actor:'james',type:'summary',
   purpose:'reg-cqrs',events:LIFE}}),
  S('rate-over-cap-blocked',X({callCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})),
  S('purpose-missing-blocked',{cqrs:{actor:'liudi-s4',type:'check',
   events:LIFE,reason:'projection-lag-check',cqrsRef:'cqrs-1'}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('event-credential-blocked',X({events:[E('dispatch',1,'registration-proposed',{secret:'x'})]})),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationCqrsProjection(){
 const specs=cqrsProjectionSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const life=evaluateProjection({events:LIFE});
 const gap=evaluateProjection({events:[E('dispatch',1,'registration-proposed'),
  E('arrival',3,'registration-completed'),E('confirmation',4,'registration-corrected')]});
 const dup=evaluateProjection({events:LIFE,checkpoint:3});
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-cqrs-projection-precondition-awaiting-projection',
  cqrsGates:CQRS_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:CQRS_REASONS,projections:PROJECTIONS,consistencyLevels:CONSISTENCY_LEVELS,
  rebuildModes:REBUILD_MODES,poisonPolicies:POISON_POLICIES,
  policy:{projectionLagAlert:PROJECTION_LAG_ALERT,eventCap:EVENT_CAP,
   readModel:'registration-by-state',separation:'command-query-split'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:CQRS_RATE_CAP,
   eventCap:EVENT_CAP,projectionLagAlert:PROJECTION_LAG_ALERT,
   dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   projections:PROJECTIONS.length,
   lifecycleState:life.state,lifecycleApplied:life.applied,lifecycleLag:life.lag,
   lifecycleCheckpoint:life.checkpointAfter,
   gapHaltedAt:gap.haltedAt,gapApplied:gap.applied,gapLag:gap.lag,
   duplicateDeduped:dup.deduped,duplicateApplied:dup.applied,
   trueRegistered:0,trueBuilds:0,trueRebuilds:0,trueCutovers:0,trueExecutes:0,dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,projectionBuilt:false,rebuilt:false,cutOver:false,trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationCqrsProjection(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.eventCap!==39||t.projectionLagAlert!==5||t.dependencyEdges!==16||t.partitions!==11||t.projections!==3)e.push('shape');
 if(t.lifecycleState!=='completed'||t.lifecycleApplied!==3||t.lifecycleLag!==0||t.lifecycleCheckpoint!==3)e.push('lifecycle');
 if(t.gapHaltedAt!==3||t.gapApplied!==1||t.gapLag!==3)e.push('gap-halt');
 if(t.duplicateDeduped!==3||t.duplicateApplied!==0)e.push('dedup');
 if(s.policy?.separation!=='command-query-split'||s.policy?.readModel!=='registration-by-state')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.eventSourcingFingerprint))e.push('fingerprint-distinct');
 if(s.cqrsGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueBuilds!==0||t.trueRebuilds!==0||t.trueCutovers!==0||t.trueExecutes!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.projectionBuilt!==false||s.rebuilt!==false||s.cutOver!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('lifecycle-projection-completed');
  if(!f.valid||f.state!=='completed'||f.applied!==3||f.lag!==0||f.fresh!==true||f.projectionBuilt!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('lifecycle-scene');
  if(g('checkpoint-resume').applied!==1||g('checkpoint-resume').checkpointAfter!==3)e.push('resume');
  if(g('duplicate-deduped').deduped!==3||g('duplicate-deduped').applied!==0)e.push('dup-dedup');
  const gp=g('gap-halts-projection');
  if(gp.gaps?.join()!=='2'||gp.haltedAt!==3||gp.applied!==1)e.push('gap-scene');
  if(g('lag-alert').lag!==8||g('lag-alert').lagAlert!==true)e.push('lag-alert');
  if(g('read-your-writes-met').stale!==false)e.push('ryw-met');
  if(g('read-your-writes-stale-named').stale!==true)e.push('ryw-stale');
  if(g('strong-wait-required').waitRequired!==true)e.push('strong-wait');
  if(g('multi-projection-slowest').slowestCheckpoint!==1)e.push('slowest');
  if(g('blue-green-cutover-allowed').cutoverAllowed!==true||g('blue-green-cutover-allowed').cutOver!==false)e.push('cutover-allowed');
  if(g('blue-green-building').cutoverAllowed!==false)e.push('building');
  const ph=g('poison-halts');
  if(ph.poison?.join()!=='2'||ph.haltedAt!==2||ph.applied!==1)e.push('poison-halt');
  const pd=g('poison-dead-lettered');
  if(pd.deadLettered?.join()!=='2'||pd.applied!==2||pd.checkpointAfter!==3)e.push('poison-dl');
  if(g('james-summary').valid!==true||g('james-summary').applied!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').applied!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('fresh-claim-lagging-blocked').invalid?.some(x=>x.startsWith('fresh-claim-while-lagging')))e.push('fresh-claim-named');
  if(!g('cutover-early-blocked').invalid?.some(x=>x.startsWith('cutover-claim-before-caught-up')))e.push('cutover-named');
  if(!g('query-mutates-blocked').invalid?.some(x=>x==='query-mutates-state-blocked'))e.push('query-mutate-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','events-empty-blocked','event-unknown-blocked','aggregate-missing-blocked','seq-zero-blocked','event-id-missing-blocked','event-id-reuse-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','query-mutates-blocked','query-write-store-blocked','projection-unknown-blocked','consistency-invalid-blocked','ryw-token-missing-blocked','token-negative-blocked','fresh-claim-lagging-blocked','strong-claim-lagging-blocked','cutover-early-blocked','in-place-zero-downtime-blocked','poison-silent-skip-blocked','poison-policy-invalid-blocked','checkpoint-negative-blocked','other-projection-unknown-blocked','event-over-cap-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-build-blocked','true-rebuild-blocked','true-cutover-blocked','true-execute-blocked','claim-projected-blocked','claim-cutover-blocked','claim-closed-blocked','ref-reuse-different-events-blocked','summary-with-events-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','event-credential-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=28+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--build-projection','--rebuild','--cutover','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete','--project'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真建投影不真重建不真切换不真执行不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationCqrsProjection();const errs=validateRegistrationCqrsProjection(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-cqrs-projection-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-cqrs-projection-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记CQRS投影(一页,未发送)\n\n13单登记CQRS投影:席只认liudi-s4与指挥官、James只汇总,命令查询分离(查询不改状态不直读写库),投影按序应用重复去重缺口停序不跳过,最终一致滞后具名披露宣称新鲜而滞后整拒,读己之写令牌未达水位陈旧具名,强一致未追平等待具名不静默降级,多投影新鲜度以最慢为准,蓝绿重建新投影追平才可切换,原地重建无中断宣称整拒,毒事件停序或入死信须声明,载荷白名单7字段,单次事件上限39条,夜里离线挂队。真登记0、真建投影0、真重建0、真切换0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。CQRS投影齐≠已建投影≠已切换≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
