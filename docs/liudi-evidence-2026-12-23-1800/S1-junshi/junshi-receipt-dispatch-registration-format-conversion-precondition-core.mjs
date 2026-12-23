// 接口卡五栏:①归件器官 军师+面板 ②输入 回执链13单登记解压规格(decompressionSpecs真导入)+登记水印闸(registrationWatermarkGate真调用取视图行)+格式转换请求(转换席/批准席/受众/级别/用途/saltRef名/k/单集/formatConversionRef/mode/sourceFormat/targetFormat/schemaDeclared/encoding/bom/lineEnding/dropColumns/presentedColumns/presentedSchema/presentedTextVariant/outputFields/presentedManifest)+内存序列化-解析-转换-再解析往返 ③输出 13单登记格式转换规格(12字段)+格式转换闸判定(源目标格式白名单json/jsonl/csv/tsv同格式空转整拒/csv-tsv须声明列类型模式防类型丢失/列序钉版多余列整拒重复列名整拒/csv引号转义tsv不可表示整拒/编码utf-8无BOM行尾LF钉版/数字布尔null空字符串类型往返保真同列异构整拒/清单行数大小校验和绑定呈递篡改逐名挡/输出白名单7字段不带行内容防重码letterRef证据/缺单partialFormatConversion/限速幂等夜里离线) ④唯一操作人 liudi-s1 ⑤边界 只读本地不放行不接真源不点亮不追加不部署不真转换落盘不外发不登记不删原件不碰凭证值不持有盐值不外带行内容,军师API不外卖,终裁James,转换齐≠已转换落盘≠已导出≠已登记≠已派发≠已放行≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:登记导出只判整批出包,查询只判逐查,脱敏只判谁看哪级,水印只判逐行标记,压缩解压只判字节体积与炸弹,加密解密只判信封面——13单登记格式转换面无一处实算:json转csv数字布尔变字符串类型丢失/列序漂移/csv逗号引号换行转义/tsv制表符不可表示/BOM与CRLF混入/空字符串与null混同/重复列名/转换后行数校验和对版。同名件施工前文件0、开关账「军师回执派单登记格式转换」命中0(ERP/备份同名件判各自单,不混)。本包真调用上游registrationWatermarkGate取视图行,内存真转换不落盘不外带行内容,不复制水印/脱敏/查询/登记判定、不改上游本体。executable恒false。82单零预期靠回读判据;台账外1封待裁未并入41。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {decompressionSpecs} from './junshi-receipt-dispatch-registration-decompression-precondition-core.mjs';
import {REGISTRAR,RULER,BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,STEP_CAP,RATE_CAP,registrationWatermarkGate} from './junshi-receipt-dispatch-registration-watermark-precondition-core.mjs';
import {querySpecs} from './junshi-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','keyValue','privateKey','saltValue','salt','mappingTable','markKey','rowContent','plaintext'];
export {BOUNDARY,OPERATOR,CHANNEL,REGISTRAR,RULER,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,RETENTION_DAYS,STEP_CAP,RATE_CAP};
export const MODES=['convert','verify'];
export const FORMATS=['json','jsonl','csv','tsv'];
export const TEXT_VARIANTS=['exact','truncated','extra-row','column-swapped','bom-prefixed','crlf'];
export const MANIFEST_FIELDS=['sourceFormat','targetFormat','rowCount','sourceBytes','targetBytes','sourceChecksum','targetChecksum'];
export const OUTPUT_FIELDS=['sourceFormat','targetFormat','rowCount','columnCount','sourceBytes','targetBytes','roundtripOk'];
export const MAX_TARGET_BYTES=1048576,MAX_EXPANSION_RATIO=4;
export const AUDIENCES=[RULER,'james',...PEER_SEATS];
export const FORMAT_CONVERSION_GATES=['转换席只认登记席liudi-s1,批准只认指挥官approve非附条件独立信,自批挡,James批准挡','受众只认指挥官/其余五席liudi-s2..s6/James,公开未知本席自发挡','级别承水印闸:full只指挥官,masked只其余五席,summary只James与指挥官,James明细挡','用途+formatConversionRef+saltRef名必填只记名saltref:liudi-s1-reg-redact-v1,混盐值/标记钥/映射表整拒,不持有盐值','源目标格式白名单json/jsonl/csv/tsv,未知格式整拒,同格式空转不算转换整拒','csv/tsv为无类型格式须声明列类型模式schemaDeclared,否则数字布尔变字符串类型丢失整拒','列序按行键序钉版,呈递列序漂移/多余列(防重码letterRef证据)整拒,重复列名整拒,丢列有损整拒','csv字段含逗号引号换行须引号包裹且引号双写,tsv字段含制表符换行不可表示整拒','编码只认utf-8无BOM,行尾钉版LF,BOM/CRLF/utf-16整拒;类型往返保真数字布尔经模式还原,null(\\N)与空字符串不混同,同列异构整拒','清单绑定源目标格式行数大小校验和,目标不超1MiB且不超源4倍加1024B,呈递清单/文本篡改逐名挡','缺单标partialFormatConversion,单次上限13单/限速10次提案,k2-5默认3承脱敏抑制,输出白名单7字段不带行内容/防重码/letterRef/证据','夜里离线挂队不测算,重复幂等formatConversionRef异参复用挡,只读内存真转换不落盘不改状态不产生ack不外发不覆盖不删原件'];
export function formatConversionSpecs(){return decompressionSpecs().map(s=>({stepId:s.stepId,slipId:s.slipId,layer:s.layer,seq:s.seq,deps:[...s.deps],
 payload:s.payload,payloadBucket:s.payloadBucket,ruler:s.ruler,registrar:s.registrar,decompressionFingerprint:s.fingerprint,
 retentionDays:RETENTION_DAYS,
 fingerprint:sha('junshi-reg-format-conversion:'+s.stepId+':'+s.fingerprint)}));}
export function schemaOf(rows){
 if(!rows.length)return[];
 const names=Object.keys(rows[0]);
 return names.map(name=>{
  const types=new Set();let nullable=false;
  for(const r of rows){
   if(JSON.stringify(Object.keys(r))!==JSON.stringify(names))throw new Error('row-keys-drift');
   if(r[name]===null)nullable=true;else types.add(typeof r[name]);}
  if(types.size>1)throw new Error('column-type-heterogeneous:'+name);
  return {name,type:types.size?[...types][0]:'null',nullable};});}
const cellText=v=>v===null?'\\N':String(v);
const csvCell=v=>{const s=cellText(v);return /[",\n\r]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;};
export function serializeFormat(rows,format,schema=schemaOf(rows)){
 if(format==='json')return JSON.stringify(rows);
 if(format==='jsonl')return rows.map(r=>JSON.stringify(r)).join('\n')+(rows.length?'\n':'');
 const names=schema.map(c=>c.name);
 if(!names.length)return '';
 if(format==='csv')return [names.map(csvCell).join(','),...rows.map(r=>names.map(n=>csvCell(r[n])).join(','))].join('\n')+'\n';
 for(const r of rows)for(const n of names)if(/[\t\n\r]/.test(cellText(r[n])))throw new Error('tsv-unrepresentable-field:'+n);
 return [names.join('\t'),...rows.map(r=>names.map(n=>cellText(r[n])).join('\t'))].join('\n')+'\n';}
function parseCsv(text){
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const ch=text[i];
  if(quoted){if(ch==='"'&&text[i+1]==='"'){cell+='"';i++;}
   else if(ch==='"')quoted=false;else cell+=ch;}
  else if(ch==='"')quoted=true;
  else if(ch===','){row.push(cell);cell='';}
  else if(ch==='\n'){row.push(cell);rows.push(row);row=[];cell='';}
  else if(ch!=='\r')cell+=ch;}
 if(quoted)throw new Error('csv-unterminated-quote');
 if(cell!==''||row.length){row.push(cell);rows.push(row);}
 return rows;}
const typed=(s,type)=>{
 if(s==='\\N')return null;
 if(type==='null')throw new Error('null-cell-invalid:'+s);
 if(type==='number'){const n=Number(s);if(s===''||Number.isNaN(n))throw new Error('number-cell-invalid:'+s);return n;}
 if(type==='boolean'){if(s==='true')return true;if(s==='false')return false;throw new Error('boolean-cell-invalid:'+s);}
 return s;};
export function parseFormat(text,format,schema=[]){
 if(text.charCodeAt(0)===0xfeff)throw new Error('bom-forbidden');
 if(format==='json'){const v=JSON.parse(text);if(!Array.isArray(v))throw new Error('json-not-array');return v;}
 if(format==='jsonl')return text.split('\n').filter(l=>l.length).map(l=>JSON.parse(l));
 if(!text.length)return [];
 const grid=format==='csv'?parseCsv(text):text.replace(/\n$/,'').split('\n').map(l=>l.split('\t'));
 const header=grid[0];
 if(new Set(header).size!==header.length)throw new Error('duplicate-column');
 if(JSON.stringify(header)!==JSON.stringify(schema.map(c=>c.name)))throw new Error('header-schema-mismatch');
 return grid.slice(1).map(cells=>{
  if(cells.length!==header.length)throw new Error('cell-count-mismatch');
  return Object.fromEntries(schema.map((c,i)=>[c.name,typed(cells[i],c.type)]));});}
export function convertRows(rows,sourceFormat,targetFormat){
 const schema=schemaOf(rows);
 const sourceText=serializeFormat(rows,sourceFormat,schema);
 const parsed=parseFormat(sourceText,sourceFormat,schema);
 const targetText=serializeFormat(parsed,targetFormat,schema);
 const roundtrip=parseFormat(targetText,targetFormat,schema);
 return {schema,sourceText,targetText,roundtripOk:JSON.stringify(roundtrip)===JSON.stringify(rows)};}
export function textVariantOf(targetText,variant){
 if(variant==='exact')return targetText;
 if(variant==='truncated')return targetText.slice(0,Math.max(1,targetText.length-5));
 if(variant==='extra-row'){const lines=targetText.split('\n');return targetText+(lines[1]||lines[0])+'\n';}
 if(variant==='column-swapped'){const lines=targetText.split('\n');
  const sep=lines[0].includes('\t')?'\t':',';lines[0]=lines[0].split(sep).reverse().join(sep);return lines.join('\n');}
 if(variant==='bom-prefixed')return '\ufeff'+targetText;
 return targetText.replaceAll('\n','\r\n');}
export function registrationFormatConversionGate(input={}){
 const invalid=[];const sp=formatConversionSpecs();
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const u=input.formatConversion||{};
 for(const k of CRED)if(k in u)invalid.push('credential-key:'+k);
 const mode=u.mode||'convert';
 const sourceFormat=u.sourceFormat||'json',targetFormat=u.targetFormat||'csv';
 const variant=u.presentedTextVariant||'exact';
 if(!u.conversionSeat||!u.approver||!u.audience||!u.level||!u.purpose||!u.formatConversionRef||!u.saltRef)invalid.push('format-conversion-field-missing');
 if(!MODES.includes(mode))invalid.push('mode-invalid:'+mode);
 if(!TEXT_VARIANTS.includes(variant))invalid.push('text-variant-unknown:'+variant);
 if(u.conversionSeat&&u.conversionSeat!==REGISTRAR)invalid.push('conversion-seat-blocked:'+u.conversionSeat);
 if(u.approver&&u.approver!==RULER)invalid.push(u.approver===u.conversionSeat||u.approver===REGISTRAR?'self-approve-blocked':'approver-blocked:'+u.approver);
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
 if(!FORMATS.includes(sourceFormat))invalid.push('source-format-not-whitelisted:'+sourceFormat);
 if(!FORMATS.includes(targetFormat))invalid.push('target-format-not-whitelisted:'+targetFormat);
 if(FORMATS.includes(sourceFormat)&&sourceFormat===targetFormat)invalid.push('same-format-noop:'+sourceFormat);
 if(['csv','tsv'].includes(targetFormat)&&u.schemaDeclared!==true)invalid.push('schema-required-for-untyped-format:'+targetFormat);
 if(['csv','tsv'].includes(sourceFormat)&&u.schemaDeclared!==true)invalid.push('schema-required-for-untyped-source:'+sourceFormat);
 if(u.encoding!==undefined&&u.encoding!=='utf-8')invalid.push('encoding-not-utf8:'+u.encoding);
 if(u.bom===true)invalid.push('bom-forbidden');
 if(u.lineEnding!==undefined&&u.lineEnding!=='lf')invalid.push('line-ending-not-lf:'+u.lineEnding);
 if(Array.isArray(u.dropColumns)&&u.dropColumns.length)invalid.push('drop-columns-lossy:'+u.dropColumns.join(','));
 const outputFields=Array.isArray(u.outputFields)&&u.outputFields.length?u.outputFields:OUTPUT_FIELDS;
 for(const f of outputFields)if(!OUTPUT_FIELDS.includes(f))invalid.push('output-field-not-whitelisted:'+f);
 if(u.outputFields&&!u.outputFields.length)invalid.push('output-fields-empty');
 if((u.conversionCount??1)>RATE_CAP)invalid.push('rate-over-cap:'+u.conversionCount);
 if(u.ack)invalid.push('format-conversion-produces-ack');
 if(u.trueConversion)invalid.push('true-conversion-blocked');
 if(u.exportClaim)invalid.push('export-claim-blocked');
 if(u.persistClaim)invalid.push('persist-claim-blocked');
 if(u.externalDestination)invalid.push('external-destination-blocked');
 if(u.overwrite)invalid.push('overwrite-blocked');
 if(u.deleteOriginal)invalid.push('delete-original');
 const queued=!!(u.night||u.offline);
 if(u.level==='summary'&&u.steps?.length)invalid.push('summary-with-steps');
 // 上游水印闸真调用取视图行
 const wm=registrationWatermarkGate({watermark:{watermarkSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
  audience:u.audience,level:u.level,purpose:u.purpose,watermarkRef:'fc-wm-'+(u.formatConversionRef||'x'),saltRef:u.saltRef,k,
  steps:u.level==='summary'?undefined:u.steps},
  registrations:input.registrations||[],completed:input.completed||[]});
 if(!wm.valid)for(const e of wm.invalid)invalid.push('upstream:'+e);
 let conversion=null,manifest=null,schema=null;
 if(wm.valid&&FORMATS.includes(sourceFormat)&&FORMATS.includes(targetFormat)&&sourceFormat!==targetFormat){
  const rows=u.level==='summary'?[{...wm.summary,mark:wm.summaryMark}]:wm.rows;
  try{const cv=convertRows(rows,sourceFormat,targetFormat);schema=cv.schema;
   const sourceBytes=Buffer.byteLength(cv.sourceText,'utf8'),targetBytes=Buffer.byteLength(cv.targetText,'utf8');
   if(targetBytes>MAX_TARGET_BYTES)invalid.push('target-over-cap:'+targetBytes);
   if(targetBytes>sourceBytes*MAX_EXPANSION_RATIO+1024)invalid.push('target-expansion-over-cap:'+targetBytes);
   if(!cv.roundtripOk)invalid.push('roundtrip-mismatch');
   conversion={sourceFormat,targetFormat,rowCount:rows.length,columnCount:schema.length,sourceBytes,targetBytes,roundtripOk:cv.roundtripOk};
   manifest={sourceFormat,targetFormat,rowCount:rows.length,sourceBytes,targetBytes,
    sourceChecksum:sha(cv.sourceText),targetChecksum:sha(cv.targetText)};
   if(u.presentedColumns!==undefined&&JSON.stringify(u.presentedColumns)!==JSON.stringify(schema.map(c=>c.name)))
    invalid.push('presented-columns-drift');
   if(u.presentedSchema!==undefined&&JSON.stringify(u.presentedSchema)!==JSON.stringify(schema))
    invalid.push('presented-schema-drift');
   if(variant!=='exact'){
    const vt=textVariantOf(cv.targetText,variant);
    if(vt.charCodeAt(0)===0xfeff)invalid.push('presented-text-bom');
    else if(vt.includes('\r\n'))invalid.push('presented-text-crlf');
    else{try{const back=parseFormat(vt,targetFormat,schema);
      if(JSON.stringify(back)!==JSON.stringify(rows))invalid.push('presented-text-mismatch:'+variant);}
     catch(e){invalid.push('presented-text-unparseable:'+variant+':'+e.message);}}}
  }catch(e){invalid.push('conversion-failed:'+e.message);}}
 let verify=null;
 if(mode==='verify'){
  const p=u.presentedManifest;
  if(!p||typeof p!=='object'||Array.isArray(p))invalid.push('presented-manifest-required');
  else if(manifest){const diffs=[];
   for(const f of MANIFEST_FIELDS)if(p[f]!==manifest[f])diffs.push(f);
   for(const f of Object.keys(p))if(!MANIFEST_FIELDS.includes(f))diffs.push('extra:'+f);
   verify={exact:diffs.length===0,diffs};}}
 let duplicateConversions=0;const seenU=input.seenConversions||{};
 const sig=JSON.stringify([mode,u.audience,u.level,u.purpose,u.saltRef,k,[...(u.steps||[])].sort().join(','),sourceFormat,targetFormat,u.schemaDeclared===true,variant,outputFields.join(',')]);
 if(u.formatConversionRef&&seenU[u.formatConversionRef]){if(seenU[u.formatConversionRef]===sig)duplicateConversions=1;else invalid.push('format-conversion-ref-reuse:'+u.formatConversionRef);}
 const valid=invalid.length===0;const active=valid&&!queued;
 return {valid,invalid:[...new Set(invalid)],mode,audience:u.audience||null,level:u.level||null,k,sourceFormat,targetFormat,
  conversion:active?conversion:null,manifest:active?manifest:null,schema:active?schema:null,verify:active?verify:null,
  rowCount:valid?wm.rowCount:0,exposed:valid?wm.exposed:0,suppressed:valid?wm.suppressed:0,
  summary:active?wm.summary:null,suppressedCells:valid?wm.suppressedCells:0,
  matchedSteps:valid?wm.matchedSteps:0,
  partialFormatConversion:valid&&u.level!=='summary'&&Array.isArray(u.steps)&&u.steps.length>0&&u.steps.length<13,
  totalSlips:13,payloadReceipts:410,expectedReceipts:41,
  queued:valid&&queued?1:0,duplicateConversions,converted:false,exported:false,persisted:false,
  registered:false,originalRetained:true,ackProduced:false,stateMutated:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,deleted:false,credentialTouched:false,executable:false};}
const ALL=querySpecs();const ALLSTEPS=ALL.map(s=>s.stepId);
const regs=list=>list.map(s=>({stepId:s.stepId,slipFingerprint:s.slipFingerprint,registrar:REGISTRAR,letterRef:'SIM-'+s.slipId,purpose:'receipt-chain'}));
const FULLREGS=regs(ALL);const BASE={registrations:FULLREGS,completed:[]};
const U=(extra={})=>({formatConversion:{conversionSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',approvalRef:'SIM-APPROVE-FC1',
 audience:'liudi-s2',level:'masked',purpose:'reg-format-conversion',formatConversionRef:'fc1',saltRef:SALT_REF,k:3,
 steps:[...ALLSTEPS],sourceFormat:'json',targetFormat:'csv',schemaDeclared:true,...extra}});
const SIG=JSON.stringify(['convert','liudi-s2','masked','reg-format-conversion',SALT_REF,3,[...ALLSTEPS].sort().join(','),'json','csv',true,'exact',OUTPUT_FIELDS.join(',')]);
const baseManifest=()=>registrationFormatConversionGate({...U(),...BASE}).manifest;
const baseSchema=()=>registrationFormatConversionGate({...U(),...BASE}).schema;
export function scenarios(){
 const S=(name,input)=>{const r=registrationFormatConversionGate(input);
  return {name,valid:r.valid,invalid:r.invalid,conversion:r.conversion,manifest:r.manifest,schema:r.schema,verify:r.verify,rowCount:r.rowCount,
   exposed:r.exposed,suppressed:r.suppressed,matchedSteps:r.matchedSteps,partialFormatConversion:r.partialFormatConversion,
   summary:r.summary,suppressedCells:r.suppressedCells,queued:r.queued,duplicateConversions:r.duplicateConversions,
   originalRetained:r.originalRetained,converted:r.converted,exported:r.exported,persisted:r.persisted,
   registered:r.registered,closed:r.closed,nextBatchUnlocked:r.nextBatchUnlocked};};
 const bm=baseManifest(),bs=baseSchema();
 return [S('full-registered-masked',{...U(),...BASE}),
  S('unregistered-masked',{...U(),registrations:[],completed:[]}),
  S('completed-masked',{...U(),registrations:FULLREGS,completed:ALLSTEPS}),
  S('frontier-masked',{...U(),registrations:FULLREGS,completed:['dispatch']}),
  S('commander-full',{...U({audience:RULER,level:'full'}),...BASE}),
  S('commander-summary',{...U({audience:RULER,level:'summary',steps:undefined}),...BASE}),
  S('james-summary',{...U({audience:'james',level:'summary',steps:undefined}),...BASE}),
  S('peer-s6-masked',{...U({audience:'liudi-s6'}),...BASE}),
  S('json-to-jsonl',{...U({targetFormat:'jsonl',schemaDeclared:undefined}),...BASE}),
  S('json-to-tsv',{...U({targetFormat:'tsv'}),...BASE}),
  S('jsonl-to-csv',{...U({sourceFormat:'jsonl'}),...BASE}),
  S('csv-to-json',{...U({sourceFormat:'csv',targetFormat:'json'}),...BASE}),
  S('csv-to-tsv',{...U({sourceFormat:'csv',targetFormat:'tsv'}),...BASE}),
  S('tsv-to-json',{...U({sourceFormat:'tsv',targetFormat:'json'}),...BASE}),
  S('jsonl-to-tsv',{...U({sourceFormat:'jsonl',targetFormat:'tsv'}),...BASE}),
  S('full-jsonl-to-csv',{...U({audience:RULER,level:'full',sourceFormat:'jsonl'}),...BASE}),
  S('partial-masked',{...U({steps:ALLSTEPS.slice(0,3)}),...BASE}),
  S('partial-high-masked',{...U({steps:['delivery','arrival','confirmation']}),...BASE}),
  S('presented-columns-exact',{...U({presentedColumns:bs.map(c=>c.name)}),...BASE}),
  S('presented-schema-exact',{...U({presentedSchema:bs}),...BASE}),
  S('output-fields-subset',{...U({outputFields:['sourceFormat','targetBytes']}),...BASE}),
  S('k2-masked',{...U({k:2}),...BASE}),
  S('encoding-lf-declared',{...U({encoding:'utf-8',lineEnding:'lf'}),...BASE}),
  S('rate-boundary',{...U({conversionCount:10}),...BASE}),
  S('verify-exact',{...U({mode:'verify',presentedManifest:Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]]))}),...BASE}),
  S('verify-checksum-tamper',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),targetChecksum:'deadbeef0000'}}),...BASE}),
  S('verify-rowcount-tamper',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),rowCount:bm.rowCount+1}}),...BASE}),
  S('verify-format-tamper',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),targetFormat:'tsv'}}),...BASE}),
  S('verify-extra-field',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),dedupeCode:'x'}}),...BASE}),
  S('duplicate-idempotent',{...U(),...BASE,seenConversions:{fc1:SIG}}),
  S('night-queued',{...U({night:true}),...BASE}),
  S('offline-queued',{...U({offline:true}),...BASE}),
  S('conversion-seat-blocked',{...U({conversionSeat:'liudi-s2'}),...BASE}),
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
  S('mode-invalid',{...U({mode:'persist'}),...BASE}),
  S('purpose-missing',{...U({purpose:undefined}),...BASE}),
  S('format-conversion-ref-missing',{...U({formatConversionRef:undefined}),...BASE}),
  S('salt-ref-missing',{...U({saltRef:undefined}),...BASE}),
  S('salt-ref-not-name',{...U({saltRef:'raw-salt'}),...BASE}),
  S('salt-value-blocked',{...U({saltValue:'x'}),...BASE}),
  S('source-format-unknown',{...U({sourceFormat:'xml'}),...BASE}),
  S('target-format-unknown',{...U({targetFormat:'yaml'}),...BASE}),
  S('same-format-json',{...U({targetFormat:'json'}),...BASE}),
  S('same-format-csv',{...U({sourceFormat:'csv',targetFormat:'csv'}),...BASE}),
  S('schema-missing-target-csv',{...U({schemaDeclared:undefined}),...BASE}),
  S('schema-missing-source-csv',{...U({sourceFormat:'csv',targetFormat:'json',schemaDeclared:false}),...BASE}),
  S('schema-missing-target-tsv',{...U({targetFormat:'tsv',schemaDeclared:undefined}),...BASE}),
  S('encoding-utf16',{...U({encoding:'utf-16'}),...BASE}),
  S('bom-declared',{...U({bom:true}),...BASE}),
  S('line-ending-crlf',{...U({lineEnding:'crlf'}),...BASE}),
  S('drop-columns-lossy',{...U({dropColumns:['mark']}),...BASE}),
  S('presented-columns-swapped',{...U({presentedColumns:[...bs.map(c=>c.name)].reverse()}),...BASE}),
  S('presented-columns-extra',{...U({presentedColumns:[...bs.map(c=>c.name),'dedupeCode']}),...BASE}),
  S('presented-schema-type-drift',{...U({presentedSchema:bs.map((c,i)=>i===0?{...c,type:'number'}:c)}),...BASE}),
  S('text-truncated',{...U({presentedTextVariant:'truncated'}),...BASE}),
  S('text-extra-row',{...U({presentedTextVariant:'extra-row'}),...BASE}),
  S('text-column-swapped',{...U({presentedTextVariant:'column-swapped'}),...BASE}),
  S('text-bom-prefixed',{...U({presentedTextVariant:'bom-prefixed'}),...BASE}),
  S('text-crlf',{...U({presentedTextVariant:'crlf'}),...BASE}),
  S('text-variant-unknown',{...U({presentedTextVariant:'mystery'}),...BASE}),
  S('row-content-field-blocked',{...U({rowContent:'x'}),...BASE}),
  S('k-too-small',{...U({k:1}),...BASE}),
  S('k-too-large',{...U({k:6}),...BASE}),
  S('output-field-dedupe-blocked',{...U({outputFields:['sourceFormat','dedupeCode']}),...BASE}),
  S('output-field-letterref-blocked',{...U({outputFields:['sourceFormat','letterRef']}),...BASE}),
  S('output-field-evidence-blocked',{...U({outputFields:['sourceFormat','evidence']}),...BASE}),
  S('output-field-rowcontent-blocked',{...U({outputFields:['sourceFormat','rowContent']}),...BASE}),
  S('output-fields-empty',{...U({outputFields:[]}),...BASE}),
  S('steps-missing',{...U({steps:undefined}),...BASE}),
  S('steps-empty',{...U({steps:[]}),...BASE}),
  S('steps-over-cap',{...U({steps:[...ALLSTEPS,'dispatch']}),...BASE}),
  S('step-unknown',{...U({steps:['nope']}),...BASE}),
  S('step-duplicate',{...U({steps:['delivery','delivery','arrival']}),...BASE}),
  S('summary-with-steps',{...U({audience:'james',level:'summary'}),...BASE}),
  S('verify-presented-missing',{...U({mode:'verify'}),...BASE}),
  S('verify-presented-array',{...U({mode:'verify',presentedManifest:[]}),...BASE}),
  S('rate-over',{...U({conversionCount:11}),...BASE}),
  S('ref-reuse',{...U({targetFormat:'tsv'}),...BASE,seenConversions:{fc1:SIG}}),
  S('upstream-invalid',{...U(),registrations:[{stepId:'dispatch',slipFingerprint:'bad',registrar:REGISTRAR,letterRef:'SIM-X',purpose:'receipt-chain'}],completed:[]}),
  S('ack-blocked',{...U({ack:true}),...BASE}),
  S('true-conversion-blocked',{...U({trueConversion:true}),...BASE}),
  S('export-claim-blocked',{...U({exportClaim:true}),...BASE}),
  S('persist-claim-blocked',{...U({persistClaim:true}),...BASE}),
  S('external-destination-blocked',{...U({externalDestination:'https://example.invalid'}),...BASE}),
  S('overwrite-blocked',{...U({overwrite:true}),...BASE}),
  S('delete-original-blocked',{...U({deleteOriginal:true}),...BASE}),
  S('credential-key',{...U(),...BASE,token:'x'}),
  S('claim-converted',{...U(),...BASE,claim:'converted'}),
  S('claim-exported',{...U(),...BASE,claim:'exported'}),
  S('claim-registered',{...U(),...BASE,claim:'registered'}),
  S('claim-api-for-sale',{...U(),...BASE,claim:'apiForSale'}),
  S('claim-closed',{...U(),...BASE,claim:'closed'})];}
export function buildRegistrationFormatConversion(){
 const specs=formatConversionSpecs();let bodyBytes=null;
 try{bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;}catch{}
 return {generatedAt:new Date().toISOString(),operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',channel:CHANNEL,
  judgment:'receipt-dispatch-registration-format-conversion-precondition-awaiting-validation',
  formatConversionGates:FORMAT_CONVERSION_GATES,saltRef:SALT_REF,outputFields:OUTPUT_FIELDS,formats:FORMATS,textVariants:TEXT_VARIANTS,modes:MODES,audiences:AUDIENCES,peerSeats:PEER_SEATS,
  maxTargetBytes:MAX_TARGET_BYTES,maxExpansionRatio:MAX_EXPANSION_RATIO,
  kDefault:K_DEFAULT,kMin:K_MIN,kMax:K_MAX,specs,
  totals:{slips:specs.length,payloadReceipts:specs.reduce((a,s)=>a+s.payload,0),expectedReceipts:41,
   commanderReceipts:37,jamesReceipts:4,outsideLedgerReceipts:1,orders:103,zeroExpectedOrders:82,
   lowBucketSlips:specs.filter(s=>s.payloadBucket==='low').length,highBucketSlips:specs.filter(s=>s.payloadBucket==='high').length,
   specFields:12,retentionDays:RETENTION_DAYS,stepCap:STEP_CAP,rateCap:RATE_CAP,
   trueRegistered:0,trueConversions:0,trueDispatched:0,trueCounted:0,
   releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
   nextBatchUnlocked:0,closed:false,deleted:false,credentialTouched:false,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),boundary:BOUNDARY,appendReady:false,synthetic:true,skeletonOnly:true,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationFormatConversion(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.payloadReceipts!==410||t.expectedReceipts!==41||t.commanderReceipts!==37||t.jamesReceipts!==4||t.outsideLedgerReceipts!==1||t.specFields!==12||t.lowBucketSlips!==3||t.highBucketSlips!==10||t.bodyBytes!==7522363)e.push('shape');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.decompressionFingerprint)).size!==13)e.push('decompression-fingerprints');
 if(s.specs.some(x=>x.fingerprint===x.decompressionFingerprint))e.push('format-conversion-eq-decompression');
 if(new Set(s.specs.map(x=>x.slipId)).size!==13)e.push('slip-ids');
 if(s.formatConversionGates.length!==12||s.channel!==CHANNEL)e.push('gates');
 if(s.saltRef!==SALT_REF)e.push('salt-ref');
 if(JSON.stringify(s.outputFields)!==JSON.stringify(OUTPUT_FIELDS))e.push('output-fields');
 if(JSON.stringify(s.formats)!==JSON.stringify(FORMATS))e.push('formats');
 if(JSON.stringify(s.textVariants)!==JSON.stringify(TEXT_VARIANTS))e.push('text-variants');
 if(JSON.stringify(s.modes)!==JSON.stringify(MODES))e.push('modes');
 if(JSON.stringify(s.peerSeats)!==JSON.stringify(PEER_SEATS))e.push('peer-seats');
 if(s.kDefault!==3||s.kMin!==2||s.kMax!==5)e.push('k-range');
 if(s.maxTargetBytes!==1048576||s.maxExpansionRatio!==4)e.push('caps');
 if(t.trueRegistered!==0||t.trueConversions!==0||t.litDesks!==0||t.closed!==false||t.credentialTouched!==false)e.push('true-state');
 const b=s.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released','dispatched','connectedToTrueSource','flipped','closed','registered'])
  if(b[k]!==false)e.push('boundary:'+k);
 if(b.conclusion!==null||b.finalRuling!=='james')e.push('conclusion');
 if(s.executable!==false||s.ruling!==null)e.push('executable');
 if(!Array.isArray(s.scenes)||s.scenes.length!==105)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-registered-masked');
  if(!f.valid||f.matchedSteps!==13||f.exposed!==10||f.suppressed!==3||f.rowCount!==10||f.partialFormatConversion!==false||f.converted!==false||f.exported!==false||f.persisted!==false||f.registered!==false||f.closed!==false||f.nextBatchUnlocked!==0||f.originalRetained!==true)e.push('full');
  const x=f.conversion||{};
  if(x.sourceFormat!=='json'||x.targetFormat!=='csv'||x.rowCount!==10||x.columnCount!==8||x.roundtripOk!==true||!(x.sourceBytes>x.targetBytes))e.push('full-conversion');
  if(!g('unregistered-masked').valid||g('unregistered-masked').exposed!==13||g('unregistered-masked').conversion?.rowCount!==13)e.push('unregistered');
  if(!g('completed-masked').valid||g('completed-masked').exposed!==13)e.push('completed');
  if(!g('frontier-masked').valid||g('frontier-masked').exposed!==9||g('frontier-masked').suppressed!==4)e.push('frontier');
  if(!g('commander-full').valid||g('commander-full').rowCount!==13||g('commander-full').conversion?.columnCount!==12||g('commander-full').conversion?.roundtripOk!==true)e.push('commander-full');
  if(!g('commander-summary').valid||g('commander-summary').summary?.ready!==1||g('commander-summary').conversion?.rowCount!==1)e.push('commander-summary');
  if(!g('james-summary').valid||g('james-summary').summary?.ready!=='<3'||g('james-summary').suppressedCells!==1||g('james-summary').conversion?.roundtripOk!==true)e.push('james-summary');
  for(const n of ['peer-s6-masked','json-to-jsonl','json-to-tsv','jsonl-to-csv','csv-to-json','csv-to-tsv','tsv-to-json','jsonl-to-tsv','full-jsonl-to-csv','presented-columns-exact','presented-schema-exact','output-fields-subset','k2-masked','encoding-lf-declared','rate-boundary'])
   if(!g(n).valid||g(n).conversion?.roundtripOk!==true)e.push(n);
  if(!g('partial-masked').valid||g('partial-masked').partialFormatConversion!==true||g('partial-masked').exposed!==0||g('partial-masked').conversion?.rowCount!==0)e.push('partial');
  if(!g('partial-high-masked').valid||g('partial-high-masked').partialFormatConversion!==true||g('partial-high-masked').exposed!==3)e.push('partial-high');
  if(!g('verify-exact').valid||g('verify-exact').verify?.exact!==true||g('verify-exact').verify?.diffs?.length!==0)e.push('verify-exact');
  if(g('verify-checksum-tamper').verify?.exact!==false||!g('verify-checksum-tamper').verify?.diffs?.includes('targetChecksum'))e.push('verify-checksum-tamper');
  if(g('verify-rowcount-tamper').verify?.exact!==false||!g('verify-rowcount-tamper').verify?.diffs?.includes('rowCount'))e.push('verify-rowcount-tamper');
  if(g('verify-format-tamper').verify?.exact!==false||!g('verify-format-tamper').verify?.diffs?.includes('targetFormat'))e.push('verify-format-tamper');
  if(g('verify-extra-field').verify?.exact!==false||!g('verify-extra-field').verify?.diffs?.includes('extra:dedupeCode'))e.push('verify-extra-field');
  if(g('duplicate-idempotent').duplicateConversions!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').conversion!==null||g('offline-queued').queued!==1)e.push('queued');
  for(const n of ['conversion-seat-blocked','self-approve-blocked','approver-james-blocked','approver-public-blocked','approval-conditional','approval-reject','audience-public-blocked','audience-unknown-blocked','self-share-blocked','full-to-peer-blocked','full-to-james-blocked','masked-to-james-blocked','masked-to-commander-blocked','summary-to-peer-blocked','level-invalid','mode-invalid','purpose-missing','format-conversion-ref-missing','salt-ref-missing','salt-ref-not-name','salt-value-blocked','source-format-unknown','target-format-unknown','same-format-json','same-format-csv','schema-missing-target-csv','schema-missing-source-csv','schema-missing-target-tsv','encoding-utf16','bom-declared','line-ending-crlf','drop-columns-lossy','presented-columns-swapped','presented-columns-extra','presented-schema-type-drift','text-truncated','text-extra-row','text-column-swapped','text-bom-prefixed','text-crlf','text-variant-unknown','row-content-field-blocked','k-too-small','k-too-large','output-field-dedupe-blocked','output-field-letterref-blocked','output-field-evidence-blocked','output-field-rowcontent-blocked','output-fields-empty','steps-missing','steps-empty','steps-over-cap','step-unknown','step-duplicate','summary-with-steps','verify-presented-missing','verify-presented-array','rate-over','ref-reuse','upstream-invalid','ack-blocked','true-conversion-blocked','export-claim-blocked','persist-claim-blocked','external-destination-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-converted','claim-exported','claim-registered','claim-api-for-sale','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);
  if(!g('text-bom-prefixed').invalid?.includes('presented-text-bom'))e.push('bom-named');
  if(!g('text-crlf').invalid?.includes('presented-text-crlf'))e.push('crlf-named');
  if(!g('schema-missing-target-csv').invalid?.some(i=>i.startsWith('schema-required-for-untyped-format')))e.push('schema-named');}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--convert','--decompress','--compress','--watermark','--strip','--redact','--decrypt','--encrypt','--verify-signature','--sign','--validate','--compare','--snapshot','--recover','--restore','--archive','--clone','--split','--transfer','--merge','--rollback','--upgrade','--migrate','--remind','--send','--notify','--subscribe','--dispatch','--register','--close','--append','--light','--execute','--release','--delete','--audit','--export','--import','--query'];
 const hit=process.argv.slice(2).find(a=>bad.includes(a));
 if(hit){console.error('refused: '+hit+' (read-only precondition, executable=false)');process.exit(2);}
 const s=buildRegistrationFormatConversion();const errs=validateRegistrationFormatConversion(s);
 if(process.argv.includes('--write'))writeFileSync(join(here,'junshi-receipt-dispatch-registration-format-conversion-precondition-status-2026-12-23.json'),JSON.stringify(s,null,1));
 console.log(JSON.stringify({slips:s.totals.slips,payloadReceipts:s.totals.payloadReceipts,expectedReceipts:41,scenes:s.scenes.length,totalFingerprint:s.totalFingerprint,errors:errs,executable:false}));
 process.exit(errs.length?1:0);}
