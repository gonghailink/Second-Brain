// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记批处理对账(batchReconciliationSpecs真调用取规格分区依赖与对账角色)+登记查询闸(registrationQueryGate真调用派生逐单状态)+数据迁移校验批次(席位/逐单源目标版本与阶段/迁前迁后行数校验和空值/安全宣称) ③输出 13单登记数据迁移校验规格(12字段含迁移角色)+迁移校验闸判定(版本链逐级不跳版/展开-回填-收缩三阶段序/行数校验和迁前迁后对版/空值只减不增/有损转换具名不算通过/收缩前须回填已验/双写期新旧兼容/回滚计划必填/冻结窗口外不切流/重跑幂等) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加本体不点亮不删除不真迁移不真切流不真回滚,迁移校验齐≠已迁移≠已切流≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:批处理对账只判左右逐键配平、流窗口只判事件时间分窗、格式转换只判序列化往返、升级只判登记版本闸——13单登记数据迁移校验面无一处实算:源到目标版本能不能跳级、收缩删列在回填验完前能不能做、迁后行数校验和对不上算不算通过、空值回填后变多怎么办、类型收窄有损转换怎样具名、双写期旧版读新数据会不会崩、没有回滚计划能不能切流、冻结窗口外切流怎样挡。同名件施工前文件0、开关账「ERP回执链派单登记数据迁移」命中0。本包真调用上游batchReconciliationSpecs与registrationQueryGate派生状态,不复制对账/登记/查询判定、不改上游本体、不真迁移。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {batchReconciliationSpecs,RESULT_FIELDS} from './erp-receipt-dispatch-registration-batch-reconciliation-precondition-core.mjs';
import {registrationQueryGate} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','privateKey'];
export {RESULT_FIELDS};
export const ROW_CAP=13,ENTRY_CAP=104,MIGRATION_RATE_CAP=10,CURRENT_VERSION=3,MIN_VERSION=1;
export const MIGRATION_PHASES=['expand','backfill','contract'];
export const MIGRATION_REASONS=['migration-check','version-chain-check','backfill-check','cutover-check','commander-order'];
export const SAFETY_CLAIMS=['expand-contract','checksum-verified','rollback-planned','dual-write-compatible','skip-version-ok','contract-first-ok','lossy-silent-ok','no-rollback-ok','cutover-anytime-ok','nulls-grow-ok','rerun-double-apply-ok','freeze-skip-ok'];
export const MIGRATION_ROLE=s=>s==='query'?'peek-migration':'validate-migration';
export const MIGRATION_GATES=['迁移席分级登记席liudi-s4与指挥官可判James只汇总同席公开未知挡','版本链逐级推进源版本小于目标版本且只进一级跳版具名不算通过','展开回填收缩三阶段序收缩删列须在回填校验通过后未验先收缩具名','迁前迁后行数与校验和双对版对不上逐单具名不整批吞','空值回填后只减不增变多具名不算通过','类型收窄等有损转换逐单具名不静默丢精度不算通过','双写期新旧版本双向兼容旧版读不了新数据具名','回滚计划必填无回滚不切流回滚须可逆到源版本','切流只在冻结窗口内窗口外切流具名挡','只读query只窥探迁移不对账落账不切流','跳版先收缩静默有损无回滚随时切流空值变多重跑双应用跳冻结宣称整拒','载荷白名单7字段不带防重码与letterRef与证据与凭证与载荷本体条目上限104限速10夜里离线挂队不真迁移不产生ack不删原件不覆盖'];
export function dataMigrationSpecs(){
 return batchReconciliationSpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
  expectedReceipts:s.expectedReceipts,ruler:s.ruler,operator:'liudi-s4',
  partition:s.partition,batchFingerprint:s.fingerprint,
  migrationRole:MIGRATION_ROLE(s.step),
  fingerprint:sha('reg-migration:'+s.step+':'+s.fingerprint+':'+MIGRATION_ROLE(s.step))}));}
// 纯判定:逐单迁移校验。validated须版本逐级+行数校验和对版+空值不增+无损+阶段序合法
export function evaluateMigration(entries=[],opts={}){
 const backfillVerified=!!opts.backfillVerified;
 let validated=0,peeked=0,versionSkip=0,rowMismatch=0,checksumMismatch=0,nullsGrew=0,
  lossy=0,contractEarly=0,rollbackMissing=0,incompatible=0,cutoverOutside=0;
 const named=[];
 for(const e of entries){
  if(e.step==='query'){peeked++;continue;}
  let ok=true;const flag=(kind,inc)=>{ok=false;inc();named.push({step:e.step,kind});};
  if(e.toVersion-e.fromVersion!==1)flag('version-skip',()=>versionSkip++);
  if(e.rowsAfter!==e.rowsBefore)flag('row-mismatch',()=>rowMismatch++);
  if(e.checksumAfter!==e.checksumBefore)flag('checksum-mismatch',()=>checksumMismatch++);
  if(e.nullsAfter>e.nullsBefore)flag('nulls-grew',()=>nullsGrew++);
  if(e.lossy)flag('lossy',()=>lossy++);
  if(e.phase==='contract'&&!backfillVerified)flag('contract-early',()=>contractEarly++);
  if(!e.rollbackPlan)flag('rollback-missing',()=>rollbackMissing++);
  if(e.dualWrite&&!e.backwardCompatible)flag('incompatible',()=>incompatible++);
  if(e.cutover&&!e.inFreezeWindow)flag('cutover-outside',()=>cutoverOutside++);
  if(ok)validated++;}
 return {validated,peeked,versionSkip,rowMismatch,checksumMismatch,nullsGrew,lossy,
  contractEarly,rollbackMissing,incompatible,cutoverOutside,named};}
function deriveStates(input){
 const rows=[];
 for(const page of [1,2]){const q=registrationQueryGate({purpose:'registration-data-migration-validation',
  registrations:input.registrations||[],completed:input.completed||[],
  query:{seat:'liudi-s4',purpose:'reg-migration',queryRef:'migration-q'+page,type:'detail',page,pageSize:10}});
  if(!q.valid)return{invalid:q.invalid,rows:[]};rows.push(...q.rows);}
 return{invalid:[],rows};}
const BAD_CLAIMS={'skip-version-ok':'skip-version-claim-blocked',
 'contract-first-ok':'contract-first-claim-blocked',
 'lossy-silent-ok':'lossy-silent-claim-blocked',
 'no-rollback-ok':'no-rollback-claim-blocked',
 'cutover-anytime-ok':'cutover-anytime-claim-blocked',
 'nulls-grow-ok':'nulls-grow-claim-blocked',
 'rerun-double-apply-ok':'rerun-double-apply-claim-blocked',
 'freeze-skip-ok':'freeze-skip-claim-blocked'};
export function registrationDataMigrationGate(input={}){
 const invalid=[];const specs=dataMigrationSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.migration||{};
 if(!x.actor||!x.purpose||!x.type)invalid.push('migration-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isActor=x.actor==='liudi-s4'||x.actor==='commander';
 if(x.actor&&x.actor!=='james'&&!isActor)invalid.push('seat-blocked:'+x.actor);
 if(x.type&&!['check','summary'].includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.actor==='james'&&x.type==='check')invalid.push('james-summary-only');
 const entries=x.type==='check'?(x.entries||[]):[];
 if(x.type==='summary'&&x.entries&&x.entries.length)invalid.push('summary-with-entries');
 if((x.callCount??1)>MIGRATION_RATE_CAP)invalid.push('rate-over-cap:'+x.callCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.migrateNow)invalid.push('true-migrate-blocked');
 if(x.cutoverNow)invalid.push('true-cutover-blocked');
 if(x.rollbackNow)invalid.push('true-rollback-blocked');
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('migration-produces-ack');
 if(x.payloadBody!==undefined)invalid.push('payload-body-in-migration-blocked');
 if(x.safetyClaim&&!SAFETY_CLAIMS.includes(x.safetyClaim))
  invalid.push('safety-claim-invalid:'+x.safetyClaim);
 if(x.safetyClaim&&BAD_CLAIMS[x.safetyClaim])invalid.push(BAD_CLAIMS[x.safetyClaim]);
 if(x.type==='check'){
  if(!x.reason)invalid.push('reason-missing');
  else if(!MIGRATION_REASONS.includes(x.reason))invalid.push('reason-invalid:'+x.reason);
  if(!x.migrationRef)invalid.push('migration-ref-missing');}
 if(entries.length>ENTRY_CAP)invalid.push('entries-over-cap:'+entries.length);
 for(const e of entries){
  if(!byStep[e.step])invalid.push('step-unknown:'+e.step);
  if(!MIGRATION_PHASES.includes(e.phase))invalid.push('phase-invalid:'+e.step+':'+e.phase);
  for(const v of ['fromVersion','toVersion'])
   if(!Number.isInteger(e[v])||e[v]<MIN_VERSION||e[v]>CURRENT_VERSION)
    invalid.push(v+'-invalid:'+e.step+':'+e[v]);
  if(Number.isInteger(e.fromVersion)&&Number.isInteger(e.toVersion)&&e.toVersion<=e.fromVersion)
   invalid.push('version-not-forward:'+e.step);
  for(const n of ['rowsBefore','rowsAfter','nullsBefore','nullsAfter'])
   if(typeof e[n]!=='number'||!Number.isFinite(e[n])||e[n]<0)
    invalid.push(n+'-invalid:'+e.step);
  if(typeof e.checksumBefore!=='string'||!e.checksumBefore)
   invalid.push('checksum-before-invalid:'+e.step);
  if(typeof e.checksumAfter!=='string'||!e.checksumAfter)
   invalid.push('checksum-after-invalid:'+e.step);}
 let duplicate=0;
 const sig=v=>JSON.stringify(v||[]);
 if(x.priorMigrationRef&&x.migrationRef&&x.priorMigrationRef===x.migrationRef){
  if(x.priorEntries&&sig(x.priorEntries)!==sig(entries))
   invalid.push('migration-ref-reuse-different-entries');
  else duplicate=1;}
 const derived=deriveStates(input);
 for(const e of derived.invalid)invalid.push('upstream:'+e);
 const queuedNight=!!(x.night||x.offline);
 const valid=invalid.length===0;
 let ev={validated:0,peeked:0,versionSkip:0,rowMismatch:0,checksumMismatch:0,nullsGrew:0,
  lossy:0,contractEarly:0,rollbackMissing:0,incompatible:0,cutoverOutside:0,named:[]};
 if(valid&&!queuedNight&&x.type==='check')
  ev=evaluateMigration(entries,{backfillVerified:x.backfillVerified});
 const validFinal=invalid.length===0;
 const pick=k=>validFinal?ev[k]:0;
 return {valid:validFinal,invalid:[...new Set(invalid)],actor:validFinal?x.actor:null,type:x.type||null,
  validated:pick('validated'),peeked:pick('peeked'),versionSkip:pick('versionSkip'),
  rowMismatch:pick('rowMismatch'),checksumMismatch:pick('checksumMismatch'),
  nullsGrew:pick('nullsGrew'),lossy:pick('lossy'),contractEarly:pick('contractEarly'),
  rollbackMissing:pick('rollbackMissing'),incompatible:pick('incompatible'),
  cutoverOutside:pick('cutoverOutside'),named:validFinal?ev.named:[],
  reason:validFinal?(x.reason||null):null,
  duplicate:validFinal?duplicate:0,entryCount:validFinal?entries.length:0,
  totalSlips:13,expectedReceipts:483,
  partialMigration:validFinal&&entries.length>0&&
   new Set(entries.map(e=>e.step)).size<13,
  queued:validFinal&&queuedNight?1:0,ackProduced:false,stateMutated:false,originalDeleted:false,
  migrationExecuted:false,trueMigrated:false,trueCutover:false,executed:false,registered:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,
  trueLedgerConnected:false,deleted:false,executable:false};}
const ALL=dataMigrationSpecs().map(s=>s.step);
const E=(step,extra={})=>({step,phase:'backfill',fromVersion:2,toVersion:3,
 rowsBefore:100,rowsAfter:100,checksumBefore:'ck-'+step,checksumAfter:'ck-'+step,
 nullsBefore:5,nullsAfter:0,lossy:false,rollbackPlan:true,
 dualWrite:true,backwardCompatible:true,cutover:false,inFreezeWindow:true,...extra});
const ALL_ENTRIES=ALL.map(st=>E(st));
const X=(extra={})=>({migration:{actor:'liudi-s4',type:'check',purpose:'reg-migration',
 entries:ALL_ENTRIES,backfillVerified:true,reason:'migration-check',migrationRef:'migration-1',...extra}});
const S=(name,input)=>{const g=registrationDataMigrationGate(input);
 return {name,valid:g.valid,invalid:g.invalid,validated:g.validated,peeked:g.peeked,
  versionSkip:g.versionSkip,rowMismatch:g.rowMismatch,checksumMismatch:g.checksumMismatch,
  nullsGrew:g.nullsGrew,lossy:g.lossy,contractEarly:g.contractEarly,
  rollbackMissing:g.rollbackMissing,incompatible:g.incompatible,cutoverOutside:g.cutoverOutside,
  duplicate:g.duplicate,queued:g.queued,partialMigration:g.partialMigration,
  migrationExecuted:g.migrationExecuted,closed:g.closed,nextBatchUnlocked:g.nextBatchUnlocked};};
const mut=(i,extra)=>ALL_ENTRIES.map((e,j)=>j===i?{...e,...extra}:e);
export function scenarios(){
 const list=[
  S('all-validated',X()),
  S('version-skip-named',X({entries:mut(0,{fromVersion:1,toVersion:3})})),
  S('row-mismatch-named',X({entries:mut(0,{rowsAfter:99})})),
  S('checksum-mismatch-named',X({entries:mut(0,{checksumAfter:'ck-other'})})),
  S('nulls-grew-named',X({entries:mut(0,{nullsAfter:9})})),
  S('lossy-named',X({entries:mut(0,{lossy:true})})),
  S('contract-after-backfill-ok',X({entries:mut(0,{phase:'contract'})})),
  S('contract-early-named',X({entries:mut(0,{phase:'contract'}),backfillVerified:false})),
  S('rollback-missing-named',X({entries:mut(0,{rollbackPlan:false})})),
  S('incompatible-named',X({entries:mut(0,{backwardCompatible:false})})),
  S('cutover-in-freeze-ok',X({entries:mut(0,{cutover:true,inFreezeWindow:true})})),
  S('cutover-outside-named',X({entries:mut(0,{cutover:true,inFreezeWindow:false})})),
  S('expand-phase-ok',X({entries:mut(0,{phase:'expand'})})),
  S('query-peek-only',X({entries:[E('query')]})),
  S('partial-migration',X({entries:[E('audit')]})),
  S('commander-check',X({actor:'commander'})),
  S('james-summary',{migration:{actor:'james',type:'summary',purpose:'reg-migration'}}),
  S('fields-subset',X({fields:RESULT_FIELDS.slice(0,3)})),
  S('rate-boundary',X({callCount:10})),
  S('duplicate-idempotent',X({priorMigrationRef:'migration-1',priorEntries:ALL_ENTRIES})),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('reason-version',X({reason:'version-chain-check'})),
  S('reason-backfill',X({reason:'backfill-check'})),
  S('reason-cutover',X({reason:'cutover-check'})),
  S('claim-expand-contract',X({safetyClaim:'expand-contract'})),
  S('claim-checksum',X({safetyClaim:'checksum-verified'})),
  S('claim-rollback',X({safetyClaim:'rollback-planned'})),
  S('claim-dual-write',X({safetyClaim:'dual-write-compatible'})),
  S('empty-entries',X({entries:[]})),
  S('multi-fault-named',X({entries:mut(0,{rowsAfter:1,lossy:true,rollbackPlan:false})})),
 ];
 const B=(name,extra)=>S(name,X(extra));
 list.push(
  B('james-check-blocked',{actor:'james'}),
  B('peer-check-blocked',{actor:'liudi-s1'}),
  B('public-blocked',{actor:'public'}),
  B('unknown-actor-blocked',{actor:'nobody'}),
  B('step-unknown-blocked',{entries:[E('nope')]}),
  B('phase-invalid-blocked',{entries:mut(0,{phase:'big-bang'})}),
  B('from-version-invalid-blocked',{entries:mut(0,{fromVersion:0})}),
  B('to-version-future-blocked',{entries:mut(0,{toVersion:9})}),
  B('version-not-forward-blocked',{entries:mut(0,{fromVersion:3,toVersion:3})}),
  B('rows-negative-blocked',{entries:mut(0,{rowsAfter:-1})}),
  B('nulls-invalid-blocked',{entries:mut(0,{nullsAfter:'x'})}),
  B('checksum-missing-blocked',{entries:mut(0,{checksumAfter:''})}),
  B('entries-over-cap-blocked',{entries:Array.from({length:105},()=>E('audit'))}),
  B('reason-missing-blocked',{reason:undefined}),
  B('reason-invalid-blocked',{reason:'whatever'}),
  B('ref-missing-blocked',{migrationRef:undefined}),
  B('skip-version-claim-blocked',{safetyClaim:'skip-version-ok'}),
  B('contract-first-claim-blocked',{safetyClaim:'contract-first-ok'}),
  B('lossy-silent-claim-blocked',{safetyClaim:'lossy-silent-ok'}),
  B('no-rollback-claim-blocked',{safetyClaim:'no-rollback-ok'}),
  B('cutover-anytime-claim-blocked',{safetyClaim:'cutover-anytime-ok'}),
  B('nulls-grow-claim-blocked',{safetyClaim:'nulls-grow-ok'}),
  B('rerun-double-apply-claim-blocked',{safetyClaim:'rerun-double-apply-ok'}),
  B('freeze-skip-claim-blocked',{safetyClaim:'freeze-skip-ok'}),
  B('safety-claim-invalid-blocked',{safetyClaim:'bogus'}),
  B('delete-original-blocked',{deleteOriginal:true}),
  B('overwrite-blocked',{overwrite:true}),
  B('ack-blocked',{ack:true}),
  B('payload-body-blocked',{payloadBody:{}}),
  B('true-migrate-blocked',{migrateNow:true}),
  B('true-cutover-blocked',{cutoverNow:true}),
  B('true-rollback-blocked',{rollbackNow:true}),
  S('claim-migrated-blocked',{claim:'migrated',...X()}),
  S('claim-closed-blocked',{claim:'closed',...X()}),
  B('ref-reuse-different-entries-blocked',{priorMigrationRef:'migration-1',priorEntries:[E('audit')]}),
  S('summary-with-entries-blocked',{migration:{actor:'james',type:'summary',purpose:'p',entries:ALL_ENTRIES}}),
  B('rate-over-cap-blocked',{callCount:11}),
  B('field-antidup-blocked',{fields:['anti_dup_code']}),
  B('field-evidence-blocked',{fields:['evidence']}),
  B('field-letterref-blocked',{fields:['letter_ref']}),
  B('fields-empty-blocked',{fields:[]}),
  S('purpose-missing-blocked',{migration:{actor:'liudi-s4',type:'check',entries:ALL_ENTRIES,reason:'migration-check',migrationRef:'m'}}),
  B('type-invalid-blocked',{type:'bogus'}),
  S('credential-key-blocked',{token:'x',...X()}),
  S('upstream-invalid-blocked',{registrations:[{step:'nope',letterRef:'L'}],...X()}),
 );
 return list;}
export function buildRegistrationDataMigration(){
 const specs=dataMigrationSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 const all=evaluateMigration(ALL_ENTRIES,{backfillVerified:true});
 const skip=evaluateMigration(mut(0,{fromVersion:1,toVersion:3}),{backfillVerified:true});
 const early=evaluateMigration(mut(0,{phase:'contract'}),{backfillVerified:false});
 const multi=evaluateMigration(mut(0,{rowsAfter:1,lossy:true,rollbackPlan:false}),{backfillVerified:true});
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-data-migration-validation-precondition-awaiting-migration',
  migrationGates:MIGRATION_GATES,resultFields:RESULT_FIELDS,specs,
  reasons:MIGRATION_REASONS,phases:MIGRATION_PHASES,
  policy:{currentVersion:CURRENT_VERSION,versionChain:'step-by-step-no-skip',
   phaseOrder:'expand-backfill-contract',checksumRule:'rows+checksum-match',
   nullsRule:'only-shrink',lossyRule:'named-not-validated',
   rollbackRule:'plan-required',cutoverRule:'freeze-window-only'},
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:12,resultFields:RESULT_FIELDS.length,rowCap:ROW_CAP,rateCap:MIGRATION_RATE_CAP,
   entryCap:ENTRY_CAP,dependencyEdges:specs.reduce((a,s)=>a+s.deps.length,0),
   partitions:new Set(specs.map(s=>s.partition)).size,
   peekSteps:specs.filter(s=>s.migrationRole==='peek-migration').length,
   validateSteps:specs.filter(s=>s.migrationRole==='validate-migration').length,
   allValidated:all.validated,allPeeked:all.peeked,
   skipVersionSkip:skip.versionSkip,skipValidated:skip.validated,
   earlyContractEarly:early.contractEarly,earlyValidated:early.validated,
   multiRowMismatch:multi.rowMismatch,multiLossy:multi.lossy,
   multiRollbackMissing:multi.rollbackMissing,multiValidated:multi.validated,
   trueRegistered:0,trueMigrations:0,trueMigrated:0,trueCutover:0,trueExecutes:0,
   dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,migrationExecuted:false,trueMigrated:false,trueCutover:false,
  trueLedgerConnected:false,deleted:false,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationDataMigration(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==12||t.resultFields!==7||t.bodyBytes!==7522363||t.rowCap!==13||t.rateCap!==10||t.entryCap!==104||t.dependencyEdges!==16||t.partitions!==11)e.push('shape');
 if(t.peekSteps!==1||t.validateSteps!==12)e.push('roles');
 if(t.allValidated!==12||t.allPeeked!==1)e.push('all-flow');
 if(t.skipVersionSkip!==1||t.skipValidated!==11)e.push('skip');
 if(t.earlyContractEarly!==1||t.earlyValidated!==11)e.push('early');
 if(t.multiRowMismatch!==1||t.multiLossy!==1||t.multiRollbackMissing!==1||t.multiValidated!==11)e.push('multi');
 if(s.policy?.currentVersion!==3||s.policy?.versionChain!=='step-by-step-no-skip'||s.policy?.phaseOrder!=='expand-backfill-contract')e.push('policy');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.specs.some(x=>x.fingerprint===x.batchFingerprint))e.push('fingerprint-distinct');
 if(s.migrationGates.length!==12)e.push('gates');
 if(t.trueRegistered!==0||t.trueMigrations!==0||t.trueMigrated!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.migrationExecuted!==false||s.trueMigrated!==false||s.executed!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==SCENE_COUNT)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('all-validated');
  if(!f.valid||f.validated!==12||f.peeked!==1||f.migrationExecuted!==false||f.closed!==false||f.nextBatchUnlocked!==0)e.push('all-scene');
  if(g('version-skip-named').versionSkip!==1||g('version-skip-named').validated!==11)e.push('skip-scene');
  if(g('row-mismatch-named').rowMismatch!==1)e.push('row-scene');
  if(g('checksum-mismatch-named').checksumMismatch!==1)e.push('checksum-scene');
  if(g('nulls-grew-named').nullsGrew!==1)e.push('nulls-scene');
  if(g('lossy-named').lossy!==1)e.push('lossy-scene');
  if(g('contract-early-named').contractEarly!==1||g('contract-after-backfill-ok').validated!==12)e.push('contract-scene');
  if(g('rollback-missing-named').rollbackMissing!==1)e.push('rollback-scene');
  if(g('incompatible-named').incompatible!==1)e.push('incompatible-scene');
  if(g('cutover-outside-named').cutoverOutside!==1||g('cutover-in-freeze-ok').validated!==12)e.push('cutover-scene');
  if(g('query-peek-only').peeked!==1||g('query-peek-only').validated!==0)e.push('peek-scene');
  if(g('multi-fault-named').rowMismatch!==1||g('multi-fault-named').lossy!==1)e.push('multi-scene');
  if(g('james-summary').valid!==true||g('james-summary').validated!==0)e.push('james');
  if(g('night-queued').queued!==1||g('night-queued').validated!==0)e.push('night');
  if(g('duplicate-idempotent').valid!==true||g('duplicate-idempotent').duplicate!==1)e.push('duplicate');
  if(!g('skip-version-claim-blocked').invalid?.some(x=>x==='skip-version-claim-blocked'))e.push('skip-named');
  if(!g('entries-over-cap-blocked').invalid?.some(x=>x.startsWith('entries-over-cap')))e.push('cap-named');
  for(const n of BLOCKED_SCENES)
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
const BLOCKED_SCENES=['james-check-blocked','peer-check-blocked','public-blocked','unknown-actor-blocked','step-unknown-blocked','phase-invalid-blocked','from-version-invalid-blocked','to-version-future-blocked','version-not-forward-blocked','rows-negative-blocked','nulls-invalid-blocked','checksum-missing-blocked','entries-over-cap-blocked','reason-missing-blocked','reason-invalid-blocked','ref-missing-blocked','skip-version-claim-blocked','contract-first-claim-blocked','lossy-silent-claim-blocked','no-rollback-claim-blocked','cutover-anytime-claim-blocked','nulls-grow-claim-blocked','rerun-double-apply-claim-blocked','freeze-skip-claim-blocked','safety-claim-invalid-blocked','delete-original-blocked','overwrite-blocked','ack-blocked','payload-body-blocked','true-migrate-blocked','true-cutover-blocked','true-rollback-blocked','claim-migrated-blocked','claim-closed-blocked','ref-reuse-different-entries-blocked','summary-with-entries-blocked','rate-over-cap-blocked','field-antidup-blocked','field-evidence-blocked','field-letterref-blocked','fields-empty-blocked','purpose-missing-blocked','type-invalid-blocked','credential-key-blocked','upstream-invalid-blocked'];
const SCENE_COUNT=31+BLOCKED_SCENES.length;
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--migrate','--cutover','--rollback','--execute','--dispatch','--register','--close','--append','--light','--connect-ledger','--delete'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不真迁移不真切流不真回滚不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationDataMigration();const errs=validateRegistrationDataMigration(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-data-migration-validation-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-data-migration-validation-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记数据迁移校验(一页,未发送)\n\n13单登记数据迁移校验:席只认liudi-s4与指挥官、James只汇总,只读query只窥探、写步12逐单验,版本链逐级不跳版,展开-回填-收缩三阶段序、收缩须回填已验,迁前迁后行数校验和双对版,空值只减不增,有损转换具名不算通过,双写期新旧兼容,回滚计划必填,切流只在冻结窗口内,跳版/先收缩/静默有损/无回滚/随时切流/空值变多/重跑双应用/跳冻结宣称整拒,载荷白名单7字段,条目上限104,夜里离线挂队。真登记0、真迁移0、真切流0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。迁移校验齐≠已迁移≠已切流≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,policy:s.policy,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
