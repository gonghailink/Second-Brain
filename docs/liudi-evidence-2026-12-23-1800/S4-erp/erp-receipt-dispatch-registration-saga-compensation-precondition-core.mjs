// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记CQRS投影(cqrsProjectionSpecs真调用取规格分区依赖)+登记查询闸(registrationQueryGate真调用派生逐单状态)+Saga请求(席位/协调模式编排或编舞/已完成步集/失败步与尝试次数/补偿失败集/语义锁与隔离宣称) ③输出 13单登记Saga规格(12字段含步类别可补偿/枢轴/可重试)+Saga闸判定(枢轴前失败向后语义补偿逆序/枢轴已过只许向前恢复重试禁止补偿/补偿失败停序升级不跳过/语义锁待定态可见不冒充隔离/编舞循环依赖与编排单点须声明) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真执行Saga不真补偿,Saga齐≠已执行≠已补偿≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:补偿只判取消闭包内已完成单逆拓扑语义补偿、CQRS只判读模型投影、事件溯源只判流重放、恰好一次只判消费去重——13单登记长事务Saga面无一处实算:十三步长事务哪步是枢轴(过了就不能回头)、枢轴前失败向后补偿还是向前重试、枢轴后失败还能不能补偿还是只许向前恢复、枢轴步本身失败算过没过、可重试步重试耗尽升级还是回滚、补偿本身失败停序还是跳过、中间待定态被别人读到脏读怎样用语义锁具名、宣称强隔离怎样挡、编排与编舞各自代价(编排单点/编舞循环依赖)怎样声明。同名件施工前文件0、开关账「ERP回执链派单登记Saga」命中0。本包真调用上游cqrsProjectionSpecs与registrationQueryGate派生状态,不复制补偿/CQRS/登记/查询判定、不改上游本体、不真执行不真补偿。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {cqrsProjectionSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-cqrs-projection-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,STEP_CAP=13,SAGA_RATE_CAP=10;
export const PIVOT_STEP='reconciliation',MAX_FORWARD_ATTEMPTS=3,MAX_COMPENSATION_ATTEMPTS=3;
export const SAGA_REASONS=['forward-check','backward-compensation-check','pivot-check','isolation-check','commander-order'];
export const COORDINATION_MODES=['orchestration','choreography'];
// 步类别:compensable枢轴前可语义补偿/pivot枢轴步过了不回头/retriable枢轴后只许向前重试
export const STEP_CLASS={dispatch:'compensable',delivery:'compensable',arrival:'compensable',
 confirmation:'compensable',return:'compensable',archive:'compensable',query:'compensable',
 export:'compensable',import:'compensable',audit:'compensable',retention:'compensable',
 reconciliation:'pivot','close-check':'retriable'};
export const SAGA_GATES=['Saga席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','十三步长事务枢轴步reconciliation钉版枢轴前可补偿枢轴后不回头','枢轴前失败向后语义补偿已完成可补偿步逆序逐单只读步noop','枢轴已完成后再失败只许向前恢复重试宣称补偿回滚整拒','枢轴步本身失败未完成算未过枢轴向后补偿不冒充已过','可重试步向前重试上限3次耗尽升级具名不回滚不静默放弃','补偿本身失败停序升级后续补偿待定不跳过不乱序','中间待定态语义锁具名可见宣称强隔离或无脏读整拒','编排模式协调者单点须声明编舞模式循环依赖须声明不冒充无代价','步集未知重复超限整拒失败步不在已完成集外宣称矛盾整拒','载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体单次步上限13限速10夜里离线挂队','不真执行Saga不真补偿不产生ack不删原件不覆盖'];
export function sagaSpecs(){
 return cqrsProjectionSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,cqrsFingerprint:s.fingerprint,
  sagaClass:STEP_CLASS[s.step],
  fingerprint:sha('reg-saga:'+s.step+':'+s.fingerprint+':'+STEP_CLASS[s.step])}));}
// 纯判定:枢轴决策。枢轴未过+失败=>向后补偿(逆序,补偿失败停序);枢轴已过+失败=>向前恢复(重试耗尽升级);无失败全完成=>向前完成
export function evaluateSaga({completed=[],failedStep=null,compensationFailures=[],forwardAttempts=0}={}){
 const specs=sagaSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 const done=new Set(completed.filter(st=>byStep[st]));
 const pivotDone=done.has(PIVOT_STEP);
 const pendingVisible=done.size>0&&done.size<13;
 if(!failedStep){
  const allDone=done.size===13;
  return {outcome:allDone?'completed-forward':'in-progress',pivotDone,forwardDone:done.size,
   compensate:[],compensatedNoop:[],compensationPending:[],compensationHaltedAt:null,
   retrySteps:specs.filter(s=>!done.has(s.step)).map(s=>s.step),
   escalationRequired:false,compensationForbidden:pivotDone,pendingVisible:pendingVisible&&!allDone};}
 if(pivotDone){
  const retrySteps=specs.filter(s=>!done.has(s.step)).map(s=>s.step);
  const exhausted=forwardAttempts>=MAX_FORWARD_ATTEMPTS;
  return {outcome:exhausted?'forward-escalation-required':'forward-recovery',pivotDone,
   forwardDone:done.size,compensate:[],compensatedNoop:[],compensationPending:[],
   compensationHaltedAt:null,retrySteps,escalationRequired:exhausted,
   compensationForbidden:true,pendingVisible:true};}
 const plan=[...done].filter(st=>byStep[st].sagaClass==='compensable')
  .sort((a,b)=>byStep[b].seq-byStep[a].seq);
 const failSet=new Set(compensationFailures);
 const compensate=[],compensationPending=[];let haltedAt=null;
 for(const st of plan){
  if(haltedAt){compensationPending.push(st);continue;}
  if(failSet.has(st)){haltedAt=st;compensationPending.push(st);continue;}
  compensate.push(st);}
 return {outcome:haltedAt?'backward-compensation-halted':'backward-compensation',pivotDone,
  forwardDone:done.size,compensate,
  compensatedNoop:compensate.filter(st=>st==='query'),
  compensationPending,compensationHaltedAt:haltedAt,retrySteps:[],
  escalationRequired:!!haltedAt,compensationForbidden:false,pendingVisible:true};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-saga-compensation',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-saga',queryRef:'saga-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
export function registrationSagaGate(input={}){
 const invalid=[];const specs=sagaSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.saga||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('saga-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const completedSteps=x.type==='check'?(x.completedSteps||[]):[];
 if(x.type==='summary'&&x.completedSteps&&x.completedSteps.length)invalid.push('summary-with-steps');
 if((x.callCount??1)>SAGA_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.executeNow)invalid.push('true-execute-blocked');
 if(x.compensateNow)invalid.push('true-compensate-blocked');
 if(x.rollbackNow)invalid.push('true-rollback-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('saga-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-saga-blocked');
 const mode=x.coordinationMode||'orchestration';
 if(!COORDINATION_MODES.includes(mode))invalid.push('coordination-mode-invalid:'+mode);
 if(mode==='orchestration'&&x.coordinationClaim==='no-single-point')
  invalid.push('orchestration-single-point-claim-blocked');
 if(mode==='choreography'&&x.coordinationClaim==='no-cyclic-dependency')
  invalid.push('choreography-cyclic-claim-blocked');
 if(x.coordinationClaim&&!['no-single-point','no-cyclic-dependency','cost-declared'].includes(x.coordinationClaim))
  invalid.push('coordination-claim-invalid:'+x.coordinationClaim);
 // 隔离宣称:Saga无强隔离,中间态可见
 if(x.isolationClaim&&!['semantic-lock-disclosed','strong-isolation','no-dirty-read'].includes(x.isolationClaim))
  invalid.push('isolation-claim-invalid:'+x.isolationClaim);
 if(x.isolationClaim==='strong-isolation')invalid.push('strong-isolation-claim-blocked');
 if(x.isolationClaim==='no-dirty-read')invalid.push('no-dirty-read-claim-blocked');
 if(x.pivotStep&&x.pivotStep!==PIVOT_STEP)invalid.push('pivot-step-drift:'+x.pivotStep);
 const forwardAttempts=x.forwardAttempts??0;
 if(!Number.isInteger(forwardAttempts)||forwardAttempts<0)
  invalid.push('forward-attempts-invalid:'+x.forwardAttempts);
 const compensationFailures=x.compensationFailures||[];
 if(!Array.isArray(compensationFailures))invalid.push('compensation-failures-invalid');
 else for(const st of compensationFailures)
  if(!byStep[st])invalid.push('compensation-failure-step-unknown:'+st);
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!SAGA_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.sagaRef)invalid.push('saga-ref-missing');}
 if(completedSteps.length>STEP_CAP)invalid.push('step-over-cap:'+completedSteps.length);
 const seen=new Set();
 for(const st of completedSteps){
  if(!byStep[st])invalid.push('completed-step-unknown:'+st);
  if(seen.has(st))invalid.push('completed-step-duplicate:'+st);
  seen.add(st);}
 const failedStep=x.failedStep||null;
 if(failedStep&&!byStep[failedStep])invalid.push('failed-step-unknown:'+failedStep);
 if(failedStep&&seen.has(failedStep))invalid.push('failed-step-already-completed:'+failedStep);
 // 前置依赖:已完成步的依赖须已完成(乱序完成宣称整拒),失败步依赖须已完成才谈得上失败
 for(const st of seen)for(const d of byStep[st]?.deps||[])
  if(!seen.has(d))invalid.push('completed-dep-missing:'+st+':'+d);
 if(failedStep&&byStep[failedStep])for(const d of byStep[failedStep].deps)
  if(!seen.has(d))invalid.push('failed-dep-missing:'+failedStep+':'+d);
 let duplicate=0;
 const sig=ss=>JSON.stringify([...(ss||[])].sort());
 if(x.priorSagaRef&&x.sagaRef&&x.priorSagaRef===x.sagaRef){
  if(x.priorCompletedSteps&&sig(x.priorCompletedSteps)!==sig(completedSteps))
   invalid.push('saga-ref-reuse-different-steps');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={outcome:null,pivotDone:false,forwardDone:0,compensate:[],compensatedNoop:[],
  compensationPending:[],compensationHaltedAt:null,retrySteps:[],escalationRequired:false,
  compensationForbidden:false,pendingVisible:false};
 if(valid&&!queuedNight&&x.type==='check')
  ev=evaluateSaga({completed:completedSteps,failedStep,compensationFailures,forwardAttempts});
 // 枢轴后补偿宣称整拒;枢轴前向前恢复宣称整拒
 if(valid&&x.type==='check'&&x.recoveryClaim==='compensate'&&ev.pivotDone)
  invalid.push('compensate-claim-after-pivot-blocked');
 if(valid&&x.type==='check'&&x.recoveryClaim==='forward-only'&&failedStep&&!ev.pivotDone)
  invalid.push('forward-only-claim-before-pivot-blocked');
 if(x.recoveryClaim&&!['compensate','forward-only','decision-by-pivot'].includes(x.recoveryClaim))
  invalid.push('recovery-claim-invalid:'+x.recoveryClaim);
 const validFinal=invalid.length===0;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  matched:validFinal?completedSteps.length:0,reason:validFinal?(x.reason||null):null,
  coordinationMode:validFinal?mode:null,pivotStep:PIVOT_STEP,
  outcome:validFinal?ev.outcome:null,pivotDone:validFinal?ev.pivotDone:false,
  forwardDone:validFinal?ev.forwardDone:0,
  compensate:validFinal?ev.compensate:[],compensatedNoop:validFinal?ev.compensatedNoop:[],
  compensationPending:validFinal?ev.compensationPending:[],
  compensationHaltedAt:validFinal?ev.compensationHaltedAt:null,
  retrySteps:validFinal?ev.retrySteps:[],
  escalationRequired:validFinal?ev.escalationRequired:false,
  compensationForbidden:validFinal?ev.compensationForbidden:false,
  pendingVisible:validFinal?ev.pendingVisible:false,
  semanticLock:validFinal&&ev.pendingVisible?'pending-state-visible':null,
  duplicate:validFinal?duplicate:0,
  stepCount:validFinal?ev.forwardDone:0,totalSlips:13,expectedReceipts:483,
  partialSaga:validFinal&&ev.forwardDone>0&&ev.forwardDone<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  sagaExecuted:false,compensated:false,rolledBack:false,executed:false,registered:false,dispatched:0,counted:0,
  closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,trueLedgerConnected:false,
  deleted:false,executable:false};}
const ALL=sagaSpecs().map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const PRE=ALL.slice(0,11); // 枢轴前11步
const X=(extra={})=>({saga:{actor:'liudi-s4',type:'check',purpose:'reg-saga',
 completedSteps:PRE,failedStep:'reconciliation',reason:'backward-compensation-check',
 sagaRef:'saga-1',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationSagaGate(input)});
 return [S('pivot-fails-backward-compensate',X()),
  S('early-failure-backward',X({completedSteps:ALL.slice(0,3),failedStep:'confirmation'})),
  S('pivot-done-forward-recovery',X({completedSteps:ALL.slice(0,12),failedStep:'close-check',
   reason:'forward-check',recoveryClaim:'forward-only'})),
  S('pivot-done-attempts-exhausted-escalate',X({completedSteps:ALL.slice(0,12),
   failedStep:'close-check',forwardAttempts:3,reason:'forward-check'})),
  S('all-completed-forward',X({completedSteps:ALL,failedStep:null,reason:'forward-check'})),
  S('in-progress-pending-visible',X({completedSteps:ALL.slice(0,5),failedStep:null,
   reason:'isolation-check',isolationClaim:'semantic-lock-disclosed'})),
  S('compensation-failure-halts',X({compensationFailures:['export']})),
  S('compensation-failure-first-halts',X({compensationFailures:['retention']})),
  S('choreography-cost-declared',X({coordinationMode:'choreography',
   coordinationClaim:'cost-declared'})),
  S('orchestration-cost-declared',X({coordinationClaim:'cost-declared'})),
  S('decision-by-pivot-claim',X({recoveryClaim:'decision-by-pivot',reason:'pivot-check'})),
  S('commander-summary',{saga:{actor:'commander',type:'summary',purpose:'reg-saga'}}),
  S('james-summary',{saga:{actor:'james',type:'summary',purpose:'reg-saga'}}),
  S('operator-summary',{saga:{actor:'liudi-s4',type:'summary',purpose:'reg-saga'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('duplicate-idempotent',X({priorSagaRef:'saga-1',priorCompletedSteps:PRE})),
  S('registered-state-check',{...X(),registrations:regs(ALL)}),
  S('partial-three-steps',X({completedSteps:ALL.slice(0,3),failedStep:'confirmation'})),
  S('james-check-blocked',X({actor:'james'})),
  S('peer-check-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('completed-unknown-blocked',X({completedSteps:['teleport'],failedStep:null})),
  S('completed-duplicate-blocked',X({completedSteps:['dispatch','dispatch'],failedStep:'delivery'})),
  S('completed-dep-missing-blocked',X({completedSteps:['delivery'],failedStep:'arrival'})),
  S('failed-unknown-blocked',X({failedStep:'teleport'})),
  S('failed-already-completed-blocked',X({failedStep:'dispatch'})),
  S('failed-dep-missing-blocked',X({completedSteps:ALL.slice(0,2),failedStep:'archive'})),
  S('step-over-cap-blocked',X({completedSteps:[...ALL,'dispatch'],failedStep:null})),
  S('reason-missing-blocked',X({reason:undefined})),
  S('reason-invalid-blocked',X({reason:'bored'})),
  S('ref-missing-blocked',X({sagaRef:undefined})),
  S('pivot-drift-blocked',X({pivotStep:'audit'})),
  S('compensate-after-pivot-blocked',X({completedSteps:ALL.slice(0,12),
   failedStep:'close-check',recoveryClaim:'compensate'})),
  S('forward-only-before-pivot-blocked',X({recoveryClaim:'forward-only'})),
  S('recovery-claim-invalid-blocked',X({recoveryClaim:'hope'})),
  S('strong-isolation-blocked',X({isolationClaim:'strong-isolation'})),
  S('no-dirty-read-blocked',X({isolationClaim:'no-dirty-read'})),
  S('isolation-claim-invalid-blocked',X({isolationClaim:'serializable-ish'})),
  S('orchestration-single-point-blocked',X({coordinationClaim:'no-single-point'})),
  S('choreography-cyclic-blocked',X({coordinationMode:'choreography',
   coordinationClaim:'no-cyclic-dependency'})),
  S('coordination-mode-invalid-blocked',X({coordinationMode:'telepathy'})),
  S('forward-attempts-negative-blocked',X({forwardAttempts:-1})),
  S('compensation-failure-unknown-blocked',X({compensationFailures:['teleport']})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('ack-blocked',X({ack:true})),
  S('payload-body-blocked',X({payloadBody:{amount:1}})),
  S('true-execute-blocked',X({executeNow:true})),
  S('true-compensate-blocked',X({compensateNow:true})),
  S('true-rollback-blocked',X({rollbackNow:true})),
  S('claim-executed-blocked',{...X(),claim:'saga-executed'}),
  S('claim-compensated-blocked',{...X(),claim:'compensated'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('ref-reuse-different-steps-blocked',X({priorSagaRef:'saga-1',
   priorCompletedSteps:ALL.slice(0,3)})),
  S('summary-with-steps-blocked',{saga:{actor:'james',type:'summary',
   purpose:'reg-saga',completedSteps:PRE}}),
  S('rate-over-cap-blocked',X({callCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})),
  S('purpose-missing-blocked',{saga:{actor:'liudi-s4',type:'check',
   completedSteps:PRE,failedStep:'reconciliation',reason:'pivot-check',sagaRef:'saga-1'}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationSaga(){
 const specs=sagaSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const back=evaluateSaga({completed:PRE,failedStep:'reconciliation'});
 const fwd=evaluateSaga({completed:ALL.slice(0,12),failedStep:'close-check'});
 const halt=evaluateSaga({completed:PRE,failedStep:'reconciliation',compensationFailures:['export']});
 const doneAll=evaluateSaga({completed:ALL});
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-saga-compensation-precondition-awaiting-saga',
  sagaGates:SAGA_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:SAGA_REASONS,coordinationModes:COORDINATION_MODES,
  policy:{pivotStep:PIVOT_STEP,maxForwardAttempts:MAX_FORWARD_ATTEMPTS,
   maxCompensationAttempts:MAX_COMPENSATION_ATTEMPTS,
   decisionRule:'before-pivot-backward-after-pivot-forward',
   isolation:'semantic-lock-pending-visible'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:SAGA_RATE_CAP,
   stepCap:STEP_CAP,dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   compensableSteps:specs.filter(s=>s.sagaClass==='compensable').length,
   pivotSteps:specs.filter(s=>s.sagaClass==='pivot').length,
   retriableSteps:specs.filter(s=>s.sagaClass==='retriable').length,
   backwardOutcome:back.outcome,backwardCompensate:back.compensate.length,
   backwardFirst:back.compensate[0],backwardLast:back.compensate[back.compensate.length-1],
   forwardOutcome:fwd.outcome,forwardRetry:fwd.retrySteps.join(','),
   forwardCompensationForbidden:fwd.compensationForbidden,
   haltOutcome:halt.outcome,haltAt:halt.compensationHaltedAt,
   haltCompensated:halt.compensate.length,haltPending:halt.compensationPending.length,
   allDoneOutcome:doneAll.outcome,
   trueRegistered:0,trueSagaExecutes:0,trueCompensations:0,trueRollbacks:0,trueExecutes:0,dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,sagaExecuted:false,compensated:false,rolledBack:false,trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationSaga(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.stepCap!==13||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.compensableSteps!==11||t.pivotSteps!==1||t.retriableSteps!==1)e.push('classes');
 if(t.backwardOutcome!=='backward-compensation'||t.backwardCompensate!==11||t.backwardFirst!=='retention'||t.backwardLast!=='dispatch')e.push('backward');
 if(t.forwardOutcome!=='forward-recovery'||t.forwardRetry!=='close-check'||t.forwardCompensationForbidden!==true)e.push('forward');
 if(t.haltOutcome!=='backward-compensation-halted'||t.haltAt!=='export'||t.haltCompensated!==3||t.haltPending!==8)e.push('halt');
 if(t.allDoneOutcome!=='completed-forward')e.push('all-done');
 if(s.policy?.pivotStep!=='reconciliation'||s.policy?.decisionRule!=='before-pivot-backward-after-pivot-forward')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.cqrsFingerprint))e.push('fingerprint-distinct');
 if(s.sagaGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueSagaExecutes!==0||t.trueCompensations!==0||t.trueRollbacks!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.sagaExecuted!==false||s.compensated!==false||s.rolledBack!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('pivot-fails-backward-compensate');
  if(!f.valid||f.outcome!=='backward-compensation'||f.compensate.length!==11||f.pivotDone!==false||f.sagaExecuted!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('backward-scene');
  if(g('early-failure-backward').compensate.join()!=='arrival,delivery,dispatch')e.push('early-backward');
  const fw=g('pivot-done-forward-recovery');
  if(fw.outcome!=='forward-recovery'||fw.compensationForbidden!==true||fw.retrySteps.join()!=='close-check')e.push('forward-scene');
  if(g('pivot-done-attempts-exhausted-escalate').outcome!=='forward-escalation-required'||g('pivot-done-attempts-exhausted-escalate').escalationRequired!==true)e.push('escalate');
  if(g('all-completed-forward').outcome!=='completed-forward'||g('all-completed-forward').pendingVisible!==false)e.push('all-done-scene');
  if(g('in-progress-pending-visible').pendingVisible!==true||g('in-progress-pending-visible').semanticLock!=='pending-state-visible')e.push('pending-visible');
  const h=g('compensation-failure-halts');
  if(h.outcome!=='backward-compensation-halted'||h.compensationHaltedAt!=='export'||h.compensate.length!==3||h.compensationPending.length!==8)e.push('halt-scene');
  if(g('compensation-failure-first-halts').compensate.length!==0||g('compensation-failure-first-halts').compensationPending.length!==11)e.push('halt-first');
  if(g('james-summary').valid!==true||g('james-summary').forwardDone!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').outcome!==null)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('compensate-after-pivot-blocked').invalid?.some(x=>x==='compensate-claim-after-pivot-blocked'))e.push('compensate-after-pivot-named');
  if(!g('strong-isolation-blocked').invalid?.some(x=>x==='strong-isolation-claim-blocked'))e.push('isolation-named');
  if(!g('pivot-drift-blocked').invalid?.some(x=>x.startsWith('pivot-step-drift')))e.push('pivot-drift-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','completed-unknown-blocked','completed-duplicate-blocked','completed-dep-missing-blocked','failed-unknown-blocked','failed-already-completed-blocked','failed-dep-missing-blocked','step-over-cap-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','pivot-drift-blocked','compensate-after-pivot-blocked','forward-only-before-pivot-blocked','recovery-claim-invalid-blocked','strong-isolation-blocked','no-dirty-read-blocked','isolation-claim-invalid-blocked','orchestration-single-point-blocked','choreography-cyclic-blocked','coordination-mode-invalid-blocked','forward-attempts-negative-blocked','compensation-failure-unknown-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-execute-blocked','true-compensate-blocked','true-rollback-blocked','claim-executed-blocked','claim-compensated-blocked','claim-closed-blocked','ref-reuse-different-steps-blocked','summary-with-steps-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=20+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--execute-saga','--compensate','--rollback','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete','--saga'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真执行Saga不真补偿不真回滚不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationSaga();const errs=validateRegistrationSaga(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-saga-compensation-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-saga-compensation-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记Saga补偿(一页,未发送)\n\n13单登记Saga:席只认liudi-s4与指挥官、James只汇总,枢轴步reconciliation钉版,枢轴前失败向后语义补偿逆序、枢轴已过只许向前恢复重试宣称补偿整拒,枢轴本身失败算未过,可重试上限3次耗尽升级具名,补偿失败停序升级不跳过,中间待定态语义锁可见宣称强隔离整拒,编排单点与编舞循环依赖须声明,载荷白名单7字段,单次步上限13,夜里离线挂队。真登记0、真执行Saga0、真补偿0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。Saga齐≠已执行≠已补偿≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
