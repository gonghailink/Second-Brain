// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记两阶段提交(twoPhaseSpecs真调用取规格分区依赖与参与者角色)+登记查询闸(registrationQueryGate真调用派生逐单状态)+分布式锁租约请求(席位/逐单获取续租释放写入尝试/租约TTL与栅栏令牌/安全宣称) ③输出 13单登记分布式锁租约规格(12字段含锁模式共享或排他)+锁租约闸判定(排他互斥共享兼容/租约到期才可接管/续租须在到期前/释放只认持锁者/栅栏令牌单调递增旧持锁者写入被栅栏挡/时钟漂移与分区下租约不作永久证明) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真加锁不真释放不真写入,锁租约齐≠已加锁≠已释放≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:两阶段提交只判投票决策与入疑阻塞、Saga只判枢轴补偿、乐观并发只判版本冲突、恰好一次只判消费去重——13单登记分布式锁租约面无一处实算:谁能拿排他锁谁只能共享、租约多久到期、持锁者暂停超时后别人接管旧持锁者醒来写入靠什么挡、续租晚了还算不算、非持锁者能不能释放、重入计数、宣称有租约就不用栅栏令牌或分区下仍安全或时钟零漂移怎样挡。同名件施工前文件0、开关账「ERP回执链派单登记分布式锁」命中0。本包真调用上游twoPhaseSpecs与registrationQueryGate派生状态,不复制两阶段/登记/查询判定、不改上游本体、不真加锁不真释放。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {twoPhaseSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-two-phase-commit-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,ATTEMPT_CAP=26,LOCK_RATE_CAP=10,TTL_MIN=5,TTL_MAX=300,TTL_DEFAULT=60;
export const LOCK_MODES=['shared','exclusive'],LOCK_ACTIONS=['acquire','renew','release','write'];
export const LOCK_REASONS=['acquire-check','contention-check','expiry-check','fencing-check','commander-order'];
export const SAFETY_CLAIMS=['fencing-required','no-fencing-needed','lease-is-proof-forever','partition-safe','clock-perfect'];
// 锁模式:query只读步只许共享锁,其余写步默认排他(共享只读获取亦可但不可写)
export const LOCK_MODE=s=>s==='query'?'shared':'exclusive';
export const LOCK_GATES=['分布式锁席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','排他锁互斥共享锁彼此兼容共享与排他互斥冲突获取排队不强占','租约TTL五至三百秒到期后才可被他人接管未到期不得抢锁','续租只认持锁者且须在到期前到期后续租具名租约已失','释放只认持锁者非持锁者释放具名拒绝不解他人锁','栅栏令牌每次排他接管单调递增旧持锁者低令牌写入被栅栏挡','写入只认未到期排他持锁者且令牌对版共享持锁写入整拒','重入获取计数释放须对等次数未全释放锁仍持有','宣称有租约不用栅栏令牌整拒租约不是永久所有权证明','宣称分区下租约仍安全或时钟零漂移整拒暂停与漂移须栅栏兜底','尝试集未知单动作非法模式不对版TTL越界时间倒退整拒','载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体单次尝试上限26限速10夜里离线挂队不真加锁不产生ack不删原件不覆盖'];
export function lockLeaseSpecs(){
 return twoPhaseSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,twoPhaseFingerprint:s.fingerprint,
  lockMode:LOCK_MODE(s.step),
  fingerprint:sha('reg-lock-lease:'+s.step+':'+s.fingerprint+':'+LOCK_MODE(s.step))}));}
// 纯判定:尝试序列=>逐尝试结果。到期以尝试时刻atSec为准(租约到期时刻<=atSec视为已失);
// 排他接管栅栏令牌递增,旧持锁者低令牌写入具名stale-fenced;共享不递增令牌且不可写
export function evaluateLockLease(attempts=[]){
 const state=new Map(); // step -> {holders:Map holder->{mode,token,expiry,depth},fencing}
 const st=step=>{if(!state.has(step))state.set(step,{holders:new Map(),fencing:0});return state.get(step);};
 const out=[];let granted=0,denied=0,renewed=0,released=0,writesAccepted=0,writesRejected=0,
  staleFenced=0,takeovers=0,queued=0;
 for(const a of attempts){
  const s=st(a.step),at=a.atSec??0,ttl=a.ttlSec??TTL_DEFAULT;
  const expired=[...s.holders.entries()].filter(([,h])=>h.expiry<=at);
  const push=(result,token=null)=>out.push({step:a.step,holder:a.holder,action:a.action,result,token});
  if(a.action==='acquire'){
   const mode=a.mode||LOCK_MODE(a.step),mine=s.holders.get(a.holder);
   if(mine&&mine.expiry>at&&mine.mode===mode){mine.depth++;mine.expiry=at+ttl;granted++;push('reentrant-granted',mine.token);continue;}
   for(const [h] of expired)s.holders.delete(h);
   const holders=[...s.holders.values()];
   const conflict=mode==='exclusive'?holders.length>0:holders.some(h=>h.mode==='exclusive');
   if(conflict){denied++;queued++;push('denied-held');continue;}
   const takeover=expired.some(([h])=>h!==a.holder);
   if(mode==='exclusive')s.fencing++;
   const token=mode==='exclusive'?s.fencing:s.fencing;
   s.holders.set(a.holder,{mode,token,expiry:at+ttl,depth:1});
   granted++;if(takeover)takeovers++;
   push(takeover?'granted-after-expiry-takeover':'granted',token);continue;}
  if(a.action==='renew'){
   const mine=s.holders.get(a.holder);
   if(mine&&mine.expiry>at){mine.expiry=at+ttl;renewed++;push('renewed',mine.token);}
   else{denied++;push('renew-denied-lease-lost');}continue;}
  if(a.action==='release'){
   const mine=s.holders.get(a.holder);
   if(mine&&mine.expiry>at){mine.depth--;if(mine.depth<=0)s.holders.delete(a.holder);
    released++;push('released',mine.token);}
   else{denied++;push('release-denied-non-holder');}continue;}
  if(a.action==='write'){
   const mine=s.holders.get(a.holder),tok=a.fencingToken;
   if(tok!==undefined&&tok<s.fencing){writesRejected++;staleFenced++;push('write-rejected-stale-fenced',tok);}
   else if(!mine||mine.expiry<=at){writesRejected++;push('write-rejected-lease-expired');}
   else if(mine.mode!=='exclusive'){writesRejected++;push('write-rejected-shared-lock',mine.token);}
   else if(tok!==undefined&&tok!==mine.token){writesRejected++;staleFenced++;push('write-rejected-stale-fenced',tok);}
   else{writesAccepted++;push('write-accepted',mine.token);}continue;}
  denied++;push('denied-unknown-action');}
 const finalHolders=[...state.entries()].flatMap(([step,s])=>
  [...s.holders.entries()].map(([holder,h])=>({step,holder,mode:h.mode,token:h.token,expiry:h.expiry,depth:h.depth})));
 return {attempts:out,granted,denied,renewed,released,writesAccepted,writesRejected,
  staleFenced,takeovers,queued,finalHolders,finalHolderCount:finalHolders.length,
  fencingByStep:Object.fromEntries([...state.entries()].map(([k,s])=>[k,s.fencing]))};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-distributed-lock-lease',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-lock',queryRef:'lock-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
export function registrationLockLeaseGate(input={}){
 const invalid=[];const specs=lockLeaseSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.lock||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('lock-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const attempts=x.type==='check'?(x.attempts||[]):[];
 if(x.type==='summary'&&x.attempts&&x.attempts.length)invalid.push('summary-with-attempts');
 if((x.callCount??1)>LOCK_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.lockNow)invalid.push('true-lock-blocked');
 if(x.acquireNow)invalid.push('true-acquire-blocked');
 if(x.releaseNow)invalid.push('true-release-blocked');
 if(x.writeNow)invalid.push('true-write-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('lock-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-lock-blocked');
 // 安全宣称:租约不替代栅栏、不是永久证明、分区与时钟漂移下不自证安全
 if(x.safetyClaim&&!SAFETY_CLAIMS.includes(x.safetyClaim))
  invalid.push('safety-claim-invalid:'+x.safetyClaim);
 if(x.safetyClaim==='no-fencing-needed')invalid.push('no-fencing-claim-blocked');
 if(x.safetyClaim==='lease-is-proof-forever')invalid.push('lease-forever-claim-blocked');
 if(x.safetyClaim==='partition-safe')invalid.push('partition-safe-claim-blocked');
 if(x.safetyClaim==='clock-perfect')invalid.push('clock-perfect-claim-blocked');
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!LOCK_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.lockRef)invalid.push('lock-ref-missing');}
 if(attempts.length>ATTEMPT_CAP)invalid.push('attempt-over-cap:'+attempts.length);
 let prevAt=-Infinity;
 for(const a of attempts){
  if(!byStep[a.step]){invalid.push('attempt-step-unknown:'+a.step);continue;}
  if(!a.holder||typeof a.holder!=='string')invalid.push('attempt-holder-missing:'+a.step);
  if(!LOCK_ACTIONS.includes(a.action))invalid.push('attempt-action-invalid:'+a.step+':'+a.action);
  const mode=a.mode||LOCK_MODE(a.step);
  if(!LOCK_MODES.includes(mode))invalid.push('attempt-mode-invalid:'+a.step+':'+mode);
  else if(byStep[a.step].lockMode==='shared'&&mode==='exclusive')
   invalid.push('readonly-step-exclusive-lock:'+a.step);
  if(a.ttlSec!==undefined&&(!Number.isInteger(a.ttlSec)||a.ttlSec<TTL_MIN||a.ttlSec>TTL_MAX))
   invalid.push('ttl-out-of-range:'+a.step+':'+a.ttlSec);
  const at=a.atSec??0;
  if(typeof at!=='number'||at<0)invalid.push('attempt-time-invalid:'+a.step);
  else if(at<prevAt)invalid.push('attempt-time-regression:'+a.step);
  prevAt=Math.max(prevAt,at);
  if(a.fencingToken!==undefined&&(!Number.isInteger(a.fencingToken)||a.fencingToken<0))
   invalid.push('fencing-token-invalid:'+a.step);}
 let duplicate=0;
 const sig=v=>JSON.stringify(v||[]);
 if(x.priorLockRef&&x.lockRef&&x.priorLockRef===x.lockRef){
  if(x.priorAttempts&&sig(x.priorAttempts)!==sig(attempts))invalid.push('lock-ref-reuse-different-attempts');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={attempts:[],granted:0,denied:0,renewed:0,released:0,writesAccepted:0,writesRejected:0,
  staleFenced:0,takeovers:0,queued:0,finalHolders:[],finalHolderCount:0,fencingByStep:{}};
 if(valid&&!queuedNight&&x.type==='check')ev=evaluateLockLease(attempts);
 const validFinal=invalid.length===0;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  matched:validFinal?attempts.length:0,reason:validFinal?(x.reason||null):null,
  results:validFinal?ev.attempts:[],granted:validFinal?ev.granted:0,denied:validFinal?ev.denied:0,
  renewed:validFinal?ev.renewed:0,released:validFinal?ev.released:0,
  writesAccepted:validFinal?ev.writesAccepted:0,writesRejected:validFinal?ev.writesRejected:0,
  staleFenced:validFinal?ev.staleFenced:0,takeovers:validFinal?ev.takeovers:0,
  queuedAttempts:validFinal?ev.queued:0,finalHolders:validFinal?ev.finalHolders:[],
  finalHolderCount:validFinal?ev.finalHolderCount:0,
  duplicate:validFinal?duplicate:0,attemptCount:validFinal?attempts.length:0,
  totalSlips:13,expectedReceipts:483,
  partialLock:validFinal&&attempts.length>0&&new Set(attempts.map(a=>a.step)).size<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  lockExecuted:false,locked:false,releasedLock:false,written:false,executed:false,registered:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,
  trueLedgerConnected:false,deleted:false,executable:false};}
const ALL=lockLeaseSpecs().map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const A=(step,holder,action='acquire',extra={})=>({step,holder,action,...extra});
const ALL_ACQ=ALL.map(st=>A(st,'liudi-s4'));
const X=(extra={})=>({lock:{actor:'liudi-s4',type:'check',purpose:'reg-lock',
 attempts:ALL_ACQ,reason:'acquire-check',lockRef:'lock-1',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationLockLeaseGate(input)});
 return [S('all-acquire',X()),
  S('contention-denied',X({attempts:[A('audit','liudi-s4'),A('audit','liudi-s1')],reason:'contention-check'})),
  S('shared-compatible',X({attempts:[A('query','liudi-s4'),A('query','liudi-s1')]})),
  S('shared-exclusive-conflict',X({attempts:[A('audit','liudi-s4','acquire',{mode:'shared'}),
   A('audit','liudi-s1')],reason:'contention-check'})),
  S('expiry-takeover',X({attempts:[A('audit','liudi-s4','acquire',{ttlSec:5,atSec:0}),
   A('audit','liudi-s1','acquire',{atSec:10})],reason:'expiry-check'})),
  S('stale-holder-fenced',X({attempts:[A('audit','liudi-s4','acquire',{ttlSec:5,atSec:0}),
   A('audit','liudi-s1','acquire',{atSec:10}),
   A('audit','liudi-s4','write',{atSec:11,fencingToken:1})],reason:'fencing-check',
   safetyClaim:'fencing-required'})),
  S('renew-extends',X({attempts:[A('audit','liudi-s4','acquire',{ttlSec:10,atSec:0}),
   A('audit','liudi-s4','renew',{ttlSec:10,atSec:8}),
   A('audit','liudi-s1','acquire',{atSec:15})],reason:'expiry-check'})),
  S('renew-after-expiry-denied',X({attempts:[A('audit','liudi-s4','acquire',{ttlSec:5,atSec:0}),
   A('audit','liudi-s4','renew',{atSec:9})],reason:'expiry-check'})),
  S('release-then-acquire',X({attempts:[A('audit','liudi-s4'),
   A('audit','liudi-s4','release'),A('audit','liudi-s1')]})),
  S('non-holder-release-denied',X({attempts:[A('audit','liudi-s4'),
   A('audit','liudi-s1','release')],reason:'contention-check'})),
  S('write-by-holder',X({attempts:[A('audit','liudi-s4'),
   A('audit','liudi-s4','write',{fencingToken:1})],reason:'fencing-check'})),
  S('shared-write-rejected',X({attempts:[A('audit','liudi-s4','acquire',{mode:'shared'}),
   A('audit','liudi-s4','write')],reason:'fencing-check'})),
  S('reentrant-holds',X({attempts:[A('audit','liudi-s4'),A('audit','liudi-s4'),
   A('audit','liudi-s4','release'),A('audit','liudi-s1')],reason:'contention-check'})),
  S('fencing-required-claim',X({safetyClaim:'fencing-required',reason:'fencing-check'})),
  S('commander-summary',{lock:{actor:'commander',type:'summary',purpose:'reg-lock'}}),
  S('james-summary',{lock:{actor:'james',type:'summary',purpose:'reg-lock'}}),
  S('operator-summary',{lock:{actor:'liudi-s4',type:'summary',purpose:'reg-lock'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('duplicate-idempotent',X({priorLockRef:'lock-1',priorAttempts:ALL_ACQ})),
  S('registered-state-check',{...X(),registrations:regs(ALL)}),
  S('james-check-blocked',X({actor:'james'})),
  S('peer-check-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('attempt-step-unknown-blocked',X({attempts:[A('teleport','liudi-s4')]})),
  S('attempt-action-invalid-blocked',X({attempts:[A('audit','liudi-s4','steal')]})),
  S('attempt-mode-invalid-blocked',X({attempts:[A('audit','liudi-s4','acquire',{mode:'magic'})]})),
  S('readonly-exclusive-blocked',X({attempts:[A('query','liudi-s4','acquire',{mode:'exclusive'})]})),
  S('attempt-holder-missing-blocked',X({attempts:[{step:'audit',action:'acquire'}]})),
  S('ttl-too-small-blocked',X({attempts:[A('audit','liudi-s4','acquire',{ttlSec:1})]})),
  S('ttl-too-large-blocked',X({attempts:[A('audit','liudi-s4','acquire',{ttlSec:3600})]})),
  S('ttl-non-integer-blocked',X({attempts:[A('audit','liudi-s4','acquire',{ttlSec:30.5})]})),
  S('time-regression-blocked',X({attempts:[A('audit','liudi-s4','acquire',{atSec:10}),
   A('export','liudi-s4','acquire',{atSec:5})]})),
  S('time-negative-blocked',X({attempts:[A('audit','liudi-s4','acquire',{atSec:-1})]})),
  S('fencing-token-invalid-blocked',X({attempts:[A('audit','liudi-s4','write',{fencingToken:-1})]})),
  S('attempt-over-cap-blocked',X({attempts:Array.from({length:27},()=>A('audit','liudi-s4'))})),
  S('reason-missing-blocked',X({reason:undefined})),
  S('reason-invalid-blocked',X({reason:'bored'})),
  S('ref-missing-blocked',X({lockRef:undefined})),
  S('no-fencing-claim-blocked',X({safetyClaim:'no-fencing-needed'})),
  S('lease-forever-claim-blocked',X({safetyClaim:'lease-is-proof-forever'})),
  S('partition-safe-claim-blocked',X({safetyClaim:'partition-safe'})),
  S('clock-perfect-claim-blocked',X({safetyClaim:'clock-perfect'})),
  S('safety-claim-invalid-blocked',X({safetyClaim:'magic'})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('ack-blocked',X({ack:true})),
  S('payload-body-blocked',X({payloadBody:{amount:1}})),
  S('true-lock-blocked',X({lockNow:true})),
  S('true-acquire-blocked',X({acquireNow:true})),
  S('true-release-blocked',X({releaseNow:true})),
  S('true-write-blocked',X({writeNow:true})),
  S('claim-locked-blocked',{...X(),claim:'locked'}),
  S('claim-released-blocked',{...X(),claim:'released'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('ref-reuse-different-attempts-blocked',X({priorLockRef:'lock-1',
   priorAttempts:[A('audit','liudi-s4')]})),
  S('summary-with-attempts-blocked',{lock:{actor:'james',type:'summary',
   purpose:'reg-lock',attempts:ALL_ACQ}}),
  S('rate-over-cap-blocked',X({callCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})),
  S('purpose-missing-blocked',{lock:{actor:'liudi-s4',type:'check',
   attempts:ALL_ACQ,reason:'acquire-check',lockRef:'lock-1'}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationLockLease(){
 const specs=lockLeaseSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const all=evaluateLockLease(ALL_ACQ);
 const contention=evaluateLockLease([A('audit','liudi-s4'),A('audit','liudi-s1')]);
 const shared=evaluateLockLease([A('query','liudi-s4'),A('query','liudi-s1')]);
 const takeover=evaluateLockLease([A('audit','liudi-s4','acquire',{ttlSec:5,atSec:0}),
  A('audit','liudi-s1','acquire',{atSec:10}),
  A('audit','liudi-s4','write',{atSec:11,fencingToken:1})]);
 const renew=evaluateLockLease([A('audit','liudi-s4','acquire',{ttlSec:10,atSec:0}),
  A('audit','liudi-s4','renew',{ttlSec:10,atSec:8}),
  A('audit','liudi-s1','acquire',{atSec:15})]);
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-distributed-lock-lease-precondition-awaiting-lock-lease',
  lockGates:LOCK_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:LOCK_REASONS,modes:LOCK_MODES,actions:LOCK_ACTIONS,
  policy:{ttlRangeSec:[TTL_MIN,TTL_MAX],ttlDefaultSec:TTL_DEFAULT,
   fencing:'monotonic-on-exclusive-takeover',staleWrite:'rejected-by-fencing-token',
   release:'holder-only',renew:'holder-before-expiry-only',
   leaseProof:'not-forever-partition-and-clock-skew-need-fencing'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:LOCK_RATE_CAP,
   attemptCap:ATTEMPT_CAP,dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   exclusiveSteps:specs.filter(s=>s.lockMode==='exclusive').length,
   sharedSteps:specs.filter(s=>s.lockMode==='shared').length,
   allGranted:all.granted,allDenied:all.denied,allFinalHolders:all.finalHolderCount,
   contentionGranted:contention.granted,contentionDenied:contention.denied,contentionQueued:contention.queued,
   sharedGranted:shared.granted,sharedDenied:shared.denied,
   takeoverGranted:takeover.granted,takeovers:takeover.takeovers,
   takeoverFencing:takeover.fencingByStep.audit,staleFenced:takeover.staleFenced,
   takeoverWritesRejected:takeover.writesRejected,
   renewRenewed:renew.renewed,renewDenied:renew.denied,
   trueRegistered:0,trueLocks:0,trueAcquires:0,trueReleases:0,trueWrites:0,trueExecutes:0,
   dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,lockExecuted:false,locked:false,releasedLock:false,written:false,
  trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationLockLease(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.attemptCap!==26||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.exclusiveSteps!==12||t.sharedSteps!==1)e.push('modes');
 if(t.allGranted!==13||t.allDenied!==0||t.allFinalHolders!==13)e.push('all-acquire');
 if(t.contentionGranted!==1||t.contentionDenied!==1||t.contentionQueued!==1)e.push('contention');
 if(t.sharedGranted!==2||t.sharedDenied!==0)e.push('shared');
 if(t.takeoverGranted!==2||t.takeovers!==1||t.takeoverFencing!==2||t.staleFenced!==1||t.takeoverWritesRejected!==1)e.push('takeover-fencing');
 if(t.renewRenewed!==1||t.renewDenied!==1)e.push('renew');
 if(s.policy?.fencing!=='monotonic-on-exclusive-takeover'||s.policy?.release!=='holder-only')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.twoPhaseFingerprint))e.push('fingerprint-distinct');
 if(s.lockGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueLocks!==0||t.trueAcquires!==0||t.trueReleases!==0||t.trueWrites!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.lockExecuted!==false||s.locked!==false||s.releasedLock!==false||s.written!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-acquire');
  if(!f.valid||f.granted!==13||f.denied!==0||f.finalHolderCount!==13||f.locked!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-scene');
  if(g('contention-denied').denied!==1||g('contention-denied').queuedAttempts!==1)e.push('contention-scene');
  if(g('shared-compatible').granted!==2)e.push('shared-scene');
  if(g('shared-exclusive-conflict').denied!==1)e.push('shared-exclusive-scene');
  const tk=g('expiry-takeover');
  if(tk.takeovers!==1||tk.results[1].token!==2)e.push('takeover-scene');
  const sf=g('stale-holder-fenced');
  if(sf.staleFenced!==1||sf.writesRejected!==1||sf.results[2].result!=='write-rejected-stale-fenced')e.push('fenced-scene');
  if(g('renew-extends').renewed!==1||g('renew-extends').denied!==1)e.push('renew-scene');
  if(g('renew-after-expiry-denied').results[1].result!=='renew-denied-lease-lost')e.push('renew-lost-scene');
  if(g('non-holder-release-denied').results[1].result!=='release-denied-non-holder')e.push('non-holder-scene');
  if(g('write-by-holder').writesAccepted!==1)e.push('write-scene');
  if(g('shared-write-rejected').writesRejected!==1)e.push('shared-write-scene');
  if(g('reentrant-holds').finalHolderCount!==1||g('reentrant-holds').denied!==1)e.push('reentrant-scene');
  if(g('james-summary').valid!==true||g('james-summary').granted!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').granted!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('no-fencing-claim-blocked').invalid?.some(x=>x==='no-fencing-claim-blocked'))e.push('no-fencing-named');
  if(!g('partition-safe-claim-blocked').invalid?.some(x=>x==='partition-safe-claim-blocked'))e.push('partition-named');
  if(!g('ttl-too-large-blocked').invalid?.some(x=>x.startsWith('ttl-out-of-range')))e.push('ttl-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','attempt-step-unknown-blocked','attempt-action-invalid-blocked','attempt-mode-invalid-blocked','readonly-exclusive-blocked','attempt-holder-missing-blocked','ttl-too-small-blocked','ttl-too-large-blocked','ttl-non-integer-blocked','time-regression-blocked','time-negative-blocked','fencing-token-invalid-blocked','attempt-over-cap-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','no-fencing-claim-blocked','lease-forever-claim-blocked','partition-safe-claim-blocked','clock-perfect-claim-blocked','safety-claim-invalid-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-lock-blocked','true-acquire-blocked','true-release-blocked','true-write-blocked','claim-locked-blocked','claim-released-blocked','claim-closed-blocked','ref-reuse-different-attempts-blocked','summary-with-attempts-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=22+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--lock','--acquire','--release','--write-lock','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真加锁不真释放不真写入不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationLockLease();const errs=validateRegistrationLockLease(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-distributed-lock-lease-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-distributed-lock-lease-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记分布式锁租约(一页,未发送)\n\n13单登记分布式锁租约:席只认liudi-s4与指挥官、James只汇总,写步12排他互斥、只读query共享兼容,租约TTL五至三百秒到期才可接管,续租只认持锁者且在到期前,释放只认持锁者,栅栏令牌接管单调递增旧持锁者低令牌写入被挡,宣称不用栅栏/租约永久证明/分区安全/时钟零漂移整拒,载荷白名单7字段,单次尝试上限26,夜里离线挂队。真登记0、真加锁0、真释放0、真写入0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。锁租约齐≠已加锁≠已释放≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
