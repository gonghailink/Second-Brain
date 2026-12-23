// 军师回执导出前置包（S1真功能续，只读本地不放行不接真源不点亮不追加不部署）
// 接口卡五栏：
// 输入：41封流转集+导出export{exporter,type,format,destination,purpose,exportRef}
// 输出：逐封导出规格41封+导出闸11闸+行(白名单6字段)清单校验和+情景+真状态
// 字段：specs[] exportFields[] rowFields[] types[] formats[] gates scenarios[] totals
// 错误态：公开/未知席/James导明细/越席/外部目的地/格式非法/用途缺/未知状态单/
//       清单校验和不符/限速/改状态/删原件/exportRef异导复用/凭证键/宣称逐名挡
// 验收数：verify-junshi-receipt-export-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：投递/到场/确认/回送/归档/查询只判流转、留存与逐查——导出面无实算：
// 谁能整批导出(登记席全量/指挥官本席明细+汇总/James只汇总/公开挡)、类型格式
// 白名单、行字段白名单防凭证与证据内容外泄、目的地外发怎样挡、清单校验和钉版、
// 重复幂等、限额、导出改不改状态删不删原件；同名件施工前文件0、开关账
// 「军师回执导出」命中0。本包真调用上游queryGate分页取行与汇总，不改上游本体。
// executable恒false。诚实单列：82单零预期靠回读判据；首单裁定回执台账外1封
// 计法待指挥官裁，未并入41，导出规格亦不含该封。单次41/限速10为提案。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {specs as querySpecs,queryGate,RESULT_FIELDS,STATES,
 BOUNDARY,OPERATOR,CHANNEL}
 from './junshi-receipt-query-precondition-core.mjs';
import {specs as arrivalSpecs}
 from './junshi-receipt-arrival-precondition-core.mjs';
import {specs as ackSpecs}
 from './junshi-receipt-confirmation-precondition-core.mjs';
import {specs as deliverySpecs}
 from './junshi-receipt-delivery-precondition-core.mjs';
import {specs as returnSpecs}
 from './junshi-receipt-return-precondition-core.mjs';
import {specs as archiveSpecs}
 from './junshi-receipt-archive-precondition-core.mjs';
import {orders} from './junshi-dispatch-receipt-full-chain-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export {BOUNDARY,OPERATOR,CHANNEL,STATES};
export const EXPORT_CAP=41; // 提案:单次上限41封
export const RATE_CAP=10; // 提案:同席限速10次
export const DESTINATION='local-evidence'; // 提案:只落本地证据面
export const EXPORT_FIELDS=['exporter','type','format','destination',
 'purpose','exportRef','state','stepId','exportCount'];
export const ROW_FIELDS=RESULT_FIELDS;
export const EXPORT_TYPES=['full','by-step','by-state','summary'];
export const FORMATS=['json','csv','md'];
const CRED=['token','secret','password','apiKey','credential'];
export function specs(){
 return querySpecs().map(r=>({...r,
  fingerprint:sha(JSON.stringify([r.stepId,r.kind,r.letterRef,
   r.fingerprint,OPERATOR,'export'])).slice(0,12)}));}
function allRows(input,querier){
 const rows=[];let summary=null,counted=0,archived=0,completeOrders=0;
 for(let page=1;page<=6;page++){
  const g=queryGate({...input,query:{querier,type:'detail',page,
   queryRef:`EXP-PAGE-${querier}-${page}`}});
  summary=g.summary;counted=g.counted;archived=g.archived;
  completeOrders=g.completeOrders;
  rows.push(...g.result);
  if(rows.length>=g.total||g.result.length===0)break;}
 return {rows,summary,counted,archived,completeOrders};}
function render(rows,format,summary){
 if(format==='csv')return [ROW_FIELDS.join(','),
  ...rows.map(r=>ROW_FIELDS.map(f=>r[f]).join(','))].join('\n');
 if(format==='md')return [`|${ROW_FIELDS.join('|')}|`,
  ...rows.map(r=>`|${ROW_FIELDS.map(f=>r[f]).join('|')}|`)].join('\n');
 return JSON.stringify(rows.length?rows:summary);}
export function exportGate(input={}){
 const e=(input.export&&typeof input.export==='object')?input.export:{};
 const invalid=[];
 let rows=[],summary=null,counted=0,archived=0,completeOrders=0;
 let duplicateExports=0;
 const seen=input.seenExports||{};
 if(!e.exporter||!e.type||!e.format||!e.destination||!e.purpose||!e.exportRef)
  invalid.push('export-field-missing');
 if(CRED.some(k=>k in e))invalid.push('credential-key:export');
 for(const k of CRED)if(k in input)invalid.push(`credential-key:${k}`);
 if(e.type&&!EXPORT_TYPES.includes(e.type))invalid.push(`export-type-invalid:${e.type}`);
 if(e.format&&!FORMATS.includes(e.format))invalid.push(`format-invalid:${e.format}`);
 if(e.destination&&e.destination!==DESTINATION)
  invalid.push(`destination-blocked:${e.destination}`);
 const isRegistrar=e.exporter===OPERATOR;
 const isCommander=e.exporter==='commander';
 const isJames=e.exporter==='james';
 if(e.exporter&&!isRegistrar&&!isCommander&&!isJames)
  invalid.push(`exporter-blocked:${e.exporter}`);
 if(isJames&&e.type&&e.type!=='summary')invalid.push('james-detail-blocked');
 if(e.type==='by-state'){
  if(!e.state)invalid.push('state-filter-missing');
  else if(!STATES.includes(e.state))invalid.push(`state-unknown:${e.state}`);}
 if(e.type==='by-step'){
  if(!e.stepId)invalid.push('step-filter-missing');
  else if(!orders().some(o=>o.stepId===e.stepId))
   invalid.push(`step-unknown:${e.stepId}`);}
 if((e.exportCount??1)>RATE_CAP)invalid.push(`rate-over-cap:${e.exportCount}`);
 if(e.mutate)invalid.push('export-mutates-state');
 if(e.deleteOriginal)invalid.push('export-deletes-original');
 const sig=JSON.stringify([e.exporter,e.type,e.format,e.state||'',e.stepId||'']);
 if(e.exportRef&&seen[e.exportRef]&&seen[e.exportRef]!==sig)
  invalid.push(`export-ref-reuse:${e.exportRef}`);
 if(e.exportRef&&seen[e.exportRef]===sig)duplicateExports=1;
 if(input.claim)invalid.push(`claim:${input.claim}`);
 const base=allRows(input,isCommander?'commander':OPERATOR);
 summary=base.summary;counted=base.counted;archived=base.archived;
 completeOrders=base.completeOrders;
 if(!invalid.length){
  if(e.type==='summary')rows=[];
  else if(e.type==='by-state')rows=base.rows.filter(r=>r.state===e.state);
  else if(e.type==='by-step')rows=base.rows.filter(r=>r.stepId===e.stepId);
  else rows=base.rows;
  if(rows.length>EXPORT_CAP)invalid.push(`export-over-cap:${rows.length}`);}
 const rendered=invalid.length?'':render(rows,e.format,summary);
 const checksum=invalid.length?null:sha(rendered).slice(0,16);
 if(e.manifestChecksum&&checksum&&e.manifestChecksum!==checksum)
  invalid.push('manifest-checksum-mismatch');
 if(e.manifestRows!==undefined&&!invalid.length
  &&e.manifestRows!==rows.length)invalid.push('manifest-rows-mismatch');
 const gates={
  registrarFull:isRegistrar||!invalid.some(x=>x.startsWith('exporter-blocked')),
  commanderOwnDetailOnly:true,
  jamesSummaryOnly:!invalid.some(x=>x==='james-detail-blocked'),
  publicBlocked:!invalid.some(x=>x.startsWith('exporter-blocked')),
  rowWhitelistSix:rows.every(r=>Object.keys(r).every(k=>ROW_FIELDS.includes(k))),
  destinationLocalOnly:!invalid.some(x=>x.startsWith('destination')),
  formatWhitelist:!invalid.some(x=>x.startsWith('format')),
  purposeRequired:!invalid.some(x=>x==='export-field-missing'),
  manifestChecksumPinned:!invalid.some(x=>x.startsWith('manifest')),
  exportReadOnlyNoDelete:!invalid.some(x=>x.startsWith('export-mutates')
   ||x.startsWith('export-deletes')),
  exportNotReleasedLitClosed:!input.claim};
 return {gates,summary,rows:invalid.length?[]:rows,
  rowCount:invalid.length?0:rows.length,checksum:invalid.length?null:checksum,
  renderedBytes:invalid.length?0:Buffer.byteLength(rendered),
  duplicateExports,counted,archived,completeOrders,
  released:0,lit:0,nextBatchUnlocked:0,closed:false,deleted:false,
  trueRoadsConnected:0,executable:false,invalid};}
export function scenarios(){
 const ids=orders().map(o=>o.stepId);
 const arr=arrivalSpecs(),ack=ackSpecs(),dlv=deliverySpecs();
 const arc=archiveSpecs(),rtn=returnSpecs();
 const pilot='card-reg-panel-w1-append';
 const full={dispatched:ids,arrivals:arr,acks:ack,deliveries:dlv,archives:arc};
 const E=(exporter,type,extra={})=>({exporter,type,format:'json',
  destination:DESTINATION,purpose:'audit',exportRef:`SIM-E-${exporter}-${type}-${extra.state||extra.stepId||extra.format||''}`,...extra});
 const S=(id,input)=>({id,...exportGate(input)});
 const pend={dispatched:['skeleton-ruling',pilot],
  arrivals:arr.filter(r=>r.stepId===pilot)
   .map(r=>({...r,decision:'conditional',conditional:true})),
  acks:ack.filter(r=>r.stepId===pilot),
  deliveries:dlv.filter(r=>r.stepId===pilot)};
 const fullJson=exportGate({...full,export:E(OPERATOR,'full')});
 return [
  S('empty-summary',{export:E(OPERATOR,'summary')}),
  S('full-json',{...full,export:E(OPERATOR,'full')}),
  S('full-csv',{...full,export:E(OPERATOR,'full',{format:'csv'})}),
  S('full-md',{...full,export:E(OPERATOR,'full',{format:'md'})}),
  S('commander-full-own',{...full,export:E('commander','full')}),
  S('commander-summary',{...full,export:E('commander','summary')}),
  S('james-summary',{...full,export:E('james','summary')}),
  S('james-detail-blocked',{...full,export:E('james','full')}),
  S('by-state-archived',{...full,export:E(OPERATOR,'by-state',{state:'archived'})}),
  S('by-state-returned',{...pend,returns:rtn.filter(r=>r.stepId===pilot),
   export:E(OPERATOR,'by-state',{state:'returned'})}),
  S('by-step-pilot',{...full,export:E(OPERATOR,'by-step',{stepId:pilot})}),
  S('manifest-ok',{...full,export:E(OPERATOR,'full',
   {manifestChecksum:fullJson.checksum,manifestRows:41})}),
  S('manifest-checksum-mismatch',{...full,export:E(OPERATOR,'full',
   {manifestChecksum:'deadbeefdeadbeef'})}),
  S('manifest-rows-mismatch',{...full,export:E(OPERATOR,'full',{manifestRows:40})}),
  S('duplicate-export',{...full,export:E(OPERATOR,'full'),
   seenExports:{[E(OPERATOR,'full').exportRef]:
    JSON.stringify([OPERATOR,'full','json','',''])}}),
  S('public-blocked',{...full,export:E('public','summary')}),
  S('unknown-exporter',{...full,export:E('liudi-s2','full')}),
  S('external-destination',{...full,export:E(OPERATOR,'full',{destination:'external'})}),
  S('format-zip',{...full,export:E(OPERATOR,'full',{format:'zip'})}),
  S('purpose-missing',{...full,export:{...E(OPERATOR,'full'),purpose:''}}),
  S('unknown-state',{...full,export:E(OPERATOR,'by-state',{state:'whatever'})}),
  S('unknown-step',{...full,export:E(OPERATOR,'by-step',{stepId:'nope'})}),
  S('rate-over',{...full,export:E(OPERATOR,'full',{exportCount:11})}),
  S('mutate-blocked',{...full,export:E(OPERATOR,'full',{mutate:true})}),
  S('delete-original-blocked',{...full,export:E(OPERATOR,'full',{deleteOriginal:true})}),
  S('export-ref-reuse',{...full,export:E(OPERATOR,'full'),
   seenExports:{[E(OPERATOR,'full').exportRef]:'other'}}),
  S('field-missing',{...full,export:{exporter:OPERATOR}}),
  S('credential-key',{...full,export:E(OPERATOR,'full',{token:'x'})}),
  S('claim-closed',{...full,export:E(OPERATOR,'summary'),claim:'closed'}),
  S('claim-api-for-sale',{...full,export:E(OPERATOR,'summary'),claim:'apiForSale'})];}
export function build(){
 const all=orders();const sp=specs();const sc=scenarios();
 let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={orders:all.length,expectedReceipts:sp.length,
  commanderReceipts:sp.filter(r=>r.ruler==='commander').length,
  jamesReceipts:sp.filter(r=>r.ruler==='james').length,
  receiptOrders:all.filter(o=>o.expectedReceipts>0).length,
  zeroExpectedOrders:all.filter(o=>o.expectedReceipts===0).length,
  outsideLedgerReceipts:1,exportFields:EXPORT_FIELDS.length,
  rowFields:ROW_FIELDS.length,types:EXPORT_TYPES.length,
  formats:FORMATS.length,gates:11,exportCap:EXPORT_CAP,rateCap:RATE_CAP,
  specErrors:0,trueDispatched:0,trueExports:0,trueCounted:0,
  completeOrders:0,releasedRoads:0,releasedWaves:0,litDesks:0,
  nextBatchUnlocked:0,trueRoadsConnected:0,closed:false,deleted:false};
 const fingerprint=sha(JSON.stringify(sp.map(r=>r.fingerprint))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',
  channel:CHANNEL,destination:DESTINATION,exportFields:EXPORT_FIELDS,
  rowFields:ROW_FIELDS,types:EXPORT_TYPES,formats:FORMATS,states:STATES,
  specs:sp,scenarios:sc,totals,bodyBytes,fingerprint,boundary:BOUNDARY,
  judgement:'receipt-export-precondition-awaiting-exports',
  note:'导出≠已确认≠已计入≠已归档≠已放行≠已点亮≠已关闭;登记席全量/指挥官本席37封明细+汇总/James只汇总计数/公开挡,行白名单6字段不带凭证与证据内容,目的地只落local-evidence外部挡,用途必填清单校验和钉版,单次41限速10提案,导出只读不改状态不删原件;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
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
 if(t.trueExports!==0||t.trueCounted!==0||t.litDesks!==0
  ||t.deleted!==false)e.push('true-state');
 if(!Array.isArray(p.specs)||p.specs.length!==41
  ||new Set(p.specs.map(r=>r.fingerprint)).size!==41)e.push('specs');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==30)e.push('scenarios');
 else{
  const f=p.scenarios.find(x=>x.id==='full-json');
  if(!f||f.rowCount!==41||f.counted!==41||f.completeOrders!==103
   ||f.closed!==false||f.nextBatchUnlocked!==0)e.push('full');
  const c=p.scenarios.find(x=>x.id==='commander-full-own');
  if(!c||c.rowCount!==37)e.push('commander-own');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--deliver','--ack',
  '--return','--archive','--query','--export','--flip','--close',
  '--release','--light','--delete'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读回执导出前置,不导出不查询不归档不回送不投递不确认不登记不派发不放行不点亮不关闭不删除');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-receipt-export-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-receipt-export-precondition-page-2026-12-23.md'),
   `# 军师回执导出(一页,未发送)\n\n41封逐封导出规格(指挥官37/James4):登记席liudi-s1全量、指挥官只导本席37封明细+全汇总、James只看汇总计数明细挡、公开一律挡;类型full/by-step/by-state/summary,格式json/csv/md,行白名单6字段(stepId/kind/letterRef/ruler/category/state)不带凭证与证据内容,目的地只落local-evidence外部挡,用途必填,清单行数+校验和钉版,单次上限41、限速10(提案),导出只读不改状态不删原件,重复导出幂等。真导出0、计入0、放行路0/5、点亮0/31、真路0、未关闭。导出≠已关闭。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  fingerprint:p.fingerprint,bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
