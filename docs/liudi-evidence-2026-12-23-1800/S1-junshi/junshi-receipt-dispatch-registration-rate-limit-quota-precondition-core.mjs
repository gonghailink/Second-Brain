// 接口卡五栏:①归件器官 军师+面板 ②输入 回执链13单登记权限矩阵规格(accessMatrixSpecs真导入)+登记水印闸(registrationWatermarkGate真调用取视图)+登记权限矩阵闸(registrationAccessMatrixGate真调用交叉对版)+限流配额请求(核查席/批准席/受众/级别/用途/saltRef名/k/单集/rateLimitRef/mode/windowSeconds/usage/presentedQuota/outputFields) ③输出 13单登记限流配额规格(12字段)+限流闸判定(席位配额/分钟指挥官60登记席40其余五席各20James汇总10公开0总210,操作配额/分钟常规30加密解密签名20压缩解压导出导入格式转换分片重操作10,33操作总840,全局120/分钟封顶优先保留24只给指挥官与James非优先超96挤占整拒,窗口60/300/3600等比缩放令牌桶突发不随窗口放大,超额Retry-After向上取整,借转通配整拒,执行配额恒0,呈递配额表篡改逐名检出,输出白名单11字段不带用量本体防重码letterRef证据,缺单partialRateLimit,限速幂等夜里离线) ④唯一操作人 liudi-s1 ⑤边界 只读本地不放行不接真源不点亮不追加不部署不真限流不真执行不外发不登记不删原件不碰凭证值不持有盐值,军师API不外卖,终裁James,配额齐≠已限流≠已执行≠已登记≠已派发≠已放行≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:权限矩阵只判32操作对9席位逐格谁能提议/批准/看哪级,各登记面闸只各自声明单次13限速10一句,分片传输只判逐片重组,脱敏只判谁看哪级——13单登记限流配额面无一处实算:每席每分钟多少/每操作多少/全局封顶/重操作低配额/突发瞬间打满/超额Retry-After/指挥官与James汇总被同席挤占/借配额通配/呈递配额表篡改无实算。同名件施工前文件0、开关账「军师回执派单登记限流」命中0(ERP/套餐/备份同名件判各自单,不混)。本包真调用上游registrationWatermarkGate取视图、registrationAccessMatrixGate交叉对版,本地配额实算,不复制矩阵/分片/水印/脱敏/查询/登记判定、不改上游本体。executable恒false。82单零预期靠回读判据;台账外1封待裁未并入41。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {accessMatrixSpecs,registrationAccessMatrixGate,OPERATIONS as MATRIX_OPERATIONS,SEATS} from './junshi-receipt-dispatch-registration-access-matrix-precondition-core.mjs';
import {REGISTRAR,RULER,BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,STEP_CAP,RATE_CAP,registrationWatermarkGate} from './junshi-receipt-dispatch-registration-watermark-precondition-core.mjs';
import {querySpecs} from './junshi-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','keyValue','privateKey','saltValue','salt','mappingTable','markKey','rowContent','plaintext','quotaBody','usageBody','cells'];
export {BOUNDARY,OPERATOR,CHANNEL,REGISTRAR,RULER,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,RETENTION_DAYS,STEP_CAP,RATE_CAP,SEATS};
export const MODES=['check','verify'];
export const OPERATIONS=[...MATRIX_OPERATIONS,'rate-limit'];
export const HEAVY_OPS=['compression','decompression','export','import','format-conversion','shard-transfer'];
export const CRYPTO_OPS=['encryption','decryption','signature-verification'];
export const SEAT_QUOTA_PER_MIN={[RULER]:60,[REGISTRAR]:40,'liudi-s2':20,'liudi-s3':20,'liudi-s4':20,'liudi-s5':20,'liudi-s6':20,james:10,public:0};
export const GLOBAL_QUOTA_PER_MIN=120,RESERVE_QUOTA_PER_MIN=24;
export const WINDOWS=[60,300,3600];
export const OUTPUT_FIELDS=['windowSeconds','operationCount','seatCount','seatQuotaTotal','operationQuotaTotal','globalQuota','reserveQuota','executeQuota','usageTotal','retryAfterSeconds','quotaChecksum'];
export const COUNT_FIELDS=['windowSeconds','operationCount','seatCount','seatQuotaTotal','operationQuotaTotal','globalQuota','reserveQuota','executeQuota','quotaChecksum'];
export const AUDIENCES=[RULER,'james',...PEER_SEATS];
export const RATE_LIMIT_GATES=['核查席只认登记席liudi-s1,批准只认指挥官approve非附条件独立信,自批挡,James批准挡','受众只认指挥官/其余五席liudi-s2..s6/James,公开未知本席自发挡','级别承水印闸:full只指挥官,masked只其余五席,summary只James与指挥官,James明细挡','用途+rateLimitRef+saltRef名必填只记名saltref:liudi-s1-reg-redact-v1,混盐值/标记钥/映射表/配额本体/用量本体整拒,不持有盐值','席位配额/分钟指挥官60/登记席40/其余五席各20/James汇总10/公开0,席位总210','操作配额/分钟常规30/加密解密签名20/压缩解压导出导入格式转换分片重操作10,33操作总840','全局120/分钟封顶,优先保留24只给指挥官与James,非优先用量超96挤占保留区整拒','窗口只认60/300/3600秒等比缩放,令牌桶突发上限等于每分钟席位配额不随窗口放大','超额Retry-After按超量除回填速率向上取整,超额不静默放行,借/转/通配配额整拒,执行配额恒0','缺单标partialRateLimit,单次上限13单/限速10次提案,k2-5默认3承脱敏抑制,输出白名单11字段不带用量本体/防重码/letterRef/证据','夜里离线挂队不测算,重复幂等rateLimitRef异参复用挡','只读本地配额实算不真限流不改状态不产生ack不外发不覆盖不删原件'];
export function rateLimitSpecs(){return accessMatrixSpecs().map(s=>({stepId:s.stepId,slipId:s.slipId,layer:s.layer,seq:s.seq,deps:[...s.deps],
 payload:s.payload,payloadBucket:s.payloadBucket,ruler:s.ruler,registrar:s.registrar,accessMatrixFingerprint:s.fingerprint,
 retentionDays:RETENTION_DAYS,
 fingerprint:sha('junshi-reg-rate-limit:'+s.stepId+':'+s.fingerprint)}));}
export function operationQuotaPerMin(op){
 if(!OPERATIONS.includes(op))return null;
 if(HEAVY_OPS.includes(op))return 10;
 if(CRYPTO_OPS.includes(op))return 20;
 return 30;}
export function quotaTable(windowSeconds=60){
 const k=windowSeconds/60;const seatQuota={};const operationQuota={};
 for(const s of SEATS)seatQuota[s]=SEAT_QUOTA_PER_MIN[s]*k;
 for(const op of OPERATIONS)operationQuota[op]=operationQuotaPerMin(op)*k;
 const seatQuotaTotal=Object.values(seatQuota).reduce((a,b)=>a+b,0);
 const operationQuotaTotal=Object.values(operationQuota).reduce((a,b)=>a+b,0);
 const table={windowSeconds,operationCount:OPERATIONS.length,seatCount:SEATS.length,seatQuota,operationQuota,
  seatQuotaTotal,operationQuotaTotal,globalQuota:GLOBAL_QUOTA_PER_MIN*k,
  reserveQuota:RESERVE_QUOTA_PER_MIN*k,executeQuota:0};
 table.quotaChecksum=sha(JSON.stringify([windowSeconds,seatQuota,operationQuota,table.globalQuota,table.reserveQuota]));
 return table;}
export function quotaCounts(windowSeconds=60){
 const t=quotaTable(windowSeconds);
 return {windowSeconds:t.windowSeconds,operationCount:t.operationCount,seatCount:t.seatCount,
  seatQuotaTotal:t.seatQuotaTotal,operationQuotaTotal:t.operationQuotaTotal,
  globalQuota:t.globalQuota,reserveQuota:t.reserveQuota,executeQuota:0,quotaChecksum:t.quotaChecksum};}
const wait=(over,perMin)=>perMin>0?Math.ceil(over/perMin*60):0;
export function assessUsage(usage,windowSeconds=60){
 const problems=[];const t=quotaTable(windowSeconds);
 const seatTotals={};const opTotals={};let total=0,nonPriority=0,retryAfter=0;const seen=new Set();
 for(const u of usage||[]){
  if(!u||typeof u!=='object'){problems.push('usage-not-object');continue;}
  if(u.seat==='*'||u.operation==='*'){problems.push('wildcard-blocked:'+u.seat+':'+u.operation);continue;}
  if(!SEATS.includes(u.seat)){problems.push('usage-seat-unknown:'+u.seat);continue;}
  if(u.operation==='execute'){problems.push('execute-usage-blocked:'+u.seat);continue;}
  if(!OPERATIONS.includes(u.operation)){problems.push('usage-operation-unknown:'+u.operation);continue;}
  if(!Number.isInteger(u.count)||u.count<0){problems.push('usage-count-invalid:'+u.seat+':'+u.operation+':'+u.count);continue;}
  const key=u.seat+':'+u.operation;
  if(seen.has(key)){problems.push('usage-duplicate:'+key);continue;}
  seen.add(key);
  if(u.burst!==undefined){
   if(!Number.isInteger(u.burst)||u.burst<0)problems.push('burst-invalid:'+key+':'+u.burst);
   else if(u.burst>SEAT_QUOTA_PER_MIN[u.seat]){problems.push('burst-exceeded:'+key+':'+u.burst+'>'+SEAT_QUOTA_PER_MIN[u.seat]);
    retryAfter=Math.max(retryAfter,wait(u.burst-SEAT_QUOTA_PER_MIN[u.seat],SEAT_QUOTA_PER_MIN[u.seat]));}}
  seatTotals[u.seat]=(seatTotals[u.seat]||0)+u.count;
  opTotals[u.operation]=(opTotals[u.operation]||0)+u.count;
  total+=u.count;
  if(u.seat!==RULER&&u.seat!=='james')nonPriority+=u.count;}
 for(const [seat,n] of Object.entries(seatTotals)){
  const cap=t.seatQuota[seat];
  if(n>cap){problems.push('seat-quota-exceeded:'+seat+':'+n+'>'+cap);
   retryAfter=Math.max(retryAfter,wait(n-cap,SEAT_QUOTA_PER_MIN[seat]));}}
 for(const [op,n] of Object.entries(opTotals)){
  const cap=t.operationQuota[op];
  if(n>cap){problems.push('operation-quota-exceeded:'+op+':'+n+'>'+cap);
   retryAfter=Math.max(retryAfter,wait(n-cap,operationQuotaPerMin(op)));}}
 if(total>t.globalQuota){problems.push('global-quota-exceeded:'+total+'>'+t.globalQuota);
  retryAfter=Math.max(retryAfter,wait(total-t.globalQuota,GLOBAL_QUOTA_PER_MIN));}
 const nonPriorityCap=t.globalQuota-t.reserveQuota;
 if(nonPriority>nonPriorityCap){problems.push('reserve-encroached:'+nonPriority+'>'+nonPriorityCap);
  retryAfter=Math.max(retryAfter,wait(nonPriority-nonPriorityCap,GLOBAL_QUOTA_PER_MIN));}
 return {problems,usageTotal:total,nonPriorityTotal:nonPriority,
  exceededCount:problems.length,retryAfterSeconds:retryAfter,seatTotals,opTotals};}
export function registrationRateLimitGate(input={}){
 const invalid=[];const sp=rateLimitSpecs();
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const u=input.rateLimit||{};
 for(const k of CRED)if(k in u)invalid.push('credential-key:'+k);
 const mode=u.mode||'check';
 if(!u.limitSeat||!u.approver||!u.audience||!u.level||!u.purpose||!u.rateLimitRef||!u.saltRef)invalid.push('rate-limit-field-missing');
 if(!MODES.includes(mode))invalid.push('mode-invalid:'+mode);
 if(u.limitSeat&&u.limitSeat!==REGISTRAR)invalid.push('limit-seat-blocked:'+u.limitSeat);
 if(u.approver&&u.approver!==RULER)invalid.push(u.approver===u.limitSeat||u.approver===REGISTRAR?'self-approve-blocked':'approver-blocked:'+u.approver);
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
 const windowSeconds=u.windowSeconds??60;
 if(!WINDOWS.includes(windowSeconds))invalid.push('window-invalid:'+windowSeconds);
 const outputFields=Array.isArray(u.outputFields)&&u.outputFields.length?u.outputFields:OUTPUT_FIELDS;
 for(const f of outputFields)if(!OUTPUT_FIELDS.includes(f))invalid.push('output-field-not-whitelisted:'+f);
 if(u.outputFields&&!u.outputFields.length)invalid.push('output-fields-empty');
 if((u.limitCount??1)>RATE_CAP)invalid.push('rate-over-cap:'+u.limitCount);
 if(u.ack)invalid.push('rate-limit-produces-ack');
 if(u.trueLimit)invalid.push('true-limit-blocked');
 if(u.limitedClaim)invalid.push('limited-claim-blocked');
 if(u.executeClaim)invalid.push('execute-claim-blocked');
 if(u.externalDestination)invalid.push('external-destination-blocked');
 if(u.overwrite)invalid.push('overwrite-blocked');
 if(u.deleteOriginal)invalid.push('delete-original');
 if(u.borrowQuota)invalid.push('borrow-quota-blocked');
 if(u.transferQuota)invalid.push('transfer-quota-blocked');
 if(u.wildcard)invalid.push('wildcard-blocked');
 const queued=!!(u.night||u.offline);
 if(u.level==='summary'&&u.steps?.length)invalid.push('summary-with-steps');
 if(u.usage!==undefined&&!Array.isArray(u.usage))invalid.push('usage-not-array');
 if(Array.isArray(u.usage)&&!u.usage.length)invalid.push('usage-empty');
 const usageResult=assessUsage(Array.isArray(u.usage)?u.usage:[],WINDOWS.includes(windowSeconds)?windowSeconds:60);
 for(const p of usageResult.problems)invalid.push(p);
 const wm=registrationWatermarkGate({watermark:{watermarkSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
  audience:u.audience,level:u.level,purpose:u.purpose,watermarkRef:'rl-wm-'+(u.rateLimitRef||'x'),saltRef:u.saltRef,k,
  steps:u.level==='summary'?undefined:u.steps},
  registrations:input.registrations||[],completed:input.completed||[]});
 if(!wm.valid)for(const e of wm.invalid)invalid.push('upstream:'+e);
 // 上游权限矩阵闸交叉对版:同受众级别单集须valid
 if(wm.valid){
  const am=registrationAccessMatrixGate({accessMatrix:{matrixSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
   audience:u.audience,level:u.level,purpose:u.purpose,accessMatrixRef:'rl-am-'+(u.rateLimitRef||'x'),saltRef:u.saltRef,k,
   steps:u.level==='summary'?undefined:u.steps},
   registrations:input.registrations||[],completed:input.completed||[]});
  if(!am.valid)invalid.push('upstream-access-matrix-invalid');}
 const counts=quotaCounts(WINDOWS.includes(windowSeconds)?windowSeconds:60);
 let verify=null;
 if(mode==='verify'){
  const p=u.presentedQuota;
  if(!p||typeof p!=='object'||Array.isArray(p))invalid.push('presented-quota-required');
  else{const diffs=[];
   for(const f of COUNT_FIELDS)if(p[f]!==counts[f])diffs.push(f);
   for(const f of Object.keys(p))if(!COUNT_FIELDS.includes(f))diffs.push('extra:'+f);
   verify={exact:diffs.length===0,diffs};}}
 let duplicateLimits=0;const seenU=input.seenLimits||{};
 const sig=JSON.stringify([mode,u.audience,u.level,u.purpose,u.saltRef,k,windowSeconds,[...(u.steps||[])].sort().join(','),
  JSON.stringify(u.usage||[]),outputFields.join(',')]);
 if(u.rateLimitRef&&seenU[u.rateLimitRef]){if(seenU[u.rateLimitRef]===sig)duplicateLimits=1;else invalid.push('rate-limit-ref-reuse:'+u.rateLimitRef);}
 const valid=invalid.length===0;const active=valid&&!queued;
 const quota=active?{windowSeconds:counts.windowSeconds,operationCount:counts.operationCount,seatCount:counts.seatCount,
  seatQuotaTotal:counts.seatQuotaTotal,operationQuotaTotal:counts.operationQuotaTotal,
  globalQuota:counts.globalQuota,reserveQuota:counts.reserveQuota,executeQuota:0,
  usageTotal:usageResult.usageTotal,retryAfterSeconds:usageResult.retryAfterSeconds,
  quotaChecksum:counts.quotaChecksum}:null;
 return {valid,invalid:[...new Set(invalid)],mode,audience:u.audience||null,level:u.level||null,k,windowSeconds,
  quota,counts:active?counts:null,verify:active?verify:null,
  usageTotal:usageResult.usageTotal,nonPriorityTotal:usageResult.nonPriorityTotal,
  exceededCount:usageResult.exceededCount,retryAfterSeconds:usageResult.retryAfterSeconds,
  rowCount:valid?wm.rowCount:0,exposed:valid?wm.exposed:0,suppressed:valid?wm.suppressed:0,
  summary:active?wm.summary:null,suppressedCells:valid?wm.suppressedCells:0,
  matchedSteps:valid?wm.matchedSteps:0,
  partialRateLimit:valid&&u.level!=='summary'&&Array.isArray(u.steps)&&u.steps.length>0&&u.steps.length<13,
  totalSlips:13,payloadReceipts:410,expectedReceipts:41,
  queued:valid&&queued?1:0,duplicateLimits,limited:false,enforced:false,executed:false,
  registered:false,originalRetained:true,ackProduced:false,stateMutated:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,deleted:false,credentialTouched:false,executable:false};}
const ALL=querySpecs();const ALLSTEPS=ALL.map(s=>s.stepId);
const regs=list=>list.map(s=>({stepId:s.stepId,slipFingerprint:s.slipFingerprint,registrar:REGISTRAR,letterRef:'SIM-'+s.slipId,purpose:'receipt-chain'}));
const FULLREGS=regs(ALL);const BASE={registrations:FULLREGS,completed:[]};
const U=(extra={})=>({rateLimit:{limitSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',approvalRef:'SIM-APPROVE-RL1',
 audience:'liudi-s2',level:'masked',purpose:'reg-rate-limit',rateLimitRef:'rl1',saltRef:SALT_REF,k:3,
 steps:[...ALLSTEPS],usage:[{seat:'liudi-s2',operation:'query',count:1}],...extra}});
const SIG=JSON.stringify(['check','liudi-s2','masked','reg-rate-limit',SALT_REF,3,60,[...ALLSTEPS].sort().join(','),
 JSON.stringify([{seat:'liudi-s2',operation:'query',count:1}]),OUTPUT_FIELDS.join(',')]);
const baseCounts=()=>registrationRateLimitGate({...U(),...BASE}).counts;
const use=(seat,operation,count,extra={})=>({seat,operation,count,...extra});
export function scenarios(){
 const S=(name,input)=>{const r=registrationRateLimitGate(input);
  return {name,valid:r.valid,invalid:r.invalid,quota:r.quota,counts:r.counts,verify:r.verify,
   usageTotal:r.usageTotal,nonPriorityTotal:r.nonPriorityTotal,exceededCount:r.exceededCount,
   retryAfterSeconds:r.retryAfterSeconds,rowCount:r.rowCount,
   exposed:r.exposed,suppressed:r.suppressed,matchedSteps:r.matchedSteps,partialRateLimit:r.partialRateLimit,
   summary:r.summary,suppressedCells:r.suppressedCells,queued:r.queued,duplicateLimits:r.duplicateLimits,
   originalRetained:r.originalRetained,limited:r.limited,enforced:r.enforced,executed:r.executed,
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
  S('usage-peer-boundary',{...U({usage:[use('liudi-s2','query',20)]}),...BASE}),
  S('usage-registrar-boundary',{...U({usage:[use(REGISTRAR,'query',30),use(REGISTRAR,'audit',10)]}),...BASE}),
  S('usage-commander-boundary',{...U({usage:[use(RULER,'query',30),use(RULER,'audit',30)]}),...BASE}),
  S('usage-james-boundary',{...U({usage:[use('james','query',10)]}),...BASE}),
  S('usage-heavy-boundary',{...U({usage:[use(REGISTRAR,'compression',10)]}),...BASE}),
  S('usage-crypto-boundary',{...U({usage:[use(REGISTRAR,'encryption',20)]}),...BASE}),
  S('usage-regular-boundary',{...U({usage:[use(REGISTRAR,'query',30)]}),...BASE}),
  S('usage-global-boundary',{...U({usage:[use(RULER,'query',30),use(RULER,'audit',30),use(REGISTRAR,'retention',30),use(REGISTRAR,'validation',10),use('liudi-s2','compare',20)]}),...BASE}),
  S('usage-reserve-edge',{...U({usage:[use(REGISTRAR,'query',30),use(REGISTRAR,'audit',10),use('liudi-s2','retention',20),use('liudi-s3','validation',20),use('liudi-s4','compare',16)]}),...BASE}),
  S('window-300-scaled',{...U({windowSeconds:300,usage:[use('liudi-s2','query',100)]}),...BASE}),
  S('window-3600-scaled',{...U({windowSeconds:3600,usage:[use('liudi-s2','query',1200)]}),...BASE}),
  S('burst-boundary',{...U({usage:[use('liudi-s2','query',20,{burst:20})]}),...BASE}),
  S('partial-masked',{...U({steps:ALLSTEPS.slice(0,3)}),...BASE}),
  S('partial-high-masked',{...U({steps:['delivery','arrival','confirmation']}),...BASE}),
  S('output-fields-subset',{...U({outputFields:['globalQuota','executeQuota']}),...BASE}),
  S('k2-masked',{...U({k:2}),...BASE}),
  S('rate-boundary',{...U({limitCount:10}),...BASE}),
  S('peer-s3-masked',{...U({audience:'liudi-s3'}),...BASE}),
  S('verify-exact',{...U({mode:'verify',presentedQuota:{...presented}}),...BASE}),
  S('verify-seat-total-tamper',{...U({mode:'verify',presentedQuota:{...presented,seatQuotaTotal:209}}),...BASE}),
  S('verify-global-tamper',{...U({mode:'verify',presentedQuota:{...presented,globalQuota:121}}),...BASE}),
  S('verify-execute-tamper',{...U({mode:'verify',presentedQuota:{...presented,executeQuota:1}}),...BASE}),
  S('verify-checksum-tamper',{...U({mode:'verify',presentedQuota:{...presented,quotaChecksum:'deadbeef0000'}}),...BASE}),
  S('verify-extra-field',{...U({mode:'verify',presentedQuota:{...presented,dedupeCode:'x'}}),...BASE}),
  S('duplicate-idempotent',{...U(),...BASE,seenLimits:{rl1:SIG}}),
  S('night-queued',{...U({night:true}),...BASE}),
  S('offline-queued',{...U({offline:true}),...BASE}),
  S('seat-over-peer',{...U({usage:[use('liudi-s2','query',21)]}),...BASE}),
  S('seat-over-registrar',{...U({usage:[use(REGISTRAR,'query',30),use(REGISTRAR,'audit',11)]}),...BASE}),
  S('seat-over-commander',{...U({usage:[use(RULER,'query',30),use(RULER,'audit',31)]}),...BASE}),
  S('seat-over-james',{...U({usage:[use('james','query',11)]}),...BASE}),
  S('seat-over-public',{...U({usage:[use('public','query',1)]}),...BASE}),
  S('operation-over-heavy',{...U({usage:[use(REGISTRAR,'compression',11)]}),...BASE}),
  S('operation-over-crypto',{...U({usage:[use(REGISTRAR,'encryption',21)]}),...BASE}),
  S('operation-over-regular',{...U({usage:[use(REGISTRAR,'query',31)]}),...BASE}),
  S('global-over',{...U({usage:[use(RULER,'query',30),use(RULER,'audit',30),use(REGISTRAR,'retention',30),use(REGISTRAR,'validation',10),use('liudi-s2','compare',20),use('james','snapshot',1)]}),...BASE}),
  S('reserve-encroached',{...U({usage:[use(REGISTRAR,'query',30),use(REGISTRAR,'audit',10),use('liudi-s2','retention',20),use('liudi-s3','validation',20),use('liudi-s4','compare',17)]}),...BASE}),
  S('burst-over',{...U({usage:[use('liudi-s2','query',20,{burst:21})]}),...BASE}),
  S('burst-window-not-scaled',{...U({windowSeconds:300,usage:[use('liudi-s2','query',100,{burst:21})]}),...BASE}),
  S('execute-usage-blocked',{...U({usage:[use(RULER,'execute',1)]}),...BASE}),
  S('wildcard-seat',{...U({usage:[use('*','query',1)]}),...BASE}),
  S('wildcard-operation',{...U({usage:[use('liudi-s2','*',1)]}),...BASE}),
  S('borrow-quota-blocked',{...U({borrowQuota:true}),...BASE}),
  S('transfer-quota-blocked',{...U({transferQuota:true}),...BASE}),
  S('usage-seat-unknown',{...U({usage:[use('nobody','query',1)]}),...BASE}),
  S('usage-operation-unknown',{...U({usage:[use('liudi-s2','nope',1)]}),...BASE}),
  S('usage-count-negative',{...U({usage:[use('liudi-s2','query',-1)]}),...BASE}),
  S('usage-count-fraction',{...U({usage:[use('liudi-s2','query',1.5)]}),...BASE}),
  S('usage-duplicate',{...U({usage:[use('liudi-s2','query',1),use('liudi-s2','query',1)]}),...BASE}),
  S('usage-empty',{...U({usage:[]}),...BASE}),
  S('usage-not-array',{...U({usage:{}}),...BASE}),
  S('window-invalid',{...U({windowSeconds:61}),...BASE}),
  S('limit-seat-blocked',{...U({limitSeat:'liudi-s2'}),...BASE}),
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
  S('mode-invalid',{...U({mode:'limit'}),...BASE}),
  S('purpose-missing',{...U({purpose:undefined}),...BASE}),
  S('rate-limit-ref-missing',{...U({rateLimitRef:undefined}),...BASE}),
  S('salt-ref-missing',{...U({saltRef:undefined}),...BASE}),
  S('salt-ref-not-name',{...U({saltRef:'raw-salt'}),...BASE}),
  S('salt-value-blocked',{...U({saltValue:'x'}),...BASE}),
  S('quota-body-blocked',{...U({quotaBody:'x'}),...BASE}),
  S('usage-body-blocked',{...U({usageBody:'x'}),...BASE}),
  S('k-too-small',{...U({k:1}),...BASE}),
  S('k-too-large',{...U({k:6}),...BASE}),
  S('output-field-dedupe-blocked',{...U({outputFields:['globalQuota','dedupeCode']}),...BASE}),
  S('output-field-letterref-blocked',{...U({outputFields:['globalQuota','letterRef']}),...BASE}),
  S('output-field-evidence-blocked',{...U({outputFields:['globalQuota','evidence']}),...BASE}),
  S('output-field-usage-blocked',{...U({outputFields:['globalQuota','usage']}),...BASE}),
  S('output-fields-empty',{...U({outputFields:[]}),...BASE}),
  S('steps-missing',{...U({steps:undefined}),...BASE}),
  S('steps-empty',{...U({steps:[]}),...BASE}),
  S('steps-over-cap',{...U({steps:[...ALLSTEPS,'dispatch']}),...BASE}),
  S('step-unknown',{...U({steps:['nope']}),...BASE}),
  S('step-duplicate',{...U({steps:['delivery','delivery','arrival']}),...BASE}),
  S('summary-with-steps',{...U({audience:'james',level:'summary'}),...BASE}),
  S('verify-presented-missing',{...U({mode:'verify'}),...BASE}),
  S('verify-presented-array',{...U({mode:'verify',presentedQuota:[]}),...BASE}),
  S('rate-over',{...U({limitCount:11}),...BASE}),
  S('ref-reuse',{...U({usage:[use('liudi-s2','audit',1)]}),...BASE,seenLimits:{rl1:SIG}}),
  S('upstream-invalid',{...U(),registrations:[{stepId:'dispatch',slipFingerprint:'bad',registrar:REGISTRAR,letterRef:'SIM-X',purpose:'receipt-chain'}],completed:[]}),
  S('ack-blocked',{...U({ack:true}),...BASE}),
  S('true-limit-blocked',{...U({trueLimit:true}),...BASE}),
  S('limited-claim-blocked',{...U({limitedClaim:true}),...BASE}),
  S('execute-claim-blocked',{...U({executeClaim:true}),...BASE}),
  S('external-destination-blocked',{...U({externalDestination:'https://example.invalid'}),...BASE}),
  S('overwrite-blocked',{...U({overwrite:true}),...BASE}),
  S('delete-original-blocked',{...U({deleteOriginal:true}),...BASE}),
  S('credential-key',{...U(),...BASE,token:'x'}),
  S('claim-limited',{...U(),...BASE,claim:'limited'}),
  S('claim-enforced',{...U(),...BASE,claim:'enforced'}),
  S('claim-registered',{...U(),...BASE,claim:'registered'}),
  S('claim-api-for-sale',{...U(),...BASE,claim:'apiForSale'}),
  S('claim-closed',{...U(),...BASE,claim:'closed'})];}
export function buildRegistrationRateLimit(){
 const specs=rateLimitSpecs();let bodyBytes=null;
 try{bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;}catch{}
 const counts=quotaCounts(60);
 return {generatedAt:new Date().toISOString(),operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',channel:CHANNEL,
  judgment:'receipt-dispatch-registration-rate-limit-quota-precondition-awaiting-validation',
  rateLimitGates:RATE_LIMIT_GATES,saltRef:SALT_REF,outputFields:OUTPUT_FIELDS,countFields:COUNT_FIELDS,
  operations:OPERATIONS,seats:SEATS,heavyOps:HEAVY_OPS,cryptoOps:CRYPTO_OPS,modes:MODES,audiences:AUDIENCES,peerSeats:PEER_SEATS,
  seatQuotaPerMin:SEAT_QUOTA_PER_MIN,globalQuotaPerMin:GLOBAL_QUOTA_PER_MIN,reserveQuotaPerMin:RESERVE_QUOTA_PER_MIN,
  windows:WINDOWS,counts,
  kDefault:K_DEFAULT,kMin:K_MIN,kMax:K_MAX,specs,
  totals:{slips:specs.length,payloadReceipts:specs.reduce((a,s)=>a+s.payload,0),expectedReceipts:41,
   commanderReceipts:37,jamesReceipts:4,outsideLedgerReceipts:1,orders:103,zeroExpectedOrders:82,
   lowBucketSlips:specs.filter(s=>s.payloadBucket==='low').length,highBucketSlips:specs.filter(s=>s.payloadBucket==='high').length,
   specFields:12,retentionDays:RETENTION_DAYS,stepCap:STEP_CAP,rateCap:RATE_CAP,
   operationCount:counts.operationCount,seatCount:counts.seatCount,
   seatQuotaTotal:counts.seatQuotaTotal,operationQuotaTotal:counts.operationQuotaTotal,
   globalQuota:counts.globalQuota,reserveQuota:counts.reserveQuota,executeQuota:0,
   trueRegistered:0,trueLimited:0,trueExecuted:0,trueDispatched:0,trueCounted:0,
   releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
   nextBatchUnlocked:0,closed:false,deleted:false,credentialTouched:false,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),boundary:BOUNDARY,appendReady:false,synthetic:true,skeletonOnly:true,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationRateLimit(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};const counts=quotaCounts(60);
 if(t.slips!==13||t.payloadReceipts!==410||t.expectedReceipts!==41||t.commanderReceipts!==37||t.jamesReceipts!==4||t.outsideLedgerReceipts!==1||t.specFields!==12||t.lowBucketSlips!==3||t.highBucketSlips!==10||t.bodyBytes!==7522363)e.push('shape');
 if(t.operationCount!==33||t.seatCount!==9||t.seatQuotaTotal!==210||t.operationQuotaTotal!==840||t.globalQuota!==120||t.reserveQuota!==24||t.executeQuota!==0)e.push('quota-counts');
 if(JSON.stringify(s.counts)!==JSON.stringify(counts))e.push('counts-checksum');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.accessMatrixFingerprint)).size!==13)e.push('access-matrix-fingerprints');
 if(s.specs.some(x=>x.fingerprint===x.accessMatrixFingerprint))e.push('rate-limit-eq-access-matrix');
 if(new Set(s.specs.map(x=>x.slipId)).size!==13)e.push('slip-ids');
 if(s.rateLimitGates.length!==12||s.channel!==CHANNEL)e.push('gates');
 if(s.saltRef!==SALT_REF)e.push('salt-ref');
 if(JSON.stringify(s.outputFields)!==JSON.stringify(OUTPUT_FIELDS))e.push('output-fields');
 if(JSON.stringify(s.operations)!==JSON.stringify(OPERATIONS))e.push('operations');
 if(JSON.stringify(s.seats)!==JSON.stringify(SEATS))e.push('seats');
 if(JSON.stringify(s.heavyOps)!==JSON.stringify(HEAVY_OPS))e.push('heavy-ops');
 if(JSON.stringify(s.cryptoOps)!==JSON.stringify(CRYPTO_OPS))e.push('crypto-ops');
 if(JSON.stringify(s.modes)!==JSON.stringify(MODES))e.push('modes');
 if(JSON.stringify(s.peerSeats)!==JSON.stringify(PEER_SEATS))e.push('peer-seats');
 if(s.kDefault!==3||s.kMin!==2||s.kMax!==5)e.push('k-range');
 if(s.globalQuotaPerMin!==120||s.reserveQuotaPerMin!==24)e.push('global-reserve');
 if(JSON.stringify(s.windows)!==JSON.stringify(WINDOWS))e.push('windows');
 if(t.trueRegistered!==0||t.trueLimited!==0||t.trueExecuted!==0||t.litDesks!==0||t.closed!==false||t.credentialTouched!==false)e.push('true-state');
 const b=s.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released','dispatched','connectedToTrueSource','flipped','closed','registered'])
  if(b[k]!==false)e.push('boundary:'+k);
 if(b.conclusion!==null||b.finalRuling!=='james')e.push('conclusion');
 if(s.executable!==false||s.ruling!==null)e.push('executable');
 if(!Array.isArray(s.scenes)||s.scenes.length!==114)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-registered-masked');
  if(!f.valid||f.matchedSteps!==13||f.exposed!==10||f.suppressed!==3||f.rowCount!==10||f.partialRateLimit!==false||f.limited!==false||f.enforced!==false||f.executed!==false||f.registered!==false||f.closed!==false||f.nextBatchUnlocked!==0||f.originalRetained!==true)e.push('full');
  const q=f.quota||{};
  if(q.windowSeconds!==60||q.operationCount!==33||q.seatCount!==9||q.seatQuotaTotal!==210||q.operationQuotaTotal!==840||q.globalQuota!==120||q.reserveQuota!==24||q.executeQuota!==0||q.usageTotal!==1||q.retryAfterSeconds!==0||q.quotaChecksum!==counts.quotaChecksum)e.push('full-quota');
  if(!g('unregistered-masked').valid||g('unregistered-masked').exposed!==13)e.push('unregistered');
  if(!g('completed-masked').valid||g('completed-masked').exposed!==13)e.push('completed');
  if(!g('frontier-masked').valid||g('frontier-masked').exposed!==9||g('frontier-masked').suppressed!==4)e.push('frontier');
  if(!g('commander-full').valid||g('commander-full').rowCount!==13)e.push('commander-full');
  if(!g('commander-summary').valid||g('commander-summary').summary?.ready!==1)e.push('commander-summary');
  if(!g('james-summary').valid||g('james-summary').summary?.ready!=='<3'||g('james-summary').suppressedCells!==1)e.push('james-summary');
  for(const n of ['peer-s6-masked','usage-peer-boundary','usage-registrar-boundary','usage-commander-boundary','usage-james-boundary','usage-heavy-boundary','usage-crypto-boundary','usage-regular-boundary','usage-global-boundary','usage-reserve-edge','burst-boundary','output-fields-subset','k2-masked','rate-boundary','peer-s3-masked'])
   if(!g(n).valid||g(n).exceededCount!==0||g(n).retryAfterSeconds!==0)e.push(n);
  if(g('usage-global-boundary').usageTotal!==120)e.push('global-boundary-total');
  if(g('usage-reserve-edge').nonPriorityTotal!==96)e.push('reserve-edge-total');
  if(!g('window-300-scaled').valid||g('window-300-scaled').quota?.seatQuotaTotal!==1050||g('window-300-scaled').quota?.globalQuota!==600)e.push('window-300');
  if(!g('window-3600-scaled').valid||g('window-3600-scaled').quota?.seatQuotaTotal!==12600||g('window-3600-scaled').quota?.globalQuota!==7200)e.push('window-3600');
  if(!g('partial-masked').valid||g('partial-masked').partialRateLimit!==true||g('partial-masked').exposed!==0)e.push('partial');
  if(!g('partial-high-masked').valid||g('partial-high-masked').partialRateLimit!==true||g('partial-high-masked').exposed!==3)e.push('partial-high');
  if(!g('verify-exact').valid||g('verify-exact').verify?.exact!==true||g('verify-exact').verify?.diffs?.length!==0)e.push('verify-exact');
  for(const [n,f2] of [['verify-seat-total-tamper','seatQuotaTotal'],['verify-global-tamper','globalQuota'],['verify-execute-tamper','executeQuota'],['verify-checksum-tamper','quotaChecksum']])
   if(!g(n).valid||g(n).verify?.exact!==false||!g(n).verify?.diffs?.includes(f2))e.push(n);
  if(!g('verify-extra-field').valid||!g('verify-extra-field').verify?.diffs?.includes('extra:dedupeCode'))e.push('verify-extra-field');
  if(g('duplicate-idempotent').duplicateLimits!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').quota!==null||g('offline-queued').queued!==1)e.push('queued');
  for(const n of ['seat-over-peer','seat-over-registrar','seat-over-commander','seat-over-james','seat-over-public','operation-over-heavy','operation-over-crypto','operation-over-regular','global-over','reserve-encroached','burst-over','burst-window-not-scaled','execute-usage-blocked','wildcard-seat','wildcard-operation','borrow-quota-blocked','transfer-quota-blocked','usage-seat-unknown','usage-operation-unknown','usage-count-negative','usage-count-fraction','usage-duplicate','usage-empty','usage-not-array','window-invalid','limit-seat-blocked','self-approve-blocked','approver-james-blocked','approver-public-blocked','approval-conditional','approval-reject','audience-public-blocked','audience-unknown-blocked','self-share-blocked','full-to-peer-blocked','full-to-james-blocked','masked-to-james-blocked','masked-to-commander-blocked','summary-to-peer-blocked','level-invalid','mode-invalid','purpose-missing','rate-limit-ref-missing','salt-ref-missing','salt-ref-not-name','salt-value-blocked','quota-body-blocked','usage-body-blocked','k-too-small','k-too-large','output-field-dedupe-blocked','output-field-letterref-blocked','output-field-evidence-blocked','output-field-usage-blocked','output-fields-empty','steps-missing','steps-empty','steps-over-cap','step-unknown','step-duplicate','summary-with-steps','verify-presented-missing','verify-presented-array','rate-over','ref-reuse','upstream-invalid','ack-blocked','true-limit-blocked','limited-claim-blocked','execute-claim-blocked','external-destination-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-limited','claim-enforced','claim-registered','claim-api-for-sale','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);
  if(!g('seat-over-peer').invalid?.some(i=>i.startsWith('seat-quota-exceeded:liudi-s2:30>20')||i.startsWith('seat-quota-exceeded:liudi-s2:')))e.push('seat-over-named');
  if(g('seat-over-peer').retryAfterSeconds!==3)e.push('seat-over-retry-after');
  if(!g('reserve-encroached').invalid?.some(i=>i.startsWith('reserve-encroached:97>96')))e.push('reserve-named');
  if(g('reserve-encroached').retryAfterSeconds!==1)e.push('reserve-retry-after');
  if(!g('global-over').invalid?.some(i=>i.startsWith('global-quota-exceeded:121>120')))e.push('global-named');
  if(!g('burst-over').invalid?.some(i=>i.startsWith('burst-exceeded:')))e.push('burst-named');
  if(!g('execute-usage-blocked').invalid?.some(i=>i.startsWith('execute-usage-blocked:')))e.push('execute-named');
  if(!g('wildcard-operation').invalid?.some(i=>i.startsWith('wildcard-blocked:')))e.push('wildcard-named');}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--limit','--enforce','--grant','--authorize','--execute','--send','--shard','--convert','--decompress','--compress','--watermark','--strip','--redact','--decrypt','--encrypt','--verify-signature','--sign','--validate','--compare','--snapshot','--recover','--restore','--archive','--clone','--split','--transfer','--merge','--rollback','--upgrade','--migrate','--remind','--notify','--subscribe','--dispatch','--register','--close','--append','--light','--release','--delete','--audit','--export','--import','--query'];
 const hit=process.argv.slice(2).find(a=>bad.includes(a));
 if(hit){console.error('refused: '+hit+' (read-only precondition, executable=false)');process.exit(2);}
 const s=buildRegistrationRateLimit();const errs=validateRegistrationRateLimit(s);
 if(process.argv.includes('--write'))writeFileSync(join(here,'junshi-receipt-dispatch-registration-rate-limit-quota-precondition-status-2026-12-23.json'),JSON.stringify(s,null,1));
 console.log(JSON.stringify({slips:s.totals.slips,payloadReceipts:s.totals.payloadReceipts,expectedReceipts:41,seatQuotaTotal:s.totals.seatQuotaTotal,operationQuotaTotal:s.totals.operationQuotaTotal,globalQuota:s.totals.globalQuota,executeQuota:s.totals.executeQuota,scenes:s.scenes.length,totalFingerprint:s.totalFingerprint,quotaChecksum:s.counts.quotaChecksum,errors:errs,executable:false}));
 process.exit(errs.length?1:0);}
