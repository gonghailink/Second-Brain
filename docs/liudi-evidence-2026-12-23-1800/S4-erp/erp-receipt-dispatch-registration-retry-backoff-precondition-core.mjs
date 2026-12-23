// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记导出(exportSpecs真调用取规格)+登记查询闸(registrationQueryGate真调用派生逐单状态)+重试请求(席位/错误类/尝试次/已耗时/Retry-After/退避参数/抖动/幂等键有无/已成功单集) ③输出 13单登记重试退避规格(11字段)+退避闸判定(可重试错误白名单与终局错误整拒/指数退避基数倍增封顶/抖动/尝试上限/总时限预算/Retry-After优先/只重试失败单不重跑已成功/无幂等键不重试写) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加不点亮不删除不真重试不真执行,退避齐≠已重试≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:幂等键只判同键重放回原结果、乐观并发只判版本CAS冲突、限流配额只判跨操作额度与超窗排队retryAfter——13单登记重试退避面无一处实算:哪些错误可重试哪些终局整拒、退避基数倍增封顶各多少、抖动怎样防多席同刻齐重试、尝试上限与总时限预算谁先到顶、服务端Retry-After与本地退避谁优先、部分成功后整批重跑会不会重复已成功单、无幂等键的写重试怎样挡、退避中取消与夜里离线。同名件施工前文件0、开关账「ERP回执链派单登记重试」命中0。本包真调用上游exportSpecs与registrationQueryGate派生状态,不复制登记/查询判定、不改上游本体、不真重试不真睡眠。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {exportSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-export-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,RETRY_RATE_CAP=10,ATTEMPT_CAP=5,BASE_MS=1000,FACTOR=2,CAP_MS=30000,DEADLINE_MS=120000;
export const RETRYABLE=['timeout','connection-reset','upstream-5xx','rate-limited','temporarily-unavailable'];
export const NON_RETRYABLE=['validation','auth','forbidden','conflict','not-found','final-failure'];
export const RETRY_GATES=['重试席分级登记席liudi-s4与指挥官可重试James只汇总同席公开未知挡','只重试可重试错误超时连接重置上游5xx限流暂时不可用终局与校验鉴权冲突整拒','指数退避基数1000毫秒倍增2封顶30000毫秒提案参数越界整拒','抖动只认none与full与equal防多席同刻齐重试无抖动须声明','尝试上限5次含首试超限整拒转人工不无限重试','总时限预算120000毫秒已耗时加下次退避超预算整拒','服务端Retry-After优先于本地退避取较大者不许提前重试','只重试失败单已成功单集整拒重跑防重复登记','写重试必带幂等键无键整拒读重试免键','载荷白名单7字段不带防重码与letterRef与证据','单次上限13单限速10次提案夜里离线挂队不重试','不真重试不真睡眠不真执行不产生ack不删原件不覆盖'];
export function retrySpecs(){return exportSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
 expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',exportFingerprint:s.fingerprint,
 retryPolicy:'exp-backoff-1s-x2-cap30s-max5',
 fingerprint:sha('reg-retry:'+s.step+':'+s.fingerprint)}));}
export function backoffDelayMs(attempt,{baseMs=BASE_MS,factor=FACTOR,capMs=CAP_MS,jitter='none',seed='liudi-s4'}={}){
 // attempt=下一次尝试序号(2..5);退避序号=attempt-1,首重试等base
 const raw=Math.min(capMs,baseMs*Math.pow(factor,attempt-2));
 if(jitter==='none')return raw;
 const frac=parseInt(sha(seed+':'+attempt).slice(0,8),16)/0xffffffff;
 if(jitter==='full')return Math.floor(raw*frac);
 if(jitter==='equal')return Math.floor(raw/2+raw/2*frac);
 return null;}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-retry',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-retry',queryRef:'retry-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
export function registrationRetryBackoffGate(input={}){
 const invalid=[];const specs=retrySpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.retry||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('retry-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isRetrier=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isRetrier)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['retry','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='retry')invalid.push('james-summary-only');
 if(x.type==='summary'&&x.steps&&x.steps.length)invalid.push('summary-with-steps');
 if((x.retryCount??1)>RETRY_RATE_CAP)invalid.push('rate-over-cap:'+x.retryCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.retryNow)invalid.push('true-retry-blocked');
 if(x.sleep)invalid.push('true-sleep-blocked');
 if(x.execute)invalid.push('true-execute-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('retry-produces-ack');
 if(x.cancelDuringBackoff&&x.type==='retry')invalid.push('cancelled-during-backoff');
 // 错误类:可重试白名单,终局/校验/鉴权/冲突整拒,未知整拒
 let errorClass=null;
 if(x.type==='retry'){
  if(!x.errorClass)invalid.push('error-class-missing');
  else if(NON_RETRYABLE.includes(x.errorClass))invalid.push('error-non-retryable:'+x.errorClass);
  else if(!RETRYABLE.includes(x.errorClass))invalid.push('error-class-unknown:'+x.errorClass);
  else errorClass=x.errorClass;}
 const attempt=x.attempt??2;
 if(x.type==='retry'){
  if(!Number.isInteger(attempt)||attempt<2)invalid.push('attempt-invalid:'+attempt);
  else if(attempt>ATTEMPT_CAP)invalid.push('attempt-over-cap:'+attempt);}
 const baseMs=x.baseMs??BASE_MS,factor=x.factor??FACTOR,capMs=x.capMs??CAP_MS;
 if(x.type==='retry'){
  if(!Number.isInteger(baseMs)||baseMs<100||baseMs>10000)invalid.push('base-ms-out-of-range:'+baseMs);
  if(factor!==2&&factor!==3)invalid.push('factor-invalid:'+factor);
  if(!Number.isInteger(capMs)||capMs<baseMs||capMs>300000)invalid.push('cap-ms-out-of-range:'+capMs);}
 const jitter=x.jitter??'full';
 if(x.type==='retry'&&!['none','full','equal'].includes(jitter))invalid.push('jitter-invalid:'+jitter);
 if(x.type==='retry'&&jitter==='none'&&!x.declareNoJitter)invalid.push('no-jitter-undeclared');
 // 写重试必带幂等键(与幂等键包咬合),读重试免键
 const mode=x.mode??'write';
 if(x.type==='retry'&&!['write','read'].includes(mode))invalid.push('mode-invalid:'+mode);
 if(x.type==='retry'&&mode==='write'&&!x.hasIdempotencyKey)invalid.push('write-retry-without-idempotency-key');
 const steps=x.type==='retry'?(x.steps||[]):[];
 if(x.type==='retry'&&!steps.length)invalid.push('steps-empty');
 if(steps.length>ROW_CAP)invalid.push('row-over-cap:'+steps.length);
 const seenSteps=new Set();let matched=0;
 for(const st of steps){
  if(!byStep[st]){invalid.push('step-unknown:'+st);continue;}
  if(seenSteps.has(st))invalid.push('duplicate-step:'+st);
  seenSteps.add(st);matched++;}
 // 只重试失败单:已成功单集与重试单集相交整拒
 for(const st of (x.succeededSteps||[])){
  if(!byStep[st])invalid.push('succeeded-step-unknown:'+st);
  else if(seenSteps.has(st))invalid.push('retry-succeeded-step:'+st);}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 // 退避实算:本地指数退避与Retry-After取较大者;总预算=已耗时+下次退避
 let localDelayMs=null,nextDelayMs=null,retryAfterApplied=0;
 const elapsedMs=x.elapsedMs??0,retryAfterMs=x.retryAfterMs??0;
 if(x.type==='retry'){
  if(!Number.isFinite(elapsedMs)||elapsedMs<0)invalid.push('elapsed-invalid:'+elapsedMs);
  if(!Number.isFinite(retryAfterMs)||retryAfterMs<0)invalid.push('retry-after-invalid:'+retryAfterMs);
  if(Number.isInteger(attempt)&&attempt>=2&&attempt<=ATTEMPT_CAP&&['none','full','equal'].includes(jitter)){
   localDelayMs=backoffDelayMs(attempt,{baseMs,factor,capMs,jitter,seed:x.seed||'liudi-s4'});
   nextDelayMs=Math.max(localDelayMs,retryAfterMs||0);
   retryAfterApplied=retryAfterMs>localDelayMs?1:0;
   if(Number.isFinite(elapsedMs)&&elapsedMs+nextDelayMs>DEADLINE_MS)
    invalid.push('deadline-budget-exceeded:'+(elapsedMs+nextDelayMs));}}
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 const wouldRetry=valid&&!queuedNight?matched:0;
 return {valid,invalid:[...new Set(invalid)],actor:valid?x.actor:null,type:x.type||null,
  matched:valid?matched:0,errorClass:valid?errorClass:null,attempt:valid&&x.type==='retry'?attempt:null,
  localDelayMs:valid?localDelayMs:null,nextDelayMs:valid?nextDelayMs:null,
  retryAfterApplied:valid?retryAfterApplied:0,
  wouldRetry,stepCount:wouldRetry,totalSlips:13,expectedReceipts:483,
  partialRetry:steps.length>0&&steps.length<13,
  queued:valid&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  retried:false,slept:false,executed:false,registered:false,dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  appended:0,lit:1,pendingLit:29,trueLedgerConnected:false,deleted:false,executable:false};}
const ALL=retrySpecs().map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const X=(extra={})=>({retry:{actor:'liudi-s4',type:'retry',purpose:'reg-retry',steps:ALL,
 errorClass:'timeout',attempt:2,hasIdempotencyKey:true,...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationRetryBackoffGate(input)});
 return [S('full-retry-attempt2',X()),
  S('attempt3',X({attempt:3})),
  S('attempt4',X({attempt:4})),
  S('attempt5-cap-boundary',X({attempt:5})),
  S('no-jitter-declared',X({jitter:'none',declareNoJitter:true})),
  S('equal-jitter',X({jitter:'equal'})),
  S('partial-3-failed-only',X({steps:['dispatch','delivery','arrival'],
   succeededSteps:ALL.filter(s=>!['dispatch','delivery','arrival'].includes(s))})),
  S('commander-retry',X({actor:'commander'})),
  S('james-summary',{retry:{actor:'james',type:'summary',purpose:'reg-retry'}}),
  S('operator-summary',{retry:{actor:'liudi-s4',type:'summary',purpose:'reg-retry'}}),
  S('fields-subset',X({fields:['slipNo','step','state']})),
  S('error-connection-reset',X({errorClass:'connection-reset'})),
  S('error-upstream-5xx',X({errorClass:'upstream-5xx'})),
  S('error-rate-limited-retry-after',X({errorClass:'rate-limited',retryAfterMs:60000})),
  S('retry-after-smaller-than-local',X({retryAfterMs:10,jitter:'none',declareNoJitter:true})),
  S('read-retry-no-key',X({mode:'read',hasIdempotencyKey:false})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('registered-state-retry',{...X(),registrations:regs(ALL)}),
  S('deadline-boundary',X({elapsedMs:119000,jitter:'none',declareNoJitter:true})),
  S('custom-base-cap',X({baseMs:500,capMs:5000,attempt:5,jitter:'none',declareNoJitter:true})),
  S('factor3',X({factor:3,attempt:3,jitter:'none',declareNoJitter:true})),
  S('james-retry-blocked',X({actor:'james'})),
  S('peer-retry-blocked',X({actor:'liudi-s1'})),
  S('public-blocked',X({actor:'public'})),
  S('unknown-actor-blocked',X({actor:'mallory'})),
  S('error-validation-blocked',X({errorClass:'validation'})),
  S('error-auth-blocked',X({errorClass:'auth'})),
  S('error-conflict-blocked',X({errorClass:'conflict'})),
  S('error-final-blocked',X({errorClass:'final-failure'})),
  S('error-unknown-blocked',X({errorClass:'mystery'})),
  S('error-missing-blocked',X({errorClass:undefined})),
  S('attempt-over-cap-blocked',X({attempt:6})),
  S('attempt-first-blocked',X({attempt:1})),
  S('attempt-fraction-blocked',X({attempt:2.5})),
  S('base-too-small-blocked',X({baseMs:50})),
  S('base-too-large-blocked',X({baseMs:20000})),
  S('factor-invalid-blocked',X({factor:10})),
  S('cap-below-base-blocked',X({capMs:500})),
  S('jitter-invalid-blocked',X({jitter:'random-ish'})),
  S('no-jitter-undeclared-blocked',X({jitter:'none'})),
  S('write-no-idem-key-blocked',X({hasIdempotencyKey:false})),
  S('mode-invalid-blocked',X({mode:'force'})),
  S('retry-succeeded-step-blocked',X({steps:['dispatch'],succeededSteps:['dispatch']})),
  S('succeeded-unknown-blocked',X({succeededSteps:['teleport']})),
  S('deadline-exceeded-blocked',X({elapsedMs:119500,jitter:'none',declareNoJitter:true})),
  S('elapsed-negative-blocked',X({elapsedMs:-1})),
  S('retry-after-negative-blocked',X({retryAfterMs:-5})),
  S('cancel-during-backoff-blocked',X({cancelDuringBackoff:true})),
  S('steps-empty-blocked',X({steps:[]})),
  S('steps-unknown-blocked',X({steps:['teleport']})),
  S('steps-duplicate-blocked',X({steps:['dispatch','dispatch']})),
  S('summary-with-steps-blocked',{retry:{actor:'james',type:'summary',purpose:'reg-retry',steps:['dispatch']}}),
  S('rate-over-cap-blocked',X({retryCount:11})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('field-letterref-blocked',X({fields:['letterRef']})),
  S('fields-empty-blocked',X({fields:[]})),
  S('purpose-missing-blocked',{retry:{actor:'liudi-s4',type:'retry',steps:ALL,errorClass:'timeout',attempt:2,hasIdempotencyKey:true}}),
  S('type-invalid-blocked',X({type:'force'})),
  S('true-retry-blocked',X({retryNow:true})),
  S('true-sleep-blocked',X({sleep:true})),
  S('true-execute-blocked',X({execute:true})),
  S('ack-blocked',X({ack:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('credential-key-blocked',{...X(),token:'x'}),
  S('claim-retried-blocked',{...X(),claim:'retried'}),
  S('claim-closed-blocked',{...X(),claim:'closed'}),
  S('upstream-invalid-blocked',{...X(),registrations:[{step:'teleport',letterRef:'L-x'}]})];}
export function buildRegistrationRetryBackoff(){
 const specs=retrySpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-retry-backoff-precondition-awaiting-retry',
  retryGates:RETRY_GATES,resultFields:RESULT_FIELDS,specs,
  schedule:[2,3,4,5].map(a=>({attempt:a,rawDelayMs:backoffDelayMs(a,{jitter:'none'})})),
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:11,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:RETRY_RATE_CAP,
   attemptCap:ATTEMPT_CAP,baseMs:BASE_MS,factor:FACTOR,capMs:CAP_MS,deadlineMs:DEADLINE_MS,
   retryableClasses:RETRYABLE.length,nonRetryableClasses:NON_RETRYABLE.length,
   trueRegistered:0,trueRetries:0,trueExecutes:0,dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,retried:false,slept:false,trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationRetryBackoff(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==11||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.attemptCap!==5||t.baseMs!==1000||t.factor!==2||t.capMs!==30000||t.deadlineMs!==120000||t.retryableClasses!==5||t.nonRetryableClasses!==6)e.push('shape');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.retryGates.length!==12)e.push('gates');
 if(JSON.stringify(s.schedule)!==JSON.stringify([{attempt:2,rawDelayMs:1000},{attempt:3,rawDelayMs:2000},{attempt:4,rawDelayMs:4000},{attempt:5,rawDelayMs:8000}]))e.push('schedule');
 if(t.trueRegistered!==0||t.trueRetries!==0||t.trueExecutes!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.retried!==false||s.slept!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==70)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-retry-attempt2');
  if(!f.valid||f.matched!==13||f.wouldRetry!==13||f.retried!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('full');
  if(!(f.nextDelayMs>=0&&f.nextDelayMs<=1000))e.push('full-jitter-range');
  if(g('no-jitter-declared').nextDelayMs!==1000)e.push('delay-attempt2');
  if(g('attempt5-cap-boundary').valid!==true)e.push('attempt5');
  const ra=g('error-rate-limited-retry-after');
  if(!ra.valid||ra.nextDelayMs!==60000||ra.retryAfterApplied!==1)e.push('retry-after');
  if(g('retry-after-smaller-than-local').nextDelayMs!==1000||g('retry-after-smaller-than-local').retryAfterApplied!==0)e.push('retry-after-smaller');
  if(g('partial-3-failed-only').wouldRetry!==3||g('partial-3-failed-only').partialRetry!==true)e.push('partial');
  if(g('james-summary').valid!==true||g('james-summary').wouldRetry!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').wouldRetry!==0)e.push('night');
  if(g('deadline-boundary').valid!==true||g('deadline-boundary').nextDelayMs!==1000)e.push('deadline-boundary');
  if(g('custom-base-cap').nextDelayMs!==4000)e.push('custom-cap');
  if(g('factor3').nextDelayMs!==3000)e.push('factor3');
  if(!g('error-final-blocked').invalid?.some(x=>x.startsWith('error-non-retryable')))e.push('final-named');
  if(!g('write-no-idem-key-blocked').invalid?.some(x=>x==='write-retry-without-idempotency-key'))e.push('idem-named');
  if(!g('retry-succeeded-step-blocked').invalid?.some(x=>x.startsWith('retry-succeeded-step')))e.push('succeeded-named');
  for(const n of ['james-retry-blocked','peer-retry-blocked','public-blocked','unknown-actor-blocked','error-validation-blocked','error-auth-blocked','error-conflict-blocked','error-final-blocked','error-unknown-blocked','error-missing-blocked','attempt-over-cap-blocked','attempt-first-blocked','attempt-fraction-blocked','base-too-small-blocked','base-too-large-blocked','factor-invalid-blocked','cap-below-base-blocked','jitter-invalid-blocked','no-jitter-undeclared-blocked','write-no-idem-key-blocked','mode-invalid-blocked','retry-succeeded-step-blocked','succeeded-unknown-blocked','deadline-exceeded-blocked','elapsed-negative-blocked','retry-after-negative-blocked','cancel-during-backoff-blocked','steps-empty-blocked','steps-unknown-blocked','steps-duplicate-blocked','summary-with-steps-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','true-retry-blocked','true-sleep-blocked','true-execute-blocked','ack-blocked','overwrite-blocked','delete-original-blocked','credential-key-blocked','claim-retried-blocked','claim-closed-blocked','upstream-invalid-blocked'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--retry','--sleep','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete','--force'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真重试不真睡眠不真执行不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationRetryBackoff();const errs=validateRegistrationRetryBackoff(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-retry-backoff-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-retry-backoff-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记重试退避(一页,未发送)\n\n13单登记重试退避:重试席只认liudi-s4与指挥官、James只汇总,只重试超时/连接重置/上游5xx/限流/暂时不可用,校验鉴权冲突终局整拒,指数退避基数1000毫秒倍增2封顶30000毫秒,抖动full/equal防齐重试,尝试上限5次,总时限预算120000毫秒,Retry-After优先取较大者,只重试失败单不重跑已成功,写重试必带幂等键,载荷白名单7字段,单次上限13单,夜里离线挂队。真登记0、真重试0、真执行0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。退避齐≠已重试≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,schedule:s.schedule,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
