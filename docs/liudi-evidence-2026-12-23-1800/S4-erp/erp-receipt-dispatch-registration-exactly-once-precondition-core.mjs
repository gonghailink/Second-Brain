// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记有序交付(orderedDeliverySpecs真调用取规格分区与依赖)+登记查询闸(registrationQueryGate真调用派生逐单状态)+恰好一次请求(席位/投递条目单号生产者纪元序号效果键/已提交去重集/当前纪元/提交模式/崩溃点/副作用种类) ③输出 13单登记恰好一次规格(12字段含分区名)+恰好一次闸判定(只保效果恰好一次不宣称投递恰好一次/去重记录与效果须原子提交/提交偏移先于处理降为至多一次/纪元围栏挡僵尸生产者/外部非幂等副作用不保恰好一次/去重保留期) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加不点亮不删除不真投递不真提交不真执行,恰好一次齐≠已恰好一次≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:幂等键只判同键重放回原结果、有序交付只判分区内序号水位、死信只判耗尽毒消息落点、重试退避只判单请求节奏——13单登记恰好一次效果面无一处实算:投递本身能不能恰好一次(两将军问题)、至少一次投递加幂等消费怎样拼出效果恰好一次、去重记录与效果分开提交时崩在中间会不会重复应用、偏移先提交后处理丢不丢、僵尸生产者旧纪元写怎样围栏、外部非幂等副作用(真发信真扣款类)能不能保恰好一次、去重集保留多久过期重放怎样挡、效果键与单号序号怎样绑定防换单复用。同名件施工前文件0、开关账「ERP回执链派单登记恰好」命中0。本包真调用上游orderedDeliverySpecs与registrationQueryGate派生状态,不复制有序/幂等/登记/查询判定、不改上游本体、不真投递不真提交。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {orderedDeliverySpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-ordered-delivery-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,DELIVERY_CAP=26,EXACTLY_RATE_CAP=10;
export const DEDUP_RETENTION_HOURS=720,DEDUP_RETENTION_MAX_HOURS=2160;
export const EXACTLY_REASONS=['effect-once-check','crash-point-check','fencing-check','dedup-retention-check','commander-order'];
export const COMMIT_MODES=['atomic-effect-and-dedup','split-effect-then-dedup','offset-before-process'];
export const CRASH_POINTS=['none','before-effect','after-effect-before-commit','after-commit-before-ack'];
export const SIDE_EFFECT_KINDS=['transactional','external-idempotent','external-nonidempotent'];
export const EXACTLY_GATES=['恰好一次席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','只保效果恰好一次宣称投递恰好一次整拒投递只认至少一次加幂等消费','去重记录与效果须原子提交分开提交崩在中间重放会重复应用具名风险','偏移先提交后处理降为至多一次会丢效果宣称恰好一次整拒','纪元围栏旧纪元僵尸生产者投递整批具名拒绝不应用','效果键绑定单号与生产者序号换单复用同键冲突整拒','已提交去重集内效果键重投去重不重复应用回原结果引用','外部非幂等副作用不保恰好一次须改事务内或外部幂等键','去重保留期默认720小时上限2160过期重放须先对账不静默应用','崩溃点四态逐态判定提交后崩重放去重提交前崩重放应用一次','恰好一次载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体','单次投递上限26条限速10次提案夜里离线挂队不投递不提交不产生ack不删原件不覆盖'];
export function exactlyOnceSpecs(){
 return orderedDeliverySpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,orderedFingerprint:s.fingerprint,
  dedupRetentionHours:DEDUP_RETENTION_HOURS,
  fingerprint:sha('reg-exactly:'+s.step+':'+s.fingerprint)}));}
// 纯判定:至少一次投递经纪元围栏与去重集过滤,效果键首次才应用;崩溃点决定重放命运
export function evaluateExactlyOnce({deliveries=[],committedKeys=[],currentEpoch=1,
 commitMode='atomic-effect-and-dedup',crashPoint='none',sideEffectKind='transactional'}={}){
 const committed=new Set(committedKeys);const applied=[];const deduped=[];const fenced=[];
 const seenThisBatch=new Map();
 for(const d of deliveries){
  if(d.epoch<currentEpoch){fenced.push(d.effectKey);continue;}
  if(committed.has(d.effectKey)||seenThisBatch.has(d.effectKey)){deduped.push(d.effectKey);continue;}
  seenThisBatch.set(d.effectKey,d.step);applied.push({step:d.step,effectKey:d.effectKey,
   producer:d.producer,epoch:d.epoch,seqNo:d.seqNo});}
 // 崩溃重放命运:原子提交崩在效果后去重记录同在,重放全去重;分开提交崩在中间,效果已成去重未落,重放重复应用
 let replayApplies=0,replayDeduped=0,effectOnce=true,outcome='applied-once';
 if(crashPoint==='before-effect'){replayApplies=applied.length;outcome='crash-before-effect-replay-applies-once';}
 else if(crashPoint==='after-effect-before-commit'){
  if(commitMode==='atomic-effect-and-dedup'){replayDeduped=applied.length;outcome='atomic-crash-replay-deduped';}
  else if(commitMode==='split-effect-then-dedup'){replayApplies=applied.length;effectOnce=false;
   outcome='split-crash-replay-duplicates-effect';}
  else{effectOnce=false;outcome='offset-committed-effect-may-be-lost';}}
 else if(crashPoint==='after-commit-before-ack'){replayDeduped=applied.length;
  outcome='ack-lost-replay-deduped';}
 if(commitMode==='offset-before-process'&&crashPoint!=='none')effectOnce=false;
 if(sideEffectKind==='external-nonidempotent')effectOnce=false;
 return {applied,plan:applied.map(a=>a.step+':'+a.effectKey),
  planSize:applied.length,deduped:deduped.length,fenced:fenced.length,
  replayApplies,replayDeduped,effectOnce,outcome,
  deliveryGuarantee:'at-least-once',effectGuarantee:effectOnce?'exactly-once-effect':'not-guaranteed'};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-exactly-once',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-exactly',queryRef:'exactly-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
export function registrationExactlyOnceGate(input={}){
 const invalid=[];const specs=exactlyOnceSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.exactly||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('exactly-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const deliveries=x.type==='check'?(x.deliveries||[]):[];
 if(x.type==='summary'&&x.deliveries&&x.deliveries.length)invalid.push('summary-with-deliveries');
 if((x.callCount??1)>EXACTLY_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.deliverNow)invalid.push('true-deliver-blocked');
 if(x.commitNow)invalid.push('true-commit-blocked');
 if(x.execute)invalid.push('true-execute-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('exactly-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-exactly-blocked');
 if(x.guaranteeClaim&&x.guaranteeClaim!=='exactly-once-effect')
  invalid.push('delivery-exactly-once-impossible:'+x.guaranteeClaim);
 const commitMode=x.commitMode||'atomic-effect-and-dedup';
 if(!COMMIT_MODES.includes(commitMode))invalid.push('commit-mode-invalid:'+commitMode);
 const crashPoint=x.crashPoint||'none';
 if(!CRASH_POINTS.includes(crashPoint))invalid.push('crash-point-invalid:'+crashPoint);
 const sideEffectKind=x.sideEffectKind||'transactional';
 if(!SIDE_EFFECT_KINDS.includes(sideEffectKind))invalid.push('side-effect-kind-invalid:'+sideEffectKind);
 // 宣称保恰好一次时:分开提交/偏移先提交/外部非幂等三者任一即整拒,不许假保
 if(x.guaranteeClaim==='exactly-once-effect'){
  if(commitMode==='split-effect-then-dedup')invalid.push('split-commit-cannot-guarantee-effect-once');
  if(commitMode==='offset-before-process')invalid.push('offset-before-process-at-most-once');
  if(sideEffectKind==='external-nonidempotent')invalid.push('external-nonidempotent-cannot-guarantee');}
 const currentEpoch=x.currentEpoch??1;
 if(!Number.isInteger(currentEpoch)||currentEpoch<1)invalid.push('current-epoch-invalid:'+x.currentEpoch);
 const retention=x.dedupRetentionHours??DEDUP_RETENTION_HOURS;
 if(!Number.isInteger(retention)||retention<1||retention>DEDUP_RETENTION_MAX_HOURS)
  invalid.push('dedup-retention-invalid:'+x.dedupRetentionHours);
 if(x.dedupAgeHours!==undefined&&(!Number.isInteger(x.dedupAgeHours)||x.dedupAgeHours<0))
  invalid.push('dedup-age-invalid:'+x.dedupAgeHours);
 else if(x.dedupAgeHours!==undefined&&Number.isInteger(retention)&&x.dedupAgeHours>retention&&!x.reconciledBeforeReplay)
  invalid.push('dedup-expired-replay-needs-reconcile');
 const committedKeys=x.committedKeys||[];
 if(!Array.isArray(committedKeys)||committedKeys.some(k=>typeof k!=='string'||!k))
  invalid.push('committed-keys-invalid');
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!EXACTLY_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.exactlyRef)invalid.push('exactly-ref-missing');
  if(!deliveries.length)invalid.push('deliveries-empty');}
 if(deliveries.length>DELIVERY_CAP)invalid.push('delivery-over-cap:'+deliveries.length);
 let matched=0;const keyOwner=new Map();
 for(const d of deliveries){
  if(!d||typeof d!=='object'){invalid.push('delivery-not-object');continue;}
  for(const k of CRED)if(k in d)invalid.push('credential-key:'+k);
  if(!byStep[d.step]){invalid.push('delivery-step-unknown:'+d.step);continue;}
  matched++;
  if(!d.producer)invalid.push('producer-missing:'+d.step);
  if(!Number.isInteger(d.epoch)||d.epoch<1)invalid.push('epoch-invalid:'+d.step+':'+d.epoch);
  if(!Number.isInteger(d.seqNo)||d.seqNo<1)invalid.push('seq-no-invalid:'+d.step+':'+d.seqNo);
  if(!d.effectKey||typeof d.effectKey!=='string')invalid.push('effect-key-missing:'+d.step);
  else{const owner=d.step+':'+d.producer+':'+d.seqNo;
   if(keyOwner.has(d.effectKey)&&keyOwner.get(d.effectKey)!==owner)
    invalid.push('effect-key-reuse-different-owner:'+d.effectKey);
   keyOwner.set(d.effectKey,owner);}}
 let duplicate=0;
 const sig=es=>JSON.stringify((es||[]).map(d=>d.step+':'+d.effectKey).sort());
 if(x.priorExactlyRef&&x.exactlyRef&&x.priorExactlyRef===x.exactlyRef){
  if(x.priorDeliveries&&sig(x.priorDeliveries)!==sig(deliveries))
   invalid.push('exactly-ref-reuse-different-deliveries');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={applied:[],plan:[],planSize:0,deduped:0,fenced:0,replayApplies:0,replayDeduped:0,
  effectOnce:true,outcome:null,deliveryGuarantee:'at-least-once',effectGuarantee:null};
 if(valid&&!queuedNight&&x.type==='check')
  ev=evaluateExactlyOnce({deliveries,committedKeys,currentEpoch,commitMode,crashPoint,sideEffectKind});
 return {valid,invalid:[...new Set(invalid)],actor:valid?x.actor:null,type:x.type||null,
  matched:valid?matched:0,reason:valid?(x.reason||null):null,
  applied:valid?ev.applied:[],plan:valid?ev.plan:[],
  duplicate:valid?duplicate:0,wouldApply:ev.planSize,wouldDedup:ev.deduped,
  wouldFence:ev.fenced,replayApplies:ev.replayApplies,replayDeduped:ev.replayDeduped,
  effectOnce:valid&&x.type==='check'&&!queuedNight?ev.effectOnce:null,
  outcome:valid?ev.outcome:null,deliveryGuarantee:'at-least-once',
  effectGuarantee:valid?ev.effectGuarantee:null,
  stepCount:ev.planSize,totalSlips:13,expectedReceipts:483,
  partialExactly:ev.planSize>0&&ev.planSize<13,
  queued:valid&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  delivered:false,committed:false,executed:false,registered:false,dispatched:0,counted:0,
  closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,trueLedgerConnected:false,
  deleted:false,executable:false};}
const ALL=exactlyOnceSpecs().map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const D=(step,seqNo=1,extra={})=>({step,producer:'liudi-s4',epoch:1,seqNo,
 effectKey:'eff-'+step+'-'+seqNo,...extra});
const X=(extra={})=>({exactly:{actor:'liudi-s4',type:'check',purpose:'reg-exactly',
 deliveries:[D('dispatch'),D('delivery')],reason:'effect-once-check',exactlyRef:'exactly-1',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationExactlyOnceGate(input)});
 return [S('all-thirteen-apply-once',X({deliveries:ALL.map(s=>D(s))})),
  S('first-two-apply',X()),
  S('redelivery-deduped',X({deliveries:[D('dispatch'),D('dispatch'),D('delivery')]})),
  S('committed-replay-deduped',X({committedKeys:['eff-dispatch-1']})),
  S('all-committed-none-apply',X({committedKeys:['eff-dispatch-1','eff-delivery-1']})),
  S('stale-epoch-fenced',X({currentEpoch:2,deliveries:[D('dispatch'),D('delivery',1,{epoch:2})]})),
  S('current-epoch-applies',X({currentEpoch:3,deliveries:[D('dispatch',1,{epoch:3})]})),
  S('crash-before-effect',X({crashPoint:'before-effect'})),
  S('atomic-crash-after-effect',X({crashPoint:'after-effect-before-commit'})),
  S('split-crash-duplicates-named',X({commitMode:'split-effect-then-dedup',
   crashPoint:'after-effect-before-commit'})),
  S('ack-lost-replay-deduped',X({crashPoint:'after-commit-before-ack'})),
  S('offset-before-process-named',X({commitMode:'offset-before-process',
   crashPoint:'after-effect-before-commit'})),
  S('external-idempotent-ok',X({sideEffectKind:'external-idempotent',
   guaranteeClaim:'exactly-once-effect'})),
  S('transactional-guarantee-ok',X({guaranteeClaim:'exactly-once-effect'})),
  S('dedup-retention-boundary',X({dedupRetentionHours:2160,dedupAgeHours:2160})),
  S('dedup-expired-reconciled',X({dedupAgeHours:721,reconciledBeforeReplay:true})),
  S('commander-summary',{exactly:{actor:'commander',type:'summary',purpose:'reg-exactly'}}),
  S('james-summary',{exactly:{actor:'james',type:'summary',purpose:'reg-exactly'}}),
  S('operator-summary',{exactly:{actor:'liudi-s4',type:'summary',purpose:'reg-exactly'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('duplicate-idempotent',X({priorExactlyRef:'exactly-1',
   priorDeliveries:[D('dispatch'),D('delivery')]})),
  S('registered-state-check',{...X(),registrations:regs(ALL)}),
  S('partial-three',X({deliveries:[D('archive'),D('query'),D('export')]})),
  S('fencing-reason',X({reason:'fencing-check'})),
  S('james-check-blocked',X({actor:'james'})),
  S('peer-check-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('deliveries-empty-blocked',X({deliveries:[]})),
  S('delivery-unknown-blocked',X({deliveries:[D('teleport')]})),
  S('producer-missing-blocked',X({deliveries:[D('dispatch',1,{producer:undefined})]})),
  S('epoch-zero-blocked',X({deliveries:[D('dispatch',1,{epoch:0})]})),
  S('epoch-fraction-blocked',X({deliveries:[D('dispatch',1,{epoch:1.5})]})),
  S('seq-zero-blocked',X({deliveries:[D('dispatch',0)]})),
  S('effect-key-missing-blocked',X({deliveries:[D('dispatch',1,{effectKey:undefined})]})),
  S('effect-key-reuse-blocked',X({deliveries:[D('dispatch'),D('delivery',1,{effectKey:'eff-dispatch-1'})]})),
  S('reason-missing-blocked',X({reason:undefined})),
  S('reason-invalid-blocked',X({reason:'bored'})),
  S('ref-missing-blocked',X({exactlyRef:undefined})),
  S('delivery-guarantee-blocked',X({guaranteeClaim:'exactly-once-delivery'})),
  S('split-guarantee-blocked',X({commitMode:'split-effect-then-dedup',
   guaranteeClaim:'exactly-once-effect'})),
  S('offset-guarantee-blocked',X({commitMode:'offset-before-process',
   guaranteeClaim:'exactly-once-effect'})),
  S('external-nonidempotent-guarantee-blocked',X({sideEffectKind:'external-nonidempotent',
   guaranteeClaim:'exactly-once-effect'})),
  S('commit-mode-invalid-blocked',X({commitMode:'yolo'})),
  S('crash-point-invalid-blocked',X({crashPoint:'whenever'})),
  S('side-effect-invalid-blocked',X({sideEffectKind:'magic'})),
  S('current-epoch-zero-blocked',X({currentEpoch:0})),
  S('retention-zero-blocked',X({dedupRetentionHours:0})),
  S('retention-over-blocked',X({dedupRetentionHours:2161})),
  S('dedup-expired-blocked',X({dedupAgeHours:721})),
  S('dedup-age-negative-blocked',X({dedupAgeHours:-1})),
  S('committed-keys-invalid-blocked',X({committedKeys:[42]})),
  S('delivery-over-cap-blocked',X({deliveries:Array.from({length:27},
   (_,i)=>D('dispatch',i+1))})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('ack-blocked',X({ack:true})),
  S('payload-body-blocked',X({payloadBody:{amount:1}})),
  S('true-deliver-blocked',X({deliverNow:true})),
  S('true-commit-blocked',X({commitNow:true})),
  S('true-execute-blocked',X({execute:true})),
  S('claim-exactly-blocked',{...X(),claim:'exactly-once'}),
  S('claim-delivered-blocked',{...X(),claim:'delivered'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('ref-reuse-different-deliveries-blocked',X({priorExactlyRef:'exactly-1',
   priorDeliveries:[D('archive')]})),
  S('summary-with-deliveries-blocked',{exactly:{actor:'james',type:'summary',
   purpose:'reg-exactly',deliveries:[D('dispatch')]}}),
  S('rate-over-cap-blocked',X({callCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})),
  S('purpose-missing-blocked',{exactly:{actor:'liudi-s4',type:'check',
   deliveries:[D('dispatch')],reason:'effect-once-check',exactlyRef:'exactly-1'}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('delivery-credential-blocked',X({deliveries:[D('dispatch',1,{secret:'x'})]})),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationExactlyOnce(){
 const specs=exactlyOnceSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const full=evaluateExactlyOnce({deliveries:ALL.map(s=>D(s))});
 const splitCrash=evaluateExactlyOnce({deliveries:[D('dispatch')],
  commitMode:'split-effect-then-dedup',crashPoint:'after-effect-before-commit'});
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-exactly-once-precondition-awaiting-exactly-once',
  exactlyGates:EXACTLY_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:EXACTLY_REASONS,commitModes:COMMIT_MODES,crashPoints:CRASH_POINTS,
  sideEffectKinds:SIDE_EFFECT_KINDS,
  policy:{dedupRetentionHours:DEDUP_RETENTION_HOURS,dedupRetentionMaxHours:DEDUP_RETENTION_MAX_HOURS,
   deliveryCap:DELIVERY_CAP,deliveryGuarantee:'at-least-once'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:EXACTLY_RATE_CAP,
   deliveryCap:DELIVERY_CAP,dedupRetentionHours:DEDUP_RETENTION_HOURS,
   dedupRetentionMaxHours:DEDUP_RETENTION_MAX_HOURS,
   dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   fullApply:full.planSize,fullDedup:full.deduped,fullFenced:full.fenced,
   fullEffectOnce:full.effectOnce,splitCrashEffectOnce:splitCrash.effectOnce,
   splitCrashReplayApplies:splitCrash.replayApplies,
   trueRegistered:0,trueDeliveries:0,trueCommits:0,trueExecutes:0,dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,delivered:false,committed:false,trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationExactlyOnce(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.deliveryCap!==26||t.dedupRetentionHours!==720||t.dedupRetentionMaxHours!==2160||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.fullApply!==13||t.fullDedup!==0||t.fullFenced!==0||t.fullEffectOnce!==true)e.push('full');
 if(t.splitCrashEffectOnce!==false||t.splitCrashReplayApplies!==1)e.push('split-crash');
 if(s.policy?.dedupRetentionHours!==720||s.policy?.deliveryGuarantee!=='at-least-once')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.orderedFingerprint))e.push('fingerprint-distinct');
 if(s.exactlyGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueDeliveries!==0||t.trueCommits!==0||t.trueExecutes!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.delivered!==false||s.committed!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==77)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-thirteen-apply-once');
  if(!f.valid||f.wouldApply!==13||f.wouldDedup!==0||f.effectOnce!==true||f.delivered!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-apply');
  if(g('first-two-apply').plan?.join()!=='dispatch:eff-dispatch-1,delivery:eff-delivery-1')e.push('first-two');
  const r=g('redelivery-deduped');
  if(r.wouldApply!==2||r.wouldDedup!==1||r.effectOnce!==true)e.push('redelivery');
  if(g('committed-replay-deduped').wouldApply!==1||g('committed-replay-deduped').wouldDedup!==1)e.push('committed-replay');
  if(g('all-committed-none-apply').wouldApply!==0||g('all-committed-none-apply').wouldDedup!==2)e.push('all-committed');
  const fe=g('stale-epoch-fenced');
  if(fe.wouldApply!==1||fe.wouldFence!==1)e.push('fenced');
  const cb=g('crash-before-effect');
  if(cb.replayApplies!==2||cb.effectOnce!==true)e.push('crash-before');
  const ac=g('atomic-crash-after-effect');
  if(ac.replayDeduped!==2||ac.replayApplies!==0||ac.effectOnce!==true)e.push('atomic-crash');
  const sc=g('split-crash-duplicates-named');
  if(!sc.valid||sc.replayApplies!==2||sc.effectOnce!==false||sc.outcome!=='split-crash-replay-duplicates-effect')e.push('split-crash-scene');
  if(g('ack-lost-replay-deduped').replayDeduped!==2||g('ack-lost-replay-deduped').effectOnce!==true)e.push('ack-lost');
  if(g('offset-before-process-named').effectOnce!==false)e.push('offset-named');
  if(g('transactional-guarantee-ok').valid!==true||g('external-idempotent-ok').valid!==true)e.push('guarantee-ok');
  if(g('dedup-expired-reconciled').valid!==true)e.push('expired-reconciled');
  if(g('james-summary').valid!==true||g('james-summary').wouldApply!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').wouldApply!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('effect-key-reuse-blocked').invalid?.some(x=>x==='effect-key-reuse-different-owner:eff-dispatch-1'))e.push('key-reuse-named');
  if(!g('delivery-guarantee-blocked').invalid?.some(x=>x==='delivery-exactly-once-impossible:exactly-once-delivery'))e.push('delivery-guarantee-named');
  if(!g('split-guarantee-blocked').invalid?.some(x=>x==='split-commit-cannot-guarantee-effect-once'))e.push('split-guarantee-named');
  if(!g('dedup-expired-blocked').invalid?.some(x=>x==='dedup-expired-replay-needs-reconcile'))e.push('expired-named');
  for(const n of ['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','deliveries-empty-blocked','delivery-unknown-blocked','producer-missing-blocked','epoch-zero-blocked','epoch-fraction-blocked','seq-zero-blocked','effect-key-missing-blocked','effect-key-reuse-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','delivery-guarantee-blocked','split-guarantee-blocked','offset-guarantee-blocked','external-nonidempotent-guarantee-blocked','commit-mode-invalid-blocked','crash-point-invalid-blocked','side-effect-invalid-blocked','current-epoch-zero-blocked','retention-zero-blocked','retention-over-blocked','dedup-expired-blocked','dedup-age-negative-blocked','committed-keys-invalid-blocked','delivery-over-cap-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-deliver-blocked','true-commit-blocked','true-execute-blocked','claim-exactly-blocked','claim-delivered-blocked','claim-closed-blocked','ref-reuse-different-deliveries-blocked','summary-with-deliveries-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','delivery-credential-blocked','upstream-invalid-blocked'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--deliver','--commit','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真投递不真提交不真执行不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationExactlyOnce();const errs=validateRegistrationExactlyOnce(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-exactly-once-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-exactly-once-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记恰好一次(一页,未发送)\n\n13单登记恰好一次效果:恰好一次席只认liudi-s4与指挥官、James只汇总,只保效果恰好一次不宣称投递恰好一次(投递只认至少一次加幂等消费),去重记录与效果须原子提交、分开提交崩在中间重放重复应用具名风险,偏移先提交后处理降为至多一次,纪元围栏挡僵尸生产者,效果键绑定单号与生产者序号换单复用整拒,外部非幂等副作用不保恰好一次,去重保留期默认720小时过期重放须先对账,载荷白名单7字段不带凭证与载荷本体,单次投递上限26条,夜里离线挂队。真登记0、真投递0、真提交0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。恰好一次齐≠已恰好一次≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
