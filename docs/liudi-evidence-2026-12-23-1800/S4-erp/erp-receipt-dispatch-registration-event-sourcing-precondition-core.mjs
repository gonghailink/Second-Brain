// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记事务发件箱(outboxSpecs真调用取规格分区与依赖)+登记查询闸(registrationQueryGate真调用派生逐单状态)+事件溯源请求(席位/事件条目单号聚合流版本事件类型模式版本/期望版本/快照版本与状态/投影检查点/重放副作用开关/纠错方式) ③输出 13单登记事件溯源规格(12字段含分区名)+事件溯源闸判定(事件流为真相源只追加不改不删/期望版本乐观追加冲突具名/序号连续缺口重复具名/重放折叠重建状态/快照加尾段与全量重放等价校验/旧模式事件升级转换/纠错只追加补偿事件/投影检查点滞后告警/重放禁副作用) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真落事件流不真重放落库不真执行,事件溯源齐≠已落事件流≠已重放≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:事务发件箱只判事件怎样不丢不幻地发出去、恰好一次只判消费端去重与效果、有序交付只判分区序号水位、快照只判切点捕获——13单登记事件流作真相源面无一处实算:两写者同读一流版本后先后追加谁冲突、流内序号缺口或重复重放会不会静默跳过、从头重放能不能折叠重建同一状态、快照加尾段与全量重放不等价怎样检出、旧模式v1事件在v2代码下怎样升级、写错的事件能不能改或删还是只能追加纠错事件、投影落后流版本多少告警、重放时副作用会不会重复触发。同名件施工前文件0、开关账「ERP回执链派单登记事件溯源」命中0。本包真调用上游outboxSpecs与registrationQueryGate派生状态,不复制发件箱/登记/查询判定、不改上游本体、不真落事件流不真重放。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {outboxSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-transactional-outbox-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,EVENT_CAP=39,ES_RATE_CAP=10;
export const SNAPSHOT_EVERY_EVENTS=100,PROJECTION_LAG_ALERT=5;
export const ES_REASONS=['append-conflict-check','replay-rebuild-check','snapshot-equivalence-check','upcast-check','commander-order'];
export const EVENT_TYPES=['registration-proposed','registration-registered','registration-completed','registration-corrected'];
export const SCHEMA_VERSIONS=[1,2];
export const CORRECTION_MODES=['append-compensating-event','mutate-event','delete-event'];
export const ES_GATES=['事件溯源席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','事件流为真相源只追加不改不删改删历史事件整拒','追加须带期望流版本与当前版本不符乐观冲突具名不覆盖','流内序号须连续缺口重复乱序重放逐名检出不静默跳过','重放按序折叠重建状态非法状态迁移具名不静默应用','快照加尾段重放须与全量重放等价快照状态漂移具名','旧模式事件须经升级转换后折叠未知模式版本整拒','纠错只追加补偿事件原件保留宣称已改历史整拒','投影检查点不得超流版本滞后达5告警','重放禁触发副作用副作用开关开启宣称安全重放整拒','事件载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体','单次事件上限39条限速10次提案夜里离线挂队不落流不重放不产生ack不删原件不覆盖'];
export function eventSourcingSpecs(){
 return outboxSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,outboxFingerprint:s.fingerprint,
  snapshotEveryEvents:SNAPSHOT_EVERY_EVENTS,
  fingerprint:sha('reg-event-sourcing:'+s.step+':'+s.fingerprint)}));}
// 纯判定:单聚合流重放折叠。事件按seqNo升序,须从1连续;v1事件经upcast计入;非法迁移具名跳过不应用
const NEXT={'unregistered':['registration-proposed'],
 'proposed':['registration-registered','registration-corrected'],
 'registered':['registration-completed','registration-corrected'],
 'completed':['registration-corrected']};
const TO={'registration-proposed':'proposed','registration-registered':'registered',
 'registration-completed':'completed'};
export function evaluateReplay({events=[],snapshot=null}={}){
 const sorted=[...events].sort((a,b)=>a.seqNo-b.seqNo);
 let state='unregistered',corrections=0,applied=0,upcasted=0;
 const gaps=[],duplicates=[],illegal=[];
 let expect=1;const seen=new Set();
 const fold=(list,fromState,fromCorr)=>{
  let st=fromState,corr=fromCorr,app=0;
  for(const e of list){
   if(!(NEXT[st]||[]).includes(e.eventType)){illegal.push(e.step+':'+e.seqNo+':'+e.eventType+'-from-'+st);continue;}
   if(e.eventType==='registration-corrected')corr++;else st=TO[e.eventType];
   app++;}
  return {state:st,corrections:corr,applied:app};};
 for(const e of sorted){
  if(seen.has(e.seqNo))duplicates.push(e.seqNo);
  seen.add(e.seqNo);
  if(e.seqNo>expect)for(let i=expect;i<e.seqNo;i++)gaps.push(i);
  if(e.seqNo>=expect)expect=e.seqNo+1;
  if((e.schemaVersion??2)===1)upcasted++;}
 const full=fold(sorted,state,corrections);
 state=full.state;corrections=full.corrections;applied=full.applied;
 // 快照等价:快照状态须等于其版本前缀折叠,且快照+尾段等于全量
 let snapshotEquivalent=null,snapshotDiverged=false;
 if(snapshot){
  const prefix=sorted.filter(e=>e.seqNo<=snapshot.version);
  const tail=sorted.filter(e=>e.seqNo>snapshot.version);
  const pre=fold(prefix,'unregistered',0);
  const viaSnap=fold(tail,snapshot.state,snapshot.corrections??0);
  snapshotDiverged=pre.state!==snapshot.state||pre.corrections!==(snapshot.corrections??0);
  snapshotEquivalent=!snapshotDiverged&&viaSnap.state===state&&viaSnap.corrections===corrections;}
 const streamVersion=sorted.length?Math.max(...sorted.map(e=>e.seqNo)):0;
 return {state,corrections,applied,upcasted,gaps,duplicates,illegal,
  streamVersion,snapshotEquivalent,snapshotDiverged,
  contiguous:gaps.length===0&&duplicates.length===0,
  rebuildGuarantee:gaps.length===0&&duplicates.length===0&&illegal.length===0
   ?'replay-rebuilds-state':'not-guaranteed'};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-event-sourcing',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-es',queryRef:'es-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
export function registrationEventSourcingGate(input={}){
 const invalid=[];const specs=eventSourcingSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.eventSourcing||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('event-sourcing-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const events=x.type==='check'?(x.events||[]):[];
 if(x.type==='summary'&&x.events&&x.events.length)invalid.push('summary-with-events');
 if((x.callCount??1)>ES_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.appendNow)invalid.push('true-append-blocked');
 if(x.replayNow)invalid.push('true-replay-blocked');
 if(x.execute)invalid.push('true-execute-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('event-sourcing-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-event-blocked');
 const correctionMode=x.correctionMode||'append-compensating-event';
 if(!CORRECTION_MODES.includes(correctionMode))invalid.push('correction-mode-invalid:'+correctionMode);
 // 改删历史事件:任何宣称下整拒,纠错只认追加补偿
 if(correctionMode==='mutate-event')invalid.push('mutate-history-event-blocked');
 if(correctionMode==='delete-event')invalid.push('delete-history-event-blocked');
 // 安全重放宣称:副作用未抑制/缺口未检/快照不等价任一即整拒
 if(x.replayClaim&&x.replayClaim!=='safe-replay')
  invalid.push('replay-claim-invalid:'+x.replayClaim);
 if(x.replayClaim==='safe-replay'&&x.sideEffectsSuppressed===false)
  invalid.push('replay-side-effects-not-suppressed');
 const currentVersion=x.currentVersion??null;
 if(currentVersion!==null&&(!Number.isInteger(currentVersion)||currentVersion<0))
  invalid.push('current-version-invalid:'+x.currentVersion);
 const expectedVersion=x.expectedVersion??null;
 if(expectedVersion!==null&&(!Number.isInteger(expectedVersion)||expectedVersion<0))
  invalid.push('expected-version-invalid:'+x.expectedVersion);
 // 乐观追加:期望版本与当前不符=并发冲突具名,不覆盖
 let appendConflict=false;
 if(Number.isInteger(currentVersion)&&Number.isInteger(expectedVersion)
  &&expectedVersion!==currentVersion){
  appendConflict=true;
  invalid.push('append-version-conflict:expected-'+expectedVersion+'-current-'+currentVersion);}
 const checkpoint=x.projectionCheckpoint??null;
 if(checkpoint!==null&&(!Number.isInteger(checkpoint)||checkpoint<0))
  invalid.push('projection-checkpoint-invalid:'+x.projectionCheckpoint);
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!ES_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.esRef)invalid.push('es-ref-missing');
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
  if(!EVENT_TYPES.includes(e.eventType))invalid.push('event-type-invalid:'+e.step+':'+e.eventType);
  const sv=e.schemaVersion??2;
  if(!SCHEMA_VERSIONS.includes(sv))invalid.push('schema-version-unknown:'+e.step+':'+sv);
  if(!e.eventId||typeof e.eventId!=='string')invalid.push('event-id-missing:'+e.step);
  else{const owner=e.step+':'+e.aggregateId+':'+e.seqNo;
   if(idOwner.has(e.eventId)&&idOwner.get(e.eventId)!==owner)
    invalid.push('event-id-reuse-different-owner:'+e.eventId);
   idOwner.set(e.eventId,owner);}}
 let duplicate=0;
 const sig=es=>JSON.stringify((es||[]).map(e=>e.step+':'+e.eventId).sort());
 if(x.priorEsRef&&x.esRef&&x.priorEsRef===x.esRef){
  if(x.priorEvents&&sig(x.priorEvents)!==sig(events))
   invalid.push('es-ref-reuse-different-events');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={state:null,corrections:0,applied:0,upcasted:0,gaps:[],duplicates:[],illegal:[],
  streamVersion:0,snapshotEquivalent:null,snapshotDiverged:false,contiguous:false,
  rebuildGuarantee:null};
 if(valid&&!queuedNight&&x.type==='check')
  ev=evaluateReplay({events,snapshot:x.snapshot||null});
 // 投影检查点超流版本=投影跑在真相前面,整拒具名
 let projectionLag=null;
 if(valid&&x.type==='check'&&checkpoint!==null){
  if(checkpoint>ev.streamVersion)invalid.push('projection-ahead-of-stream:'+checkpoint+'>'+ev.streamVersion);
  else projectionLag=ev.streamVersion-checkpoint;}
 const validFinal=invalid.length===0;
 const lagAlert=validFinal&&projectionLag!==null&&projectionLag>=PROJECTION_LAG_ALERT;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  matched:validFinal?matched:0,reason:validFinal?(x.reason||null):null,
  state:validFinal?ev.state:null,corrections:ev.corrections,applied:ev.applied,
  upcasted:ev.upcasted,gaps:ev.gaps,duplicates:ev.duplicates,illegal:ev.illegal,
  streamVersion:ev.streamVersion,contiguous:ev.contiguous,
  snapshotEquivalent:ev.snapshotEquivalent,snapshotDiverged:ev.snapshotDiverged,
  appendConflict,projectionLag,lagAlert:!!lagAlert,
  rebuildGuarantee:validFinal?ev.rebuildGuarantee:null,
  duplicate:validFinal?duplicate:0,
  stepCount:ev.applied,totalSlips:13,expectedReceipts:483,
  partialReplay:ev.applied>0&&ev.applied<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  appendedToStream:false,replayed:false,executed:false,registered:false,dispatched:0,counted:0,
  closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,trueLedgerConnected:false,
  deleted:false,executable:false};}
const ALL=eventSourcingSpecs().map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const E=(step,seqNo,eventType,extra={})=>({step,aggregateId:'agg-main',seqNo,eventType,
 eventId:'evt-'+step+'-'+seqNo,...extra});
const LIFE=[E('dispatch',1,'registration-proposed'),E('delivery',2,'registration-registered'),
 E('arrival',3,'registration-completed')];
const X=(extra={})=>({eventSourcing:{actor:'liudi-s4',type:'check',purpose:'reg-es',
 events:LIFE,reason:'replay-rebuild-check',esRef:'es-1',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationEventSourcingGate(input)});
 return [S('lifecycle-replay-completed',X()),
  S('proposed-only',X({events:[E('dispatch',1,'registration-proposed')]})),
  S('registered-state',X({events:LIFE.slice(0,2)})),
  S('correction-appended',X({events:[...LIFE,E('confirmation',4,'registration-corrected')]})),
  S('v1-upcast-replay',X({events:[E('dispatch',1,'registration-proposed',{schemaVersion:1}),
   E('delivery',2,'registration-registered',{schemaVersion:1}),
   E('arrival',3,'registration-completed')]})),
  S('snapshot-equivalent',X({snapshot:{version:2,state:'registered',corrections:0}})),
  S('snapshot-diverged-named',X({snapshot:{version:2,state:'proposed',corrections:0}})),
  S('gap-named',X({events:[E('dispatch',1,'registration-proposed'),
   E('arrival',3,'registration-completed')]})),
  S('duplicate-seq-named',X({events:[E('dispatch',1,'registration-proposed'),
   E('delivery',1,'registration-registered')]})),
  S('illegal-transition-named',X({events:[E('dispatch',1,'registration-completed')]})),
  S('out-of-order-input-sorted',X({events:[LIFE[2],LIFE[0],LIFE[1]]})),
  S('append-version-match',X({currentVersion:3,expectedVersion:3})),
  S('projection-lag-alert',X({events:[...LIFE,E('confirmation',4,'registration-corrected'),
   E('return',5,'registration-corrected'),E('archive',6,'registration-corrected'),
   E('query',7,'registration-corrected'),E('export',8,'registration-corrected')],
   projectionCheckpoint:3})),
  S('projection-caught-up',X({projectionCheckpoint:3})),
  S('safe-replay-claim-ok',X({replayClaim:'safe-replay',sideEffectsSuppressed:true})),
  S('commander-summary',{eventSourcing:{actor:'commander',type:'summary',purpose:'reg-es'}}),
  S('james-summary',{eventSourcing:{actor:'james',type:'summary',purpose:'reg-es'}}),
  S('operator-summary',{eventSourcing:{actor:'liudi-s4',type:'summary',purpose:'reg-es'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('duplicate-idempotent',X({priorEsRef:'es-1',priorEvents:LIFE})),
  S('registered-state-check',{...X(),registrations:regs(ALL)}),
  S('partial-three-steps',X({events:[E('archive',1,'registration-proposed'),
   E('query',2,'registration-registered'),E('export',3,'registration-completed')]})),
  S('append-conflict-reason',X({reason:'append-conflict-check',currentVersion:3,expectedVersion:3})),
  S('james-check-blocked',X({actor:'james'})),
  S('peer-check-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('events-empty-blocked',X({events:[]})),
  S('event-unknown-blocked',X({events:[E('teleport',1,'registration-proposed')]})),
  S('aggregate-missing-blocked',X({events:[E('dispatch',1,'registration-proposed',{aggregateId:undefined})]})),
  S('seq-zero-blocked',X({events:[E('dispatch',0,'registration-proposed')]})),
  S('event-type-invalid-blocked',X({events:[E('dispatch',1,'registration-exploded')]})),
  S('schema-unknown-blocked',X({events:[E('dispatch',1,'registration-proposed',{schemaVersion:9})]})),
  S('event-id-missing-blocked',X({events:[E('dispatch',1,'registration-proposed',{eventId:undefined})]})),
  S('event-id-reuse-blocked',X({events:[E('dispatch',1,'registration-proposed'),
   E('delivery',2,'registration-registered',{eventId:'evt-dispatch-1'})]})),
  S('reason-missing-blocked',X({reason:undefined})),
  S('reason-invalid-blocked',X({reason:'bored'})),
  S('ref-missing-blocked',X({esRef:undefined})),
  S('append-conflict-blocked',X({currentVersion:5,expectedVersion:3})),
  S('mutate-history-blocked',X({correctionMode:'mutate-event'})),
  S('delete-history-blocked',X({correctionMode:'delete-event'})),
  S('correction-mode-invalid-blocked',X({correctionMode:'rewrite-all'})),
  S('side-effects-replay-claim-blocked',X({replayClaim:'safe-replay',sideEffectsSuppressed:false})),
  S('replay-claim-invalid-blocked',X({replayClaim:'exactly-once-replay'})),
  S('current-version-negative-blocked',X({currentVersion:-1})),
  S('expected-version-fraction-blocked',X({expectedVersion:1.5})),
  S('checkpoint-negative-blocked',X({projectionCheckpoint:-1})),
  S('projection-ahead-blocked',X({projectionCheckpoint:9})),
  S('event-over-cap-blocked',X({events:Array.from({length:40},
   (_,i)=>E('dispatch',i+1,'registration-corrected'))})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('ack-blocked',X({ack:true})),
  S('payload-body-blocked',X({payloadBody:{amount:1}})),
  S('true-append-blocked',X({appendNow:true})),
  S('true-replay-blocked',X({replayNow:true})),
  S('true-execute-blocked',X({execute:true})),
  S('claim-event-sourced-blocked',{...X(),claim:'event-sourced'}),
  S('claim-replayed-blocked',{...X(),claim:'replayed'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('ref-reuse-different-events-blocked',X({priorEsRef:'es-1',
   priorEvents:[E('archive',1,'registration-proposed')]})),
  S('summary-with-events-blocked',{eventSourcing:{actor:'james',type:'summary',
   purpose:'reg-es',events:LIFE}}),
  S('rate-over-cap-blocked',X({callCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})),
  S('purpose-missing-blocked',{eventSourcing:{actor:'liudi-s4',type:'check',
   events:LIFE,reason:'replay-rebuild-check',esRef:'es-1'}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('event-credential-blocked',X({events:[E('dispatch',1,'registration-proposed',{secret:'x'})]})),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationEventSourcing(){
 const specs=eventSourcingSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const life=evaluateReplay({events:LIFE});
 const snap=evaluateReplay({events:LIFE,snapshot:{version:2,state:'registered',corrections:0}});
 const gap=evaluateReplay({events:[E('dispatch',1,'registration-proposed'),
  E('arrival',3,'registration-completed')]});
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-event-sourcing-precondition-awaiting-event-stream',
  esGates:ES_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:ES_REASONS,eventTypes:EVENT_TYPES,schemaVersions:SCHEMA_VERSIONS,
  correctionModes:CORRECTION_MODES,
  policy:{snapshotEveryEvents:SNAPSHOT_EVERY_EVENTS,eventCap:EVENT_CAP,
   projectionLagAlert:PROJECTION_LAG_ALERT,truthSource:'append-only-event-stream'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:ES_RATE_CAP,
   eventCap:EVENT_CAP,snapshotEveryEvents:SNAPSHOT_EVERY_EVENTS,
   projectionLagAlert:PROJECTION_LAG_ALERT,
   dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   lifecycleState:life.state,lifecycleApplied:life.applied,lifecycleContiguous:life.contiguous,
   snapshotEquivalent:snap.snapshotEquivalent,
   gapCount:gap.gaps.length,gapGuarantee:gap.rebuildGuarantee,
   trueRegistered:0,trueAppends:0,trueReplays:0,trueExecutes:0,dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,appendedToStream:false,replayed:false,trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationEventSourcing(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.eventCap!==39||t.snapshotEveryEvents!==100||t.projectionLagAlert!==5||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.lifecycleState!=='completed'||t.lifecycleApplied!==3||t.lifecycleContiguous!==true)e.push('lifecycle');
 if(t.snapshotEquivalent!==true)e.push('snapshot-equivalent');
 if(t.gapCount!==1||t.gapGuarantee!=='not-guaranteed')e.push('gap');
 if(s.policy?.truthSource!=='append-only-event-stream'||s.policy?.snapshotEveryEvents!==100)e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.outboxFingerprint))e.push('fingerprint-distinct');
 if(s.esGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueAppends!==0||t.trueReplays!==0||t.trueExecutes!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.appendedToStream!==false||s.replayed!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('lifecycle-replay-completed');
  if(!f.valid||f.state!=='completed'||f.applied!==3||f.contiguous!==true||f.replayed!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('lifecycle-scene');
  if(g('proposed-only').state!=='proposed'||g('registered-state').state!=='registered')e.push('states');
  const corr=g('correction-appended');
  if(corr.state!=='completed'||corr.corrections!==1||corr.applied!==4)e.push('correction');
  if(g('v1-upcast-replay').upcasted!==2||g('v1-upcast-replay').state!=='completed')e.push('upcast');
  if(g('snapshot-equivalent').snapshotEquivalent!==true)e.push('snap-eq');
  const div=g('snapshot-diverged-named');
  if(div.snapshotEquivalent!==false||div.snapshotDiverged!==true)e.push('snap-diverged');
  const gp=g('gap-named');
  if(gp.gaps?.join()!=='2'||gp.contiguous!==false||gp.rebuildGuarantee!=='not-guaranteed')e.push('gap-scene');
  if(g('duplicate-seq-named').duplicates?.join()!=='1')e.push('dup-seq');
  if(g('illegal-transition-named').illegal?.length!==1||g('illegal-transition-named').state!=='unregistered')e.push('illegal');
  if(g('out-of-order-input-sorted').state!=='completed'||g('out-of-order-input-sorted').applied!==3)e.push('sorted');
  if(g('append-version-match').valid!==true||g('append-version-match').appendConflict!==false)e.push('append-match');
  const lag=g('projection-lag-alert');
  if(lag.projectionLag!==5||lag.lagAlert!==true)e.push('lag-alert');
  if(g('projection-caught-up').projectionLag!==0||g('projection-caught-up').lagAlert!==false)e.push('caught-up');
  if(g('james-summary').valid!==true||g('james-summary').applied!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').applied!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('append-conflict-blocked').invalid?.some(x=>x==='append-version-conflict:expected-3-current-5'))e.push('conflict-named');
  if(!g('mutate-history-blocked').invalid?.some(x=>x==='mutate-history-event-blocked'))e.push('mutate-named');
  if(!g('projection-ahead-blocked').invalid?.some(x=>x==='projection-ahead-of-stream:9>3'))e.push('ahead-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','events-empty-blocked','event-unknown-blocked','aggregate-missing-blocked','seq-zero-blocked','event-type-invalid-blocked','schema-unknown-blocked','event-id-missing-blocked','event-id-reuse-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','append-conflict-blocked','mutate-history-blocked','delete-history-blocked','correction-mode-invalid-blocked','side-effects-replay-claim-blocked','replay-claim-invalid-blocked','current-version-negative-blocked','expected-version-fraction-blocked','checkpoint-negative-blocked','projection-ahead-blocked','event-over-cap-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-append-blocked','true-replay-blocked','true-execute-blocked','claim-event-sourced-blocked','claim-replayed-blocked','claim-closed-blocked','ref-reuse-different-events-blocked','summary-with-events-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','event-credential-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=25+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--append-stream','--replay','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete','--mutate'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真落事件流不真重放不真执行不派发不登记不接真账不追加不点亮不删除不改历史不关闭');process.exit(2);}
 const s=buildRegistrationEventSourcing();const errs=validateRegistrationEventSourcing(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-event-sourcing-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-event-sourcing-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记事件溯源(一页,未发送)\n\n13单登记事件溯源:事件溯源席只认liudi-s4与指挥官、James只汇总,事件流为真相源只追加不改不删(改删历史整拒、纠错只追加补偿事件),追加须带期望版本冲突具名不覆盖,序号缺口重复乱序逐名检出,重放折叠重建状态非法迁移具名,快照加尾段须与全量重放等价漂移具名,旧模式v1升级转换未知模式整拒,投影检查点超流版本整拒滞后5告警,重放禁副作用,载荷白名单7字段不带凭证与载荷本体,单次事件上限39条,夜里离线挂队。真登记0、真落流0、真重放0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。事件溯源齐≠已落事件流≠已重放≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
