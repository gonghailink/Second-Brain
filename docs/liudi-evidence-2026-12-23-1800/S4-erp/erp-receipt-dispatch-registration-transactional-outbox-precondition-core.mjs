// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记恰好一次(exactlyOnceSpecs真调用取规格分区与依赖)+登记查询闸(registrationQueryGate真调用派生逐单状态)+事务发件箱请求(席位/事件条目单号聚合序号事件id毒标记/写入模式/relay模式/崩溃点/发布标记次序/毒事件策略/relay实例与认领/已发布集/积压年龄/清理请求) ③输出 13单登记事务发件箱规格(12字段含分区名)+发件箱闸判定(状态与事件同事务才不丢不幻/双写崩在中间丢事件或幻事件具名/relay至少一次发布重复靠事件id稳定去重/先标记后发布崩溃丢事件整拒宣称/毒事件堵relay处置/多relay认领防重复发布/已发布行保留期后才清未发布永不清) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加不点亮不删除不真落库不真发布不真执行,发件箱齐≠已落发件箱≠已发布≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:恰好一次只判消费端去重与效果、有序交付只判分区序号水位、死信只判耗尽毒消息落点、幂等键只判同键重放——13单登记事务发件箱生产端面无一处实算:状态变更与事件双写时崩在中间会不会丢事件或发幻事件、同事务落发件箱后relay崩溃怎样补发、发布后未标记就崩会不会重复发且事件id稳不稳定、多relay实例会不会重复发布、毒事件堵住relay时后续事件停还是跳、已发布行多久能清未发布能不能清、积压多久告警。同名件施工前文件0、开关账「ERP回执链派单登记事务发件箱」命中0。本包真调用上游exactlyOnceSpecs与registrationQueryGate派生状态,不复制恰好一次/有序/登记/查询判定、不改上游本体、不真落库不真发布。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {exactlyOnceSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-exactly-once-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,EVENT_CAP=26,OUTBOX_RATE_CAP=10;
export const OUTBOX_RETENTION_HOURS=720,OUTBOX_RETENTION_MAX_HOURS=2160;
export const BACKLOG_ALERT_EVENTS=5,BACKLOG_ALERT_HOURS=24;
export const OUTBOX_REASONS=['dual-write-check','relay-crash-check','poison-relay-check','cleanup-check','commander-order'];
export const WRITE_MODES=['same-transaction','dual-write-state-first','dual-write-event-first'];
export const RELAY_MODES=['polling-publisher','cdc-log-tailing'];
export const OUTBOX_CRASH_POINTS=['none','before-commit','after-commit-before-relay','after-publish-before-mark'];
export const PUBLISH_ORDERS=['publish-then-mark','mark-then-publish'];
export const POISON_POLICIES=['halt-relay','skip-to-dead-letter'];
export const CLAIM_MODES=['lease-skip-locked','no-claim'];
export const OUTBOX_GATES=['发件箱席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','状态与事件须同事务落发件箱双写宣称不丢不幻整拒','双写状态先行崩在中间丢事件具名事件先行崩在中间发幻事件具名','提交后relay崩溃事件已落箱恢复补发不丢','发布后未标记就崩重复发布至少一次事件id须稳定供消费端去重','先标记后发布崩溃丢事件宣称不丢整拒只认先发布后标记','毒事件堵relay停序或跳死信须声明不静默跳过不静默丢弃','多relay实例须租约认领跳过已锁无认领重复发布具名风险','已发布行保留期满才清未发布行永不清清理不删原件','积压达5条或最老24小时告警relay滞后具名','发件箱载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体','单次事件上限26条限速10次提案夜里离线挂队不落库不发布不产生ack不删原件不覆盖'];
export function outboxSpecs(){
 return exactlyOnceSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,exactlyFingerprint:s.fingerprint,
  outboxRetentionHours:OUTBOX_RETENTION_HOURS,
  fingerprint:sha('reg-outbox:'+s.step+':'+s.fingerprint)}));}
// 纯判定:写入模式与崩溃点决定事件命运(丢/幻/补发/重复),毒事件策略决定relay推进
export function evaluateOutbox({events=[],writeMode='same-transaction',
 crashPoint='none',publishOrder='publish-then-mark',
 poisonPolicy='halt-relay',alreadyPublishedIds=[]}={}){
 const sent=new Set(alreadyPublishedIds);
 const fresh=events.filter(e=>!sent.has(e.eventId));
 const alreadySent=events.length-fresh.length;
 let committed=0,lost=0,phantom=0,duplicates=0,outcome='relay-publishes-all';
 let publishable=fresh;
 if(crashPoint==='before-commit'){
  if(writeMode==='same-transaction'){outcome='rollback-neither-state-nor-event-retry-safe';publishable=[];}
  else if(writeMode==='dual-write-state-first'){committed=fresh.length;lost=fresh.length;
   outcome='dual-write-state-committed-event-lost';publishable=[];}
  else{phantom=fresh.length;outcome='dual-write-event-sent-state-rolled-back-phantom';}}
 else{
  committed=fresh.length;
  if(writeMode!=='same-transaction'&&crashPoint==='after-commit-before-relay'){
   if(writeMode==='dual-write-state-first'){lost=fresh.length;
    outcome='dual-write-crash-between-writes-event-lost';publishable=[];}
   else{phantom=fresh.length;outcome='dual-write-crash-between-writes-phantom-event';}}
  else if(publishOrder==='mark-then-publish'&&crashPoint==='after-commit-before-relay'){
   lost=fresh.length;outcome='marked-then-crash-before-publish-event-lost';publishable=[];}
  else if(crashPoint==='after-commit-before-relay')
   outcome='committed-in-outbox-relay-recovers-and-publishes';
  else if(crashPoint==='after-publish-before-mark'){
   duplicates=fresh.length;outcome='published-unmarked-crash-republishes-at-least-once';}}
 // 毒事件:停序则首毒及其后全堵,跳死信则毒入死信其余照发
 let blockedByPoison=0,poisonToDeadLetter=0;const toPublish=[];
 if(publishable.length){
  let halted=false;
  for(const e of publishable){
   if(halted){blockedByPoison++;continue;}
   if(e.poison){
    if(poisonPolicy==='halt-relay'){halted=true;blockedByPoison++;}
    else poisonToDeadLetter++;
    continue;}
   toPublish.push(e);}}
 const guaranteeHolds=writeMode==='same-transaction'&&publishOrder==='publish-then-mark'&&lost===0&&phantom===0;
 return {committed,wouldPublish:toPublish.length,
  plan:toPublish.map(e=>e.step+':'+e.eventId),planSize:toPublish.length,
  alreadySent,duplicates,lost,phantom,blockedByPoison,poisonToDeadLetter,
  outcome,guaranteeHolds,
  deliveryGuarantee:'at-least-once',
  lossGuarantee:guaranteeHolds?'no-loss-no-phantom':'not-guaranteed'};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-transactional-outbox',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-outbox',queryRef:'outbox-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
export function registrationOutboxGate(input={}){
 const invalid=[];const specs=outboxSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.outbox||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('outbox-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const events=x.type==='check'?(x.events||[]):[];
 if(x.type==='summary'&&x.events&&x.events.length)invalid.push('summary-with-events');
 if((x.callCount??1)>OUTBOX_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.writeNow)invalid.push('true-write-blocked');
 if(x.publishNow)invalid.push('true-publish-blocked');
 if(x.execute)invalid.push('true-execute-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('outbox-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-outbox-blocked');
 const writeMode=x.writeMode||'same-transaction';
 if(!WRITE_MODES.includes(writeMode))invalid.push('write-mode-invalid:'+writeMode);
 const relayMode=x.relayMode||'polling-publisher';
 if(!RELAY_MODES.includes(relayMode))invalid.push('relay-mode-invalid:'+relayMode);
 const crashPoint=x.crashPoint||'none';
 if(!OUTBOX_CRASH_POINTS.includes(crashPoint))invalid.push('crash-point-invalid:'+crashPoint);
 const publishOrder=x.publishOrder||'publish-then-mark';
 if(!PUBLISH_ORDERS.includes(publishOrder))invalid.push('publish-order-invalid:'+publishOrder);
 const poisonPolicy=x.poisonPolicy||'halt-relay';
 if(!POISON_POLICIES.includes(poisonPolicy))invalid.push('poison-policy-invalid:'+poisonPolicy);
 const claimMode=x.claimMode||'lease-skip-locked';
 if(!CLAIM_MODES.includes(claimMode))invalid.push('claim-mode-invalid:'+claimMode);
 // 宣称不丢不幻时:双写/先标记后发布/事件id不稳定/多relay无认领任一即整拒,不许假保
 if(x.guaranteeClaim&&x.guaranteeClaim!=='no-loss-no-phantom')
  invalid.push('guarantee-claim-invalid:'+x.guaranteeClaim);
 if(x.guaranteeClaim==='no-loss-no-phantom'){
  if(writeMode!=='same-transaction')invalid.push('dual-write-cannot-guarantee-no-loss-no-phantom');
  if(publishOrder==='mark-then-publish')invalid.push('mark-then-publish-can-lose-event');
  if(x.eventIdStable===false)invalid.push('unstable-event-id-breaks-consumer-dedup');
  if((x.relayInstances??1)>1&&claimMode==='no-claim')
   invalid.push('multi-relay-no-claim-duplicate-publish');}
 const relayInstances=x.relayInstances??1;
 if(!Number.isInteger(relayInstances)||relayInstances<1||relayInstances>8)
  invalid.push('relay-instances-invalid:'+x.relayInstances);
 const retention=x.retentionHours??OUTBOX_RETENTION_HOURS;
 if(!Number.isInteger(retention)||retention<1||retention>OUTBOX_RETENTION_MAX_HOURS)
  invalid.push('retention-invalid:'+x.retentionHours);
 if(x.backlogAgeHours!==undefined&&(!Number.isInteger(x.backlogAgeHours)||x.backlogAgeHours<0))
  invalid.push('backlog-age-invalid:'+x.backlogAgeHours);
 // 清理:只清已发布且过保留期,未发布永不清
 if(x.purge){
  if(x.purge.unpublishedCount>0)invalid.push('purge-unpublished-blocked:'+x.purge.unpublishedCount);
  if(!Number.isInteger(x.purge.publishedAgeHours)||x.purge.publishedAgeHours<0)
   invalid.push('purge-age-invalid:'+x.purge.publishedAgeHours);
  else if(Number.isInteger(retention)&&x.purge.publishedAgeHours<retention)
   invalid.push('purge-before-retention-blocked');}
 const alreadyPublishedIds=x.alreadyPublishedIds||[];
 if(!Array.isArray(alreadyPublishedIds)||alreadyPublishedIds.some(k=>typeof k!=='string'||!k))
  invalid.push('already-published-invalid');
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!OUTBOX_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.outboxRef)invalid.push('outbox-ref-missing');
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
 if(x.priorOutboxRef&&x.outboxRef&&x.priorOutboxRef===x.outboxRef){
  if(x.priorEvents&&sig(x.priorEvents)!==sig(events))
   invalid.push('outbox-ref-reuse-different-events');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={committed:0,wouldPublish:0,plan:[],planSize:0,alreadySent:0,duplicates:0,
  lost:0,phantom:0,blockedByPoison:0,poisonToDeadLetter:0,outcome:null,
  guaranteeHolds:false,deliveryGuarantee:'at-least-once',lossGuarantee:null};
 if(valid&&!queuedNight&&x.type==='check')
  ev=evaluateOutbox({events,writeMode,crashPoint,publishOrder,poisonPolicy,alreadyPublishedIds});
 const backlog=valid&&x.type==='check'?events.length-ev.alreadySent-ev.wouldPublish:0;
 const backlogAlert=valid&&(backlog>=BACKLOG_ALERT_EVENTS||
  (x.backlogAgeHours??0)>=BACKLOG_ALERT_HOURS);
 return {valid,invalid:[...new Set(invalid)],actor:valid?x.actor:null,type:x.type||null,
  matched:valid?matched:0,reason:valid?(x.reason||null):null,
  plan:valid?ev.plan:[],duplicate:valid?duplicate:0,
  wouldCommit:ev.committed,wouldPublish:ev.wouldPublish,
  alreadySent:ev.alreadySent,duplicates:ev.duplicates,lost:ev.lost,phantom:ev.phantom,
  blockedByPoison:ev.blockedByPoison,poisonToDeadLetter:ev.poisonToDeadLetter,
  backlog,backlogAlert:!!backlogAlert,
  guaranteeHolds:valid&&x.type==='check'&&!queuedNight?ev.guaranteeHolds:null,
  outcome:valid?ev.outcome:null,deliveryGuarantee:'at-least-once',
  lossGuarantee:valid?ev.lossGuarantee:null,
  stepCount:ev.planSize,totalSlips:13,expectedReceipts:483,
  partialOutbox:ev.planSize>0&&ev.planSize<13,
  queued:valid&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  written:false,published:false,executed:false,registered:false,dispatched:0,counted:0,
  closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,trueLedgerConnected:false,
  deleted:false,executable:false};}
const ALL=outboxSpecs().map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const E=(step,seqNo=1,extra={})=>({step,aggregateId:'agg-'+step,seqNo,
 eventId:'evt-'+step+'-'+seqNo,...extra});
const X=(extra={})=>({outbox:{actor:'liudi-s4',type:'check',purpose:'reg-outbox',
 events:[E('dispatch'),E('delivery')],reason:'dual-write-check',outboxRef:'outbox-1',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationOutboxGate(input)});
 return [S('all-thirteen-publish',X({events:ALL.map(s=>E(s))})),
  S('first-two-publish',X()),
  S('crash-before-commit-rollback',X({crashPoint:'before-commit'})),
  S('crash-after-commit-relay-recovers',X({crashPoint:'after-commit-before-relay'})),
  S('crash-after-publish-duplicates',X({crashPoint:'after-publish-before-mark'})),
  S('dual-state-first-lost-named',X({writeMode:'dual-write-state-first',
   crashPoint:'after-commit-before-relay'})),
  S('dual-event-first-phantom-named',X({writeMode:'dual-write-event-first',
   crashPoint:'after-commit-before-relay'})),
  S('dual-state-first-before-commit-lost',X({writeMode:'dual-write-state-first',
   crashPoint:'before-commit'})),
  S('mark-then-publish-lost-named',X({publishOrder:'mark-then-publish',
   crashPoint:'after-commit-before-relay'})),
  S('cdc-relay-ok',X({relayMode:'cdc-log-tailing',guaranteeClaim:'no-loss-no-phantom'})),
  S('same-tx-guarantee-ok',X({guaranteeClaim:'no-loss-no-phantom'})),
  S('already-published-skipped',X({alreadyPublishedIds:['evt-dispatch-1']})),
  S('all-published-none',X({alreadyPublishedIds:['evt-dispatch-1','evt-delivery-1']})),
  S('poison-halt-relay',X({events:[E('dispatch'),E('delivery',1,{poison:true}),E('arrival')]})),
  S('poison-skip-dead-letter',X({poisonPolicy:'skip-to-dead-letter',
   events:[E('dispatch'),E('delivery',1,{poison:true}),E('arrival')]})),
  S('multi-relay-claim-ok',X({relayInstances:3,guaranteeClaim:'no-loss-no-phantom'})),
  S('purge-after-retention-ok',X({purge:{unpublishedCount:0,publishedAgeHours:720}})),
  S('backlog-age-alert',X({backlogAgeHours:24})),
  S('commander-summary',{outbox:{actor:'commander',type:'summary',purpose:'reg-outbox'}}),
  S('james-summary',{outbox:{actor:'james',type:'summary',purpose:'reg-outbox'}}),
  S('operator-summary',{outbox:{actor:'liudi-s4',type:'summary',purpose:'reg-outbox'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('duplicate-idempotent',X({priorOutboxRef:'outbox-1',
   priorEvents:[E('dispatch'),E('delivery')]})),
  S('registered-state-check',{...X(),registrations:regs(ALL)}),
  S('partial-three',X({events:[E('archive'),E('query'),E('export')]})),
  S('relay-crash-reason',X({reason:'relay-crash-check'})),
  S('james-check-blocked',X({actor:'james'})),
  S('peer-check-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('events-empty-blocked',X({events:[]})),
  S('event-unknown-blocked',X({events:[E('teleport')]})),
  S('aggregate-missing-blocked',X({events:[E('dispatch',1,{aggregateId:undefined})]})),
  S('seq-zero-blocked',X({events:[E('dispatch',0)]})),
  S('event-id-missing-blocked',X({events:[E('dispatch',1,{eventId:undefined})]})),
  S('event-id-reuse-blocked',X({events:[E('dispatch'),E('delivery',1,{eventId:'evt-dispatch-1'})]})),
  S('reason-missing-blocked',X({reason:undefined})),
  S('reason-invalid-blocked',X({reason:'bored'})),
  S('ref-missing-blocked',X({outboxRef:undefined})),
  S('dual-write-guarantee-blocked',X({writeMode:'dual-write-state-first',
   guaranteeClaim:'no-loss-no-phantom'})),
  S('mark-then-publish-guarantee-blocked',X({publishOrder:'mark-then-publish',
   guaranteeClaim:'no-loss-no-phantom'})),
  S('unstable-event-id-guarantee-blocked',X({eventIdStable:false,
   guaranteeClaim:'no-loss-no-phantom'})),
  S('multi-relay-no-claim-guarantee-blocked',X({relayInstances:3,claimMode:'no-claim',
   guaranteeClaim:'no-loss-no-phantom'})),
  S('guarantee-claim-invalid-blocked',X({guaranteeClaim:'exactly-once-delivery'})),
  S('write-mode-invalid-blocked',X({writeMode:'yolo'})),
  S('relay-mode-invalid-blocked',X({relayMode:'telepathy'})),
  S('crash-point-invalid-blocked',X({crashPoint:'whenever'})),
  S('publish-order-invalid-blocked',X({publishOrder:'sideways'})),
  S('poison-policy-invalid-blocked',X({poisonPolicy:'ignore'})),
  S('claim-mode-invalid-blocked',X({claimMode:'free-for-all'})),
  S('relay-instances-zero-blocked',X({relayInstances:0})),
  S('relay-instances-over-blocked',X({relayInstances:9})),
  S('retention-zero-blocked',X({retentionHours:0})),
  S('retention-over-blocked',X({retentionHours:2161})),
  S('backlog-age-negative-blocked',X({backlogAgeHours:-1})),
  S('purge-unpublished-blocked',X({purge:{unpublishedCount:2,publishedAgeHours:800}})),
  S('purge-before-retention-blocked',X({purge:{unpublishedCount:0,publishedAgeHours:100}})),
  S('already-published-invalid-blocked',X({alreadyPublishedIds:[42]})),
  S('event-over-cap-blocked',X({events:Array.from({length:27},
   (_,i)=>E('dispatch',i+1))})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('ack-blocked',X({ack:true})),
  S('payload-body-blocked',X({payloadBody:{amount:1}})),
  S('true-write-blocked',X({writeNow:true})),
  S('true-publish-blocked',X({publishNow:true})),
  S('true-execute-blocked',X({execute:true})),
  S('claim-outbox-blocked',{...X(),claim:'outboxed'}),
  S('claim-published-blocked',{...X(),claim:'published'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('ref-reuse-different-events-blocked',X({priorOutboxRef:'outbox-1',
   priorEvents:[E('archive')]})),
  S('summary-with-events-blocked',{outbox:{actor:'james',type:'summary',
   purpose:'reg-outbox',events:[E('dispatch')]}}),
  S('rate-over-cap-blocked',X({callCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})),
  S('purpose-missing-blocked',{outbox:{actor:'liudi-s4',type:'check',
   events:[E('dispatch')],reason:'dual-write-check',outboxRef:'outbox-1'}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('event-credential-blocked',X({events:[E('dispatch',1,{secret:'x'})]})),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationOutbox(){
 const specs=outboxSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const full=evaluateOutbox({events:ALL.map(s=>E(s))});
 const dualLost=evaluateOutbox({events:[E('dispatch')],
  writeMode:'dual-write-state-first',crashPoint:'after-commit-before-relay'});
 const dupCrash=evaluateOutbox({events:[E('dispatch')],crashPoint:'after-publish-before-mark'});
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-transactional-outbox-precondition-awaiting-outbox',
  outboxGates:OUTBOX_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:OUTBOX_REASONS,writeModes:WRITE_MODES,relayModes:RELAY_MODES,
  crashPoints:OUTBOX_CRASH_POINTS,publishOrders:PUBLISH_ORDERS,
  poisonPolicies:POISON_POLICIES,claimModes:CLAIM_MODES,
  policy:{retentionHours:OUTBOX_RETENTION_HOURS,retentionMaxHours:OUTBOX_RETENTION_MAX_HOURS,
   eventCap:EVENT_CAP,deliveryGuarantee:'at-least-once',
   backlogAlertEvents:BACKLOG_ALERT_EVENTS,backlogAlertHours:BACKLOG_ALERT_HOURS},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:OUTBOX_RATE_CAP,
   eventCap:EVENT_CAP,retentionHours:OUTBOX_RETENTION_HOURS,
   retentionMaxHours:OUTBOX_RETENTION_MAX_HOURS,
   dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   fullPublish:full.planSize,fullLost:full.lost,fullPhantom:full.phantom,
   fullGuaranteeHolds:full.guaranteeHolds,
   dualLostCount:dualLost.lost,dualLostGuaranteeHolds:dualLost.guaranteeHolds,
   dupCrashDuplicates:dupCrash.duplicates,dupCrashLost:dupCrash.lost,
   trueRegistered:0,trueWrites:0,truePublishes:0,trueExecutes:0,dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,written:false,published:false,trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationOutbox(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.eventCap!==26||t.retentionHours!==720||t.retentionMaxHours!==2160||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.fullPublish!==13||t.fullLost!==0||t.fullPhantom!==0||t.fullGuaranteeHolds!==true)e.push('full');
 if(t.dualLostCount!==1||t.dualLostGuaranteeHolds!==false)e.push('dual-lost');
 if(t.dupCrashDuplicates!==1||t.dupCrashLost!==0)e.push('dup-crash');
 if(s.policy?.retentionHours!==720||s.policy?.deliveryGuarantee!=='at-least-once')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.exactlyFingerprint))e.push('fingerprint-distinct');
 if(s.outboxGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueWrites!==0||t.truePublishes!==0||t.trueExecutes!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.written!==false||s.published!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==83)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-thirteen-publish');
  if(!f.valid||f.wouldPublish!==13||f.lost!==0||f.phantom!==0||f.guaranteeHolds!==true||f.published!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-publish');
  if(g('first-two-publish').plan?.join()!=='dispatch:evt-dispatch-1,delivery:evt-delivery-1')e.push('first-two');
  const rb=g('crash-before-commit-rollback');
  if(rb.wouldPublish!==0||rb.lost!==0||rb.phantom!==0||rb.guaranteeHolds!==true)e.push('rollback');
  if(g('crash-after-commit-relay-recovers').wouldPublish!==2||g('crash-after-commit-relay-recovers').lost!==0)e.push('relay-recovers');
  const dc=g('crash-after-publish-duplicates');
  if(dc.wouldPublish!==2||dc.duplicates!==2||dc.lost!==0)e.push('dup-crash-scene');
  const dl=g('dual-state-first-lost-named');
  if(!dl.valid||dl.lost!==2||dl.wouldPublish!==0||dl.guaranteeHolds!==false||dl.outcome!=='dual-write-crash-between-writes-event-lost')e.push('dual-lost-scene');
  const ph=g('dual-event-first-phantom-named');
  if(ph.phantom!==2||ph.guaranteeHolds!==false)e.push('phantom-scene');
  if(g('mark-then-publish-lost-named').lost!==2||g('mark-then-publish-lost-named').guaranteeHolds!==false)e.push('mark-first-lost');
  if(g('already-published-skipped').wouldPublish!==1||g('already-published-skipped').alreadySent!==1)e.push('already-sent');
  if(g('all-published-none').wouldPublish!==0||g('all-published-none').alreadySent!==2)e.push('all-sent');
  const halt=g('poison-halt-relay');
  if(halt.wouldPublish!==1||halt.blockedByPoison!==2)e.push('poison-halt');
  const skip=g('poison-skip-dead-letter');
  if(skip.wouldPublish!==2||skip.poisonToDeadLetter!==1||skip.blockedByPoison!==0)e.push('poison-skip');
  if(g('backlog-age-alert').backlogAlert!==true)e.push('backlog-alert');
  if(g('james-summary').valid!==true||g('james-summary').wouldPublish!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').wouldPublish!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('event-id-reuse-blocked').invalid?.some(x=>x==='event-id-reuse-different-owner:evt-dispatch-1'))e.push('id-reuse-named');
  if(!g('dual-write-guarantee-blocked').invalid?.some(x=>x==='dual-write-cannot-guarantee-no-loss-no-phantom'))e.push('dual-guarantee-named');
  if(!g('purge-unpublished-blocked').invalid?.some(x=>x==='purge-unpublished-blocked:2'))e.push('purge-named');
  for(const n of ['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','events-empty-blocked','event-unknown-blocked','aggregate-missing-blocked','seq-zero-blocked','event-id-missing-blocked','event-id-reuse-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','dual-write-guarantee-blocked','mark-then-publish-guarantee-blocked','unstable-event-id-guarantee-blocked','multi-relay-no-claim-guarantee-blocked','guarantee-claim-invalid-blocked','write-mode-invalid-blocked','relay-mode-invalid-blocked','crash-point-invalid-blocked','publish-order-invalid-blocked','poison-policy-invalid-blocked','claim-mode-invalid-blocked','relay-instances-zero-blocked','relay-instances-over-blocked','retention-zero-blocked','retention-over-blocked','backlog-age-negative-blocked','purge-unpublished-blocked','purge-before-retention-blocked','already-published-invalid-blocked','event-over-cap-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-write-blocked','true-publish-blocked','true-execute-blocked','claim-outbox-blocked','claim-published-blocked','claim-closed-blocked','ref-reuse-different-events-blocked','summary-with-events-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','event-credential-blocked','upstream-invalid-blocked'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--write-outbox','--publish','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete','--purge'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真落库不真发布不真执行不派发不登记不接真账不追加不点亮不删除不清理不关闭');process.exit(2);}
 const s=buildRegistrationOutbox();const errs=validateRegistrationOutbox(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-transactional-outbox-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-transactional-outbox-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记事务发件箱(一页,未发送)\n\n13单登记事务发件箱:发件箱席只认liudi-s4与指挥官、James只汇总,状态与事件须同事务落发件箱、双写宣称不丢不幻整拒(状态先行崩丢事件、事件先行崩发幻事件具名),提交后relay崩溃恢复补发,发布后未标记崩重复发布至少一次且事件id须稳定,先标记后发布丢事件整拒宣称,毒事件停序或跳死信须声明,多relay须租约认领,已发布行保留720小时后才清未发布永不清,积压5条或24小时告警,载荷白名单7字段不带凭证与载荷本体,单次事件上限26条,夜里离线挂队。真登记0、真落库0、真发布0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。发件箱齐≠已落发件箱≠已发布≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
