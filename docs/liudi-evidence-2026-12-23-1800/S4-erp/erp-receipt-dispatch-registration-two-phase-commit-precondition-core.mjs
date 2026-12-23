// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记Saga(sagaSpecs真调用取规格分区依赖)+登记查询闸(registrationQueryGate真调用派生逐单状态)+两阶段提交请求(席位/参与者投票yes-no-readonly/协调者崩溃点与决策日志/启发式决定与阻塞宣称) ③输出 13单登记两阶段提交规格(12字段含参与者角色只读或写)+两阶段提交闸判定(全票yes才提交任一no全中止/yes票后参与者入疑阻塞不得单方中止/协调者决策先落日志后通知/决策前崩溃推定中止恢复/决策后崩溃按日志恢复/启发式决定不一致风险具名/只读参与者免第二阶段) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真执行两阶段提交不真提交不真中止,两阶段提交齐≠已提交≠已中止≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:Saga只判长事务枢轴前后补偿或向前恢复、恰好一次只判消费去重、事务发件箱只判事件不丢不幻、乐观并发只判版本冲突——13单登记强原子两阶段提交面无一处实算:准备阶段谁能投no、任一no是否全中止、投yes后参与者能不能超时单方中止、协调者决策要不要先落日志、决策前崩溃参与者疑多久怎样恢复、决策后崩溃按什么恢复、参与者启发式自作决定与最终决策不一致怎么办、只读参与者要不要进第二阶段、宣称2PC不阻塞或分区下可用怎样挡。同名件施工前文件0、开关账「ERP回执链派单登记两阶段」命中0。本包真调用上游sagaSpecs与registrationQueryGate派生状态,不复制Saga/登记/查询判定、不改上游本体、不真执行不真提交。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {sagaSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-saga-compensation-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,PARTICIPANT_CAP=13,TPC_RATE_CAP=10;
export const COORDINATOR='liudi-s4-coordinator',VOTES=['yes','no','readonly'];
export const TPC_REASONS=['commit-check','abort-check','in-doubt-check','recovery-check','commander-order'];
export const CRASH_POINTS=['none','before-decision','after-commit-decision','after-abort-decision'];
// 参与者角色:query只读免准备免第二阶段,其余写参与者须投票并持锁至决策
export const PARTICIPANT_ROLE=s=>s==='query'?'read-only':'write';
export const TPC_GATES=['两阶段提交席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','准备阶段写参与者逐单投票yes或no只读参与者投readonly免第二阶段','任一no票协调者决策全中止已yes参与者一律中止不部分提交','全票yes或readonly协调者决策提交写参与者一律提交','投yes后参与者入疑阻塞持锁不得超时单方中止或提交','协调者决策须先落决策日志后通知未落日志宣称已决策整拒','协调者决策前崩溃无决策记录恢复时推定中止入疑参与者等恢复不自决','协调者决策后崩溃按决策日志恢复重发决策入疑参与者等恢复','参与者启发式自作决定与最终决策不一致具名风险宣称无风险整拒','宣称两阶段提交不阻塞或分区下可用或协调者无单点整拒','参与者集未知重复超限投票非法缺票未齐不冒充已决策','载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体单次参与者上限13限速10夜里离线挂队不真执行不产生ack不删原件不覆盖'];
export function twoPhaseSpecs(){
 return sagaSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,sagaFingerprint:s.fingerprint,
  participantRole:PARTICIPANT_ROLE(s.step),
  fingerprint:sha('reg-2pc:'+s.step+':'+s.fingerprint+':'+PARTICIPANT_ROLE(s.step))}));}
// 纯判定:投票+崩溃点=>决策与入疑集。缺票=准备中;任一no=中止;全yes/readonly=提交;
// 决策前崩溃=入疑等恢复(推定中止只在恢复时生效);决策后崩溃=按日志恢复;启发式决定单独具名风险
export function evaluateTwoPhase({votes={},crashPoint='none',decisionLogged=true,heuristic=null}={}){
 const specs=twoPhaseSpecs();
 const yes=specs.filter(s=>votes[s.step]==='yes').map(s=>s.step);
 const no=specs.filter(s=>votes[s.step]==='no').map(s=>s.step);
 const ro=specs.filter(s=>votes[s.step]==='readonly').map(s=>s.step);
 const pending=specs.filter(s=>!votes[s.step]).map(s=>s.step);
 let decision=null,outcome=null;
 if(no.length){decision='abort';outcome='abort-all';}
 else if(!pending.length&&yes.length){decision='commit';outcome='commit-all';}
 else if(!pending.length&&!yes.length){decision='commit';outcome='commit-readonly-only';}
 else outcome='preparing';
 // 崩溃改写结局:决策前崩溃时已yes者入疑;决策后崩溃时已yes者入疑等日志恢复
 let inDoubt=[],recovery=null;
 if(crashPoint==='before-decision'){
  inDoubt=[...yes];decision=null;outcome='coordinator-crashed-before-decision';
  recovery='presumed-abort-on-recovery';}
 if(crashPoint==='after-commit-decision'||crashPoint==='after-abort-decision'){
  inDoubt=[...yes];decision=crashPoint==='after-commit-decision'?'commit':'abort';
  outcome='coordinator-crashed-after-decision';recovery='replay-decision-log';}
 const heuristicRisk=!!heuristic;
 const heuristicInconsistent=!!(heuristic&&decision&&heuristic.decision!==decision);
 return {outcome,decision,yesCount:yes.length,noCount:no.length,readonlyCount:ro.length,
  pending,pendingCount:pending.length,inDoubt,inDoubtCount:inDoubt.length,
  blocked:inDoubt.length>0,recovery,decisionLogged:!!decisionLogged,
  commitSteps:decision==='commit'&&crashPoint==='none'?yes:[],
  abortSteps:decision==='abort'&&crashPoint==='none'?yes:[],
  heuristicRisk,heuristicInconsistent,
  heuristicStep:heuristic?heuristic.step:null};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-two-phase-commit',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-2pc',queryRef:'tpc-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
export function registrationTwoPhaseGate(input={}){
 const invalid=[];const specs=twoPhaseSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.twoPhase||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('two-phase-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const votes=x.type==='check'?(x.votes||{}):{};
 if(x.type==='summary'&&x.votes&&Object.keys(x.votes).length)invalid.push('summary-with-votes');
 if((x.callCount??1)>TPC_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.executeNow)invalid.push('true-execute-blocked');
 if(x.commitNow)invalid.push('true-commit-blocked');
 if(x.abortNow)invalid.push('true-abort-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('two-phase-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-two-phase-blocked');
 const crashPoint=x.crashPoint||'none';
 if(!CRASH_POINTS.includes(crashPoint))invalid.push('crash-point-invalid:'+crashPoint);
 const decisionLogged=x.decisionLogged??true;
 // 决策未落日志却宣称已决策/已通知:整拒
 if(decisionLogged===false&&x.decisionClaim)invalid.push('decision-not-logged-claim-blocked');
 if(x.decisionClaim&&!['commit','abort'].includes(x.decisionClaim))
  invalid.push('decision-claim-invalid:'+x.decisionClaim);
 // 阻塞性宣称:2PC阻塞、协调者单点、分区下不可用
 if(x.availabilityClaim&&!['blocking-disclosed','non-blocking','available-under-partition','no-single-point'].includes(x.availabilityClaim))
  invalid.push('availability-claim-invalid:'+x.availabilityClaim);
 if(x.availabilityClaim==='non-blocking')invalid.push('non-blocking-claim-blocked');
 if(x.availabilityClaim==='available-under-partition')invalid.push('partition-available-claim-blocked');
 if(x.availabilityClaim==='no-single-point')invalid.push('coordinator-single-point-claim-blocked');
 // yes票后单方决定宣称整拒(超时中止/自行提交)
 if(x.unilateralClaim&&!['none','timeout-abort-after-yes','self-commit-after-yes'].includes(x.unilateralClaim))
  invalid.push('unilateral-claim-invalid:'+x.unilateralClaim);
 if(x.unilateralClaim==='timeout-abort-after-yes')invalid.push('timeout-abort-after-yes-blocked');
 if(x.unilateralClaim==='self-commit-after-yes')invalid.push('self-commit-after-yes-blocked');
 if(x.coordinator&&x.coordinator!==COORDINATOR)invalid.push('coordinator-drift:'+x.coordinator);
 const heuristic=x.heuristic||null;
 if(heuristic){
  if(!byStep[heuristic.step])invalid.push('heuristic-step-unknown:'+heuristic.step);
  if(!['commit','abort'].includes(heuristic.decision))invalid.push('heuristic-decision-invalid:'+heuristic.decision);
  if(x.heuristicClaim==='no-risk')invalid.push('heuristic-no-risk-claim-blocked');}
 if(x.heuristicClaim&&!['risk-disclosed','no-risk'].includes(x.heuristicClaim))
  invalid.push('heuristic-claim-invalid:'+x.heuristicClaim);
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!TPC_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.twoPhaseRef)invalid.push('two-phase-ref-missing');}
 const voteSteps=Object.keys(votes);
 if(voteSteps.length>PARTICIPANT_CAP)invalid.push('participant-over-cap:'+voteSteps.length);
 for(const st of voteSteps){
  if(!byStep[st])invalid.push('participant-unknown:'+st);
  else if(!VOTES.includes(votes[st]))invalid.push('vote-invalid:'+st+':'+votes[st]);
  // 只读参与者投yes/no、写参与者投readonly:角色与票不对版
  else if(byStep[st].participantRole==='read-only'&&votes[st]!=='readonly')
   invalid.push('readonly-participant-vote-mismatch:'+st);
  else if(byStep[st].participantRole==='write'&&votes[st]==='readonly')
   invalid.push('write-participant-readonly-vote:'+st);}
 let duplicate=0;
 const sig=v=>JSON.stringify(Object.entries(v||{}).sort());
 if(x.priorTwoPhaseRef&&x.twoPhaseRef&&x.priorTwoPhaseRef===x.twoPhaseRef){
  if(x.priorVotes&&sig(x.priorVotes)!==sig(votes))invalid.push('two-phase-ref-reuse-different-votes');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={outcome:null,decision:null,yesCount:0,noCount:0,readonlyCount:0,pending:[],pendingCount:0,
  inDoubt:[],inDoubtCount:0,blocked:false,recovery:null,decisionLogged:true,
  commitSteps:[],abortSteps:[],heuristicRisk:false,heuristicInconsistent:false,heuristicStep:null};
 if(valid&&!queuedNight&&x.type==='check')
  ev=evaluateTwoPhase({votes,crashPoint,decisionLogged,heuristic});
 // 决策宣称与实算决策不对版整拒
 if(valid&&x.type==='check'&&x.decisionClaim&&ev.decision&&x.decisionClaim!==ev.decision)
  invalid.push('decision-claim-mismatch:'+x.decisionClaim+':'+ev.decision);
 if(valid&&x.type==='check'&&x.decisionClaim&&!ev.decision)
  invalid.push('decision-claim-before-decision:'+x.decisionClaim);
 const validFinal=invalid.length===0;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  matched:validFinal?voteSteps.length:0,reason:validFinal?(x.reason||null):null,
  coordinator:COORDINATOR,crashPoint:validFinal?crashPoint:null,
  outcome:validFinal?ev.outcome:null,decision:validFinal?ev.decision:null,
  yesCount:validFinal?ev.yesCount:0,noCount:validFinal?ev.noCount:0,
  readonlyCount:validFinal?ev.readonlyCount:0,
  pending:validFinal?ev.pending:[],pendingCount:validFinal?ev.pendingCount:0,
  inDoubt:validFinal?ev.inDoubt:[],inDoubtCount:validFinal?ev.inDoubtCount:0,
  blocked:validFinal?ev.blocked:false,recovery:validFinal?ev.recovery:null,
  commitSteps:validFinal?ev.commitSteps:[],abortSteps:validFinal?ev.abortSteps:[],
  heuristicRisk:validFinal?ev.heuristicRisk:false,
  heuristicInconsistent:validFinal?ev.heuristicInconsistent:false,
  duplicate:validFinal?duplicate:0,
  participantCount:validFinal?voteSteps.length:0,totalSlips:13,expectedReceipts:483,
  partialTwoPhase:validFinal&&voteSteps.length>0&&voteSteps.length<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  twoPhaseExecuted:false,committed:false,aborted:false,executed:false,registered:false,dispatched:0,counted:0,
  closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,trueLedgerConnected:false,
  deleted:false,executable:false};}
const ALL=twoPhaseSpecs().map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const ALL_YES=Object.fromEntries(ALL.map(st=>[st,st==='query'?'readonly':'yes']));
const ONE_NO={...ALL_YES,audit:'no'};
const PARTIAL=Object.fromEntries(ALL.slice(0,3).map(st=>[st,'yes']));
const X=(extra={})=>({twoPhase:{actor:'liudi-s4',type:'check',purpose:'reg-2pc',
 votes:ALL_YES,reason:'commit-check',twoPhaseRef:'tpc-1',...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationTwoPhaseGate(input)});
 return [S('all-yes-commit',X()),
  S('one-no-abort-all',X({votes:ONE_NO,reason:'abort-check'})),
  S('early-no-abort',X({votes:{dispatch:'yes',delivery:'yes',arrival:'no'},reason:'abort-check'})),
  S('partial-votes-preparing',X({votes:PARTIAL})),
  S('crash-before-decision-in-doubt',X({crashPoint:'before-decision',reason:'in-doubt-check',
   availabilityClaim:'blocking-disclosed'})),
  S('crash-after-commit-decision-recovery',X({crashPoint:'after-commit-decision',
   reason:'recovery-check',decisionClaim:'commit'})),
  S('crash-after-abort-decision-recovery',X({votes:ONE_NO,crashPoint:'after-abort-decision',
   reason:'recovery-check',decisionClaim:'abort'})),
  S('heuristic-inconsistent-risk',X({crashPoint:'after-commit-decision',reason:'in-doubt-check',
   heuristic:{step:'export',decision:'abort'},heuristicClaim:'risk-disclosed'})),
  S('heuristic-consistent-risk',X({crashPoint:'after-commit-decision',reason:'in-doubt-check',
   heuristic:{step:'export',decision:'commit'},heuristicClaim:'risk-disclosed'})),
  S('readonly-optimization',X({reason:'commit-check'})),
  S('decision-claim-commit-matches',X({decisionClaim:'commit'})),
  S('commander-summary',{twoPhase:{actor:'commander',type:'summary',purpose:'reg-2pc'}}),
  S('james-summary',{twoPhase:{actor:'james',type:'summary',purpose:'reg-2pc'}}),
  S('operator-summary',{twoPhase:{actor:'liudi-s4',type:'summary',purpose:'reg-2pc'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('duplicate-idempotent',X({priorTwoPhaseRef:'tpc-1',priorVotes:ALL_YES})),
  S('registered-state-check',{...X(),registrations:regs(ALL)}),
  S('blocking-disclosed',X({availabilityClaim:'blocking-disclosed',reason:'in-doubt-check'})),
  S('james-check-blocked',X({actor:'james'})),
  S('peer-check-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('participant-unknown-blocked',X({votes:{teleport:'yes'}})),
  S('vote-invalid-blocked',X({votes:{dispatch:'maybe'}})),
  S('readonly-vote-mismatch-blocked',X({votes:{...ALL_YES,query:'yes'}})),
  S('write-readonly-vote-blocked',X({votes:{...ALL_YES,audit:'readonly'}})),
  S('participant-over-cap-blocked',X({votes:{...ALL_YES,extra:'yes'}})),
  S('reason-missing-blocked',X({reason:undefined})),
  S('reason-invalid-blocked',X({reason:'bored'})),
  S('ref-missing-blocked',X({twoPhaseRef:undefined})),
  S('coordinator-drift-blocked',X({coordinator:'liudi-s1-coordinator'})),
  S('crash-point-invalid-blocked',X({crashPoint:'mid-air'})),
  S('decision-not-logged-blocked',X({decisionLogged:false,decisionClaim:'commit'})),
  S('decision-claim-mismatch-blocked',X({votes:ONE_NO,decisionClaim:'commit',reason:'abort-check'})),
  S('decision-claim-before-decision-blocked',X({votes:PARTIAL,decisionClaim:'commit'})),
  S('decision-claim-invalid-blocked',X({decisionClaim:'maybe'})),
  S('non-blocking-claim-blocked',X({availabilityClaim:'non-blocking'})),
  S('partition-available-blocked',X({availabilityClaim:'available-under-partition'})),
  S('no-single-point-blocked',X({availabilityClaim:'no-single-point'})),
  S('availability-claim-invalid-blocked',X({availabilityClaim:'magic'})),
  S('timeout-abort-after-yes-blocked',X({unilateralClaim:'timeout-abort-after-yes'})),
  S('self-commit-after-yes-blocked',X({unilateralClaim:'self-commit-after-yes'})),
  S('unilateral-claim-invalid-blocked',X({unilateralClaim:'yolo'})),
  S('heuristic-no-risk-blocked',X({heuristic:{step:'export',decision:'abort'},heuristicClaim:'no-risk'})),
  S('heuristic-step-unknown-blocked',X({heuristic:{step:'teleport',decision:'abort'}})),
  S('heuristic-decision-invalid-blocked',X({heuristic:{step:'export',decision:'maybe'}})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('ack-blocked',X({ack:true})),
  S('payload-body-blocked',X({payloadBody:{amount:1}})),
  S('true-execute-blocked',X({executeNow:true})),
  S('true-commit-blocked',X({commitNow:true})),
  S('true-abort-blocked',X({abortNow:true})),
  S('claim-committed-blocked',{...X(),claim:'committed'}),
  S('claim-aborted-blocked',{...X(),claim:'aborted'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('ref-reuse-different-votes-blocked',X({priorTwoPhaseRef:'tpc-1',priorVotes:PARTIAL})),
  S('summary-with-votes-blocked',{twoPhase:{actor:'james',type:'summary',
   purpose:'reg-2pc',votes:ALL_YES}}),
  S('rate-over-cap-blocked',X({callCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})),
  S('purpose-missing-blocked',{twoPhase:{actor:'liudi-s4',type:'check',
   votes:ALL_YES,reason:'commit-check',twoPhaseRef:'tpc-1'}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationTwoPhase(){
 const specs=twoPhaseSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const commit=evaluateTwoPhase({votes:ALL_YES});
 const abort=evaluateTwoPhase({votes:ONE_NO});
 const crashBefore=evaluateTwoPhase({votes:ALL_YES,crashPoint:'before-decision'});
 const crashAfter=evaluateTwoPhase({votes:ALL_YES,crashPoint:'after-commit-decision'});
 const heur=evaluateTwoPhase({votes:ALL_YES,crashPoint:'after-commit-decision',
  heuristic:{step:'export',decision:'abort'}});
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-two-phase-commit-precondition-awaiting-two-phase',
  twoPhaseGates:TPC_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:TPC_REASONS,crashPoints:CRASH_POINTS,votes:VOTES,
  policy:{coordinator:COORDINATOR,decisionRule:'all-yes-commit-any-no-abort',
   decisionLog:'log-before-notify',presumedAbort:'on-recovery-only',
   blocking:'in-doubt-after-yes',readonlyOptimization:'query-excluded-phase2'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:TPC_RATE_CAP,
   participantCap:PARTICIPANT_CAP,dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   writeParticipants:specs.filter(s=>s.participantRole==='write').length,
   readonlyParticipants:specs.filter(s=>s.participantRole==='read-only').length,
   commitOutcome:commit.outcome,commitSteps:commit.commitSteps.length,
   commitYes:commit.yesCount,commitReadonly:commit.readonlyCount,
   abortOutcome:abort.outcome,abortSteps:abort.abortSteps.length,abortNo:abort.noCount,
   crashBeforeOutcome:crashBefore.outcome,crashBeforeInDoubt:crashBefore.inDoubtCount,
   crashBeforeRecovery:crashBefore.recovery,
   crashAfterOutcome:crashAfter.outcome,crashAfterDecision:crashAfter.decision,
   crashAfterInDoubt:crashAfter.inDoubtCount,crashAfterRecovery:crashAfter.recovery,
   heuristicInconsistent:heur.heuristicInconsistent,
   trueRegistered:0,trueTwoPhaseExecutes:0,trueCommits:0,trueAborts:0,trueExecutes:0,dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,twoPhaseExecuted:false,committed:false,aborted:false,trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationTwoPhase(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.participantCap!==13||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.writeParticipants!==12||t.readonlyParticipants!==1)e.push('roles');
 if(t.commitOutcome!=='commit-all'||t.commitSteps!==12||t.commitYes!==12||t.commitReadonly!==1)e.push('commit');
 if(t.abortOutcome!=='abort-all'||t.abortSteps!==11||t.abortNo!==1)e.push('abort');
 if(t.crashBeforeOutcome!=='coordinator-crashed-before-decision'||t.crashBeforeInDoubt!==12||t.crashBeforeRecovery!=='presumed-abort-on-recovery')e.push('crash-before');
 if(t.crashAfterOutcome!=='coordinator-crashed-after-decision'||t.crashAfterDecision!=='commit'||t.crashAfterInDoubt!==12||t.crashAfterRecovery!=='replay-decision-log')e.push('crash-after');
 if(t.heuristicInconsistent!==true)e.push('heuristic');
 if(s.policy?.coordinator!==COORDINATOR||s.policy?.decisionRule!=='all-yes-commit-any-no-abort')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.sagaFingerprint))e.push('fingerprint-distinct');
 if(s.twoPhaseGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueTwoPhaseExecutes!==0||t.trueCommits!==0||t.trueAborts!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.twoPhaseExecuted!==false||s.committed!==false||s.aborted!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-yes-commit');
  if(!f.valid||f.outcome!=='commit-all'||f.commitSteps.length!==12||f.decision!=='commit'||f.committed!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('commit-scene');
  if(g('one-no-abort-all').outcome!=='abort-all'||g('one-no-abort-all').abortSteps.length!==11)e.push('abort-scene');
  if(g('partial-votes-preparing').outcome!=='preparing'||g('partial-votes-preparing').pendingCount!==10)e.push('preparing');
  const cb=g('crash-before-decision-in-doubt');
  if(cb.inDoubtCount!==12||cb.blocked!==true||cb.decision!==null||cb.recovery!=='presumed-abort-on-recovery')e.push('crash-before-scene');
  const ca=g('crash-after-commit-decision-recovery');
  if(ca.decision!=='commit'||ca.inDoubtCount!==12||ca.recovery!=='replay-decision-log')e.push('crash-after-scene');
  if(g('heuristic-inconsistent-risk').heuristicInconsistent!==true)e.push('heuristic-scene');
  if(g('heuristic-consistent-risk').heuristicInconsistent!==false||g('heuristic-consistent-risk').heuristicRisk!==true)e.push('heuristic-consistent');
  if(g('james-summary').valid!==true||g('james-summary').yesCount!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').outcome!==null)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('non-blocking-claim-blocked').invalid?.some(x=>x==='non-blocking-claim-blocked'))e.push('non-blocking-named');
  if(!g('timeout-abort-after-yes-blocked').invalid?.some(x=>x==='timeout-abort-after-yes-blocked'))e.push('timeout-abort-named');
  if(!g('decision-not-logged-blocked').invalid?.some(x=>x==='decision-not-logged-claim-blocked'))e.push('not-logged-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','participant-unknown-blocked','vote-invalid-blocked','readonly-vote-mismatch-blocked','write-readonly-vote-blocked','participant-over-cap-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','coordinator-drift-blocked','crash-point-invalid-blocked','decision-not-logged-blocked','decision-claim-mismatch-blocked','decision-claim-before-decision-blocked','decision-claim-invalid-blocked','non-blocking-claim-blocked','partition-available-blocked','no-single-point-blocked','availability-claim-invalid-blocked','timeout-abort-after-yes-blocked','self-commit-after-yes-blocked','unilateral-claim-invalid-blocked','heuristic-no-risk-blocked','heuristic-step-unknown-blocked','heuristic-decision-invalid-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-execute-blocked','true-commit-blocked','true-abort-blocked','claim-committed-blocked','claim-aborted-blocked','claim-closed-blocked','ref-reuse-different-votes-blocked','summary-with-votes-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=20+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--execute-two-phase','--commit','--abort','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete','--two-phase'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真执行两阶段提交不真提交不真中止不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationTwoPhase();const errs=validateRegistrationTwoPhase(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-two-phase-commit-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-two-phase-commit-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记两阶段提交(一页,未发送)\n\n13单登记两阶段提交:席只认liudi-s4与指挥官、James只汇总,写参与者12逐单投票、只读query免第二阶段,全票yes提交、任一no全中止不部分提交,投yes后入疑阻塞不得超时单方中止,协调者决策先落日志后通知,决策前崩溃恢复推定中止、决策后崩溃按日志恢复,启发式自作决定不一致风险具名,宣称不阻塞/分区可用/无单点整拒,载荷白名单7字段,单次参与者上限13,夜里离线挂队。真登记0、真执行两阶段0、真提交0、真中止0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。两阶段提交齐≠已提交≠已中止≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
