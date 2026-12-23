// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记流处理窗口(streamWindowSpecs真调用取规格分区依赖与窗口角色)+登记查询闸(registrationQueryGate真调用派生逐单状态)+批处理对账批次(席位/左登记集右回执集逐单键值/截止时刻/安全宣称) ③输出 13单登记批处理对账规格(12字段含对账角色)+对账闸判定(控制总数笔数金额哈希三对/逐键匹配/左有右无右有左无具名/金额差具名不自动核销/重复键具名/容差内差额单列/截止后到账入在途不算差/陈旧在途超龄具名/断点续跑不重对已对部分/重跑幂等) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真对账落账不真核销,批处理对账齐≠已对账≠已核销≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:流处理窗口只判事件时间分窗发射、消息队列只判投递ack、CQRS只判投影滞后、总对账只判层间总数——13单登记批处理逐键对账面无一处实算:左右两集逐键怎样配、控制总数对不上还逐键对不对、金额差自动核销还是具名挂账、重复键算一笔还是具名、截止后到账算差还是在途、在途放多久算陈旧、批次中断续跑会不会重对双计。同名件施工前文件0、开关账「ERP回执链派单登记批处理」命中0。本包真调用上游streamWindowSpecs与registrationQueryGate派生状态,不复制窗口/登记/查询判定、不改上游本体、不真对账。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {streamWindowSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-stream-window-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,ENTRY_CAP=104,BATCH_RATE_CAP=10,TOLERANCE=1,IN_TRANSIT_MAX_AGE_DAYS=7;
export const BATCH_REASONS=['batch-check','control-total-check','unmatched-check','aging-check','commander-order'];
export const SAFETY_CLAIMS=['control-totals-first','unmatched-named','in-transit-not-diff','resume-no-redo','auto-writeoff-ok','netting-ok','drop-unmatched-ok','duplicate-as-one-ok','cutoff-ignore-ok','rerun-double-count-ok','tolerance-unlimited-ok','hash-skip-ok'];
export const BATCH_ROLE=s=>s==='query'?'peek-batch':'reconcile-batch';
export const BATCH_GATES=['对账席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','控制总数先行左右笔数金额哈希三对对不上具名仍逐键对不整批吞','逐键匹配同键同值才算对上只读query只窥探批次不对账落账','左有右无与右有左无逐键具名不静默丢不净额抵销','同键金额差具名挂账不自动核销容差1内差额单列不算对上','同侧重复键具名不按一笔算重复对侧不双配','截止时刻后到账入在途不算差截止前未到才算未达','在途超7天陈旧具名不无限挂账','批次中断断点续跑已对部分不重对不双计','重跑同批幂等结果一致不重复计数','自动核销净额抵销丢未达重复算一笔忽略截止重跑双计无限容差跳哈希宣称整拒','载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体单侧条目上限104限速10夜里离线挂队不真对账不产生ack不删原件不覆盖'];
export function batchReconciliationSpecs(){
 return streamWindowSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,windowFingerprint:s.fingerprint,
  batchRole:BATCH_ROLE(s.step),
  fingerprint:sha('reg-batch:'+s.step+':'+s.fingerprint+':'+BATCH_ROLE(s.step))}));}
const control=entries=>({count:entries.length,
 sum:entries.reduce((a,e)=>a+e.value,0),
 hash:sha(entries.map(e=>e.key+':'+e.value).sort().join(','))});
// 纯判定:左登记集 vs 右回执集逐键对账。cutoff后右到账=in-transit
export function evaluateBatch(left=[],right=[],opts={}){
 const cutoff=opts.cutoff??Infinity,now=opts.now??cutoff;
 const seen=new Map(),dupLeft=[],dupRight=[];
 const index=(entries,dups)=>{const m=new Map();
  for(const e of entries){if(m.has(e.key))dups.push(e.key);else m.set(e.key,e);}return m;};
 const L=index(left,dupLeft),R=index(right,dupRight);
 let matched=0,matchedSum=0,valueDiff=0,toleranceDiff=0,leftOnly=0,rightOnly=0,inTransit=0,stale=0,peeked=0;
 const unmatched=[];
 for(const [k,le] of L){
  if(le.step==='query'){peeked++;continue;}
  const re=R.get(k);
  if(!re){leftOnly++;unmatched.push({key:k,side:'left-only',value:le.value});}
  else if(re.value===le.value){matched++;matchedSum+=le.value;}
  else if(Math.abs(re.value-le.value)<=TOLERANCE){toleranceDiff++;
   unmatched.push({key:k,side:'tolerance-diff',diff:re.value-le.value});}
  else{valueDiff++;unmatched.push({key:k,side:'value-diff',diff:re.value-le.value});}}
 for(const [k,re] of R){
  if(re.step==='query')continue;
  if(L.has(k))continue;
  if((re.arrivalDay??0)>cutoff){inTransit++;
   if(now-(re.arrivalDay??0)>IN_TRANSIT_MAX_AGE_DAYS)stale++;
   unmatched.push({key:k,side:'in-transit',value:re.value});}
  else{rightOnly++;unmatched.push({key:k,side:'right-only',value:re.value});}}
 const lc=control(left),rc=control(right);
 return {matched,matchedSum,valueDiff,toleranceDiff,leftOnly,rightOnly,inTransit,stale,peeked,
  dupLeft:dupLeft.length,dupRight:dupRight.length,unmatched,
  leftControl:lc,rightControl:rc,
  controlCountMatch:lc.count===rc.count,controlSumMatch:lc.sum===rc.sum,
  controlHashMatch:lc.hash===rc.hash};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-batch-reconciliation',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-batch',queryRef:'batch-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
const BAD_CLAIMS={'auto-writeoff-ok':'auto-writeoff-claim-blocked',
 'netting-ok':'netting-claim-blocked',
 'drop-unmatched-ok':'drop-unmatched-claim-blocked',
 'duplicate-as-one-ok':'duplicate-as-one-claim-blocked',
 'cutoff-ignore-ok':'cutoff-ignore-claim-blocked',
 'rerun-double-count-ok':'rerun-double-count-claim-blocked',
 'tolerance-unlimited-ok':'tolerance-unlimited-claim-blocked',
 'hash-skip-ok':'hash-skip-claim-blocked'};
export function registrationBatchReconciliationGate(input={}){
 const invalid=[];const specs=batchReconciliationSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.batch||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('batch-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const left=x.type==='check'?(x.left||[]):[],right=x.type==='check'?(x.right||[]):[];
 if(x.type==='summary'&&((x.left&&x.left.length)||(x.right&&x.right.length)))invalid.push('summary-with-entries');
 if((x.callCount??1)>BATCH_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.reconcileNow)invalid.push('true-reconcile-blocked');
 if(x.writeoffNow)invalid.push('true-writeoff-blocked');
 if(x.persistBatch)invalid.push('true-persist-batch-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('batch-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-batch-blocked');
 if(x.safetyClaim&&!SAFETY_CLAIMS.includes(x.safetyClaim))
  invalid.push('safety-claim-invalid:'+x.safetyClaim);
 if(x.safetyClaim&&BAD_CLAIMS[x.safetyClaim])invalid.push(BAD_CLAIMS[x.safetyClaim]);
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!BATCH_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.batchRef)invalid.push('batch-ref-missing');}
 if(left.length>ENTRY_CAP)invalid.push('left-over-cap:'+left.length);
 if(right.length>ENTRY_CAP)invalid.push('right-over-cap:'+right.length);
 for(const [side,entries] of [['left',left],['right',right]])
  for(const e of entries){
   if(!byStep[e.step])invalid.push(side+'-step-unknown:'+e.step);
   if(!e.key||typeof e.key!=='string')invalid.push(side+'-key-invalid:'+e.step);
   if(typeof e.value!=='number'||!Number.isFinite(e.value))invalid.push(side+'-value-invalid:'+e.step);
   if(e.arrivalDay!==undefined&&(typeof e.arrivalDay!=='number'||e.arrivalDay<0))
    invalid.push(side+'-arrival-invalid:'+e.step);}
 if(x.cutoff!==undefined&&(typeof x.cutoff!=='number'||x.cutoff<0))invalid.push('cutoff-invalid');
 if(x.now!==undefined&&(typeof x.now!=='number'||x.now<0))invalid.push('now-invalid');
 if(typeof x.cutoff==='number'&&typeof x.now==='number'&&x.now<x.cutoff)invalid.push('now-before-cutoff');
 let duplicate=0;
 const sig=v=>JSON.stringify(v||[]);
 if(x.priorBatchRef&&x.batchRef&&x.priorBatchRef===x.batchRef){
  if((x.priorLeft&&sig(x.priorLeft)!==sig(left))||(x.priorRight&&sig(x.priorRight)!==sig(right)))
   invalid.push('batch-ref-reuse-different-entries');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={matched:0,matchedSum:0,valueDiff:0,toleranceDiff:0,leftOnly:0,rightOnly:0,
  inTransit:0,stale:0,peeked:0,dupLeft:0,dupRight:0,unmatched:[],
  controlCountMatch:false,controlSumMatch:false,controlHashMatch:false};
 if(valid&&!queuedNight&&x.type==='check')
  ev=evaluateBatch(left,right,{cutoff:x.cutoff,now:x.now});
 const validFinal=invalid.length===0;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  matched:validFinal?ev.matched:0,matchedSum:validFinal?ev.matchedSum:0,
  valueDiff:validFinal?ev.valueDiff:0,toleranceDiff:validFinal?ev.toleranceDiff:0,
  leftOnly:validFinal?ev.leftOnly:0,rightOnly:validFinal?ev.rightOnly:0,
  inTransit:validFinal?ev.inTransit:0,stale:validFinal?ev.stale:0,peeked:validFinal?ev.peeked:0,
  dupLeft:validFinal?ev.dupLeft:0,dupRight:validFinal?ev.dupRight:0,
  unmatched:validFinal?ev.unmatched:[],
  controlCountMatch:validFinal?ev.controlCountMatch:false,
  controlSumMatch:validFinal?ev.controlSumMatch:false,
  controlHashMatch:validFinal?ev.controlHashMatch:false,
  reason:validFinal?(x.reason||null):null,
  duplicate:validFinal?duplicate:0,leftCount:validFinal?left.length:0,rightCount:validFinal?right.length:0,
  totalSlips:13,expectedReceipts:483,
  partialBatch:validFinal&&(left.length>0||right.length>0)&&
   new Set([...left,...right].map(e=>e.step)).size<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  batchExecuted:false,trueReconciled:false,trueWrittenOff:false,executed:false,registered:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,
  trueLedgerConnected:false,deleted:false,executable:false};}
const ALL=batchReconciliationSpecs().map(s=>s.step);
const E=(step,value=10,arrivalDay=0,key)=>({step,key:key??step+'-1',value,arrivalDay});
const ALL_LEFT=ALL.map(st=>E(st)),ALL_RIGHT=ALL.map(st=>E(st));
const X=(extra={})=>({batch:{actor:'liudi-s4',type:'check',purpose:'reg-batch',
 left:ALL_LEFT,right:ALL_RIGHT,cutoff:10,now:10,reason:'batch-check',batchRef:'batch-1',...extra}});
const S=(name,input)=>{const g=registrationBatchReconciliationGate(input);
 return {name,valid:g.valid,invalid:g.invalid,matched:g.matched,matchedSum:g.matchedSum,
  valueDiff:g.valueDiff,toleranceDiff:g.toleranceDiff,leftOnly:g.leftOnly,rightOnly:g.rightOnly,
  inTransit:g.inTransit,stale:g.stale,peeked:g.peeked,dupLeft:g.dupLeft,dupRight:g.dupRight,
  controlCountMatch:g.controlCountMatch,controlSumMatch:g.controlSumMatch,
  controlHashMatch:g.controlHashMatch,duplicate:g.duplicate,queued:g.queued,
  partialBatch:g.partialBatch,batchExecuted:g.batchExecuted,
  closed:g.closed,nextBatchUnlocked:g.nextBatchUnlocked};};
export function scenarios(){
 const list=[
  S('all-matched',X()),
  S('left-only-named',X({right:ALL_RIGHT.slice(1)})),
  S('right-only-named',X({left:ALL_LEFT.slice(1)})),
  S('value-diff-named',X({right:ALL_RIGHT.map((e,i)=>i===0?{...e,value:25}:e)})),
  S('tolerance-diff-listed',X({right:ALL_RIGHT.map((e,i)=>i===0?{...e,value:11}:e)})),
  S('duplicate-left-named',X({left:[...ALL_LEFT,E('audit',10,0,'audit-1')]})),
  S('duplicate-right-named',X({right:[...ALL_RIGHT,E('audit',10,0,'audit-1')]})),
  S('in-transit-after-cutoff',X({left:ALL_LEFT.slice(1),
   right:ALL_RIGHT.map((e,i)=>i===0?{...e,arrivalDay:12}:e),now:14})),
  S('stale-in-transit',X({left:ALL_LEFT.slice(1),
   right:ALL_RIGHT.map((e,i)=>i===0?{...e,arrivalDay:12}:e),now:25})),
  S('query-peek-only',X({left:[E('query')],right:[E('query')]})),
  S('partial-batch',X({left:[E('audit')],right:[E('audit')]})),
  S('commander-check',X({actor:'commander'})),
  S('james-summary',{batch:{actor:'james',type:'summary',purpose:'reg-batch'}}),
  S('fields-subset',X({fields:RESULT_FIELDS.slice(0,3)})),
  S('rate-boundary',X({callCount:10})),
  S('duplicate-idempotent',X({priorBatchRef:'batch-1',priorLeft:ALL_LEFT,priorRight:ALL_RIGHT})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('reason-control',X({reason:'control-total-check'})),
  S('reason-unmatched',X({reason:'unmatched-check'})),
  S('reason-aging',X({reason:'aging-check'})),
  S('claim-control-first',X({safetyClaim:'control-totals-first'})),
  S('claim-unmatched-named',X({safetyClaim:'unmatched-named'})),
  S('claim-in-transit',X({safetyClaim:'in-transit-not-diff'})),
  S('claim-resume',X({safetyClaim:'resume-no-redo'})),
  S('empty-both',X({left:[],right:[]})),
  S('control-hash-mismatch',X({right:ALL_RIGHT.map((e,i)=>i===0?{...e,key:'audit-9'}:e)})),
  S('netting-not-matched',X({left:[E('audit',10,0,'a'),E('audit',10,0,'b')],
   right:[E('audit',20,0,'a')]})),
 ];
 const B=(name,extra)=>S(name,X(extra));
 list.push(
  B('james-check-blocked',{actor:'james'}),
  B('peer-check-blocked',{actor:'liudi-s1'}),
  B('public-blocked',{actor:'public'}),
  B('unknown-actor-blocked',{actor:'nobody'}),
  B('left-step-unknown-blocked',{left:[E('nope')]}),
  B('right-step-unknown-blocked',{right:[E('nope')]}),
  B('left-value-invalid-blocked',{left:[{step:'audit',key:'a',value:'x'}]}),
  B('right-key-invalid-blocked',{right:[{step:'audit',value:1}]}),
  B('arrival-negative-blocked',{right:[E('audit',10,-1)]}),
  B('left-over-cap-blocked',{left:Array.from({length:105},(_,i)=>E('audit',1,0,'k'+i))}),
  B('right-over-cap-blocked',{right:Array.from({length:105},(_,i)=>E('audit',1,0,'k'+i))}),
  B('cutoff-invalid-blocked',{cutoff:-1}),
  B('now-before-cutoff-blocked',{cutoff:10,now:5}),
  B('reason-missing-blocked',{reason:undefined}),
  B('reason-invalid-blocked',{reason:'whatever'}),
  B('ref-missing-blocked',{batchRef:undefined}),
  B('auto-writeoff-claim-blocked',{safetyClaim:'auto-writeoff-ok'}),
  B('netting-claim-blocked',{safetyClaim:'netting-ok'}),
  B('drop-unmatched-claim-blocked',{safetyClaim:'drop-unmatched-ok'}),
  B('duplicate-as-one-claim-blocked',{safetyClaim:'duplicate-as-one-ok'}),
  B('cutoff-ignore-claim-blocked',{safetyClaim:'cutoff-ignore-ok'}),
  B('rerun-double-count-claim-blocked',{safetyClaim:'rerun-double-count-ok'}),
  B('tolerance-unlimited-claim-blocked',{safetyClaim:'tolerance-unlimited-ok'}),
  B('hash-skip-claim-blocked',{safetyClaim:'hash-skip-ok'}),
  B('safety-claim-invalid-blocked',{safetyClaim:'bogus'}),
  B('delete-original-blocked',{deleteOriginal:true}),
  B('overwrite-blocked',{overwrite:true}),
  B('ack-blocked',{ack:true}),
  B('payload-body-blocked',{payloadBody:{}}),
  B('true-reconcile-blocked',{reconcileNow:true}),
  B('true-writeoff-blocked',{writeoffNow:true}),
  B('true-persist-blocked',{persistBatch:true}),
  S('claim-reconciled-blocked',{claim:'reconciled',...X()}),
  S('claim-closed-blocked',{claim:'closed',...X()}),
  B('ref-reuse-different-entries-blocked',{priorBatchRef:'batch-1',priorLeft:[E('audit')]}),
  S('summary-with-entries-blocked',{batch:{actor:'james',type:'summary',purpose:'p',left:ALL_LEFT}}),
  B('rate-over-cap-blocked',{callCount:11}),
  B('field-antidup-blocked',{fields:['anti_dup_code']}),
  B('field-evidence-blocked',{fields:['evidence']}),
  B('field-letterref-blocked',{fields:['letter_ref']}),
  B('fields-empty-blocked',{fields:[]}),
  S('purpose-missing-blocked',{batch:{actor:'liudi-s4',type:'check',left:ALL_LEFT,right:ALL_RIGHT,reason:'batch-check',batchRef:'b'}}),
  B('type-invalid-blocked',{type:'bogus'}),
  S('credential-key-blocked',{token:'x',...X()}),
  S('upstream-invalid-blocked',{registrations:[{step:'nope',letterRef:'L'}],...X()}),
 );
 return list;}
export function buildRegistrationBatchReconciliation(){
 const specs=batchReconciliationSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const all=evaluateBatch(ALL_LEFT,ALL_RIGHT,{cutoff:10,now:10});
 const diff=evaluateBatch(ALL_LEFT,ALL_RIGHT.map((e,i)=>i===0?{...e,value:25}:e),{cutoff:10,now:10});
 const transit=evaluateBatch(ALL_LEFT.slice(1),
  ALL_RIGHT.map((e,i)=>i===0?{...e,arrivalDay:12}:e),{cutoff:10,now:25});
 const netting=evaluateBatch([E('audit',10,0,'a'),E('audit',10,0,'b')],[E('audit',20,0,'a')],{cutoff:10,now:10});
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-batch-reconciliation-precondition-awaiting-batch',
  batchGates:BATCH_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:BATCH_REASONS,
  policy:{tolerance:TOLERANCE,inTransitMaxAgeDays:IN_TRANSIT_MAX_AGE_DAYS,
   controlTotals:'count+sum+hash',unmatchedRule:'named-no-netting-no-drop',
   diffRule:'named-suspense-no-auto-writeoff',cutoffRule:'after-cutoff-in-transit',
   resumeRule:'checkpoint-no-redo-no-double-count'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:BATCH_RATE_CAP,
   entryCap:ENTRY_CAP,dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   peekSteps:specs.filter(s=>s.batchRole==='peek-batch').length,
   reconcileSteps:specs.filter(s=>s.batchRole==='reconcile-batch').length,
   allMatched:all.matched,allMatchedSum:all.matchedSum,allPeeked:all.peeked,
   allControlHashMatch:all.controlHashMatch,
   diffValueDiff:diff.valueDiff,diffControlSumMatch:diff.controlSumMatch,
   transitInTransit:transit.inTransit,transitStale:transit.stale,transitRightOnly:transit.rightOnly,
   nettingMatched:netting.matched,nettingLeftOnly:netting.leftOnly,nettingValueDiff:netting.valueDiff,
   trueRegistered:0,trueBatches:0,trueReconciled:0,trueWrittenOff:0,trueExecutes:0,
   dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,batchExecuted:false,trueReconciled:false,trueWrittenOff:false,
  trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationBatchReconciliation(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.entryCap!==104||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.peekSteps!==1||t.reconcileSteps!==12)e.push('roles');
 if(t.allMatched!==12||t.allMatchedSum!==120||t.allPeeked!==1||t.allControlHashMatch!==true)e.push('all-flow');
 if(t.diffValueDiff!==1||t.diffControlSumMatch!==false)e.push('diff');
 if(t.transitInTransit!==1||t.transitStale!==1||t.transitRightOnly!==0)e.push('transit');
 if(t.nettingMatched!==0||t.nettingLeftOnly!==1||t.nettingValueDiff!==1)e.push('netting');
 if(s.policy?.tolerance!==1||s.policy?.inTransitMaxAgeDays!==7||s.policy?.controlTotals!=='count+sum+hash')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.windowFingerprint))e.push('fingerprint-distinct');
 if(s.batchGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueBatches!==0||t.trueReconciled!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.batchExecuted!==false||s.trueReconciled!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-matched');
  if(!f.valid||f.matched!==12||f.peeked!==1||f.batchExecuted!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-scene');
  if(g('left-only-named').leftOnly!==1||g('left-only-named').matched!==11)e.push('left-only-scene');
  if(g('right-only-named').rightOnly!==1)e.push('right-only-scene');
  if(g('value-diff-named').valueDiff!==1||g('value-diff-named').matched!==11)e.push('diff-scene');
  if(g('tolerance-diff-listed').toleranceDiff!==1||g('tolerance-diff-listed').matched!==11)e.push('tolerance-scene');
  if(g('duplicate-left-named').dupLeft!==1||g('duplicate-right-named').dupRight!==1)e.push('dup-scene');
  if(g('in-transit-after-cutoff').inTransit!==1||g('in-transit-after-cutoff').stale!==0)e.push('transit-scene');
  if(g('stale-in-transit').stale!==1)e.push('stale-scene');
  if(g('query-peek-only').peeked!==1||g('query-peek-only').matched!==0)e.push('peek-scene');
  if(g('netting-not-matched').matched!==0||g('netting-not-matched').leftOnly!==1)e.push('netting-scene');
  if(g('control-hash-mismatch').controlHashMatch!==false)e.push('hash-scene');
  if(g('james-summary').valid!==true||g('james-summary').matched!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').matched!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('auto-writeoff-claim-blocked').invalid?.some(x=>x==='auto-writeoff-claim-blocked'))e.push('writeoff-named');
  if(!g('left-over-cap-blocked').invalid?.some(x=>x.startsWith('left-over-cap')))e.push('cap-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','left-step-unknown-blocked','right-step-unknown-blocked','left-value-invalid-blocked','right-key-invalid-blocked','arrival-negative-blocked','left-over-cap-blocked','right-over-cap-blocked','cutoff-invalid-blocked','now-before-cutoff-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','auto-writeoff-claim-blocked','netting-claim-blocked','drop-unmatched-claim-blocked','duplicate-as-one-claim-blocked','cutoff-ignore-claim-blocked','rerun-double-count-claim-blocked','tolerance-unlimited-claim-blocked','hash-skip-claim-blocked','safety-claim-invalid-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-reconcile-blocked','true-writeoff-blocked','true-persist-blocked','claim-reconciled-blocked','claim-closed-blocked','ref-reuse-different-entries-blocked','summary-with-entries-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=28+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--reconcile','--writeoff','--persist','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真对账落账不真核销不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationBatchReconciliation();const errs=validateRegistrationBatchReconciliation(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-batch-reconciliation-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-batch-reconciliation-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记批处理对账(一页,未发送)\n\n13单登记批处理对账:席只认liudi-s4与指挥官、James只汇总,只读query只窥探、写步12逐键对,控制总数笔数金额哈希三对先行,左有右无右有左无逐键具名不净额抵销不静默丢,同键金额差具名挂账不自动核销、容差1内单列不算对上,同侧重复键具名不按一笔,截止后到账入在途不算差、在途超7天陈旧具名,断点续跑不重对不双计,宣称自动核销/净额抵销/丢未达/重复算一笔/忽略截止/重跑双计/无限容差/跳哈希整拒,载荷白名单7字段,单侧条目上限104,夜里离线挂队。真登记0、真对账0、真核销0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。批处理对账齐≠已对账≠已核销≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
