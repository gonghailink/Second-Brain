// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执链13单派单登记查询(registrationQueryGate真调用取行/汇总,状态派生不复制)+导出请求 ③输出 13单登记导出规格(11字段)+导出闸判定(席分级/类型/格式/行白名单/目的地/清单校验和/限额限速) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不登记不接真账不追加不点亮不删除不外发,导出齐≠已登记≠已派发≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:派单登记只判13单规格ready1、总序只判登记先后、审计只判13事件覆盖、留存只判保留时钟、查询只判逐查返回——13单登记导出面无一处实算:谁能整批导出vs只汇总、类型full/by-step/by-state/summary与格式json/csv/md白名单、行字段白名单防防重码与letterRef与证据外泄、目的地外发怎样挡、清单行数+校验和钉版防篡改、单次上限与限速、重复幂等ref异参复用、夜里离线挂队、导出改不改状态删不删原件产生不产生ack。同名件施工前文件0、开关账「ERP回执链派单登记导出」命中0(旧erp-receipt-export是48封回执导出,非13单登记导出,不混)。本包真调用上游registrationQueryGate聚合,不复制查询/登记判定、不改上游本体。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {registrationQueryGate,querySpecs,RESULT_FIELDS,QUERY_STATES} from './erp-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount'];
export {RESULT_FIELDS};
export const EXPORT_TYPES=['full','by-step','by-state','summary'];
export const EXPORT_FORMATS=['json','csv','md'];
export const DESTINATION='local-evidence'; // 提案:只落本地证据,外部目的地全挡
export const ROW_CAP=13,EXPORT_RATE_CAP=10; // 提案:单次上限13单/同席限速10次
export const EXPORT_GATES=['导出席分级:登记席liudi-s4全量/指挥官本席明细+汇总/James只汇总计数明细挡/公开未知挡','类型full/by-step/by-state/summary','格式json/csv/md白名单','用途+exportRef必填','行白名单7字段不带防重码与letterRef与证据内容','目的地只落local-evidence外部挡','清单行数+校验和+内容字节钉版防篡改','单次上限13单提案','限速10次提案','导出只读不改状态不删原件不产生ack','夜里离线挂队不导出明细','重复幂等exportRef异参复用挡'];
export function exportSpecs(){return querySpecs().map(s=>({step:s.step,slipNo:s.slipNo,layer:s.layer,seq:s.seq,deps:s.deps,
 expectedReceipts:s.expectedReceipts,ruler:s.ruler,exporter:'liudi-s4',queryFingerprint:s.fingerprint,
 exportableStates:[...QUERY_STATES],
 fingerprint:sha('reg-export:'+s.step+':'+s.fingerprint)}));}
function render(format,rows,summary){
 if(format==='json')return JSON.stringify({rows,summary},null,2);
 const head=RESULT_FIELDS.join(format==='csv'?',':' | ');
 const lines=rows.map(r=>RESULT_FIELDS.map(f=>r[f]??'').join(format==='csv'?',':' | '));
 if(format==='md')return [head,RESULT_FIELDS.map(()=>'---').join(' | '),...lines].join('\n');
 return [head,...lines].join('\n');}
export function registrationExportGate(input={}){
 const invalid=[];const specs=exportSpecs();const byStep=Object.fromEntries(specs.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const x=input.export||{};
 if(!x.exporter||!x.purpose||!x.exportRef||!x.type||!x.format||!x.destination)invalid.push('export-field-missing');
 for(const k of CRED)if(k in x)invalid.push('credential-key:'+k);
 const isReg=x.exporter==='liudi-s4',isCmd=x.exporter==='commander',isJames=x.exporter==='james';
 if(x.exporter&&!isReg&&!isCmd&&!isJames)invalid.push('seat-blocked:'+x.exporter);
 if(x.type&&!EXPORT_TYPES.includes(x.type))invalid.push('type-invalid:'+x.type);
 if(x.format&&!EXPORT_FORMATS.includes(x.format))invalid.push('format-invalid:'+x.format);
 if(isJames&&x.type&&x.type!=='summary')invalid.push('james-detail-blocked');
 if(x.destination&&x.destination!==DESTINATION)invalid.push('destination-blocked:'+x.destination);
 if(x.step&&!byStep[x.step])invalid.push('step-unknown:'+x.step);
 if(x.state&&!QUERY_STATES.includes(x.state))invalid.push('state-invalid:'+x.state);
 if(x.type==='by-step'&&!x.step)invalid.push('step-required');
 if(x.type==='by-state'&&!x.state)invalid.push('state-required');
 if((x.exportCount??1)>EXPORT_RATE_CAP)invalid.push('rate-over-cap:'+x.exportCount);
 if(x.fields){for(const f of x.fields)if(!RESULT_FIELDS.includes(f))invalid.push('field-not-whitelisted:'+f);
  if(!x.fields.length)invalid.push('fields-empty');}
 if(x.overwrite)invalid.push('overwrite-original');
 if(x.deleteOriginal)invalid.push('delete-original');
 if(x.ack)invalid.push('export-produces-ack');
 // 取行真调用上游查询闸(分页拼全量),状态/ready以查询闸派生为准,不复制判定
 const qbase={seat:x.exporter,purpose:x.purpose||'registration-export',queryRef:'exp-'+(x.exportRef||'x')};
 const qin=t=>({purpose:input.purpose||'registration-export',registrations:input.registrations||[],completed:input.completed||[],
  query:{...qbase,...t}});
 let rows=[],summary=null;
 if(isReg||isCmd||isJames){
  const sum=registrationQueryGate(qin({type:'summary'}));
  if(!sum.valid)for(const e of sum.invalid)invalid.push('upstream:'+e);else summary=sum.summary;
  if(x.type==='full'){for(const page of [1,2]){const r=registrationQueryGate(qin({type:'detail',page,pageSize:10}));
    if(!r.valid)for(const e of r.invalid)invalid.push('upstream:'+e);else rows.push(...r.rows);}}
  else if(x.type==='by-step'||x.type==='by-state'){
   const r=registrationQueryGate(qin({type:x.type,step:x.step,state:x.state,page:1,pageSize:10}));
   if(!r.valid)for(const e of r.invalid)invalid.push('upstream:'+e);else rows=r.rows;
   if(rows.length===10){const r2=registrationQueryGate(qin({type:x.type,step:x.step,state:x.state,page:2,pageSize:10}));
    if(r2.valid)rows.push(...r2.rows);}}}
 if(rows.length>ROW_CAP)invalid.push('row-over-cap:'+rows.length);
 if(x.fields&&rows.length)rows=rows.map(r=>Object.fromEntries(x.fields.map(f=>[f,r[f]])));
 let duplicateExports=0;const seen=input.seenExports||{};
 const sig=JSON.stringify([x.exporter,x.type,x.format,x.step||'',x.state||'',x.destination,(x.fields||[]).join(',')]);
 if(x.exportRef&&seen[x.exportRef]){if(seen[x.exportRef]===sig)duplicateExports=1;else invalid.push('export-ref-reuse:'+x.exportRef);}
 const queued=!!(x.night||x.offline);
 const valid=invalid.length===0;
 const outRows=valid&&!queued?rows:[];
 const content=valid&&!queued?render(x.format,outRows,summary):'';
 return {valid,invalid:[...new Set(invalid)],type:x.type||null,format:x.format||null,
  destination:valid?DESTINATION:null,summary:valid?summary:null,
  rows:outRows,rowCount:outRows.length,totalSlips:13,expectedReceipts:483,
  manifest:valid&&!queued?{rowCount:outRows.length,
   expectedReceipts:outRows.reduce((a,r)=>a+(r.expectedReceipts||0),0),
   checksum:sha(JSON.stringify(outRows)),contentBytes:Buffer.byteLength(content),
   contentChecksum:sha(content)}:null,
  queued:valid&&queued?1:0,duplicateExports,ackProduced:false,stateMutated:false,originalDeleted:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,
  trueLedgerConnected:false,deleted:false,executable:false};}
const ALL=exportSpecs().map(s=>s.step);
const regs=ids=>ids.map(id=>({step:id,letterRef:'L-'+id}));
const X=(extra={})=>({export:{exporter:'liudi-s4',purpose:'reg-export',exportRef:'x1',type:'full',format:'json',destination:DESTINATION,...extra}});
export function scenarios(){
 const S=(name,input)=>({name,...registrationExportGate(input)});
 return [S('full-json-empty',X()),
  S('full-json-registered',{...X(),registrations:regs(ALL)}),
  S('full-csv',{...X({format:'csv'}),registrations:regs(ALL)}),
  S('full-md',{...X({format:'md'}),registrations:regs(ALL)}),
  S('summary-james',X({exporter:'james',type:'summary'})),
  S('summary-reg',{...X({type:'summary'}),registrations:regs(ALL)}),
  S('by-step-dispatch',{...X({type:'by-step',step:'dispatch'}),registrations:regs(ALL)}),
  S('by-state-ready',{...X({type:'by-state',state:'ready'}),registrations:regs(ALL)}),
  S('by-state-unregistered',X({type:'by-state',state:'unregistered'})),
  S('commander-full',X({exporter:'commander'})),
  S('fields-subset',X({fields:['slipNo','state']})),
  S('james-detail-blocked',X({exporter:'james'})),
  S('public-blocked',X({exporter:'public'})),
  S('unknown-seat',X({exporter:'mallory'})),
  S('purpose-missing',{export:{exporter:'liudi-s4',exportRef:'x1',type:'full',format:'json',destination:DESTINATION}}),
  S('type-invalid',X({type:'dump'})),
  S('format-invalid',X({format:'xlsx'})),
  S('destination-external',X({destination:'https://example.com/up'})),
  S('destination-missing',{export:{exporter:'liudi-s4',purpose:'p',exportRef:'x1',type:'full',format:'json'}}),
  S('step-unknown',X({type:'by-step',step:'teleport'})),
  S('step-required',X({type:'by-step'})),
  S('state-invalid',X({type:'by-state',state:'done'})),
  S('rate-over',X({exportCount:11})),
  S('rate-boundary',X({exportCount:10})),
  S('field-antidup-blocked',X({fields:['slipNo','antiDupCode']})),
  S('field-evidence-blocked',X({fields:['evidence']})),
  S('duplicate-idempotent',{...X(),seenExports:{x1:JSON.stringify(['liudi-s4','full','json','','',DESTINATION,''])}}),
  S('ref-reuse',{...X({format:'csv'}),seenExports:{x1:'other-sig'}}),
  S('night-queued',X({night:true})),
  S('offline-queued',X({offline:true})),
  S('upstream-invalid',{...X(),registrations:[{step:'dispatch'}]}),
  S('ack-blocked',X({ack:true})),
  S('overwrite-blocked',X({overwrite:true})),
  S('delete-original-blocked',X({deleteOriginal:true})),
  S('credential-key',{...X(),token:'x'}),
  S('claim-closed',{...X(),claim:'closed'})];}
export function buildRegistrationExport(){
 const specs=exportSpecs();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-registration-export-precondition-awaiting-exports',
  exportGates:EXPORT_GATES,exportTypes:EXPORT_TYPES,exportFormats:EXPORT_FORMATS,
  resultFields:RESULT_FIELDS,destination:DESTINATION,specs,
  totals:{slips:specs.length,expectedReceipts:specs.reduce((a,s)=>a+s.expectedReceipts,0),
   specFields:11,resultFields:RESULT_FIELDS.length,exportTypes:EXPORT_TYPES.length,exportFormats:EXPORT_FORMATS.length,
   rowCap:ROW_CAP,rateCap:EXPORT_RATE_CAP,trueRegistered:0,trueExports:0,dispatched:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,trueLedgerConnected:false,deleted:false,ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationExport(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.expectedReceipts!==483||t.specFields!==11||t.resultFields!==7||t.bodyBytes!==7522363)e.push('shape');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(s.exportGates.length!==12||s.destination!==DESTINATION)e.push('gates');
 if(t.trueRegistered!==0||t.trueExports!==0||t.dispatched!==0||t.closed!==0)e.push('true-state');
 if(s.executable!==false||s.deleted!==false||s.trueLedgerConnected!==false||s.ruling!==null)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==36)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-json-registered');
  if(!f.valid||f.rowCount!==13||f.manifest?.rowCount!==13||f.manifest?.expectedReceipts!==483||f.closed!==false||f.nextBatchUnlocked!==0)e.push('full');
  if(g('full-json-empty').summary?.unregistered!==13||g('full-json-empty').rowCount!==13)e.push('empty');
  if(Object.keys(f.rows[0]||{}).length!==7||'antiDupCode' in (f.rows[0]||{}))e.push('whitelist');
  if(g('full-csv').manifest?.contentChecksum===f.manifest?.contentChecksum)e.push('format-checksum');
  if(g('summary-james').valid!==true||g('summary-james').rowCount!==0)e.push('james-summary');
  if(g('by-state-ready').rowCount!==1||g('by-state-unregistered').rowCount!==13)e.push('by-state');
  if(g('by-step-dispatch').rowCount!==1||g('by-step-dispatch').rows[0]?.step!=='dispatch')e.push('by-step');
  if(g('duplicate-idempotent').duplicateExports!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').rowCount!==0||g('night-queued').manifest!==null)e.push('night');
  for(const n of ['james-detail-blocked','public-blocked','unknown-seat','purpose-missing','type-invalid','format-invalid','destination-external','destination-missing','step-unknown','step-required','state-invalid','rate-over','field-antidup-blocked','field-evidence-blocked','ref-reuse','upstream-invalid','ack-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--export','--dispatch','--register','--close','--append','--light','--execute','--connect-ledger','--delete','--upload'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不导出外发不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistrationExport();const errs=validateRegistrationExport(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-registration-export-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-registration-export-precondition-page-2026-12-23.md'),
   `# ERP回执链派单登记导出(一页,未发送)\n\n13单登记导出规格11字段,类型full/by-step/by-state/summary,格式json/csv/md,行白名单7字段不带防重码,目的地只落本地证据外部挡,登记席全量/指挥官本席明细/James只汇总,清单校验和钉版,单次上限13单/限速10,夜里离线挂队,导出不改状态不删原件不产生ack。真登记0、真导出0、追加0/29、点亮1/待29、未接真账、未删除、未关闭。导出齐≠已登记≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
