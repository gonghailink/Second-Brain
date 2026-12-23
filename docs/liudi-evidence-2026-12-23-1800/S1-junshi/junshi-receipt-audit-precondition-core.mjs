// 军师回执审计前置包（S1真功能续，只读本地不放行不接真源不点亮不追加不部署）
// 接口卡五栏：
// 输入：41封流转集+审计audit{auditor,type,purpose,auditRef,events,summary,
//       stateFilter,stepFilter,auditCount}
// 输出：逐封审计规格41封+审计闸11闸+核验事件数/覆盖封数+情景+真状态
// 字段：specs[] auditFields[] eventFields[] actions[] types[] gates scenarios[] totals
// 错误态：公开/未知席/James审明细/越席事件/用途缺/序号缺口/哈希链断/事件哈希
//       不符/未知封/动作非法/多余字段/汇总不符/全量覆盖缺/过滤不符/限速/
//       覆盖/删原件/auditRef异审复用/凭证键/宣称逐名挡
// 验收数：verify-junshi-receipt-audit-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：投递/到场/确认/回送/归档/查询/导出/导入只判流转、留存、逐查、
// 整批导出与回程核验，各包审计留痕均只列待裁——审计面无实算：谁能审计
// (登记席全量/指挥官只审本席/James只汇总/公开挡)、事件种类与字段白名单怎样
// 防凭证与证据内容混入、哈希链怎样串防篡改、序号缺口怎样检、越席审他人封
// 怎样挡、重复审计幂等、限额、审计改不改状态覆盖删不删原件；同名件施工前
// 文件0、开关账「军师回执审计」命中0。本包真调用上游exportGate派生逐封当前
// 状态与汇总核验事件覆盖，不复制流转判定、不改上游本体。
// executable恒false。诚实单列：82单零预期靠回读判据；首单裁定回执台账外1封
// 计法待指挥官裁，未并入41，审计规格亦不含该封。单次328事件/限速10为提案。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {specs as importSpecs}
 from './junshi-receipt-import-precondition-core.mjs';
import {exportGate,ROW_FIELDS,STATES,BOUNDARY,OPERATOR,CHANNEL,DESTINATION}
 from './junshi-receipt-export-precondition-core.mjs';
import {specs as arrivalSpecs}
 from './junshi-receipt-arrival-precondition-core.mjs';
import {specs as ackSpecs}
 from './junshi-receipt-confirmation-precondition-core.mjs';
import {specs as deliverySpecs}
 from './junshi-receipt-delivery-precondition-core.mjs';
import {specs as archiveSpecs}
 from './junshi-receipt-archive-precondition-core.mjs';
import {orders} from './junshi-dispatch-receipt-full-chain-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export {BOUNDARY,OPERATOR,CHANNEL,STATES,ROW_FIELDS};
export const EVENT_CAP=328; // 提案:单次上限41封x8类事件
export const RATE_CAP=10; // 提案:同席限速10次
export const AUDIT_FIELDS=['auditor','type','purpose','auditRef','events',
 'summary','stateFilter','stepFilter','auditCount','overwrite',
 'deleteOriginal'];
export const EVENT_FIELDS=['seq','actorSeat','action','letterRef',
 'prevAuditHash','eventHash'];
export const AUDIT_TYPES=['full','by-step','by-state','summary'];
export const AUDIT_ACTIONS=['delivery','arrival','ack','return','archive',
 'query','export','import']; // 提案事件种类白名单
const ACTORS=[OPERATOR,'commander','james'];
const CRED=['token','secret','password','apiKey','credential'];
export const eventHashOf=e=>sha([e.prevAuditHash,e.seq,e.actorSeat,
 e.action,e.letterRef].join('|')).slice(0,12);
export function specs(){
 return importSpecs().map(r=>({...r,
  fingerprint:sha(JSON.stringify([r.stepId,r.kind,r.letterRef,
   r.fingerprint,OPERATOR,'audit'])).slice(0,12)}));}
export function auditGate(input={}){
 const au=(input.audit&&typeof input.audit==='object')?input.audit:{};
 const invalid=[];
 let duplicateAudits=0;
 const seen=input.seenAudits||{};
 if(!au.auditor||!au.type||!au.purpose||!au.auditRef)
  invalid.push('audit-field-missing');
 if(CRED.some(k=>k in au))invalid.push('credential-key:audit');
 for(const k of CRED)if(k in input)invalid.push(`credential-key:${k}`);
 if(au.type&&!AUDIT_TYPES.includes(au.type))
  invalid.push(`audit-type-invalid:${au.type}`);
 if(au.type==='by-state'&&!STATES.includes(au.stateFilter))
  invalid.push(`state-filter-invalid:${au.stateFilter}`);
 if(au.type==='by-step'&&!au.stepFilter)
  invalid.push('step-filter-missing');
 const isRegistrar=au.auditor===OPERATOR;
 const isCommander=au.auditor==='commander';
 const isJames=au.auditor==='james';
 if(au.auditor&&!isRegistrar&&!isCommander&&!isJames)
  invalid.push(`auditor-blocked:${au.auditor}`);
 if(isJames&&au.type&&au.type!=='summary')
  invalid.push('james-detail-blocked');
 if((au.auditCount??1)>RATE_CAP)
  invalid.push(`rate-over-cap:${au.auditCount}`);
 if(au.overwrite)invalid.push('audit-overwrites-state');
 if(au.deleteOriginal)invalid.push('audit-deletes-original');
 const events=Array.isArray(au.events)?au.events:[];
 const sig=JSON.stringify([au.auditor,au.type,events.length,
  events.length?events[events.length-1].eventHash||'':'']);
 if(au.auditRef&&seen[au.auditRef]&&seen[au.auditRef]!==sig)
  invalid.push(`audit-ref-reuse:${au.auditRef}`);
 if(au.auditRef&&seen[au.auditRef]===sig)duplicateAudits=1;
 if(input.claim)invalid.push(`claim:${input.claim}`);
 // 当前派生状态:真调上游导出闸全量行+汇总
 const base=exportGate({...input,export:{exporter:OPERATOR,type:'full',
  format:'json',destination:DESTINATION,purpose:'audit-verify',
  exportRef:'SIM-AUDIT-BASE'}});
 const current=new Map(base.rows.map(r=>[r.letterRef,r]));
 const summary=base.summary,counted=base.counted,archived=base.archived;
 const completeOrders=base.completeOrders;
 const covered=new Set();
 if(au.type==='summary'){
  if(events.length)invalid.push('summary-events-present');
  if(!au.summary||typeof au.summary!=='object')
   invalid.push('summary-missing');
  else for(const s of STATES)
   if((au.summary[s]??0)!==(summary[s]??0))
    invalid.push(`summary-mismatch:${s}`);}
 else{
  let prev='GENESIS';
  events.forEach((e,i)=>{
   if(!e||typeof e!=='object'){invalid.push('event-not-object');return;}
   for(const k of Object.keys(e))
    if(!EVENT_FIELDS.includes(k))invalid.push(`event-field-extra:${k}`);
   if(CRED.some(k=>k in e))invalid.push('credential-key:event');
   if(e.seq!==i+1)invalid.push(`seq-gap:${e.seq}/${i+1}`);
   if(e.prevAuditHash!==prev)
    invalid.push(`hash-chain-break:${e.seq}`);
   if(e.eventHash!==eventHashOf(e))
    invalid.push(`event-hash-mismatch:${e.seq}`);
   prev=e.eventHash;
   if(!AUDIT_ACTIONS.includes(e.action))
    invalid.push(`action-invalid:${e.action}`);
   if(!ACTORS.includes(e.actorSeat))
    invalid.push(`actor-blocked:${e.actorSeat}`);
   const cur=current.get(e.letterRef);
   if(!cur){invalid.push(`receipt-unknown:${e.letterRef}`);return;}
   covered.add(e.letterRef);
   if(isCommander&&cur.ruler!=='commander')
    invalid.push(`event-over-seat:${e.letterRef}`);
   if(au.type==='by-state'&&cur.state!==au.stateFilter)
    invalid.push(`event-state-mismatch:${e.letterRef}`);
   if(au.type==='by-step'&&cur.stepId!==au.stepFilter)
    invalid.push(`event-step-mismatch:${e.letterRef}`);});
  if(au.type==='full'){
   const want=isCommander?37:41;
   if(covered.size!==want)invalid.push(
    `full-coverage-missing:${covered.size}/${want}`);}
  if(events.length>EVENT_CAP)
   invalid.push(`audit-over-cap:${events.length}`);}
 const gates={
  registrarFull:isRegistrar||!invalid.some(x=>x.startsWith('auditor-blocked')),
  commanderOwnDetailOnly:!invalid.some(x=>x.startsWith('event-over-seat')),
  jamesSummaryOnly:!invalid.some(x=>x==='james-detail-blocked'),
  publicBlocked:!invalid.some(x=>x.startsWith('auditor-blocked')),
  eventWhitelistSix:!invalid.some(x=>x.startsWith('event-field-extra')),
  actionWhitelist:!invalid.some(x=>x.startsWith('action-invalid')),
  hashChainPinned:!invalid.some(x=>x.startsWith('hash-chain')
   ||x.startsWith('event-hash')||x.startsWith('seq-gap')),
  purposeRequired:!invalid.some(x=>x==='audit-field-missing'),
  coveragePinned:!invalid.some(x=>x.startsWith('full-coverage')
   ||x.startsWith('summary-mismatch')),
  auditVerifyOnlyNoOverwrite:!invalid.some(x=>x.startsWith('audit-overwrites')
   ||x.startsWith('audit-deletes')),
  auditNotReleasedLitClosed:!input.claim};
 return {gates,summary,
  eventCount:invalid.length?0:events.length,
  coveredReceipts:invalid.length?0:covered.size,
  duplicateAudits,counted,archived,completeOrders,
  released:0,lit:0,nextBatchUnlocked:0,closed:false,deleted:false,
  trueRoadsConnected:0,executable:false,invalid};}
export function scenarios(){
 const ids=orders().map(o=>o.stepId);
 const arr=arrivalSpecs(),ack=ackSpecs(),dlv=deliverySpecs();
 const arc=archiveSpecs();
 const full={dispatched:ids,arrivals:arr,acks:ack,deliveries:dlv,archives:arc};
 const rowsOf=flow=>exportGate({...flow,export:{exporter:OPERATOR,
  type:'full',format:'json',destination:DESTINATION,purpose:'audit',
  exportRef:'SIM-AUDIT-ROWS'}}).rows;
 const mkEvents=(rows,action='archive',actor=OPERATOR)=>{
  let prev='GENESIS';
  return rows.map((r,i)=>{const e={seq:i+1,actorSeat:actor,action,
   letterRef:r.letterRef,prevAuditHash:prev};
   e.eventHash=eventHashOf(e);prev=e.eventHash;return e;});};
 const A=(flow,auditor,type,extra={})=>{
  const rows=rowsOf(flow);
  const own=auditor==='commander'?rows.filter(r=>r.ruler==='commander'):rows;
  const sel=type==='by-state'?own.filter(r=>r.state===extra.stateFilter)
   :type==='by-step'?own.filter(r=>r.stepId===extra.stepFilter):own;
  const summary=type==='summary'?exportGate({...flow,export:{
   exporter:OPERATOR,type:'summary',format:'json',destination:DESTINATION,
   purpose:'audit',exportRef:'SIM-AUDIT-SUM'}}).summary:undefined;
  return {auditor,type,purpose:'audit',
   auditRef:`SIM-A-${auditor}-${type}`,
   events:type==='summary'?[]:mkEvents(sel),summary,...extra};};
 const S=(id,input)=>({id,...auditGate(input)});
 const fullRows=rowsOf(full);
 const fullAudit=A(full,OPERATOR,'full');
 const rechain=evts=>{let prev='GENESIS';return evts.map((e,i)=>{
  const n={...e,seq:i+1,prevAuditHash:prev};n.eventHash=eventHashOf(n);
  prev=n.eventHash;return n;});};
 return [
  S('empty-summary',{audit:A({},OPERATOR,'summary')}),
  S('full-audit',{...full,audit:fullAudit}),
  S('commander-own37',{...full,audit:A(full,'commander','full')}),
  S('commander-summary',{...full,audit:A(full,'commander','summary')}),
  S('james-summary',{...full,audit:A(full,'james','summary')}),
  S('james-detail-blocked',{...full,audit:A(full,'james','full')}),
  S('by-state-archived',{...full,audit:A(full,OPERATOR,'by-state',
   {stateFilter:'archived'})}),
  S('by-step-pilot',{...full,audit:A(full,OPERATOR,'by-step',
   {stepFilter:fullRows[0].stepId})}),
  S('duplicate-audit',{...full,audit:fullAudit,
   seenAudits:{[fullAudit.auditRef]:JSON.stringify([OPERATOR,'full',41,
    fullAudit.events[40].eventHash])}}),
  S('audit-ref-reuse',{...full,audit:fullAudit,
   seenAudits:{[fullAudit.auditRef]:'other'}}),
  S('public-blocked',{...full,audit:A(full,'public','summary')}),
  S('unknown-auditor',{...full,audit:A(full,'liudi-s2','full')}),
  S('over-seat-events',{...full,audit:{...fullAudit,auditor:'commander',
   auditRef:'SIM-A-over-seat'}}),
  S('purpose-missing',{...full,audit:{...fullAudit,purpose:'',
   auditRef:'SIM-A-nopurpose'}}),
  S('seq-gap',{...full,audit:{...fullAudit,auditRef:'SIM-A-seqgap',
   events:fullAudit.events.map((e,i)=>i===2?{...e,seq:9}:e)}}),
  S('hash-chain-break',{...full,audit:{...fullAudit,
   auditRef:'SIM-A-chainbreak',
   events:fullAudit.events.map((e,i)=>i===2
    ?{...e,prevAuditHash:'deadbeefdead'}:e)}}),
  S('event-hash-mismatch',{...full,audit:{...fullAudit,
   auditRef:'SIM-A-badhash',
   events:fullAudit.events.map((e,i)=>i===2
    ?{...e,eventHash:'deadbeefdead'}:e)}}),
  S('unknown-receipt',{...full,audit:{...fullAudit,
   auditRef:'SIM-A-unknown',
   events:rechain(fullAudit.events.map((e,i)=>i===0
    ?{...e,letterRef:'SIM-NOPE'}:e))}}),
  S('action-invalid',{...full,audit:{...fullAudit,
   auditRef:'SIM-A-badaction',
   events:rechain(fullAudit.events.map((e,i)=>i===0
    ?{...e,action:'delete'}:e))}}),
  S('extra-field',{...full,audit:{...fullAudit,auditRef:'SIM-A-extra',
   events:fullAudit.events.map((e,i)=>i===0
    ?{...e,evidenceBody:'x'}:e)}}),
  S('full-missing',{...full,audit:{...fullAudit,auditRef:'SIM-A-missing',
   events:rechain(fullAudit.events.slice(0,40))}}),
  S('state-mismatch',{...full,audit:{...fullAudit,
   auditRef:'SIM-A-statemismatch',type:'by-state',stateFilter:'pending'}}),
  S('summary-mismatch',{...full,audit:(()=>{const au=A(full,'james','summary');
   return {...au,summary:{...au.summary,archived:40},
    auditRef:'SIM-A-summismatch'};})()}),
  S('rate-over',{...full,audit:{...fullAudit,auditCount:11,
   auditRef:'SIM-A-rate'}}),
  S('overwrite-blocked',{...full,audit:{...fullAudit,overwrite:true,
   auditRef:'SIM-A-overwrite'}}),
  S('delete-original-blocked',{...full,audit:{...fullAudit,
   deleteOriginal:true,auditRef:'SIM-A-delete'}}),
  S('field-missing',{...full,audit:{auditor:OPERATOR}}),
  S('credential-key',{...full,audit:{...fullAudit,token:'x',
   auditRef:'SIM-A-cred'}}),
  S('claim-closed',{...full,audit:A(full,OPERATOR,'summary'),
   claim:'closed'}),
  S('claim-api-for-sale',{...full,audit:A(full,OPERATOR,'summary'),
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
  outsideLedgerReceipts:1,auditFields:AUDIT_FIELDS.length,
  eventFields:EVENT_FIELDS.length,actions:AUDIT_ACTIONS.length,
  types:AUDIT_TYPES.length,gates:11,eventCap:EVENT_CAP,rateCap:RATE_CAP,
  specErrors:0,trueDispatched:0,trueAudits:0,trueCounted:0,
  completeOrders:0,releasedRoads:0,releasedWaves:0,litDesks:0,
  nextBatchUnlocked:0,trueRoadsConnected:0,closed:false,deleted:false};
 const fingerprint=sha(JSON.stringify(sp.map(r=>r.fingerprint))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',
  channel:CHANNEL,auditFields:AUDIT_FIELDS,eventFields:EVENT_FIELDS,
  actions:AUDIT_ACTIONS,types:AUDIT_TYPES,states:STATES,
  specs:sp,scenarios:sc,totals,bodyBytes,fingerprint,boundary:BOUNDARY,
  judgement:'receipt-audit-precondition-awaiting-audits',
  note:'审计核验≠已确认≠已计入≠已归档≠已放行≠已点亮≠已关闭;登记席全量/指挥官只审本席37封/James只汇总计数/公开挡,事件白名单6字段不带凭证与证据内容,动作8种白名单,序号连续+哈希链GENESIS串联,全量覆盖41/37封钉版,用途必填,单次328事件限速10提案,审计只核验不改状态不覆盖不删原件;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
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
 if(t.trueAudits!==0||t.trueCounted!==0||t.litDesks!==0
  ||t.deleted!==false)e.push('true-state');
 if(!Array.isArray(p.specs)||p.specs.length!==41
  ||new Set(p.specs.map(r=>r.fingerprint)).size!==41)e.push('specs');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==30)e.push('scenarios');
 else{
  const f=p.scenarios.find(x=>x.id==='full-audit');
  if(!f||f.eventCount!==41||f.coveredReceipts!==41||f.counted!==41
   ||f.completeOrders!==103||f.closed!==false
   ||f.nextBatchUnlocked!==0)e.push('full');
  const c=p.scenarios.find(x=>x.id==='commander-own37');
  if(!c||c.coveredReceipts!==37)e.push('commander-own');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--deliver','--ack',
  '--return','--archive','--query','--export','--import','--audit','--flip',
  '--close','--release','--light','--delete'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读回执审计前置,不审计不导入不导出不查询不归档不回送不投递不确认不登记不派发不放行不点亮不关闭不删除');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-receipt-audit-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-receipt-audit-precondition-page-2026-12-23.md'),
   `# 军师回执审计(一页,未发送)\n\n41封逐封审计规格(指挥官37/James4):登记席liudi-s1全量、指挥官只审本席37封、James只看汇总计数明细挡、公开一律挡;类型full/by-step/by-state/summary,事件白名单6字段(seq/actorSeat/action/letterRef/prevAuditHash/eventHash)不带凭证与证据内容,动作8种白名单(delivery/arrival/ack/return/archive/query/export/import),序号连续+哈希链GENESIS串联,全量覆盖41/37封钉版,用途必填,单次上限328事件、限速10(提案),审计只核验不改状态不覆盖不删原件,重复审计幂等。真审计0、计入0、放行路0/5、点亮0/31、真路0、未关闭。审计≠已关闭。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  fingerprint:p.fingerprint,bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
