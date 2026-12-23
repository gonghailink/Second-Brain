// 军师回执导入前置包（S1真功能续，只读本地不放行不接真源不点亮不追加不部署）
// 接口卡五栏：
// 输入：41封流转集+导入import{importer,type,format,source,purpose,importRef,
//       rows,summary,manifestChecksum,manifestRows}
// 输出：逐封导入规格41封+导入闸11闸+核验行数/清单校验和+情景+真状态
// 字段：specs[] importFields[] rowFields[] types[] formats[] gates scenarios[] totals
// 错误态：公开/未知席/James导明细/越席行/外部来源/格式非法/用途缺/过期状态/
//       未知封/多余字段/重复行/全量缺封/清单校验和行数不符/汇总不符/限速/
//       覆盖/删原件/importRef异导复用/凭证键/宣称逐名挡
// 验收数：verify-junshi-receipt-import-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：投递/到场/确认/回送/归档/查询/导出只判流转、留存、逐查与整批导出
// ——导入面(导出清单回程核验)无实算：谁能导入(登记席全量/指挥官只导本席/
// James只汇总/公开挡)、来源白名单(只收本地证据面导出清单vs外部文件)、格式/
// 行字段白名单防凭证与证据内容混入、清单校验和与行数钉版防篡改、行状态与
// 当前派生状态不符(过期清单)怎样挡、未知封/重复行/越席导他人封怎样挡、重复
// 导入幂等、限额、导入改不改状态覆盖删不删原件；同名件施工前文件0、开关账
// 「军师回执导入」命中0。本包真调用上游exportGate生成导出行/汇总/清单校验和
// 与当前派生状态核验，不复制流转判定、不改上游本体。
// executable恒false。诚实单列：82单零预期靠回读判据；首单裁定回执台账外1封
// 计法待指挥官裁，未并入41，导入规格亦不含该封。单次41/限速10为提案。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {specs as exportSpecs,exportGate,ROW_FIELDS,FORMATS,STATES,
 BOUNDARY,OPERATOR,CHANNEL,DESTINATION}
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
export {BOUNDARY,OPERATOR,CHANNEL,STATES,ROW_FIELDS,FORMATS};
export const IMPORT_CAP=41; // 提案:单次上限41封
export const RATE_CAP=10; // 提案:同席限速10次
export const SOURCE=DESTINATION; // 提案:只收本地证据面导出清单
export const IMPORT_FIELDS=['importer','type','format','source',
 'purpose','importRef','rows','summary','manifestChecksum',
 'manifestRows','importCount'];
export const IMPORT_TYPES=['full','partial','summary'];
const CRED=['token','secret','password','apiKey','credential'];
export function specs(){
 return exportSpecs().map(r=>({...r,
  fingerprint:sha(JSON.stringify([r.stepId,r.kind,r.letterRef,
   r.fingerprint,OPERATOR,'import'])).slice(0,12)}));}
function render(rows,format,summary){
 if(format==='csv')return [ROW_FIELDS.join(','),
  ...rows.map(r=>ROW_FIELDS.map(f=>r[f]).join(','))].join('\n');
 if(format==='md')return [`|${ROW_FIELDS.join('|')}|`,
  ...rows.map(r=>`|${ROW_FIELDS.map(f=>r[f]).join('|')}|`)].join('\n');
 return JSON.stringify(rows.length?rows:(summary??null));}
export function importGate(input={}){
 const im=(input.import&&typeof input.import==='object')?input.import:{};
 const invalid=[];
 let duplicateImports=0;
 const seen=input.seenImports||{};
 if(!im.importer||!im.type||!im.format||!im.source||!im.purpose
  ||!im.importRef||!im.manifestChecksum||im.manifestRows===undefined)
  invalid.push('import-field-missing');
 if(CRED.some(k=>k in im))invalid.push('credential-key:import');
 for(const k of CRED)if(k in input)invalid.push(`credential-key:${k}`);
 if(im.type&&!IMPORT_TYPES.includes(im.type))
  invalid.push(`import-type-invalid:${im.type}`);
 if(im.format&&!FORMATS.includes(im.format))
  invalid.push(`format-invalid:${im.format}`);
 if(im.source&&im.source!==SOURCE)
  invalid.push(`source-blocked:${im.source}`);
 const isRegistrar=im.importer===OPERATOR;
 const isCommander=im.importer==='commander';
 const isJames=im.importer==='james';
 if(im.importer&&!isRegistrar&&!isCommander&&!isJames)
  invalid.push(`importer-blocked:${im.importer}`);
 if(isJames&&im.type&&im.type!=='summary')
  invalid.push('james-detail-blocked');
 if((im.importCount??1)>RATE_CAP)
  invalid.push(`rate-over-cap:${im.importCount}`);
 if(im.overwrite)invalid.push('import-overwrites-state');
 if(im.deleteOriginal)invalid.push('import-deletes-original');
 const rows=Array.isArray(im.rows)?im.rows:[];
 const sig=JSON.stringify([im.importer,im.type,im.format,
  im.manifestChecksum||'',im.manifestRows??'']);
 if(im.importRef&&seen[im.importRef]&&seen[im.importRef]!==sig)
  invalid.push(`import-ref-reuse:${im.importRef}`);
 if(im.importRef&&seen[im.importRef]===sig)duplicateImports=1;
 if(input.claim)invalid.push(`claim:${input.claim}`);
 // 当前派生状态:真调上游导出闸全量行+汇总
 const base=exportGate({...input,export:{exporter:OPERATOR,type:'full',
  format:'json',destination:DESTINATION,purpose:'import-verify',
  exportRef:'SIM-IMPORT-BASE'}});
 const current=new Map(base.rows.map(r=>[r.letterRef,r]));
 const summary=base.summary,counted=base.counted,archived=base.archived;
 const completeOrders=base.completeOrders;
 if(im.type==='summary'){
  if(rows.length)invalid.push('summary-rows-present');
  if(!im.summary||typeof im.summary!=='object')
   invalid.push('summary-missing');
  else for(const s of STATES)
   if((im.summary[s]??0)!==(summary[s]??0))
    invalid.push(`summary-mismatch:${s}`);}
 else{
  const seenRef=new Set();
  for(const r of rows){
   if(!r||typeof r!=='object'){invalid.push('row-not-object');continue;}
   for(const k of Object.keys(r))
    if(!ROW_FIELDS.includes(k))invalid.push(`row-field-extra:${k}`);
   if(CRED.some(k=>k in r))invalid.push('credential-key:row');
   const cur=current.get(r.letterRef);
   if(!cur){invalid.push(`receipt-unknown:${r.letterRef}`);continue;}
   if(seenRef.has(r.letterRef))
    invalid.push(`row-duplicate:${r.letterRef}`);
   seenRef.add(r.letterRef);
   for(const f of ROW_FIELDS)
    if(r[f]!==cur[f])invalid.push(
     f==='state'?`row-stale-state:${r.letterRef}`
      :`row-field-mismatch:${r.letterRef}:${f}`);
   if(isCommander&&cur.ruler!=='commander')
    invalid.push(`row-over-seat:${r.letterRef}`);}
  if(im.type==='full'){
   const want=isCommander?37:41;
   if(rows.length!==want)invalid.push(
    `full-rows-missing:${rows.length}/${want}`);}
  if(rows.length>IMPORT_CAP)invalid.push(`import-over-cap:${rows.length}`);}
 const rendered=render(rows,im.format,im.summary);
 const checksum=sha(rendered).slice(0,16);
 if(im.manifestChecksum&&im.manifestChecksum!==checksum)
  invalid.push('manifest-checksum-mismatch');
 if(im.manifestRows!==undefined&&im.manifestRows!==rows.length)
  invalid.push('manifest-rows-mismatch');
 const gates={
  registrarFull:isRegistrar||!invalid.some(x=>x.startsWith('importer-blocked')),
  commanderOwnDetailOnly:!invalid.some(x=>x.startsWith('row-over-seat')),
  jamesSummaryOnly:!invalid.some(x=>x==='james-detail-blocked'),
  publicBlocked:!invalid.some(x=>x.startsWith('importer-blocked')),
  rowWhitelistSix:!invalid.some(x=>x.startsWith('row-field-extra')),
  sourceLocalOnly:!invalid.some(x=>x.startsWith('source')),
  formatWhitelist:!invalid.some(x=>x.startsWith('format')),
  purposeRequired:!invalid.some(x=>x==='import-field-missing'),
  manifestChecksumPinned:!invalid.some(x=>x.startsWith('manifest')),
  importVerifyOnlyNoOverwrite:!invalid.some(x=>x.startsWith('import-overwrites')
   ||x.startsWith('import-deletes')),
  importNotReleasedLitClosed:!input.claim};
 const okRows=invalid.length?[]:rows;
 return {gates,summary,rows:okRows,
  rowCount:invalid.length?0:rows.length,
  checksum:invalid.length?null:checksum,
  duplicateImports,counted,archived,completeOrders,
  released:0,lit:0,nextBatchUnlocked:0,closed:false,deleted:false,
  trueRoadsConnected:0,executable:false,invalid};}
export function scenarios(){
 const ids=orders().map(o=>o.stepId);
 const arr=arrivalSpecs(),ack=ackSpecs(),dlv=deliverySpecs();
 const arc=archiveSpecs();
 const full={dispatched:ids,arrivals:arr,acks:ack,deliveries:dlv,archives:arc};
 const exp=(flow,exporter,type,format='json')=>exportGate({...flow,
  export:{exporter,type,format,destination:DESTINATION,purpose:'audit',
   exportRef:`SIM-EXP-${exporter}-${type}-${format}`}});
 const I=(flow,importer,type,format='json',extra={})=>{
  const e=exp(flow,['commander',OPERATOR].includes(importer)?importer:OPERATOR,
   type==='partial'?'full':type,format);
  const rows=type==='partial'?e.rows.slice(0,3):e.rows;
  const summary=type==='summary'?e.summary:undefined;
  const rendered=render(rows,format,summary);
  return {importer,type,format,source:SOURCE,purpose:'audit',
   importRef:`SIM-I-${importer}-${type}-${format}`,rows,summary,
   manifestChecksum:sha(rendered).slice(0,16),
   manifestRows:rows.length,...extra};};
 const S=(id,input)=>({id,...importGate(input)});
 const fullImp=I(full,OPERATOR,'full');
 return [
  S('empty-summary',{import:I({},OPERATOR,'summary')}),
  S('full-json',{...full,import:fullImp}),
  S('full-csv',{...full,import:I(full,OPERATOR,'full','csv')}),
  S('full-md',{...full,import:I(full,OPERATOR,'full','md')}),
  S('partial-3',{...full,import:I(full,OPERATOR,'partial')}),
  S('commander-own37',{...full,import:I(full,'commander','full')}),
  S('commander-summary',{...full,import:I(full,'commander','summary')}),
  S('james-summary',{...full,import:I(full,'james','summary')}),
  S('james-detail-blocked',{...full,import:I(full,'james','full')}),
  S('over-seat-rows',{...full,import:{...fullImp,importer:'commander',
   importRef:'SIM-I-over-seat'}}),
  S('duplicate-import',{...full,import:fullImp,
   seenImports:{[fullImp.importRef]:JSON.stringify(
    [OPERATOR,'full','json',fullImp.manifestChecksum,41])}}),
  S('import-ref-reuse',{...full,import:fullImp,
   seenImports:{[fullImp.importRef]:'other'}}),
  S('public-blocked',{...full,import:I(full,'public','summary')}),
  S('unknown-importer',{...full,import:I(full,'liudi-s2','full')}),
  S('external-source',{...full,import:{...fullImp,source:'external',
   importRef:'SIM-I-ext'}}),
  S('format-zip',{...full,import:{...fullImp,format:'zip',
   importRef:'SIM-I-zip'}}),
  S('purpose-missing',{...full,import:{...fullImp,purpose:'',
   importRef:'SIM-I-nopurpose'}}),
  S('stale-state',{...full,import:(()=>{const rows=fullImp.rows.map(
    (r,i)=>i===0?{...r,state:'not-arrived'}:r);
   return {...fullImp,rows,importRef:'SIM-I-stale',
    manifestChecksum:sha(render(rows,'json')).slice(0,16)};})()}),
  S('unknown-receipt',{...full,import:(()=>{const rows=fullImp.rows.map(
    (r,i)=>i===0?{...r,letterRef:'SIM-NOPE'}:r);
   return {...fullImp,rows,importRef:'SIM-I-unknown',
    manifestChecksum:sha(render(rows,'json')).slice(0,16)};})()}),
  S('extra-field',{...full,import:(()=>{const rows=fullImp.rows.map(
    (r,i)=>i===0?{...r,evidenceBody:'x'}:r);
   return {...fullImp,rows,importRef:'SIM-I-extra',
    manifestChecksum:sha(render(rows,'json')).slice(0,16)};})()}),
  S('duplicate-row',{...full,import:(()=>{const rows=
    [...fullImp.rows.slice(0,40),fullImp.rows[0]];
   return {...fullImp,rows,importRef:'SIM-I-duprow',
    manifestChecksum:sha(render(rows,'json')).slice(0,16)};})()}),
  S('full-missing',{...full,import:(()=>{const rows=fullImp.rows.slice(0,40);
   return {...fullImp,rows,manifestRows:40,importRef:'SIM-I-missing',
    manifestChecksum:sha(render(rows,'json')).slice(0,16)};})()}),
  S('summary-mismatch',{...full,import:(()=>{const im=I(full,'james','summary');
   const summary={...im.summary,archived:40};
   return {...im,summary,importRef:'SIM-I-summismatch',
    manifestChecksum:sha(render([],'json',summary)).slice(0,16)};})()}),
  S('manifest-checksum-mismatch',{...full,import:{...fullImp,
   manifestChecksum:'deadbeefdeadbeef',importRef:'SIM-I-badsum'}}),
  S('manifest-rows-mismatch',{...full,import:{...fullImp,manifestRows:40,
   importRef:'SIM-I-badrows'}}),
  S('rate-over',{...full,import:{...fullImp,importCount:11,
   importRef:'SIM-I-rate'}}),
  S('overwrite-blocked',{...full,import:{...fullImp,overwrite:true,
   importRef:'SIM-I-overwrite'}}),
  S('delete-original-blocked',{...full,import:{...fullImp,
   deleteOriginal:true,importRef:'SIM-I-delete'}}),
  S('field-missing',{...full,import:{importer:OPERATOR}}),
  S('credential-key',{...full,import:{...fullImp,token:'x',
   importRef:'SIM-I-cred'}}),
  S('claim-closed',{...full,import:I(full,OPERATOR,'summary'),
   claim:'closed'}),
  S('claim-api-for-sale',{...full,import:I(full,OPERATOR,'summary'),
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
  outsideLedgerReceipts:1,importFields:IMPORT_FIELDS.length,
  rowFields:ROW_FIELDS.length,types:IMPORT_TYPES.length,
  formats:FORMATS.length,gates:11,importCap:IMPORT_CAP,rateCap:RATE_CAP,
  specErrors:0,trueDispatched:0,trueImports:0,trueCounted:0,
  completeOrders:0,releasedRoads:0,releasedWaves:0,litDesks:0,
  nextBatchUnlocked:0,trueRoadsConnected:0,closed:false,deleted:false};
 const fingerprint=sha(JSON.stringify(sp.map(r=>r.fingerprint))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',
  channel:CHANNEL,source:SOURCE,importFields:IMPORT_FIELDS,
  rowFields:ROW_FIELDS,types:IMPORT_TYPES,formats:FORMATS,states:STATES,
  specs:sp,scenarios:sc,totals,bodyBytes,fingerprint,boundary:BOUNDARY,
  judgement:'receipt-import-precondition-awaiting-imports',
  note:'导入核验≠已确认≠已计入≠已归档≠已放行≠已点亮≠已关闭;登记席全量/指挥官只导本席37封/James只汇总计数/公开挡,来源只收local-evidence外部挡,行白名单6字段不带凭证与证据内容,行状态须与当前派生状态对版过期清单挡,用途必填清单校验和行数钉版,单次41限速10提案,导入只核验不改状态不覆盖不删原件;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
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
 if(t.trueImports!==0||t.trueCounted!==0||t.litDesks!==0
  ||t.deleted!==false)e.push('true-state');
 if(!Array.isArray(p.specs)||p.specs.length!==41
  ||new Set(p.specs.map(r=>r.fingerprint)).size!==41)e.push('specs');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==32)e.push('scenarios');
 else{
  const f=p.scenarios.find(x=>x.id==='full-json');
  if(!f||f.rowCount!==41||f.counted!==41||f.completeOrders!==103
   ||f.closed!==false||f.nextBatchUnlocked!==0)e.push('full');
  const c=p.scenarios.find(x=>x.id==='commander-own37');
  if(!c||c.rowCount!==37)e.push('commander-own');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--deliver','--ack',
  '--return','--archive','--query','--export','--import','--flip','--close',
  '--release','--light','--delete'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读回执导入前置,不导入不导出不查询不归档不回送不投递不确认不登记不派发不放行不点亮不关闭不删除');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-receipt-import-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-receipt-import-precondition-page-2026-12-23.md'),
   `# 军师回执导入(一页,未发送)\n\n41封逐封导入规格(指挥官37/James4):登记席liudi-s1全量、指挥官只导本席37封、James只看汇总计数明细挡、公开一律挡;类型full/partial/summary,格式json/csv/md,来源只收local-evidence外部挡,行白名单6字段(stepId/kind/letterRef/ruler/category/state)不带凭证与证据内容,行状态须与当前派生状态对版、过期清单挡,用途必填,清单行数+校验和钉版,单次上限41、限速10(提案),导入只核验不改状态不覆盖不删原件,重复导入幂等。真导入0、计入0、放行路0/5、点亮0/31、真路0、未关闭。导入≠已关闭。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  fingerprint:p.fingerprint,bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
