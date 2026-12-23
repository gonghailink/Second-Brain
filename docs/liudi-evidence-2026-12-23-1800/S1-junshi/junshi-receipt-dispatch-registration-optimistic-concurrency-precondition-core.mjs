// 接口卡五栏:①归件器官 军师+面板 ②输入 回执链13单登记限流配额规格(rateLimitSpecs真导入)+登记限流闸(registrationRateLimitGate真调用交叉对版,内含水印/权限矩阵)+乐观并发请求(核查席/批准席/受众/级别/用途/saltRef名/k/单集/optimisticRef/mode/writeSeat/writes/currentVersions/retryAttempt/reread/presentedCas/outputFields) ③输出 13单登记乐观并发规格(12字段)+CAS闸判定(写席只认liudi-s1与指挥官,每写必带expectedVersion盲写整拒,版本基底未登记0/已登记1/已完成2,陈旧版本逐单具名冲突整批原子不应用不后写覆盖,未来版本整拒,同批同单重复整拒,已完成终态不可写,版本只增新版本=当前+1跳版回退强制覆盖整拒,冲突重试须重读上限3,呈递CAS表篡改逐名检出,输出白名单11字段不带写集本体防重码letterRef证据,缺单partialOptimisticConcurrency,限速幂等夜里离线) ④唯一操作人 liudi-s1 ⑤边界 只读本地不放行不接真源不点亮不追加不部署不真应用不真执行不外发不登记不删原件不碰凭证值不持有盐值,军师API不外卖,终裁James,CAS齐≠已应用≠已登记≠已派发≠已放行≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:限流配额只判三层配额与Retry-After,权限矩阵只判逐格定级,各登记面闸只各自声明ref异参复用挡——13单登记乐观并发面无一处实算:两席同读一单后先后写谁赢/盲写怎样挡/陈旧版本逐单冲突还是后写覆盖/未来版本伪造/同批同单自冲突/已完成终态写/版本跳版回退宣称/冲突后不重读重试/整批一单冲突其余应用还是原子不应用无实算。同名件施工前文件0、开关账「军师回执派单登记乐观」命中0(ERP/套餐/备份同名件判各自单,不混)。本包真调用上游registrationRateLimitGate交叉对版,本地CAS实算,不复制限流/矩阵/水印/脱敏/查询/登记判定、不改上游本体。executable恒false。82单零预期靠回读判据;台账外1封待裁未并入41。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {rateLimitSpecs,registrationRateLimitGate,OPERATIONS as RATE_OPERATIONS} from './junshi-receipt-dispatch-registration-rate-limit-quota-precondition-core.mjs';
import {REGISTRAR,RULER,BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,STEP_CAP,RATE_CAP} from './junshi-receipt-dispatch-registration-watermark-precondition-core.mjs';
import {querySpecs} from './junshi-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','keyValue','privateKey','saltValue','salt','mappingTable','markKey','rowContent','plaintext','casBody','writeBody','cells'];
export {BOUNDARY,OPERATOR,CHANNEL,REGISTRAR,RULER,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,RETENTION_DAYS,STEP_CAP,RATE_CAP};
export const MODES=['check','verify'];
export const OPERATIONS=[...RATE_OPERATIONS,'optimistic-concurrency'];
export const WRITE_SEATS=[REGISTRAR,RULER];
export const RETRY_CAP=3;
export const OUTPUT_FIELDS=['writeCount','matchedCount','conflictCount','terminalCount','wouldApplyCount','versionSumBefore','versionSumAfter','retryAttempt','reread','atomic','casChecksum'];
export const COUNT_FIELDS=['stepCount','versionSum','unregisteredCount','registeredCount','completedCount','maxVersion','casChecksum'];
export const AUDIENCES=[RULER,'james',...PEER_SEATS];
export const OPTIMISTIC_GATES=['核查席只认登记席liudi-s1,批准只认指挥官approve非附条件独立信,自批挡,James批准挡','受众只认指挥官/其余五席liudi-s2..s6/James,公开未知本席自发挡','级别承水印闸:full只指挥官,masked只其余五席,summary只James与指挥官,James明细挡','用途+optimisticRef+saltRef名必填只记名saltref:liudi-s1-reg-redact-v1,混盐值/标记钥/映射表/CAS本体/写集本体整拒,不持有盐值','写席只认liudi-s1与指挥官,James只汇总,同席/公开/未知作写席整拒','每写必带expectedVersion,盲写整拒,版本须非负整数','版本基底未登记0/已登记1/已完成2,陈旧版本逐单具名冲突,整批原子不应用不后写覆盖','未来版本整拒,同批同单重复整拒,未知单整拒','已完成终态不可写,版本只增新版本=当前+1,跳版/回退/强制覆盖宣称整拒','冲突重试须重读,重试上限3次,呈递CAS表篡改逐名检出','缺单标partialOptimisticConcurrency,单次上限13单/限速10次提案,k2-5默认3承脱敏抑制,输出白名单11字段不带写集本体/防重码/letterRef/证据','夜里离线挂队不测算,重复幂等optimisticRef异参复用挡,只读本地CAS实算不真应用不改状态不产生ack不外发不覆盖不删原件'];
export function optimisticSpecs(){return rateLimitSpecs().map(s=>({stepId:s.stepId,slipId:s.slipId,layer:s.layer,seq:s.seq,deps:[...s.deps],
 payload:s.payload,payloadBucket:s.payloadBucket,ruler:s.ruler,registrar:s.registrar,rateLimitFingerprint:s.fingerprint,
 retentionDays:RETENTION_DAYS,
 fingerprint:sha('junshi-reg-optimistic:'+s.stepId+':'+s.fingerprint)}));}
const ALL=querySpecs();const ALLSTEPS=ALL.map(s=>s.stepId);
export function currentVersionsFor(registrations=[],completed=[],overrides=null){
 const reg=new Set((registrations||[]).map(r=>r&&r.stepId));const done=new Set(completed||[]);
 const versions={};const problems=[];
 for(const id of ALLSTEPS)versions[id]=done.has(id)?2:(reg.has(id)?1:0);
 if(overrides!==null&&overrides!==undefined){
  if(typeof overrides!=='object'||Array.isArray(overrides))problems.push('current-versions-not-object');
  else for(const [id,v] of Object.entries(overrides)){
   if(!ALLSTEPS.includes(id)){problems.push('current-version-unknown-step:'+id);continue;}
   if(!Number.isInteger(v)||v<0||v>999){problems.push('current-version-invalid:'+id+':'+v);continue;}
   versions[id]=v;}}
 return {versions,problems,reg,done};}
export function casCounts(registrations=[],completed=[],overrides=null){
 const {versions,reg,done}=currentVersionsFor(registrations,completed,overrides);
 const versionSum=ALLSTEPS.reduce((a,id)=>a+versions[id],0);
 const completedCount=ALLSTEPS.filter(id=>done.has(id)).length;
 const registeredCount=ALLSTEPS.filter(id=>reg.has(id)&&!done.has(id)).length;
 return {stepCount:13,versionSum,unregisteredCount:13-completedCount-registeredCount,
  registeredCount,completedCount,maxVersion:Math.max(...ALLSTEPS.map(id=>versions[id])),
  casChecksum:sha(JSON.stringify(ALLSTEPS.map(id=>[id,versions[id]])))};}
export function assessWrites(writes,registrations=[],completed=[],overrides=null){
 const {versions,problems,done}=currentVersionsFor(registrations,completed,overrides);
 const conflicts=[];const terminal=[];let matched=0;const seen=new Set();
 for(const w of writes||[]){
  if(!w||typeof w!=='object'||Array.isArray(w)){problems.push('write-not-object');continue;}
  for(const k of Object.keys(w))if(!['stepId','expectedVersion','newVersionClaim'].includes(k))
   problems.push('write-field-not-whitelisted:'+k);
  if(!ALLSTEPS.includes(w.stepId)){problems.push('write-step-unknown:'+w.stepId);continue;}
  if(seen.has(w.stepId)){problems.push('write-duplicate:'+w.stepId);continue;}
  seen.add(w.stepId);
  if(w.expectedVersion===undefined||w.expectedVersion===null){problems.push('blind-write-blocked:'+w.stepId);continue;}
  if(!Number.isInteger(w.expectedVersion)||w.expectedVersion<0){problems.push('expected-version-invalid:'+w.stepId+':'+w.expectedVersion);continue;}
  const cur=versions[w.stepId];
  if(w.newVersionClaim!==undefined){
   if(!Number.isInteger(w.newVersionClaim))problems.push('new-version-claim-invalid:'+w.stepId+':'+w.newVersionClaim);
   else if(w.newVersionClaim>cur+1)problems.push('version-skip-blocked:'+w.stepId+':'+w.newVersionClaim+'>'+(cur+1));
   else if(w.newVersionClaim<cur+1)problems.push('version-rollback-blocked:'+w.stepId+':'+w.newVersionClaim+'<'+(cur+1));}
  if(done.has(w.stepId)){terminal.push(w.stepId);continue;}
  if(w.expectedVersion>cur){problems.push('future-version-blocked:'+w.stepId+':expected-'+w.expectedVersion+'-current-'+cur);continue;}
  if(w.expectedVersion<cur){conflicts.push('stale-version-conflict:'+w.stepId+':expected-'+w.expectedVersion+'-current-'+cur);continue;}
  matched++;}
 const versionSumBefore=ALLSTEPS.reduce((a,id)=>a+versions[id],0);
 const wouldApplyCount=conflicts.length?0:matched;
 return {problems,conflicts,terminal,matchedCount:matched,conflictCount:conflicts.length,
  terminalCount:terminal.length,wouldApplyCount,versionSumBefore,
  versionSumAfter:versionSumBefore+wouldApplyCount,versions};}
export function registrationOptimisticGate(input={}){
 const invalid=[];const sp=optimisticSpecs();
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const u=input.optimistic||{};
 for(const k of CRED)if(k in u)invalid.push('credential-key:'+k);
 const mode=u.mode||'check';
 if(!u.checkSeat||!u.approver||!u.audience||!u.level||!u.purpose||!u.optimisticRef||!u.saltRef||!u.writeSeat)invalid.push('optimistic-field-missing');
 if(!MODES.includes(mode))invalid.push('mode-invalid:'+mode);
 if(u.checkSeat&&u.checkSeat!==REGISTRAR)invalid.push('check-seat-blocked:'+u.checkSeat);
 if(u.approver&&u.approver!==RULER)invalid.push(u.approver===u.checkSeat||u.approver===REGISTRAR?'self-approve-blocked':'approver-blocked:'+u.approver);
 if(u.approvalDecision&&u.approvalDecision!=='approve')invalid.push('approval-not-approve:'+u.approvalDecision);
 if(u.approvalConditional)invalid.push('approval-conditional');
 if(u.writeSeat&&!WRITE_SEATS.includes(u.writeSeat))invalid.push('write-seat-blocked:'+u.writeSeat);
 const isCmd=u.audience===RULER,isJames=u.audience==='james',isPeer=PEER_SEATS.includes(u.audience);
 if(u.audience&&!isCmd&&!isJames&&!isPeer)invalid.push(u.audience===REGISTRAR?'self-share-blocked':'audience-blocked:'+u.audience);
 if(u.level&&!['full','masked','summary'].includes(u.level))invalid.push('level-invalid:'+u.level);
 if(u.level==='full'&&u.audience&&!isCmd)invalid.push('full-audience-blocked:'+u.audience);
 if(u.level==='masked'&&u.audience&&!isPeer)invalid.push('masked-audience-blocked:'+u.audience);
 if(u.level==='summary'&&u.audience&&!isJames&&!isCmd)invalid.push('summary-audience-blocked:'+u.audience);
 if(isJames&&u.level&&u.level!=='summary')invalid.push('james-detail-blocked');
 if(u.saltRef&&u.saltRef!==SALT_REF)invalid.push('salt-ref-not-name:'+u.saltRef);
 const k=u.k??K_DEFAULT;
 if(!Number.isInteger(k)||k<K_MIN||k>K_MAX)invalid.push('k-blocked:'+u.k);
 const outputFields=Array.isArray(u.outputFields)&&u.outputFields.length?u.outputFields:OUTPUT_FIELDS;
 for(const f of outputFields)if(!OUTPUT_FIELDS.includes(f))invalid.push('output-field-not-whitelisted:'+f);
 if(u.outputFields&&!u.outputFields.length)invalid.push('output-fields-empty');
 if((u.checkCount??1)>RATE_CAP)invalid.push('rate-over-cap:'+u.checkCount);
 if(u.ack)invalid.push('optimistic-produces-ack');
 if(u.trueApply)invalid.push('true-apply-blocked');
 if(u.appliedClaim)invalid.push('applied-claim-blocked');
 if(u.executeClaim)invalid.push('execute-claim-blocked');
 if(u.externalDestination)invalid.push('external-destination-blocked');
 if(u.overwrite)invalid.push('overwrite-blocked');
 if(u.forceOverwrite)invalid.push('force-overwrite-blocked');
 if(u.terminalWriteClaim)invalid.push('terminal-write-claim-blocked');
 if(u.deleteOriginal)invalid.push('delete-original');
 const retryAttempt=u.retryAttempt??0;
 if(!Number.isInteger(retryAttempt)||retryAttempt<0)invalid.push('retry-attempt-invalid:'+u.retryAttempt);
 else if(retryAttempt>RETRY_CAP)invalid.push('retry-over-cap:'+retryAttempt);
 if(retryAttempt>0&&!u.reread)invalid.push('retry-without-reread');
 const queued=!!(u.night||u.offline);
 if(u.level==='summary'&&u.steps?.length)invalid.push('summary-with-steps');
 if(u.writes!==undefined&&!Array.isArray(u.writes))invalid.push('writes-not-array');
 if(Array.isArray(u.writes)&&!u.writes.length)invalid.push('writes-empty');
 if(Array.isArray(u.writes)&&u.writes.length>13)invalid.push('writes-over-cap:'+u.writes.length);
 const writes=Array.isArray(u.writes)?u.writes:[];
 const assessed=assessWrites(writes,input.registrations||[],input.completed||[],u.currentVersions??null);
 for(const p of assessed.problems)invalid.push(p);
 const rl=registrationRateLimitGate({rateLimit:{limitSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
  audience:u.audience,level:u.level,purpose:u.purpose,rateLimitRef:'oc-rl-'+(u.optimisticRef||'x'),saltRef:u.saltRef,k,
  steps:u.level==='summary'?undefined:u.steps,usage:[{seat:'liudi-s2',operation:'query',count:1}]},
  registrations:input.registrations||[],completed:input.completed||[]});
 if(!rl.valid)for(const e of rl.invalid)invalid.push('upstream:'+e);
 const counts=casCounts(input.registrations||[],input.completed||[],u.currentVersions??null);
 let verify=null;
 if(mode==='verify'){
  const p=u.presentedCas;
  if(!p||typeof p!=='object'||Array.isArray(p))invalid.push('presented-cas-required');
  else{const diffs=[];
   for(const f of COUNT_FIELDS)if(p[f]!==counts[f])diffs.push(f);
   for(const f of Object.keys(p))if(!COUNT_FIELDS.includes(f))diffs.push('extra:'+f);
   verify={exact:diffs.length===0,diffs};}}
 let duplicateChecks=0;const seenU=input.seenChecks||{};
 const sig=JSON.stringify([mode,u.audience,u.level,u.purpose,u.saltRef,k,u.writeSeat,[...(u.steps||[])].sort().join(','),
  JSON.stringify(writes),JSON.stringify(u.currentVersions||null),retryAttempt,!!u.reread,outputFields.join(',')]);
 if(u.optimisticRef&&seenU[u.optimisticRef]){if(seenU[u.optimisticRef]===sig)duplicateChecks=1;else invalid.push('optimistic-ref-reuse:'+u.optimisticRef);}
 const valid=invalid.length===0;const active=valid&&!queued;
 const cas=active?{writeCount:writes.length,matchedCount:assessed.matchedCount,conflictCount:assessed.conflictCount,
  terminalCount:assessed.terminalCount,wouldApplyCount:assessed.wouldApplyCount,
  versionSumBefore:assessed.versionSumBefore,versionSumAfter:assessed.versionSumAfter,
  retryAttempt,reread:!!u.reread,atomic:true,casChecksum:counts.casChecksum}:null;
 return {valid,invalid:[...new Set(invalid)],mode,audience:u.audience||null,level:u.level||null,k,
  cas,counts:active?counts:null,verify:active?verify:null,conflicts:assessed.conflicts,terminal:assessed.terminal,
  matchedCount:assessed.matchedCount,conflictCount:assessed.conflictCount,terminalCount:assessed.terminalCount,
  wouldApplyCount:assessed.wouldApplyCount,versionSumBefore:assessed.versionSumBefore,versionSumAfter:assessed.versionSumAfter,
  rowCount:valid?rl.rowCount:0,exposed:valid?rl.exposed:0,suppressed:valid?rl.suppressed:0,
  summary:active?rl.summary:null,suppressedCells:valid?rl.suppressedCells:0,
  matchedSteps:valid?rl.matchedSteps:0,
  partialOptimisticConcurrency:valid&&u.level!=='summary'&&Array.isArray(u.steps)&&u.steps.length>0&&u.steps.length<13,
  totalSlips:13,payloadReceipts:410,expectedReceipts:41,
  queued:valid&&queued?1:0,duplicateChecks,casApplied:false,applied:false,executed:false,
  registered:false,originalRetained:true,ackProduced:false,stateMutated:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,deleted:false,credentialTouched:false,executable:false};}
const regs=list=>list.map(s=>({stepId:s.stepId,slipFingerprint:s.slipFingerprint,registrar:REGISTRAR,letterRef:'SIM-'+s.slipId,purpose:'receipt-chain'}));
const FULLREGS=regs(ALL);const BASE={registrations:FULLREGS,completed:[]};
const W=(v,extra={})=>ALLSTEPS.map(stepId=>({stepId,expectedVersion:v,...extra}));
const U=(extra={})=>({optimistic:{checkSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',approvalRef:'SIM-APPROVE-OC1',
 audience:'liudi-s2',level:'masked',purpose:'reg-optimistic',optimisticRef:'oc1',saltRef:SALT_REF,k:3,writeSeat:REGISTRAR,
 steps:[...ALLSTEPS],writes:W(1),...extra}});
const SIG=JSON.stringify(['check','liudi-s2','masked','reg-optimistic',SALT_REF,3,REGISTRAR,[...ALLSTEPS].sort().join(','),
 JSON.stringify(W(1)),JSON.stringify(null),0,false,OUTPUT_FIELDS.join(',')]);
const baseCounts=()=>registrationOptimisticGate({...U(),...BASE}).counts;
export function scenarios(){
 const S=(name,input)=>{const r=registrationOptimisticGate(input);
  return {name,valid:r.valid,invalid:r.invalid,cas:r.cas,counts:r.counts,verify:r.verify,
   conflicts:r.conflicts,terminal:r.terminal,matchedCount:r.matchedCount,conflictCount:r.conflictCount,
   terminalCount:r.terminalCount,wouldApplyCount:r.wouldApplyCount,
   versionSumBefore:r.versionSumBefore,versionSumAfter:r.versionSumAfter,rowCount:r.rowCount,
   exposed:r.exposed,suppressed:r.suppressed,matchedSteps:r.matchedSteps,partialOptimisticConcurrency:r.partialOptimisticConcurrency,
   summary:r.summary,suppressedCells:r.suppressedCells,queued:r.queued,duplicateChecks:r.duplicateChecks,
   originalRetained:r.originalRetained,casApplied:r.casApplied,applied:r.applied,executed:r.executed,
   registered:r.registered,closed:r.closed,nextBatchUnlocked:r.nextBatchUnlocked};};
 const bc=baseCounts();
 const presented=Object.fromEntries(COUNT_FIELDS.map(f=>[f,bc[f]]));
 const staleOne=W(1);staleOne[0]={stepId:ALLSTEPS[0],expectedVersion:0};
 const bumpW=W(1);bumpW[0]={stepId:ALLSTEPS[0],expectedVersion:2};
 return [S('full-registered-masked',{...U(),...BASE}),
  S('unregistered-masked',{...U({writes:W(0)}),registrations:[],completed:[]}),
  S('completed-masked',{...U({writes:W(2)}),registrations:FULLREGS,completed:ALLSTEPS}),
  S('frontier-masked',{...U({writes:ALLSTEPS.map(id=>({stepId:id,expectedVersion:id==='dispatch'?2:1}))}),registrations:FULLREGS,completed:['dispatch']}),
  S('commander-full',{...U({audience:RULER,level:'full'}),...BASE}),
  S('commander-summary',{...U({audience:RULER,level:'summary',steps:undefined}),...BASE}),
  S('james-summary',{...U({audience:'james',level:'summary',steps:undefined}),...BASE}),
  S('peer-s6-masked',{...U({audience:'liudi-s6'}),...BASE}),
  S('stale-one-atomic',{...U({writes:staleOne}),...BASE}),
  S('stale-all',{...U({writes:W(0)}),...BASE}),
  S('concurrent-bump-matched',{...U({writes:bumpW,currentVersions:{[ALLSTEPS[0]]:2}}),...BASE}),
  S('commander-write-seat',{...U({writeSeat:RULER}),...BASE}),
  S('retry-reread',{...U({retryAttempt:1,reread:true}),...BASE}),
  S('retry-cap-boundary',{...U({retryAttempt:3,reread:true}),...BASE}),
  S('new-version-claim-ok',{...U({writes:W(1,{newVersionClaim:2})}),...BASE}),
  S('partial-masked',{...U({steps:ALLSTEPS.slice(0,3),writes:ALLSTEPS.slice(0,3).map(id=>({stepId:id,expectedVersion:1}))}),...BASE}),
  S('partial-high-masked',{...U({steps:['delivery','arrival','confirmation'],writes:['delivery','arrival','confirmation'].map(id=>({stepId:id,expectedVersion:1}))}),...BASE}),
  S('output-fields-subset',{...U({outputFields:['wouldApplyCount','atomic']}),...BASE}),
  S('k2-masked',{...U({k:2}),...BASE}),
  S('rate-boundary',{...U({checkCount:10}),...BASE}),
  S('peer-s3-masked',{...U({audience:'liudi-s3'}),...BASE}),
  S('verify-exact',{...U({mode:'verify',presentedCas:{...presented}}),...BASE}),
  S('verify-version-sum-tamper',{...U({mode:'verify',presentedCas:{...presented,versionSum:12}}),...BASE}),
  S('verify-completed-tamper',{...U({mode:'verify',presentedCas:{...presented,completedCount:1}}),...BASE}),
  S('verify-checksum-tamper',{...U({mode:'verify',presentedCas:{...presented,casChecksum:'deadbeef0000'}}),...BASE}),
  S('verify-extra-field',{...U({mode:'verify',presentedCas:{...presented,dedupeCode:'x'}}),...BASE}),
  S('duplicate-idempotent',{...U(),...BASE,seenChecks:{oc1:SIG}}),
  S('night-queued',{...U({night:true}),...BASE}),
  S('offline-queued',{...U({offline:true}),...BASE}),
  S('blind-write-blocked',{...U({writes:[{stepId:ALLSTEPS[0]}]}),...BASE}),
  S('blind-write-null',{...U({writes:[{stepId:ALLSTEPS[0],expectedVersion:null}]}),...BASE}),
  S('force-overwrite-blocked',{...U({forceOverwrite:true}),...BASE}),
  S('future-version-blocked',{...U({writes:[{stepId:ALLSTEPS[0],expectedVersion:2}]}),...BASE}),
  S('expected-negative',{...U({writes:[{stepId:ALLSTEPS[0],expectedVersion:-1}]}),...BASE}),
  S('expected-fraction',{...U({writes:[{stepId:ALLSTEPS[0],expectedVersion:1.5}]}),...BASE}),
  S('write-duplicate',{...U({writes:[{stepId:'delivery',expectedVersion:1},{stepId:'delivery',expectedVersion:1}]}),...BASE}),
  S('write-step-unknown',{...U({writes:[{stepId:'nope',expectedVersion:1}]}),...BASE}),
  S('writes-empty',{...U({writes:[]}),...BASE}),
  S('writes-over-cap',{...U({writes:[...W(1),{stepId:ALLSTEPS[0],expectedVersion:1}]}),...BASE}),
  S('writes-not-array',{...U({writes:{}}),...BASE}),
  S('write-seat-james',{...U({writeSeat:'james'}),...BASE}),
  S('write-seat-peer',{...U({writeSeat:'liudi-s2'}),...BASE}),
  S('write-seat-public',{...U({writeSeat:'public'}),...BASE}),
  S('write-seat-unknown',{...U({writeSeat:'nobody'}),...BASE}),
  S('terminal-write-claim',{...U({terminalWriteClaim:true}),...BASE}),
  S('version-skip',{...U({writes:[{stepId:ALLSTEPS[0],expectedVersion:1,newVersionClaim:3}]}),...BASE}),
  S('version-rollback',{...U({writes:[{stepId:ALLSTEPS[0],expectedVersion:1,newVersionClaim:1}]}),...BASE}),
  S('retry-without-reread',{...U({retryAttempt:1}),...BASE}),
  S('retry-over-cap',{...U({retryAttempt:4,reread:true}),...BASE}),
  S('retry-negative',{...U({retryAttempt:-1,reread:true}),...BASE}),
  S('current-version-unknown',{...U({currentVersions:{nope:2}}),...BASE}),
  S('current-version-invalid',{...U({currentVersions:{[ALLSTEPS[0]]:-1}}),...BASE}),
  S('current-version-fraction',{...U({currentVersions:{[ALLSTEPS[0]]:1.5}}),...BASE}),
  S('write-field-dedupe',{...U({writes:[{stepId:ALLSTEPS[0],expectedVersion:1,dedupeCode:'x'}]}),...BASE}),
  S('write-field-letterref',{...U({writes:[{stepId:ALLSTEPS[0],expectedVersion:1,letterRef:'x'}]}),...BASE}),
  S('write-field-evidence',{...U({writes:[{stepId:ALLSTEPS[0],expectedVersion:1,evidence:'x'}]}),...BASE}),
  S('write-field-payload',{...U({writes:[{stepId:ALLSTEPS[0],expectedVersion:1,payload:'x'}]}),...BASE}),
  S('check-seat-blocked',{...U({checkSeat:'liudi-s2'}),...BASE}),
  S('self-approve-blocked',{...U({approver:REGISTRAR}),...BASE}),
  S('approver-james-blocked',{...U({approver:'james'}),...BASE}),
  S('approver-public-blocked',{...U({approver:'public'}),...BASE}),
  S('approval-conditional',{...U({approvalConditional:true}),...BASE}),
  S('approval-reject',{...U({approvalDecision:'reject'}),...BASE}),
  S('audience-public-blocked',{...U({audience:'public'}),...BASE}),
  S('audience-unknown-blocked',{...U({audience:'nobody'}),...BASE}),
  S('self-share-blocked',{...U({audience:REGISTRAR}),...BASE}),
  S('full-to-peer-blocked',{...U({level:'full'}),...BASE}),
  S('full-to-james-blocked',{...U({audience:'james',level:'full'}),...BASE}),
  S('masked-to-james-blocked',{...U({audience:'james',level:'masked'}),...BASE}),
  S('masked-to-commander-blocked',{...U({audience:RULER,level:'masked'}),...BASE}),
  S('summary-to-peer-blocked',{...U({level:'summary',steps:undefined}),...BASE}),
  S('level-invalid',{...U({level:'raw'}),...BASE}),
  S('mode-invalid',{...U({mode:'apply'}),...BASE}),
  S('purpose-missing',{...U({purpose:undefined}),...BASE}),
  S('optimistic-ref-missing',{...U({optimisticRef:undefined}),...BASE}),
  S('salt-ref-missing',{...U({saltRef:undefined}),...BASE}),
  S('salt-ref-not-name',{...U({saltRef:'raw-salt'}),...BASE}),
  S('salt-value-blocked',{...U({saltValue:'x'}),...BASE}),
  S('cas-body-blocked',{...U({casBody:'x'}),...BASE}),
  S('write-body-blocked',{...U({writeBody:'x'}),...BASE}),
  S('k-too-small',{...U({k:1}),...BASE}),
  S('k-too-large',{...U({k:6}),...BASE}),
  S('output-field-dedupe-blocked',{...U({outputFields:['wouldApplyCount','dedupeCode']}),...BASE}),
  S('output-field-letterref-blocked',{...U({outputFields:['wouldApplyCount','letterRef']}),...BASE}),
  S('output-field-evidence-blocked',{...U({outputFields:['wouldApplyCount','evidence']}),...BASE}),
  S('output-field-writes-blocked',{...U({outputFields:['wouldApplyCount','writes']}),...BASE}),
  S('output-fields-empty',{...U({outputFields:[]}),...BASE}),
  S('steps-missing',{...U({steps:undefined}),...BASE}),
  S('steps-empty',{...U({steps:[]}),...BASE}),
  S('steps-over-cap',{...U({steps:[...ALLSTEPS,'dispatch']}),...BASE}),
  S('step-unknown',{...U({steps:['nope']}),...BASE}),
  S('step-duplicate',{...U({steps:['delivery','delivery','arrival']}),...BASE}),
  S('summary-with-steps',{...U({audience:'james',level:'summary'}),...BASE}),
  S('verify-presented-missing',{...U({mode:'verify'}),...BASE}),
  S('verify-presented-array',{...U({mode:'verify',presentedCas:[]}),...BASE}),
  S('rate-over',{...U({checkCount:11}),...BASE}),
  S('ref-reuse',{...U({writes:W(0)}),...BASE,seenChecks:{oc1:SIG}}),
  S('upstream-invalid',{...U(),registrations:[{stepId:'dispatch',slipFingerprint:'bad',registrar:REGISTRAR,letterRef:'SIM-X',purpose:'receipt-chain'}],completed:[]}),
  S('ack-blocked',{...U({ack:true}),...BASE}),
  S('true-apply-blocked',{...U({trueApply:true}),...BASE}),
  S('applied-claim-blocked',{...U({appliedClaim:true}),...BASE}),
  S('execute-claim-blocked',{...U({executeClaim:true}),...BASE}),
  S('external-destination-blocked',{...U({externalDestination:'https://example.invalid'}),...BASE}),
  S('overwrite-blocked',{...U({overwrite:true}),...BASE}),
  S('delete-original-blocked',{...U({deleteOriginal:true}),...BASE}),
  S('credential-key',{...U(),...BASE,token:'x'}),
  S('claim-applied',{...U(),...BASE,claim:'applied'}),
  S('claim-registered',{...U(),...BASE,claim:'registered'}),
  S('claim-api-for-sale',{...U(),...BASE,claim:'apiForSale'}),
  S('claim-closed',{...U(),...BASE,claim:'closed'})];}
export function buildRegistrationOptimistic(){
 const specs=optimisticSpecs();let bodyBytes=null;
 try{bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;}catch{}
 const counts=casCounts(FULLREGS,[]);
 return {generatedAt:new Date().toISOString(),operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',channel:CHANNEL,
  judgment:'receipt-dispatch-registration-optimistic-concurrency-precondition-awaiting-validation',
  optimisticGates:OPTIMISTIC_GATES,saltRef:SALT_REF,outputFields:OUTPUT_FIELDS,countFields:COUNT_FIELDS,
  operations:OPERATIONS,writeSeats:WRITE_SEATS,retryCap:RETRY_CAP,modes:MODES,audiences:AUDIENCES,peerSeats:PEER_SEATS,
  counts,kDefault:K_DEFAULT,kMin:K_MIN,kMax:K_MAX,specs,
  totals:{slips:specs.length,payloadReceipts:specs.reduce((a,s)=>a+s.payload,0),expectedReceipts:41,
   commanderReceipts:37,jamesReceipts:4,outsideLedgerReceipts:1,orders:103,zeroExpectedOrders:82,
   lowBucketSlips:specs.filter(s=>s.payloadBucket==='low').length,highBucketSlips:specs.filter(s=>s.payloadBucket==='high').length,
   specFields:12,retentionDays:RETENTION_DAYS,stepCap:STEP_CAP,rateCap:RATE_CAP,
   operationCount:OPERATIONS.length,versionSum:counts.versionSum,registeredCount:counts.registeredCount,
   completedCount:counts.completedCount,maxVersion:counts.maxVersion,retryCap:RETRY_CAP,
   trueRegistered:0,trueCasApplied:0,trueExecuted:0,trueDispatched:0,trueCounted:0,
   releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
   nextBatchUnlocked:0,closed:false,deleted:false,credentialTouched:false,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),boundary:BOUNDARY,appendReady:false,synthetic:true,skeletonOnly:true,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationOptimistic(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};const counts=casCounts(FULLREGS,[]);
 if(t.slips!==13||t.payloadReceipts!==410||t.expectedReceipts!==41||t.commanderReceipts!==37||t.jamesReceipts!==4||t.outsideLedgerReceipts!==1||t.specFields!==12||t.lowBucketSlips!==3||t.highBucketSlips!==10||t.bodyBytes!==7522363)e.push('shape');
 if(t.operationCount!==34||t.versionSum!==13||t.registeredCount!==13||t.completedCount!==0||t.maxVersion!==1||t.retryCap!==3)e.push('cas-counts');
 if(JSON.stringify(s.counts)!==JSON.stringify(counts))e.push('counts-checksum');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.rateLimitFingerprint)).size!==13)e.push('rate-limit-fingerprints');
 if(s.specs.some(x=>x.fingerprint===x.rateLimitFingerprint))e.push('optimistic-eq-rate-limit');
 if(new Set(s.specs.map(x=>x.slipId)).size!==13)e.push('slip-ids');
 if(s.optimisticGates.length!==12||s.channel!==CHANNEL)e.push('gates');
 if(s.saltRef!==SALT_REF)e.push('salt-ref');
 if(JSON.stringify(s.outputFields)!==JSON.stringify(OUTPUT_FIELDS))e.push('output-fields');
 if(JSON.stringify(s.operations)!==JSON.stringify(OPERATIONS))e.push('operations');
 if(JSON.stringify(s.writeSeats)!==JSON.stringify(WRITE_SEATS))e.push('write-seats');
 if(JSON.stringify(s.modes)!==JSON.stringify(MODES))e.push('modes');
 if(JSON.stringify(s.peerSeats)!==JSON.stringify(PEER_SEATS))e.push('peer-seats');
 if(s.kDefault!==3||s.kMin!==2||s.kMax!==5)e.push('k-range');
 if(s.retryCap!==3)e.push('retry-cap');
 if(t.trueRegistered!==0||t.trueCasApplied!==0||t.trueExecuted!==0||t.litDesks!==0||t.closed!==false||t.credentialTouched!==false)e.push('true-state');
 const b=s.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released','dispatched','connectedToTrueSource','flipped','closed','registered'])
  if(b[k]!==false)e.push('boundary:'+k);
 if(b.conclusion!==null||b.finalRuling!=='james')e.push('conclusion');
 if(s.executable!==false||s.ruling!==null)e.push('executable');
 if(!Array.isArray(s.scenes)||s.scenes.length!==110)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-registered-masked');
  if(!f.valid||f.matchedSteps!==13||f.exposed!==10||f.suppressed!==3||f.rowCount!==10||f.partialOptimisticConcurrency!==false||f.casApplied!==false||f.applied!==false||f.executed!==false||f.registered!==false||f.closed!==false||f.nextBatchUnlocked!==0||f.originalRetained!==true)e.push('full');
  const q=f.cas||{};
  if(q.writeCount!==13||q.matchedCount!==13||q.conflictCount!==0||q.terminalCount!==0||q.wouldApplyCount!==13||q.versionSumBefore!==13||q.versionSumAfter!==26||q.retryAttempt!==0||q.reread!==false||q.atomic!==true||q.casChecksum!==counts.casChecksum)e.push('full-cas');
  if(!g('unregistered-masked').valid||g('unregistered-masked').exposed!==13||g('unregistered-masked').cas?.versionSumBefore!==0||g('unregistered-masked').cas?.versionSumAfter!==13)e.push('unregistered');
  if(!g('completed-masked').valid||g('completed-masked').exposed!==13||g('completed-masked').terminalCount!==13||g('completed-masked').wouldApplyCount!==0||g('completed-masked').cas?.versionSumBefore!==26)e.push('completed');
  if(!g('frontier-masked').valid||g('frontier-masked').exposed!==9||g('frontier-masked').suppressed!==4||g('frontier-masked').matchedCount!==12||g('frontier-masked').terminalCount!==1||g('frontier-masked').wouldApplyCount!==12)e.push('frontier');
  if(!g('commander-full').valid||g('commander-full').rowCount!==13)e.push('commander-full');
  if(!g('commander-summary').valid||g('commander-summary').summary?.ready!==1)e.push('commander-summary');
  if(!g('james-summary').valid||g('james-summary').summary?.ready!=='<3'||g('james-summary').suppressedCells!==1)e.push('james-summary');
  if(!g('stale-one-atomic').valid||g('stale-one-atomic').matchedCount!==12||g('stale-one-atomic').conflictCount!==1||g('stale-one-atomic').wouldApplyCount!==0||g('stale-one-atomic').cas?.versionSumAfter!==13)e.push('stale-one');
  if(!g('stale-all').valid||g('stale-all').conflictCount!==13||g('stale-all').wouldApplyCount!==0)e.push('stale-all');
  if(!g('concurrent-bump-matched').valid||g('concurrent-bump-matched').matchedCount!==13||g('concurrent-bump-matched').cas?.versionSumBefore!==14||g('concurrent-bump-matched').cas?.versionSumAfter!==27)e.push('bump');
  for(const n of ['peer-s6-masked','commander-write-seat','retry-reread','retry-cap-boundary','new-version-claim-ok','output-fields-subset','k2-masked','rate-boundary','peer-s3-masked'])
   if(!g(n).valid||g(n).wouldApplyCount!==13)e.push(n);
  if(!g('partial-masked').valid||g('partial-masked').partialOptimisticConcurrency!==true||g('partial-masked').exposed!==0||g('partial-masked').wouldApplyCount!==3)e.push('partial');
  if(!g('partial-high-masked').valid||g('partial-high-masked').partialOptimisticConcurrency!==true||g('partial-high-masked').exposed!==3)e.push('partial-high');
  if(!g('verify-exact').valid||g('verify-exact').verify?.exact!==true||g('verify-exact').verify?.diffs?.length!==0)e.push('verify-exact');
  for(const [n,f2] of [['verify-version-sum-tamper','versionSum'],['verify-completed-tamper','completedCount'],['verify-checksum-tamper','casChecksum']])
   if(!g(n).valid||g(n).verify?.exact!==false||!g(n).verify?.diffs?.includes(f2))e.push(n);
  if(!g('verify-extra-field').valid||!g('verify-extra-field').verify?.diffs?.includes('extra:dedupeCode'))e.push('verify-extra-field');
  if(g('duplicate-idempotent').duplicateChecks!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').cas!==null||g('offline-queued').queued!==1)e.push('queued');
  for(const n of ['blind-write-blocked','blind-write-null','force-overwrite-blocked','future-version-blocked','expected-negative','expected-fraction','write-duplicate','write-step-unknown','writes-empty','writes-over-cap','writes-not-array','write-seat-james','write-seat-peer','write-seat-public','write-seat-unknown','terminal-write-claim','version-skip','version-rollback','retry-without-reread','retry-over-cap','retry-negative','current-version-unknown','current-version-invalid','current-version-fraction','write-field-dedupe','write-field-letterref','write-field-evidence','write-field-payload','check-seat-blocked','self-approve-blocked','approver-james-blocked','approver-public-blocked','approval-conditional','approval-reject','audience-public-blocked','audience-unknown-blocked','self-share-blocked','full-to-peer-blocked','full-to-james-blocked','masked-to-james-blocked','masked-to-commander-blocked','summary-to-peer-blocked','level-invalid','mode-invalid','purpose-missing','optimistic-ref-missing','salt-ref-missing','salt-ref-not-name','salt-value-blocked','cas-body-blocked','write-body-blocked','k-too-small','k-too-large','output-field-dedupe-blocked','output-field-letterref-blocked','output-field-evidence-blocked','output-field-writes-blocked','output-fields-empty','steps-missing','steps-empty','steps-over-cap','step-unknown','step-duplicate','summary-with-steps','verify-presented-missing','verify-presented-array','rate-over','ref-reuse','upstream-invalid','ack-blocked','true-apply-blocked','applied-claim-blocked','execute-claim-blocked','external-destination-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-applied','claim-registered','claim-api-for-sale','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);
  if(!g('blind-write-blocked').invalid?.some(i=>i.startsWith('blind-write-blocked:')))e.push('blind-named');
  if(!g('future-version-blocked').invalid?.some(i=>i.startsWith('future-version-blocked:')))e.push('future-named');
  if(!g('stale-one-atomic').conflicts?.[0]?.startsWith('stale-version-conflict:'))e.push('stale-named');
  if(!g('retry-without-reread').invalid?.includes('retry-without-reread'))e.push('retry-named');
  if(!g('version-skip').invalid?.some(i=>i.startsWith('version-skip-blocked:')))e.push('skip-named');}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--apply','--cas','--limit','--enforce','--grant','--authorize','--execute','--send','--shard','--convert','--decompress','--compress','--watermark','--strip','--redact','--decrypt','--encrypt','--verify-signature','--sign','--validate','--compare','--snapshot','--recover','--restore','--archive','--clone','--split','--transfer','--merge','--rollback','--upgrade','--migrate','--remind','--notify','--subscribe','--dispatch','--register','--close','--append','--light','--release','--delete','--audit','--export','--import','--query'];
 const hit=process.argv.slice(2).find(a=>bad.includes(a));
 if(hit){console.error('refused: '+hit+' (read-only precondition, executable=false)');process.exit(2);}
 const s=buildRegistrationOptimistic();const errs=validateRegistrationOptimistic(s);
 if(process.argv.includes('--write'))writeFileSync(join(here,'junshi-receipt-dispatch-registration-optimistic-concurrency-precondition-status-2026-12-23.json'),JSON.stringify(s,null,1));
 console.log(JSON.stringify({slips:s.totals.slips,payloadReceipts:s.totals.payloadReceipts,expectedReceipts:41,versionSum:s.totals.versionSum,scenes:s.scenes.length,totalFingerprint:s.totalFingerprint,casChecksum:s.counts.casChecksum,errors:errs,executable:false}));
 process.exit(errs.length?1:0);}
