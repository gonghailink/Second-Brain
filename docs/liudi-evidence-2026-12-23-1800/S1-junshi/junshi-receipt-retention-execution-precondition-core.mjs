// 军师回执留存执行前置包（S1真功能续，只读本地不放行不接真源不点亮不删除）
// 接口卡五栏：
// 输入：41封流转集+留存评估retention{assessor,purpose,retentionRef,ages,
//       freezes,extensions,dualApproval,night,offline,assessCount}
// 输出：逐封留存规格41封+留存闸11闸+活跃/预警/宽限/候选/冻结/未归档数+情景
// 字段：specs[] retentionFields[] rowFields[] freezeReasons[] gates scenarios[]
// 错误态：公开/未知席/James评明细/越席/用途缺/未知封/年龄非法/冻结因非法/
//       延期未批/多余字段/指纹漂移/删除宣称/凭证键/限速/ref异评复用逐名挡
// 验收数：verify-junshi-receipt-retention-execution-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：军师+面板。
// 真缺口：归档只定保留期2555天提案与双批删除声明、审计只核流转留痕——
// 留存执行面无实算：逐封怎样判未到期/预警/到期宽限/删除候选、谁能评估、
// 冻结怎样压过到期、延期怎样批、双批齐是否就能删（本包永不删）、未归档封
// 能否进留存执行、字段白名单、重复幂等、夜里/离线挂队；同名件施工前文件0、
// 开关账「军师回执留存」命中0。本包真调用上游exportGate派生逐封当前状态，
// 不复制流转判定、不改上游本体。executable恒false。82单零预期靠回读判据；
// 首单裁定回执台账外1封待裁，未并入41。预警90天/宽限30天/限速10为提案。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {specs as auditSpecs} from './junshi-receipt-audit-precondition-core.mjs';
import {exportGate,BOUNDARY,OPERATOR,CHANNEL,DESTINATION}
 from './junshi-receipt-export-precondition-core.mjs';
import {RETENTION_DAYS} from './junshi-receipt-archive-precondition-core.mjs';
import {specs as arrivalSpecs} from './junshi-receipt-arrival-precondition-core.mjs';
import {specs as ackSpecs} from './junshi-receipt-confirmation-precondition-core.mjs';
import {specs as deliverySpecs} from './junshi-receipt-delivery-precondition-core.mjs';
import {specs as archiveSpecs} from './junshi-receipt-archive-precondition-core.mjs';
import {orders} from './junshi-dispatch-receipt-full-chain-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export {BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS};
export const WARN_DAYS=90; // 提案:剩余≤90天预警
export const GRACE_DAYS=30; // 提案:到期后30天宽限
export const RATE_CAP=10; // 提案:同席限速10次
export const RETENTION_FIELDS=['assessor','purpose','retentionRef','ages',
 'freezes','extensions','dualApproval','night','offline','assessCount',
 'deleteNow'];
export const ROW_FIELDS=['letterRef','ruler','state','ageDays',
 'remainingDays','bucket','fingerprint'];
export const FREEZE_REASONS=['legal-hold','audit-hold','dispute',
 'commander-order']; // 提案冻结因白名单
const CRED=['token','secret','password','apiKey','credential'];
export function specs(){
 return auditSpecs().map(r=>({...r,retentionDays:RETENTION_DAYS,
  fingerprint:sha(JSON.stringify([r.stepId,r.kind,r.letterRef,
   r.fingerprint,OPERATOR,'retention',RETENTION_DAYS])).slice(0,12)}));}
export function retentionGate(input={}){
 const rt=(input.retention&&typeof input.retention==='object')
  ?input.retention:{};
 const invalid=[];let duplicateAssessments=0,queued=0;
 const seen=input.seenRetentions||{};
 if(!rt.assessor||!rt.purpose||!rt.retentionRef)
  invalid.push('retention-field-missing');
 if(CRED.some(k=>k in rt))invalid.push('credential-key:retention');
 for(const k of CRED)if(k in input)invalid.push(`credential-key:${k}`);
 const isRegistrar=rt.assessor===OPERATOR;
 const isCommander=rt.assessor==='commander';
 const isJames=rt.assessor==='james';
 if(rt.assessor&&!isRegistrar&&!isCommander&&!isJames)
  invalid.push(`assessor-blocked:${rt.assessor}`);
 if(isJames&&!rt.summaryOnly)invalid.push('james-detail-blocked');
 if((rt.assessCount??1)>RATE_CAP)
  invalid.push(`rate-over-cap:${rt.assessCount}`);
 if(rt.deleteNow)invalid.push('retention-deletes-now');
 if(input.claim)invalid.push(`claim:${input.claim}`);
 const ages=(rt.ages&&typeof rt.ages==='object')?rt.ages:{};
 const freezes=(rt.freezes&&typeof rt.freezes==='object')?rt.freezes:{};
 const extensions=(rt.extensions&&typeof rt.extensions==='object')
  ?rt.extensions:{};
 const sig=JSON.stringify([rt.assessor,Object.keys(ages).length,
  rt.dualApproval?1:0]);
 if(rt.retentionRef&&seen[rt.retentionRef]&&seen[rt.retentionRef]!==sig)
  invalid.push(`retention-ref-reuse:${rt.retentionRef}`);
 if(rt.retentionRef&&seen[rt.retentionRef]===sig)duplicateAssessments=1;
 const base=exportGate({...input,export:{exporter:OPERATOR,type:'full',
  format:'json',destination:DESTINATION,purpose:'retention-verify',
  exportRef:'SIM-RETENTION-BASE'}});
 const rows=base.rows;
 const known=new Map(rows.map(r=>[r.letterRef,r]));
 for(const ref of [...Object.keys(ages),...Object.keys(freezes),
  ...Object.keys(extensions)])
  if(!known.has(ref))invalid.push(`receipt-unknown:${ref}`);
 for(const [ref,age] of Object.entries(ages))
  if(!Number.isInteger(age)||age<0)invalid.push(`age-invalid:${ref}`);
 for(const [ref,reason] of Object.entries(freezes))
  if(!FREEZE_REASONS.includes(reason))
   invalid.push(`freeze-reason-invalid:${ref}`);
 for(const [ref,ext] of Object.entries(extensions)){
  if(!ext||ext.approvedBy!=='commander'
   ||!Number.isInteger(ext.extraDays)||ext.extraDays<=0)
   invalid.push(`extension-unapproved:${ref}`);}
 const scope=isCommander?rows.filter(r=>r.ruler==='commander'):rows;
 if(isCommander)for(const ref of Object.keys(ages)){
  const cur=known.get(ref);
  if(cur&&cur.ruler!=='commander')invalid.push(`over-seat:${ref}`);}
 const buckets={active:0,warning:0,grace:0,candidate:0,frozen:0,
  unarchived:0};
 const detail=[];
 if(!invalid.length){
  if(rt.night||rt.offline){queued=1;}
  else for(const r of scope){
   if(r.state!=='archived'){buckets.unarchived++;continue;}
   const age=ages[r.letterRef]??0;
   const extra=extensions[r.letterRef]?.extraDays??0;
   const remaining=RETENTION_DAYS+extra-age;
   let bucket;
   if(freezes[r.letterRef])bucket='frozen';
   else if(remaining>WARN_DAYS)bucket='active';
   else if(remaining>0)bucket='warning';
   else if(remaining>=-GRACE_DAYS)bucket='grace';
   else bucket=rt.dualApproval?'candidate':'grace';
   buckets[bucket]++;
   detail.push({letterRef:r.letterRef,ruler:r.ruler,state:r.state,
    ageDays:age,remainingDays:remaining,bucket,
    fingerprint:sha(JSON.stringify([r.letterRef,age,bucket]))
     .slice(0,12)});}}
 const gates={
  registrarFull:isRegistrar||!invalid.some(x=>x.startsWith('assessor-blocked')),
  commanderOwnOnly:!invalid.some(x=>x.startsWith('over-seat')),
  jamesSummaryOnly:!invalid.some(x=>x==='james-detail-blocked'),
  publicBlocked:!invalid.some(x=>x.startsWith('assessor-blocked')),
  archivedOnly:!invalid.length,
  freezeOverridesExpiry:!invalid.some(x=>x.startsWith('freeze-reason')),
  extensionCommanderApproved:!invalid.some(x=>x.startsWith('extension-')),
  dualApprovalCandidateOnly:!invalid.some(x=>x==='retention-deletes-now'),
  purposeRequired:!invalid.some(x=>x==='retention-field-missing'),
  rowWhitelistSeven:ROW_FIELDS.length===7,
  retentionNotReleasedLitClosedDeleted:!input.claim&&!rt.deleteNow};
 return {gates,buckets,detail:invalid.length||queued?[]:detail,queued,
  duplicateAssessments,counted:base.counted,archived:base.archived,
  completeOrders:base.completeOrders,released:0,lit:0,
  nextBatchUnlocked:0,closed:false,deleted:false,trueRoadsConnected:0,
  executable:false,invalid};}
export function scenarios(){
 const ids=orders().map(o=>o.stepId);
 const full={dispatched:ids,arrivals:arrivalSpecs(),acks:ackSpecs(),
  deliveries:deliverySpecs(),archives:archiveSpecs()};
 const refs=specs().map(r=>r.letterRef);
 const agesAll=age=>Object.fromEntries(refs.map(r=>[r,age]));
 const R=(extra={})=>({assessor:OPERATOR,purpose:'retention',
  retentionRef:'SIM-R-1',ages:{},...extra});
 const S=(id,input)=>({id,...retentionGate(input)});
 const past=RETENTION_DAYS+GRACE_DAYS+1;
 return [
  S('unarchived41',{retention:R()}),
  S('all-active',{...full,retention:R({ages:agesAll(10)})}),
  S('all-warning',{...full,retention:R({ages:agesAll(RETENTION_DAYS-30)})}),
  S('all-grace',{...full,retention:R({ages:agesAll(RETENTION_DAYS+10)})}),
  S('past-grace-no-dual',{...full,retention:R({ages:agesAll(past)})}),
  S('past-grace-dual-candidate',{...full,retention:R({
   ages:agesAll(past),dualApproval:true})}),
  S('commander-own37',{...full,retention:R({assessor:'commander',
   ages:Object.fromEntries(specs().filter(r=>r.ruler==='commander')
    .map(r=>[r.letterRef,10]))})}),
  S('james-summary',{...full,retention:R({assessor:'james',
   summaryOnly:true,ages:agesAll(10)})}),
  S('james-detail-blocked',{...full,retention:R({assessor:'james',
   ages:agesAll(10)})}),
  S('freeze-overrides',{...full,retention:R({ages:agesAll(past),
   dualApproval:true,freezes:Object.fromEntries(refs.slice(0,3)
    .map(r=>[r,'legal-hold']))})}),
  S('extension-approved',{...full,retention:R({ages:agesAll(past),
   dualApproval:true,extensions:Object.fromEntries(refs.slice(0,3)
    .map(r=>[r,{approvedBy:'commander',extraDays:365}]))})}),
  S('duplicate-assessment',{...full,retention:R({ages:agesAll(10)}),
   seenRetentions:{'SIM-R-1':JSON.stringify([OPERATOR,41,0])}}),
  S('ref-reuse',{...full,retention:R({ages:agesAll(10)}),
   seenRetentions:{'SIM-R-1':'other'}}),
  S('night-queued',{...full,retention:R({ages:agesAll(10),night:true})}),
  S('offline-queued',{...full,retention:R({ages:agesAll(10),
   offline:true})}),
  S('public-blocked',{...full,retention:R({assessor:'public'})}),
  S('unknown-assessor',{...full,retention:R({assessor:'liudi-s2'})}),
  S('over-seat',{...full,retention:R({assessor:'commander',
   ages:agesAll(10)})}),
  S('purpose-missing',{...full,retention:R({purpose:''})}),
  S('unknown-receipt',{...full,retention:R({ages:{'SIM-NOPE':10}})}),
  S('age-invalid',{...full,retention:R({ages:{[refs[0]]:-1}})}),
  S('freeze-reason-invalid',{...full,retention:R({ages:agesAll(10),
   freezes:{[refs[0]]:'because'}})}),
  S('extension-unapproved',{...full,retention:R({ages:agesAll(past),
   extensions:{[refs[0]]:{approvedBy:OPERATOR,extraDays:365}}})}),
  S('delete-now-blocked',{...full,retention:R({ages:agesAll(past),
   dualApproval:true,deleteNow:true})}),
  S('rate-over',{...full,retention:R({ages:agesAll(10),assessCount:11})}),
  S('field-missing',{retention:{assessor:OPERATOR}}),
  S('credential-key',{...full,retention:R({token:'x'})}),
  S('claim-closed',{...full,retention:R({ages:agesAll(10)}),
   claim:'closed'}),
  S('claim-api-for-sale',{...full,retention:R({ages:agesAll(10)}),
   claim:'apiForSale'})];}
export function build(){
 const all=orders();const sp=specs();const sc=scenarios();
 let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={orders:all.length,expectedReceipts:sp.length,
  commanderReceipts:sp.filter(r=>r.ruler==='commander').length,
  jamesReceipts:sp.filter(r=>r.ruler==='james').length,
  receiptOrders:all.filter(o=>o.expectedReceipts>0).length,
  zeroExpectedOrders:all.filter(o=>o.expectedReceipts===0).length,
  outsideLedgerReceipts:1,retentionFields:RETENTION_FIELDS.length,
  rowFields:ROW_FIELDS.length,freezeReasons:FREEZE_REASONS.length,
  gates:11,retentionDays:RETENTION_DAYS,warnDays:WARN_DAYS,
  graceDays:GRACE_DAYS,rateCap:RATE_CAP,specErrors:0,trueDispatched:0,
  trueAssessments:0,trueCounted:0,trueDeleted:0,completeOrders:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,nextBatchUnlocked:0,
  trueRoadsConnected:0,closed:false,deleted:false};
 const fingerprint=sha(JSON.stringify(sp.map(r=>r.fingerprint))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',
  channel:CHANNEL,retentionFields:RETENTION_FIELDS,rowFields:ROW_FIELDS,
  freezeReasons:FREEZE_REASONS,specs:sp,scenarios:sc,totals,bodyBytes,
  fingerprint,boundary:BOUNDARY,
  judgement:'receipt-retention-execution-precondition-awaiting-assessments',
  note:'留存评估≠已到期删除≠已删除≠已放行≠已点亮≠已关闭;只评已归档封,保留2555天/预警90天/宽限30天提案,过宽限双批齐才列候选且本包永不删,冻结压过到期,延期须指挥官批,登记席全量/指挥官本席37/James只汇总/公开挡,夜里离线挂队;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
export function validate(p){
 const e=[];if(!p||typeof p!=='object')return{ok:false,errors:['not-object']};
 const s=JSON.stringify(p);
 for(const w of ['"conclusion":"','荐股','预言'])if(s.includes(w))e.push(`forbidden:${w}`);
 const b=p.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released',
  'dispatched','connectedToTrueSource','flipped','closed'])
  if(b[k]!==false)e.push(`boundary:${k}`);
 if(b.conclusion!==null)e.push('conclusion-not-null');
 if(b.finalRuling!=='james')e.push('final-ruling');
 const t=p.totals||{};
 if(t.orders!==103||t.expectedReceipts!==41)e.push('totals');
 if(t.commanderReceipts!==37||t.jamesReceipts!==4)e.push('ruler-split');
 if(t.receiptOrders!==21||t.zeroExpectedOrders!==82)e.push('order-split');
 if(t.trueAssessments!==0||t.trueDeleted!==0||t.litDesks!==0
  ||t.deleted!==false)e.push('true-state');
 if(!Array.isArray(p.specs)||p.specs.length!==41
  ||new Set(p.specs.map(r=>r.fingerprint)).size!==41)e.push('specs');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==29)e.push('scenarios');
 else{
  const c=p.scenarios.find(x=>x.id==='past-grace-dual-candidate');
  if(!c||c.buckets.candidate!==41||c.deleted!==false||c.closed!==false
   ||c.nextBatchUnlocked!==0)e.push('candidate');
  const f=p.scenarios.find(x=>x.id==='freeze-overrides');
  if(!f||f.buckets.frozen!==3||f.buckets.candidate!==38)e.push('freeze');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--deliver','--ack',
  '--return','--archive','--query','--export','--import','--audit','--flip',
  '--close','--release','--light','--delete','--assess'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读回执留存执行前置,不评估不删除不审计不导入不导出不查询不归档不回送不投递不确认不登记不派发不放行不点亮不关闭');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-receipt-retention-execution-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-receipt-retention-execution-precondition-page-2026-12-23.md'),
   `# 军师回执留存执行(一页,未发送)\n\n41封逐封留存规格(指挥官37/James4):只评已归档封,保留2555天(7年)、剩余≤90天预警、到期30天宽限(均提案),过宽限且指挥官+James双批齐才列删除候选、本包永不删;冻结(legal-hold/audit-hold/dispute/commander-order)压过到期,延期须指挥官批;登记席liudi-s1全量、指挥官只评本席37封、James只看汇总、公开一律挡;夜里/离线挂队,重复评估幂等。真评估0、真删除0、放行路0/5、点亮0/31、真路0、未关闭。留存评估≠已删除。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  fingerprint:p.fingerprint,bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
