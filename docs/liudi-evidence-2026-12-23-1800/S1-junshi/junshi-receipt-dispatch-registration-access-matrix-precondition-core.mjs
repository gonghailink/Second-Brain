// 接口卡五栏:①归件器官 军师+面板 ②输入 回执链13单登记分片传输规格(shardTransferSpecs真导入)+登记水印闸(registrationWatermarkGate真调用取视图)+登记分片传输闸(registrationShardTransferGate真调用交叉对版)+权限矩阵请求(核查席/批准席/受众/级别/用途/saltRef名/k/单集/accessMatrixRef/mode/checks/grants/presentedCounts/outputFields) ③输出 13单登记权限矩阵规格(12字段)+权限矩阵闸判定(32操作×9席位=288格逐格定级approve32/propose32/view-masked160/view-summary32/deny32/execute0/view-full0,越权提级逐名挡降级放行,通配授权整拒,临时授权只认指挥官授出单操作具名期限1-720小时不超本格永久整拒,转授链整拒,呈递计数篡改逐名检出,输出白名单11字段不带矩阵本体防重码letterRef证据,缺单partialAccessMatrix,限速幂等夜里离线) ④唯一操作人 liudi-s1 ⑤边界 只读本地不放行不接真源不点亮不追加不部署不真授权不真执行不外发不登记不删原件不碰凭证值不持有盐值,军师API不外卖,终裁James,矩阵齐≠已授权≠已执行≠已登记≠已派发≠已放行≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:各登记面闸只各自声明席位分级(谁提谁批谁看哪级),分片传输只判逐片重组,脱敏只判谁看哪级,水印只判逐行标记——13单登记权限矩阵面无一处实算:32操作对9席位逐格谁能提议/批准/看脱敏/看汇总/全拒无总表,越权提级/通配授权/临时授权超格/转授链/呈递矩阵篡改无实算。同名件施工前文件0、开关账「军师回执派单登记权限」命中0(ERP/套餐/备份同名件判各自单,不混)。本包真调用上游registrationWatermarkGate取视图、registrationShardTransferGate交叉对版,本地逐格实算,不复制分片/水印/脱敏/查询/登记判定、不改上游本体。executable恒false。82单零预期靠回读判据;台账外1封待裁未并入41。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {shardTransferSpecs,registrationShardTransferGate} from './junshi-receipt-dispatch-registration-shard-transfer-precondition-core.mjs';
import {REGISTRAR,RULER,BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,STEP_CAP,RATE_CAP,registrationWatermarkGate} from './junshi-receipt-dispatch-registration-watermark-precondition-core.mjs';
import {querySpecs} from './junshi-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','keyValue','privateKey','saltValue','salt','mappingTable','markKey','rowContent','plaintext','matrixBody','cells'];
export {BOUNDARY,OPERATOR,CHANNEL,REGISTRAR,RULER,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,RETENTION_DAYS,STEP_CAP,RATE_CAP};
export const MODES=['check','verify'];
export const OPERATIONS=['registration','query','export','import','notification','subscription','reminder','upgrade','rollback','freeze','deferral','transfer','merge','split','clone','archive','recovery','snapshot','compare','validation','signature-verification','encryption','decryption','redaction','watermark','compression','decompression','format-conversion','shard-transfer','access-matrix','audit','retention'];
export const SEATS=[RULER,REGISTRAR,...PEER_SEATS,'james','public'];
export const GRADES=['approve','propose','view-masked','view-summary','deny','execute','view-full'];
export const OUTPUT_FIELDS=['operationCount','seatCount','cellCount','approveCells','proposeCells','maskedCells','summaryCells','denyCells','executeCells','escalations','matrixChecksum'];
export const COUNT_FIELDS=['operationCount','seatCount','cellCount','approveCells','proposeCells','maskedCells','summaryCells','denyCells','executeCells','viewFullCells','matrixChecksum'];
export const AUDIENCES=[RULER,'james',...PEER_SEATS];
export const GRANT_MIN_HOURS=1,GRANT_MAX_HOURS=720;
export const ACCESS_MATRIX_GATES=['核查席只认登记席liudi-s1,批准只认指挥官approve非附条件独立信,自批挡,James批准挡','受众只认指挥官/其余五席liudi-s2..s6/James,公开未知本席自发挡','级别承水印闸:full只指挥官,masked只其余五席,summary只James与指挥官,James明细挡','用途+accessMatrixRef+saltRef名必填只记名saltref:liudi-s1-reg-redact-v1,混盐值/标记钥/映射表/矩阵本体整拒,不持有盐值','逐格定级32操作×9席位=288格:指挥官approve32/登记席propose32/其余五席view-masked160/James view-summary32/公开deny32','执行格恒0任何席位execute整拒,view-full格0(指挥官full经approve格),登记席不自批approve/view-full整拒','越权提级逐名挡,降级deny/view-summary放行','通配授权(操作或席位为*)整拒','临时授权只认指挥官授出/单操作具名/期限1-720小时/不超本格,永久授权整拒,转授链整拒','缺单标partialAccessMatrix,单次上限13单/限速10次提案,k2-5默认3承脱敏抑制,输出白名单11字段不带矩阵本体/防重码/letterRef/证据','夜里离线挂队不测算,重复幂等accessMatrixRef异参复用挡','只读本地逐格实算不真授权不改状态不产生ack不外发不覆盖不删原件'];
export function accessMatrixSpecs(){return shardTransferSpecs().map(s=>({stepId:s.stepId,slipId:s.slipId,layer:s.layer,seq:s.seq,deps:[...s.deps],
 payload:s.payload,payloadBucket:s.payloadBucket,ruler:s.ruler,registrar:s.registrar,shardTransferFingerprint:s.fingerprint,
 retentionDays:RETENTION_DAYS,
 fingerprint:sha('junshi-reg-access-matrix:'+s.stepId+':'+s.fingerprint)}));}
export function cellGrade(seat,operation){
 if(!SEATS.includes(seat)||!OPERATIONS.includes(operation))return null;
 if(seat===RULER)return 'approve';
 if(seat===REGISTRAR)return 'propose';
 if(PEER_SEATS.includes(seat))return 'view-masked';
 if(seat==='james')return 'view-summary';
 return 'deny';}
export function allowedGrades(seat){
 if(seat===RULER)return ['approve','view-full','view-masked','view-summary','deny'];
 if(seat===REGISTRAR)return ['propose','view-masked','view-summary','deny'];
 if(PEER_SEATS.includes(seat))return ['view-masked','view-summary','deny'];
 if(seat==='james')return ['view-summary','deny'];
 if(seat==='public')return ['deny'];
 return [];}
export function matrixCounts(){
 const counts={operationCount:OPERATIONS.length,seatCount:SEATS.length,cellCount:OPERATIONS.length*SEATS.length,
  approveCells:0,proposeCells:0,maskedCells:0,summaryCells:0,denyCells:0,executeCells:0,viewFullCells:0};
 for(const seat of SEATS)for(const op of OPERATIONS){const g=cellGrade(seat,op);
  if(g==='approve')counts.approveCells++;else if(g==='propose')counts.proposeCells++;
  else if(g==='view-masked')counts.maskedCells++;else if(g==='view-summary')counts.summaryCells++;
  else if(g==='deny')counts.denyCells++;}
 counts.matrixChecksum=sha(SEATS.map(seat=>OPERATIONS.map(op=>seat+':'+op+':'+cellGrade(seat,op)).join(',')).join(';'));
 return counts;}
export function assessChecks(checks){
 const problems=[];let escalations=0;const seen=new Set();
 for(const c of checks||[]){
  if(!c||typeof c!=='object'){problems.push('check-not-object');continue;}
  if(c.seat==='*'||c.operation==='*'){problems.push('wildcard-blocked:'+c.seat+':'+c.operation);continue;}
  if(!SEATS.includes(c.seat)){problems.push('seat-unknown:'+c.seat);continue;}
  if(!OPERATIONS.includes(c.operation)){problems.push('operation-unknown:'+c.operation);continue;}
  if(!GRADES.includes(c.requested)){problems.push('grade-unknown:'+c.requested);continue;}
  const key=c.seat+':'+c.operation+':'+c.requested;
  if(seen.has(key)){problems.push('check-duplicate:'+key);continue;}
  seen.add(key);
  if(c.requested==='execute'){problems.push('execute-cell-blocked:'+c.seat+':'+c.operation);escalations++;continue;}
  if(!allowedGrades(c.seat).includes(c.requested)){problems.push('escalation-blocked:'+c.seat+':'+c.operation+':'+c.requested+'>'+cellGrade(c.seat,c.operation));escalations++;}}
 return {problems,escalations,checked:seen.size};}
export function assessGrants(grants){
 const problems=[];
 for(const g of grants||[]){
  if(!g||typeof g!=='object'){problems.push('grant-not-object');continue;}
  if(g.grantor!==RULER)problems.push('grant-grantor-blocked:'+g.grantor);
  if(g.seat==='*'||g.operation==='*')problems.push('grant-wildcard-blocked');
  else{
   if(!SEATS.includes(g.seat))problems.push('grant-seat-unknown:'+g.seat);
   if(!OPERATIONS.includes(g.operation))problems.push('grant-operation-unknown:'+g.operation);
   if(!GRADES.includes(g.grade))problems.push('grant-grade-unknown:'+g.grade);
   else if(SEATS.includes(g.seat)&&!allowedGrades(g.seat).includes(g.grade))problems.push('grant-exceeds-cell:'+g.seat+':'+g.operation+':'+g.grade);
   if(g.grade==='execute')problems.push('grant-execute-blocked');}
  if(g.permanent)problems.push('grant-permanent-blocked');
  if(!Number.isInteger(g.hours)||g.hours<GRANT_MIN_HOURS||g.hours>GRANT_MAX_HOURS)problems.push('grant-hours-out-of-range:'+g.hours);
  if(g.delegationChain?.length)problems.push('grant-delegation-chain-blocked');}
 return problems;}
export function registrationAccessMatrixGate(input={}){
 const invalid=[];const sp=accessMatrixSpecs();
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const u=input.accessMatrix||{};
 for(const k of CRED)if(k in u)invalid.push('credential-key:'+k);
 const mode=u.mode||'check';
 if(!u.matrixSeat||!u.approver||!u.audience||!u.level||!u.purpose||!u.accessMatrixRef||!u.saltRef)invalid.push('access-matrix-field-missing');
 if(!MODES.includes(mode))invalid.push('mode-invalid:'+mode);
 if(u.matrixSeat&&u.matrixSeat!==REGISTRAR)invalid.push('matrix-seat-blocked:'+u.matrixSeat);
 if(u.approver&&u.approver!==RULER)invalid.push(u.approver===u.matrixSeat||u.approver===REGISTRAR?'self-approve-blocked':'approver-blocked:'+u.approver);
 if(u.approvalDecision&&u.approvalDecision!=='approve')invalid.push('approval-not-approve:'+u.approvalDecision);
 if(u.approvalConditional)invalid.push('approval-conditional');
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
 if((u.matrixCount??1)>RATE_CAP)invalid.push('rate-over-cap:'+u.matrixCount);
 if(u.ack)invalid.push('access-matrix-produces-ack');
 if(u.trueGrant)invalid.push('true-grant-blocked');
 if(u.authorizedClaim)invalid.push('authorized-claim-blocked');
 if(u.executeClaim)invalid.push('execute-claim-blocked');
 if(u.externalDestination)invalid.push('external-destination-blocked');
 if(u.overwrite)invalid.push('overwrite-blocked');
 if(u.deleteOriginal)invalid.push('delete-original');
 if(u.wildcard)invalid.push('wildcard-blocked');
 const queued=!!(u.night||u.offline);
 if(u.level==='summary'&&u.steps?.length)invalid.push('summary-with-steps');
 if(u.checks!==undefined&&!Array.isArray(u.checks))invalid.push('checks-not-array');
 if(u.grants!==undefined&&!Array.isArray(u.grants))invalid.push('grants-not-array');
 const checkResult=assessChecks(Array.isArray(u.checks)?u.checks:[]);
 for(const p of checkResult.problems)invalid.push(p);
 for(const p of assessGrants(Array.isArray(u.grants)?u.grants:[]))invalid.push(p);
 const wm=registrationWatermarkGate({watermark:{watermarkSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
  audience:u.audience,level:u.level,purpose:u.purpose,watermarkRef:'am-wm-'+(u.accessMatrixRef||'x'),saltRef:u.saltRef,k,
  steps:u.level==='summary'?undefined:u.steps},
  registrations:input.registrations||[],completed:input.completed||[]});
 if(!wm.valid)for(const e of wm.invalid)invalid.push('upstream:'+e);
 // 上游分片传输闸交叉对版:同受众级别单集须valid
 if(wm.valid){
  const st=registrationShardTransferGate({shardTransfer:{shardSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
   audience:u.audience,level:u.level,purpose:u.purpose,shardRef:'am-st-'+(u.accessMatrixRef||'x'),saltRef:u.saltRef,k,
   steps:u.level==='summary'?undefined:u.steps,format:'json',chunkBytes:512},
   registrations:input.registrations||[],completed:input.completed||[]});
  if(!st.valid)invalid.push('upstream-shard-transfer-invalid');}
 const counts=matrixCounts();
 let verify=null;
 if(mode==='verify'){
  const p=u.presentedCounts;
  if(!p||typeof p!=='object'||Array.isArray(p))invalid.push('presented-counts-required');
  else{const diffs=[];
   for(const f of COUNT_FIELDS)if(p[f]!==counts[f])diffs.push(f);
   for(const f of Object.keys(p))if(!COUNT_FIELDS.includes(f))diffs.push('extra:'+f);
   verify={exact:diffs.length===0,diffs};}}
 let duplicateMatrices=0;const seenU=input.seenMatrices||{};
 const sig=JSON.stringify([mode,u.audience,u.level,u.purpose,u.saltRef,k,[...(u.steps||[])].sort().join(','),
  JSON.stringify(u.checks||[]),JSON.stringify(u.grants||[]),outputFields.join(',')]);
 if(u.accessMatrixRef&&seenU[u.accessMatrixRef]){if(seenU[u.accessMatrixRef]===sig)duplicateMatrices=1;else invalid.push('access-matrix-ref-reuse:'+u.accessMatrixRef);}
 const valid=invalid.length===0;const active=valid&&!queued;
 const matrix=active?{operationCount:counts.operationCount,seatCount:counts.seatCount,cellCount:counts.cellCount,
  approveCells:counts.approveCells,proposeCells:counts.proposeCells,maskedCells:counts.maskedCells,
  summaryCells:counts.summaryCells,denyCells:counts.denyCells,executeCells:counts.executeCells,
  escalations:checkResult.escalations,matrixChecksum:counts.matrixChecksum}:null;
 return {valid,invalid:[...new Set(invalid)],mode,audience:u.audience||null,level:u.level||null,k,
  matrix,counts:active?counts:null,verify:active?verify:null,
  checked:active?checkResult.checked:0,escalations:checkResult.escalations,
  rowCount:valid?wm.rowCount:0,exposed:valid?wm.exposed:0,suppressed:valid?wm.suppressed:0,
  summary:active?wm.summary:null,suppressedCells:valid?wm.suppressedCells:0,
  matchedSteps:valid?wm.matchedSteps:0,
  partialAccessMatrix:valid&&u.level!=='summary'&&Array.isArray(u.steps)&&u.steps.length>0&&u.steps.length<13,
  totalSlips:13,payloadReceipts:410,expectedReceipts:41,
  queued:valid&&queued?1:0,duplicateMatrices,granted:false,authorized:false,executed:false,
  registered:false,originalRetained:true,ackProduced:false,stateMutated:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,deleted:false,credentialTouched:false,executable:false};}
const ALL=querySpecs();const ALLSTEPS=ALL.map(s=>s.stepId);
const regs=list=>list.map(s=>({stepId:s.stepId,slipFingerprint:s.slipFingerprint,registrar:REGISTRAR,letterRef:'SIM-'+s.slipId,purpose:'receipt-chain'}));
const FULLREGS=regs(ALL);const BASE={registrations:FULLREGS,completed:[]};
const U=(extra={})=>({accessMatrix:{matrixSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',approvalRef:'SIM-APPROVE-AM1',
 audience:'liudi-s2',level:'masked',purpose:'reg-access-matrix',accessMatrixRef:'am1',saltRef:SALT_REF,k:3,
 steps:[...ALLSTEPS],...extra}});
const SIG=JSON.stringify(['check','liudi-s2','masked','reg-access-matrix',SALT_REF,3,[...ALLSTEPS].sort().join(','),'[]','[]',OUTPUT_FIELDS.join(',')]);
const baseCounts=()=>registrationAccessMatrixGate({...U(),...BASE}).counts;
const chk=(seat,operation,requested)=>({seat,operation,requested});
export function scenarios(){
 const S=(name,input)=>{const r=registrationAccessMatrixGate(input);
  return {name,valid:r.valid,invalid:r.invalid,matrix:r.matrix,counts:r.counts,verify:r.verify,
   checked:r.checked,escalations:r.escalations,rowCount:r.rowCount,
   exposed:r.exposed,suppressed:r.suppressed,matchedSteps:r.matchedSteps,partialAccessMatrix:r.partialAccessMatrix,
   summary:r.summary,suppressedCells:r.suppressedCells,queued:r.queued,duplicateMatrices:r.duplicateMatrices,
   originalRetained:r.originalRetained,granted:r.granted,authorized:r.authorized,executed:r.executed,
   registered:r.registered,closed:r.closed,nextBatchUnlocked:r.nextBatchUnlocked};};
 const bc=baseCounts();
 const presented=Object.fromEntries(COUNT_FIELDS.map(f=>[f,bc[f]]));
 return [S('full-registered-masked',{...U(),...BASE}),
  S('unregistered-masked',{...U(),registrations:[],completed:[]}),
  S('completed-masked',{...U(),registrations:FULLREGS,completed:ALLSTEPS}),
  S('frontier-masked',{...U(),registrations:FULLREGS,completed:['dispatch']}),
  S('commander-full',{...U({audience:RULER,level:'full'}),...BASE}),
  S('commander-summary',{...U({audience:RULER,level:'summary',steps:undefined}),...BASE}),
  S('james-summary',{...U({audience:'james',level:'summary',steps:undefined}),...BASE}),
  S('peer-s6-masked',{...U({audience:'liudi-s6'}),...BASE}),
  S('check-commander-approve',{...U({checks:[chk(RULER,'registration','approve')]}),...BASE}),
  S('check-commander-full',{...U({checks:[chk(RULER,'export','view-full')]}),...BASE}),
  S('check-registrar-propose',{...U({checks:[chk(REGISTRAR,'query','propose')]}),...BASE}),
  S('check-peer-masked',{...U({checks:[chk('liudi-s3','audit','view-masked')]}),...BASE}),
  S('check-james-summary',{...U({checks:[chk('james','retention','view-summary')]}),...BASE}),
  S('check-public-deny',{...U({checks:[chk('public','export','deny')]}),...BASE}),
  S('check-downgrade-deny',{...U({checks:[chk(RULER,'export','deny'),chk('liudi-s2','export','deny'),chk(REGISTRAR,'export','view-summary')]}),...BASE}),
  S('check-six-directions',{...U({checks:[chk(RULER,'registration','approve'),chk(REGISTRAR,'registration','propose'),chk('liudi-s2','registration','view-masked'),chk('james','registration','view-summary'),chk('public','registration','deny'),chk('liudi-s6','access-matrix','view-masked')]}),...BASE}),
  S('grant-temp-720',{...U({grants:[{grantor:RULER,seat:'liudi-s2',operation:'query',grade:'view-masked',hours:720}]}),...BASE}),
  S('grant-temp-1',{...U({grants:[{grantor:RULER,seat:'james',operation:'query',grade:'view-summary',hours:1}]}),...BASE}),
  S('partial-masked',{...U({steps:ALLSTEPS.slice(0,3)}),...BASE}),
  S('partial-high-masked',{...U({steps:['delivery','arrival','confirmation']}),...BASE}),
  S('output-fields-subset',{...U({outputFields:['cellCount','executeCells']}),...BASE}),
  S('k2-masked',{...U({k:2}),...BASE}),
  S('rate-boundary',{...U({matrixCount:10}),...BASE}),
  S('peer-s3-masked',{...U({audience:'liudi-s3'}),...BASE}),
  S('verify-exact',{...U({mode:'verify',presentedCounts:{...presented}}),...BASE}),
  S('verify-approve-tamper',{...U({mode:'verify',presentedCounts:{...presented,approveCells:presented.approveCells+1}}),...BASE}),
  S('verify-execute-tamper',{...U({mode:'verify',presentedCounts:{...presented,executeCells:1}}),...BASE}),
  S('verify-deny-tamper',{...U({mode:'verify',presentedCounts:{...presented,denyCells:0}}),...BASE}),
  S('verify-checksum-tamper',{...U({mode:'verify',presentedCounts:{...presented,matrixChecksum:'deadbeef0000'}}),...BASE}),
  S('verify-extra-field',{...U({mode:'verify',presentedCounts:{...presented,dedupeCode:'x'}}),...BASE}),
  S('duplicate-idempotent',{...U(),...BASE,seenMatrices:{am1:SIG}}),
  S('night-queued',{...U({night:true}),...BASE}),
  S('offline-queued',{...U({offline:true}),...BASE}),
  S('escalation-james-full',{...U({checks:[chk('james','export','view-full')]}),...BASE}),
  S('escalation-james-approve',{...U({checks:[chk('james','export','approve')]}),...BASE}),
  S('escalation-peer-approve',{...U({checks:[chk('liudi-s2','export','approve')]}),...BASE}),
  S('escalation-peer-propose',{...U({checks:[chk('liudi-s2','export','propose')]}),...BASE}),
  S('escalation-peer-full',{...U({checks:[chk('liudi-s2','export','view-full')]}),...BASE}),
  S('escalation-registrar-approve',{...U({checks:[chk(REGISTRAR,'export','approve')]}),...BASE}),
  S('escalation-registrar-full',{...U({checks:[chk(REGISTRAR,'export','view-full')]}),...BASE}),
  S('escalation-public-masked',{...U({checks:[chk('public','export','view-masked')]}),...BASE}),
  S('escalation-public-summary',{...U({checks:[chk('public','export','view-summary')]}),...BASE}),
  S('execute-commander-blocked',{...U({checks:[chk(RULER,'export','execute')]}),...BASE}),
  S('execute-peer-blocked',{...U({checks:[chk('liudi-s2','export','execute')]}),...BASE}),
  S('wildcard-operation',{...U({checks:[chk('liudi-s2','*','view-masked')]}),...BASE}),
  S('wildcard-seat',{...U({checks:[chk('*','export','deny')]}),...BASE}),
  S('check-seat-unknown',{...U({checks:[chk('nobody','export','deny')]}),...BASE}),
  S('check-operation-unknown',{...U({checks:[chk('liudi-s2','nope','deny')]}),...BASE}),
  S('check-grade-unknown',{...U({checks:[chk('liudi-s2','export','admin')]}),...BASE}),
  S('check-duplicate',{...U({checks:[chk('liudi-s2','export','deny'),chk('liudi-s2','export','deny')]}),...BASE}),
  S('checks-not-array',{...U({checks:{}}),...BASE}),
  S('grant-grantor-peer',{...U({grants:[{grantor:'liudi-s2',seat:'liudi-s3',operation:'query',grade:'view-masked',hours:24}]}),...BASE}),
  S('grant-exceeds-james-full',{...U({grants:[{grantor:RULER,seat:'james',operation:'query',grade:'view-full',hours:24}]}),...BASE}),
  S('grant-execute',{...U({grants:[{grantor:RULER,seat:'liudi-s2',operation:'query',grade:'execute',hours:24}]}),...BASE}),
  S('grant-wildcard',{...U({grants:[{grantor:RULER,seat:'liudi-s2',operation:'*',grade:'view-masked',hours:24}]}),...BASE}),
  S('grant-hours-zero',{...U({grants:[{grantor:RULER,seat:'liudi-s2',operation:'query',grade:'view-masked',hours:0}]}),...BASE}),
  S('grant-hours-over',{...U({grants:[{grantor:RULER,seat:'liudi-s2',operation:'query',grade:'view-masked',hours:721}]}),...BASE}),
  S('grant-permanent',{...U({grants:[{grantor:RULER,seat:'liudi-s2',operation:'query',grade:'view-masked',hours:24,permanent:true}]}),...BASE}),
  S('grant-delegation-chain',{...U({grants:[{grantor:RULER,seat:'liudi-s2',operation:'query',grade:'view-masked',hours:24,delegationChain:['liudi-s3']}]}),...BASE}),
  S('matrix-seat-blocked',{...U({matrixSeat:'liudi-s2'}),...BASE}),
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
  S('mode-invalid',{...U({mode:'grant'}),...BASE}),
  S('purpose-missing',{...U({purpose:undefined}),...BASE}),
  S('access-matrix-ref-missing',{...U({accessMatrixRef:undefined}),...BASE}),
  S('salt-ref-missing',{...U({saltRef:undefined}),...BASE}),
  S('salt-ref-not-name',{...U({saltRef:'raw-salt'}),...BASE}),
  S('salt-value-blocked',{...U({saltValue:'x'}),...BASE}),
  S('matrix-body-blocked',{...U({matrixBody:'x'}),...BASE}),
  S('cells-field-blocked',{...U({cells:[]}),...BASE}),
  S('k-too-small',{...U({k:1}),...BASE}),
  S('k-too-large',{...U({k:6}),...BASE}),
  S('output-field-dedupe-blocked',{...U({outputFields:['cellCount','dedupeCode']}),...BASE}),
  S('output-field-letterref-blocked',{...U({outputFields:['cellCount','letterRef']}),...BASE}),
  S('output-field-evidence-blocked',{...U({outputFields:['cellCount','evidence']}),...BASE}),
  S('output-field-cells-blocked',{...U({outputFields:['cellCount','cells']}),...BASE}),
  S('output-fields-empty',{...U({outputFields:[]}),...BASE}),
  S('steps-missing',{...U({steps:undefined}),...BASE}),
  S('steps-empty',{...U({steps:[]}),...BASE}),
  S('steps-over-cap',{...U({steps:[...ALLSTEPS,'dispatch']}),...BASE}),
  S('step-unknown',{...U({steps:['nope']}),...BASE}),
  S('step-duplicate',{...U({steps:['delivery','delivery','arrival']}),...BASE}),
  S('summary-with-steps',{...U({audience:'james',level:'summary'}),...BASE}),
  S('verify-presented-missing',{...U({mode:'verify'}),...BASE}),
  S('verify-presented-array',{...U({mode:'verify',presentedCounts:[]}),...BASE}),
  S('rate-over',{...U({matrixCount:11}),...BASE}),
  S('ref-reuse',{...U({checks:[chk('liudi-s2','query','deny')]}),...BASE,seenMatrices:{am1:SIG}}),
  S('upstream-invalid',{...U(),registrations:[{stepId:'dispatch',slipFingerprint:'bad',registrar:REGISTRAR,letterRef:'SIM-X',purpose:'receipt-chain'}],completed:[]}),
  S('ack-blocked',{...U({ack:true}),...BASE}),
  S('true-grant-blocked',{...U({trueGrant:true}),...BASE}),
  S('authorized-claim-blocked',{...U({authorizedClaim:true}),...BASE}),
  S('execute-claim-blocked',{...U({executeClaim:true}),...BASE}),
  S('external-destination-blocked',{...U({externalDestination:'https://example.invalid'}),...BASE}),
  S('overwrite-blocked',{...U({overwrite:true}),...BASE}),
  S('delete-original-blocked',{...U({deleteOriginal:true}),...BASE}),
  S('credential-key',{...U(),...BASE,token:'x'}),
  S('claim-granted',{...U(),...BASE,claim:'granted'}),
  S('claim-authorized',{...U(),...BASE,claim:'authorized'}),
  S('claim-registered',{...U(),...BASE,claim:'registered'}),
  S('claim-api-for-sale',{...U(),...BASE,claim:'apiForSale'}),
  S('claim-closed',{...U(),...BASE,claim:'closed'})];}
export function buildRegistrationAccessMatrix(){
 const specs=accessMatrixSpecs();let bodyBytes=null;
 try{bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;}catch{}
 const counts=matrixCounts();
 return {generatedAt:new Date().toISOString(),operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',channel:CHANNEL,
  judgment:'receipt-dispatch-registration-access-matrix-precondition-awaiting-validation',
  accessMatrixGates:ACCESS_MATRIX_GATES,saltRef:SALT_REF,outputFields:OUTPUT_FIELDS,countFields:COUNT_FIELDS,
  operations:OPERATIONS,seats:SEATS,grades:GRADES,modes:MODES,audiences:AUDIENCES,peerSeats:PEER_SEATS,
  grantMinHours:GRANT_MIN_HOURS,grantMaxHours:GRANT_MAX_HOURS,counts,
  kDefault:K_DEFAULT,kMin:K_MIN,kMax:K_MAX,specs,
  totals:{slips:specs.length,payloadReceipts:specs.reduce((a,s)=>a+s.payload,0),expectedReceipts:41,
   commanderReceipts:37,jamesReceipts:4,outsideLedgerReceipts:1,orders:103,zeroExpectedOrders:82,
   lowBucketSlips:specs.filter(s=>s.payloadBucket==='low').length,highBucketSlips:specs.filter(s=>s.payloadBucket==='high').length,
   specFields:12,retentionDays:RETENTION_DAYS,stepCap:STEP_CAP,rateCap:RATE_CAP,
   operationCount:counts.operationCount,seatCount:counts.seatCount,cellCount:counts.cellCount,
   approveCells:counts.approveCells,proposeCells:counts.proposeCells,maskedCells:counts.maskedCells,
   summaryCells:counts.summaryCells,denyCells:counts.denyCells,executeCells:counts.executeCells,viewFullCells:counts.viewFullCells,
   trueRegistered:0,trueGrants:0,trueExecuted:0,trueDispatched:0,trueCounted:0,
   releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
   nextBatchUnlocked:0,closed:false,deleted:false,credentialTouched:false,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),boundary:BOUNDARY,appendReady:false,synthetic:true,skeletonOnly:true,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationAccessMatrix(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};const counts=matrixCounts();
 if(t.slips!==13||t.payloadReceipts!==410||t.expectedReceipts!==41||t.commanderReceipts!==37||t.jamesReceipts!==4||t.outsideLedgerReceipts!==1||t.specFields!==12||t.lowBucketSlips!==3||t.highBucketSlips!==10||t.bodyBytes!==7522363)e.push('shape');
 if(t.operationCount!==32||t.seatCount!==9||t.cellCount!==288||t.approveCells!==32||t.proposeCells!==32||t.maskedCells!==160||t.summaryCells!==32||t.denyCells!==32||t.executeCells!==0||t.viewFullCells!==0)e.push('matrix-counts');
 if(JSON.stringify(s.counts)!==JSON.stringify(counts))e.push('counts-checksum');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.shardTransferFingerprint)).size!==13)e.push('shard-transfer-fingerprints');
 if(s.specs.some(x=>x.fingerprint===x.shardTransferFingerprint))e.push('access-matrix-eq-shard-transfer');
 if(new Set(s.specs.map(x=>x.slipId)).size!==13)e.push('slip-ids');
 if(s.accessMatrixGates.length!==12||s.channel!==CHANNEL)e.push('gates');
 if(s.saltRef!==SALT_REF)e.push('salt-ref');
 if(JSON.stringify(s.outputFields)!==JSON.stringify(OUTPUT_FIELDS))e.push('output-fields');
 if(JSON.stringify(s.operations)!==JSON.stringify(OPERATIONS))e.push('operations');
 if(JSON.stringify(s.seats)!==JSON.stringify(SEATS))e.push('seats');
 if(JSON.stringify(s.grades)!==JSON.stringify(GRADES))e.push('grades');
 if(JSON.stringify(s.modes)!==JSON.stringify(MODES))e.push('modes');
 if(JSON.stringify(s.peerSeats)!==JSON.stringify(PEER_SEATS))e.push('peer-seats');
 if(s.kDefault!==3||s.kMin!==2||s.kMax!==5)e.push('k-range');
 if(s.grantMinHours!==1||s.grantMaxHours!==720)e.push('grant-hours');
 if(t.trueRegistered!==0||t.trueGrants!==0||t.trueExecuted!==0||t.litDesks!==0||t.closed!==false||t.credentialTouched!==false)e.push('true-state');
 const b=s.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released','dispatched','connectedToTrueSource','flipped','closed','registered'])
  if(b[k]!==false)e.push('boundary:'+k);
 if(b.conclusion!==null||b.finalRuling!=='james')e.push('conclusion');
 if(s.executable!==false||s.ruling!==null)e.push('executable');
 if(!Array.isArray(s.scenes)||s.scenes.length!==113)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-registered-masked');
  if(!f.valid||f.matchedSteps!==13||f.exposed!==10||f.suppressed!==3||f.rowCount!==10||f.partialAccessMatrix!==false||f.granted!==false||f.authorized!==false||f.executed!==false||f.registered!==false||f.closed!==false||f.nextBatchUnlocked!==0||f.originalRetained!==true)e.push('full');
  const m=f.matrix||{};
  if(m.operationCount!==32||m.seatCount!==9||m.cellCount!==288||m.approveCells!==32||m.proposeCells!==32||m.maskedCells!==160||m.summaryCells!==32||m.denyCells!==32||m.executeCells!==0||m.escalations!==0||m.matrixChecksum!==counts.matrixChecksum)e.push('full-matrix');
  if(!g('unregistered-masked').valid||g('unregistered-masked').exposed!==13)e.push('unregistered');
  if(!g('completed-masked').valid||g('completed-masked').exposed!==13)e.push('completed');
  if(!g('frontier-masked').valid||g('frontier-masked').exposed!==9||g('frontier-masked').suppressed!==4)e.push('frontier');
  if(!g('commander-full').valid||g('commander-full').rowCount!==13)e.push('commander-full');
  if(!g('commander-summary').valid||g('commander-summary').summary?.ready!==1)e.push('commander-summary');
  if(!g('james-summary').valid||g('james-summary').summary?.ready!=='<3'||g('james-summary').suppressedCells!==1)e.push('james-summary');
  for(const n of ['peer-s6-masked','check-commander-approve','check-commander-full','check-registrar-propose','check-peer-masked','check-james-summary','check-public-deny','check-downgrade-deny','check-six-directions','grant-temp-720','grant-temp-1','output-fields-subset','k2-masked','rate-boundary','peer-s3-masked'])
   if(!g(n).valid||g(n).matrix?.cellCount!==288||g(n).matrix?.executeCells!==0)e.push(n);
  if(g('check-six-directions').checked!==6||g('check-six-directions').escalations!==0)e.push('six-directions');
  if(!g('partial-masked').valid||g('partial-masked').partialAccessMatrix!==true||g('partial-masked').exposed!==0)e.push('partial');
  if(!g('partial-high-masked').valid||g('partial-high-masked').partialAccessMatrix!==true||g('partial-high-masked').exposed!==3)e.push('partial-high');
  if(!g('verify-exact').valid||g('verify-exact').verify?.exact!==true||g('verify-exact').verify?.diffs?.length!==0)e.push('verify-exact');
  for(const [n,f2] of [['verify-approve-tamper','approveCells'],['verify-execute-tamper','executeCells'],['verify-deny-tamper','denyCells'],['verify-checksum-tamper','matrixChecksum']])
   if(!g(n).valid||g(n).verify?.exact!==false||!g(n).verify?.diffs?.includes(f2))e.push(n);
  if(!g('verify-extra-field').valid||!g('verify-extra-field').verify?.diffs?.includes('extra:dedupeCode'))e.push('verify-extra-field');
  if(g('duplicate-idempotent').duplicateMatrices!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').matrix!==null||g('offline-queued').queued!==1)e.push('queued');
  for(const n of ['escalation-james-full','escalation-james-approve','escalation-peer-approve','escalation-peer-propose','escalation-peer-full','escalation-registrar-approve','escalation-registrar-full','escalation-public-masked','escalation-public-summary','execute-commander-blocked','execute-peer-blocked','wildcard-operation','wildcard-seat','check-seat-unknown','check-operation-unknown','check-grade-unknown','check-duplicate','checks-not-array','grant-grantor-peer','grant-exceeds-james-full','grant-execute','grant-wildcard','grant-hours-zero','grant-hours-over','grant-permanent','grant-delegation-chain','matrix-seat-blocked','self-approve-blocked','approver-james-blocked','approver-public-blocked','approval-conditional','approval-reject','audience-public-blocked','audience-unknown-blocked','self-share-blocked','full-to-peer-blocked','full-to-james-blocked','masked-to-james-blocked','masked-to-commander-blocked','summary-to-peer-blocked','level-invalid','mode-invalid','purpose-missing','access-matrix-ref-missing','salt-ref-missing','salt-ref-not-name','salt-value-blocked','matrix-body-blocked','cells-field-blocked','k-too-small','k-too-large','output-field-dedupe-blocked','output-field-letterref-blocked','output-field-evidence-blocked','output-field-cells-blocked','output-fields-empty','steps-missing','steps-empty','steps-over-cap','step-unknown','step-duplicate','summary-with-steps','verify-presented-missing','verify-presented-array','rate-over','ref-reuse','upstream-invalid','ack-blocked','true-grant-blocked','authorized-claim-blocked','execute-claim-blocked','external-destination-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-granted','claim-authorized','claim-registered','claim-api-for-sale','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);
  if(!g('escalation-james-full').invalid?.some(i=>i.startsWith('escalation-blocked:james:export:view-full')))e.push('escalation-named');
  if(!g('execute-commander-blocked').invalid?.some(i=>i.startsWith('execute-cell-blocked:')))e.push('execute-named');
  if(!g('wildcard-operation').invalid?.some(i=>i.startsWith('wildcard-blocked:')))e.push('wildcard-named');
  if(!g('grant-exceeds-james-full').invalid?.some(i=>i.startsWith('grant-exceeds-cell:')))e.push('grant-exceeds-named');
  if(!g('grant-delegation-chain').invalid?.includes('grant-delegation-chain-blocked'))e.push('delegation-named');}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--grant','--authorize','--execute','--send','--shard','--convert','--decompress','--compress','--watermark','--strip','--redact','--decrypt','--encrypt','--verify-signature','--sign','--validate','--compare','--snapshot','--recover','--restore','--archive','--clone','--split','--transfer','--merge','--rollback','--upgrade','--migrate','--remind','--notify','--subscribe','--dispatch','--register','--close','--append','--light','--release','--delete','--audit','--export','--import','--query'];
 const hit=process.argv.slice(2).find(a=>bad.includes(a));
 if(hit){console.error('refused: '+hit+' (read-only precondition, executable=false)');process.exit(2);}
 const s=buildRegistrationAccessMatrix();const errs=validateRegistrationAccessMatrix(s);
 if(process.argv.includes('--write'))writeFileSync(join(here,'junshi-receipt-dispatch-registration-access-matrix-precondition-status-2026-12-23.json'),JSON.stringify(s,null,1));
 console.log(JSON.stringify({slips:s.totals.slips,payloadReceipts:s.totals.payloadReceipts,expectedReceipts:41,cells:s.totals.cellCount,executeCells:s.totals.executeCells,scenes:s.scenes.length,totalFingerprint:s.totalFingerprint,matrixChecksum:s.counts.matrixChecksum,errors:errs,executable:false}));
 process.exit(errs.length?1:0);}
