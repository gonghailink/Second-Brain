// 接口卡五栏:①归件器官 军师+面板 ②输入 回执链13单登记格式转换规格(formatConversionSpecs真导入)+登记水印闸(registrationWatermarkGate真调用取视图行)+格式转换序列化(serializeFormat真调用)+格式转换闸(registrationFormatConversionGate真调用清单交叉对版)+分片传输请求(分片席/批准席/受众/级别/用途/saltRef名/k/单集/shardRef/mode/format/chunkBytes/destination/schemaDeclared/presentedVariant/outputFields/presentedManifest)+内存真分片真重组 ③输出 13单登记分片传输规格(12字段)+分片传输闸判定(格式白名单json/jsonl/csv/tsv,csv-tsv须声明模式/片大小128-4096字节片数上限64/逐片序号偏移字节校验和钉版/呈递分片缺片重片坏片多余片偏移漂移逐名检出不产部分重组/乱序按序号重组校验和与上游清单对版/目的地只落local-evidence外部发送挡/输出白名单7字段不带片载荷行内容防重码letterRef证据/缺单partialShardTransfer/限速幂等夜里离线) ④唯一操作人 liudi-s1 ⑤边界 只读本地不放行不接真源不点亮不追加不部署不真发送不落分片件不外发不登记不删原件不碰凭证值不持有盐值不外带行内容,军师API不外卖,终裁James,分片齐≠已发送≠已送达≠已登记≠已派发≠已放行≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:登记导出只判整批出包,查询只判逐查,脱敏只判谁看哪级,水印只判逐行标记,压缩解压只判字节体积与炸弹,格式转换只判格式对与有损——13单登记分片传输面无一处实算:谁能分片谁批准受众分级/片大小上下限与片数上限/逐片序号偏移字节校验和钉版/呈递分片缺片重片坏片多余片逐名检出/乱序到达按序号重组/重组校验和与源清单不对版怎样挡/部分分片标记/目的地外部发送挡。同名件施工前文件0、开关账「军师回执派单登记分片传输」命中0(ERP/套餐同名件判各自单,不混)。本包真调用上游registrationWatermarkGate取视图行、serializeFormat真序列化、registrationFormatConversionGate清单交叉对版,内存真分片真重组不落片不外带行内容,不复制水印/脱敏/查询/登记判定、不改上游本体。executable恒false。82单零预期靠回读判据;台账外1封待裁未并入41。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {formatConversionSpecs,serializeFormat,registrationFormatConversionGate,FORMATS} from './junshi-receipt-dispatch-registration-format-conversion-precondition-core.mjs';
import {REGISTRAR,RULER,BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,STEP_CAP,RATE_CAP,registrationWatermarkGate} from './junshi-receipt-dispatch-registration-watermark-precondition-core.mjs';
import {querySpecs} from './junshi-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','keyValue','privateKey','saltValue','salt','mappingTable','markKey','rowContent','plaintext','shardPayload'];
export {BOUNDARY,OPERATOR,CHANNEL,REGISTRAR,RULER,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,RETENTION_DAYS,STEP_CAP,RATE_CAP,FORMATS};
export const MODES=['shard','verify'];
export const DESTINATION='local-evidence';
export const CHUNK_MIN=128,CHUNK_MAX=4096,SHARD_CAP=64,MAX_TOTAL_BYTES=1048576;
export const PRESENTED_VARIANTS=['exact','shuffled','missing-first','missing-last','duplicate-first','corrupt-first','extra-shard','offset-drift','truncated-last'];
export const MANIFEST_FIELDS=['format','rowCount','totalBytes','shardCount','chunkBytes','totalChecksum'];
export const OUTPUT_FIELDS=['format','rowCount','totalBytes','shardCount','chunkBytes','totalChecksum','reassembledOk'];
export const AUDIENCES=[RULER,'james',...PEER_SEATS];
export const SHARD_TRANSFER_GATES=['分片席只认登记席liudi-s1,批准只认指挥官approve非附条件独立信,自批挡,James批准挡','受众只认指挥官/其余五席liudi-s2..s6/James,公开未知本席自发挡','级别承水印闸:full只指挥官,masked只其余五席,summary只James与指挥官,James明细挡','用途+shardRef+saltRef名必填只记名saltref:liudi-s1-reg-redact-v1,混盐值/标记钥/映射表/片载荷整拒,不持有盐值','格式白名单json/jsonl/csv/tsv未知整拒,csv/tsv无类型格式须声明列类型模式schemaDeclared','片大小128-4096字节整数,片数上限64,总字节不超1MiB','逐片序号0..n-1/偏移/字节/校验和钉版,清单绑定格式行数总字节片数片大小总校验和并与上游格式转换清单交叉对版','呈递分片缺片/重片/坏片/多余片/偏移漂移逐名检出,不产部分重组;乱序呈递按序号重组,重组校验和须与清单对版','目的地只落local-evidence,外部发送/已送达宣称整拒','缺单标partialShardTransfer,单次上限13单/限速10次提案,k2-5默认3承脱敏抑制,输出白名单7字段不带片载荷/行内容/防重码/letterRef/证据','夜里离线挂队不测算,重复幂等shardRef异参复用挡','只读内存真分片真重组不落片不改状态不产生ack不外发不覆盖不删原件'];
export function shardTransferSpecs(){return formatConversionSpecs().map(s=>({stepId:s.stepId,slipId:s.slipId,layer:s.layer,seq:s.seq,deps:[...s.deps],
 payload:s.payload,payloadBucket:s.payloadBucket,ruler:s.ruler,registrar:s.registrar,formatConversionFingerprint:s.fingerprint,
 retentionDays:RETENTION_DAYS,
 fingerprint:sha('junshi-reg-shard-transfer:'+s.stepId+':'+s.fingerprint)}));}
// 真分片:按字节切Buffer,逐片base64载荷(只在内存)+校验和;输出面不带载荷
export function shardContent(text,chunkBytes){
 if(!Number.isInteger(chunkBytes)||chunkBytes<CHUNK_MIN||chunkBytes>CHUNK_MAX)throw new Error('chunk-bytes-out-of-range:'+chunkBytes);
 const buf=Buffer.from(text,'utf8');const total=Math.max(1,Math.ceil(buf.length/chunkBytes));
 if(total>SHARD_CAP)throw new Error('shard-count-over-cap:'+total);
 const shards=[];
 for(let i=0;i<total;i++){const slice=buf.subarray(i*chunkBytes,(i+1)*chunkBytes);
  shards.push({index:i,offset:i*chunkBytes,bytes:slice.length,checksum:sha(slice),payload:slice.toString('base64')});}
 return {totalBytes:buf.length,totalChecksum:sha(buf),shards};}
export function assessPresentedShards(presented,expected){
 const problems=[];const byIndex=new Map();
 for(const p of presented){
  if(!Number.isInteger(p.index)||p.index<0||p.index>=expected.length){problems.push('extra-shard:'+p.index);continue;}
  if(byIndex.has(p.index))problems.push('duplicate-shard:'+p.index);else byIndex.set(p.index,p);}
 for(const e of expected){
  const p=byIndex.get(e.index);
  if(!p){problems.push('missing-shard:'+e.index);continue;}
  if(p.offset!==e.offset)problems.push('offset-drift:'+e.index);
  const raw=Buffer.from(p.payload||'','base64');
  if(raw.length!==e.bytes||sha(raw)!==e.checksum||p.checksum!==e.checksum)problems.push('corrupt-shard:'+e.index);}
 return problems;}
export function reassembleShards(presented,expected,totalChecksum){
 const problems=assessPresentedShards(presented,expected);
 if(problems.length)return {ok:false,problems,text:null};
 const buf=Buffer.concat([...presented].sort((a,b)=>a.index-b.index).map(p=>Buffer.from(p.payload,'base64')));
 if(sha(buf)!==totalChecksum)return {ok:false,problems:['reassembly-checksum-mismatch'],text:null};
 return {ok:true,problems:[],text:buf.toString('utf8')};}
export function presentedVariantOf(shards,variant){
 const copy=shards.map(s=>({...s}));
 if(variant==='exact')return copy;
 if(variant==='shuffled')return copy.reverse();
 if(variant==='missing-first')return copy.slice(1);
 if(variant==='missing-last')return copy.slice(0,-1);
 if(variant==='duplicate-first')return [copy[0],...copy];
 if(variant==='corrupt-first'){const raw=Buffer.from(copy[0].payload,'base64');raw[0]=raw[0]^0xff;copy[0]={...copy[0],payload:raw.toString('base64')};return copy;}
 if(variant==='extra-shard')return [...copy,{index:copy.length,offset:copy.length*128,bytes:1,checksum:sha('x'),payload:Buffer.from('x').toString('base64')}];
 if(variant==='offset-drift'){if(copy[1])copy[1]={...copy[1],offset:copy[1].offset+1};return copy;}
 // truncated-last:末片载荷截断
 const last=copy[copy.length-1];const raw=Buffer.from(last.payload,'base64');
 copy[copy.length-1]={...last,payload:raw.subarray(0,Math.max(0,raw.length-1)).toString('base64')};return copy;}
export function registrationShardTransferGate(input={}){
 const invalid=[];const sp=shardTransferSpecs();
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const u=input.shardTransfer||{};
 for(const k of CRED)if(k in u)invalid.push('credential-key:'+k);
 const mode=u.mode||'shard';
 const format=u.format||'json';
 const variant=u.presentedVariant||'exact';
 const chunkBytes=u.chunkBytes??512;
 if(!u.shardSeat||!u.approver||!u.audience||!u.level||!u.purpose||!u.shardRef||!u.saltRef)invalid.push('shard-transfer-field-missing');
 if(!MODES.includes(mode))invalid.push('mode-invalid:'+mode);
 if(!PRESENTED_VARIANTS.includes(variant))invalid.push('presented-variant-unknown:'+variant);
 if(u.shardSeat&&u.shardSeat!==REGISTRAR)invalid.push('shard-seat-blocked:'+u.shardSeat);
 if(u.approver&&u.approver!==RULER)invalid.push(u.approver===u.shardSeat||u.approver===REGISTRAR?'self-approve-blocked':'approver-blocked:'+u.approver);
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
 if(!FORMATS.includes(format))invalid.push('format-not-whitelisted:'+format);
 if(['csv','tsv'].includes(format)&&u.schemaDeclared!==true)invalid.push('schema-required-for-untyped-format:'+format);
 if(!Number.isInteger(chunkBytes)||chunkBytes<CHUNK_MIN||chunkBytes>CHUNK_MAX)invalid.push('chunk-bytes-out-of-range:'+u.chunkBytes);
 if(u.destination!==undefined&&u.destination!==DESTINATION)invalid.push('destination-blocked:'+u.destination);
 const outputFields=Array.isArray(u.outputFields)&&u.outputFields.length?u.outputFields:OUTPUT_FIELDS;
 for(const f of outputFields)if(!OUTPUT_FIELDS.includes(f))invalid.push('output-field-not-whitelisted:'+f);
 if(u.outputFields&&!u.outputFields.length)invalid.push('output-fields-empty');
 if((u.shardCount??1)>RATE_CAP)invalid.push('rate-over-cap:'+u.shardCount);
 if(u.ack)invalid.push('shard-transfer-produces-ack');
 if(u.trueSend)invalid.push('true-send-blocked');
 if(u.deliveredClaim)invalid.push('delivered-claim-blocked');
 if(u.persistClaim)invalid.push('persist-claim-blocked');
 if(u.externalDestination)invalid.push('external-destination-blocked');
 if(u.overwrite)invalid.push('overwrite-blocked');
 if(u.deleteOriginal)invalid.push('delete-original');
 const queued=!!(u.night||u.offline);
 if(u.level==='summary'&&u.steps?.length)invalid.push('summary-with-steps');
 // 上游水印闸真调用取视图行
 const wm=registrationWatermarkGate({watermark:{watermarkSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
  audience:u.audience,level:u.level,purpose:u.purpose,watermarkRef:'st-wm-'+(u.shardRef||'x'),saltRef:u.saltRef,k,
  steps:u.level==='summary'?undefined:u.steps},
  registrations:input.registrations||[],completed:input.completed||[]});
 if(!wm.valid)for(const e of wm.invalid)invalid.push('upstream:'+e);
 let transfer=null,manifest=null,shardMeta=null,presentedProblems=[];
 if(wm.valid&&FORMATS.includes(format)&&Number.isInteger(chunkBytes)&&chunkBytes>=CHUNK_MIN&&chunkBytes<=CHUNK_MAX){
  const rows=u.level==='summary'?[{...wm.summary,mark:wm.summaryMark}]:wm.rows;
  try{const text=serializeFormat(rows,format);
   const sc=shardContent(text,chunkBytes);
   if(sc.totalBytes>MAX_TOTAL_BYTES)invalid.push('total-over-cap:'+sc.totalBytes);
   const presented=presentedVariantOf(sc.shards,variant);
   presentedProblems=assessPresentedShards(presented,sc.shards);
   for(const p of presentedProblems)invalid.push('presented-'+p);
   const re=reassembleShards(presented,sc.shards,sc.totalChecksum);
   if(!presentedProblems.length&&!re.ok)invalid.push('reassembly-failed');
   if(re.ok&&re.text!==text)invalid.push('reassembly-text-mismatch');
   // 上游格式转换闸清单交叉对版:目标格式=本格式,源格式取异格式
   const fc=registrationFormatConversionGate({formatConversion:{conversionSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
     audience:u.audience,level:u.level,purpose:u.purpose,formatConversionRef:'st-fc-'+(u.shardRef||'x'),saltRef:u.saltRef,k,
     steps:u.level==='summary'?undefined:u.steps,sourceFormat:format==='json'?'csv':'json',targetFormat:format,schemaDeclared:true},
    registrations:input.registrations||[],completed:input.completed||[]});
   if(!fc.valid||!fc.manifest)invalid.push('upstream-format-conversion-invalid');
   else if(fc.manifest.targetBytes!==sc.totalBytes||fc.manifest.targetChecksum!==sc.totalChecksum||fc.manifest.rowCount!==rows.length)
    invalid.push('upstream-manifest-mismatch');
   transfer={format,rowCount:rows.length,totalBytes:sc.totalBytes,shardCount:sc.shards.length,chunkBytes,
    totalChecksum:sc.totalChecksum,reassembledOk:re.ok};
   manifest={format,rowCount:rows.length,totalBytes:sc.totalBytes,shardCount:sc.shards.length,chunkBytes,totalChecksum:sc.totalChecksum};
   shardMeta=sc.shards.map(({index,offset,bytes,checksum})=>({index,offset,bytes,checksum}));
  }catch(e){invalid.push('sharding-failed:'+e.message);}}
 let verify=null;
 if(mode==='verify'){
  const p=u.presentedManifest;
  if(!p||typeof p!=='object'||Array.isArray(p))invalid.push('presented-manifest-required');
  else if(manifest){const diffs=[];
   for(const f of MANIFEST_FIELDS)if(p[f]!==manifest[f])diffs.push(f);
   for(const f of Object.keys(p))if(!MANIFEST_FIELDS.includes(f))diffs.push('extra:'+f);
   verify={exact:diffs.length===0,diffs};}}
 let duplicateTransfers=0;const seenU=input.seenTransfers||{};
 const sig=JSON.stringify([mode,u.audience,u.level,u.purpose,u.saltRef,k,[...(u.steps||[])].sort().join(','),format,chunkBytes,variant,outputFields.join(',')]);
 if(u.shardRef&&seenU[u.shardRef]){if(seenU[u.shardRef]===sig)duplicateTransfers=1;else invalid.push('shard-ref-reuse:'+u.shardRef);}
 const valid=invalid.length===0;const active=valid&&!queued;
 return {valid,invalid:[...new Set(invalid)],mode,audience:u.audience||null,level:u.level||null,k,format,chunkBytes,
  transfer:active?transfer:null,manifest:active?manifest:null,shardMeta:active?shardMeta:null,verify:active?verify:null,
  presentedProblems,
  rowCount:valid?wm.rowCount:0,exposed:valid?wm.exposed:0,suppressed:valid?wm.suppressed:0,
  summary:active?wm.summary:null,suppressedCells:valid?wm.suppressedCells:0,
  matchedSteps:valid?wm.matchedSteps:0,
  partialShardTransfer:valid&&u.level!=='summary'&&Array.isArray(u.steps)&&u.steps.length>0&&u.steps.length<13,
  totalSlips:13,payloadReceipts:410,expectedReceipts:41,
  queued:valid&&queued?1:0,duplicateTransfers,sent:false,delivered:false,persisted:false,
  registered:false,originalRetained:true,ackProduced:false,stateMutated:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,deleted:false,credentialTouched:false,executable:false};}
const ALL=querySpecs();const ALLSTEPS=ALL.map(s=>s.stepId);
const regs=list=>list.map(s=>({stepId:s.stepId,slipFingerprint:s.slipFingerprint,registrar:REGISTRAR,letterRef:'SIM-'+s.slipId,purpose:'receipt-chain'}));
const FULLREGS=regs(ALL);const BASE={registrations:FULLREGS,completed:[]};
const U=(extra={})=>({shardTransfer:{shardSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',approvalRef:'SIM-APPROVE-ST1',
 audience:'liudi-s2',level:'masked',purpose:'reg-shard-transfer',shardRef:'st1',saltRef:SALT_REF,k:3,
 steps:[...ALLSTEPS],format:'json',chunkBytes:512,destination:DESTINATION,...extra}});
const SIG=JSON.stringify(['shard','liudi-s2','masked','reg-shard-transfer',SALT_REF,3,[...ALLSTEPS].sort().join(','),'json',512,'exact',OUTPUT_FIELDS.join(',')]);
const baseManifest=()=>registrationShardTransferGate({...U(),...BASE}).manifest;
export function scenarios(){
 const S=(name,input)=>{const r=registrationShardTransferGate(input);
  return {name,valid:r.valid,invalid:r.invalid,transfer:r.transfer,manifest:r.manifest,shardMeta:r.shardMeta,verify:r.verify,
   presentedProblems:r.presentedProblems,rowCount:r.rowCount,
   exposed:r.exposed,suppressed:r.suppressed,matchedSteps:r.matchedSteps,partialShardTransfer:r.partialShardTransfer,
   summary:r.summary,suppressedCells:r.suppressedCells,queued:r.queued,duplicateTransfers:r.duplicateTransfers,
   originalRetained:r.originalRetained,sent:r.sent,delivered:r.delivered,persisted:r.persisted,
   registered:r.registered,closed:r.closed,nextBatchUnlocked:r.nextBatchUnlocked};};
 const bm=baseManifest();
 return [S('full-registered-masked',{...U(),...BASE}),
  S('unregistered-masked',{...U(),registrations:[],completed:[]}),
  S('completed-masked',{...U(),registrations:FULLREGS,completed:ALLSTEPS}),
  S('frontier-masked',{...U(),registrations:FULLREGS,completed:['dispatch']}),
  S('commander-full',{...U({audience:RULER,level:'full'}),...BASE}),
  S('commander-summary',{...U({audience:RULER,level:'summary',steps:undefined}),...BASE}),
  S('james-summary',{...U({audience:'james',level:'summary',steps:undefined}),...BASE}),
  S('peer-s6-masked',{...U({audience:'liudi-s6'}),...BASE}),
  S('format-jsonl',{...U({format:'jsonl'}),...BASE}),
  S('format-csv',{...U({format:'csv',schemaDeclared:true}),...BASE}),
  S('format-tsv',{...U({format:'tsv',schemaDeclared:true}),...BASE}),
  S('full-format-csv',{...U({audience:RULER,level:'full',format:'csv',schemaDeclared:true}),...BASE}),
  S('chunk-min',{...U({chunkBytes:128}),...BASE}),
  S('chunk-max',{...U({chunkBytes:4096}),...BASE}),
  S('chunk-256',{...U({chunkBytes:256}),...BASE}),
  S('shuffled-arrival',{...U({presentedVariant:'shuffled'}),...BASE}),
  S('partial-masked',{...U({steps:ALLSTEPS.slice(0,3)}),...BASE}),
  S('partial-high-masked',{...U({steps:['delivery','arrival','confirmation']}),...BASE}),
  S('output-fields-subset',{...U({outputFields:['format','shardCount']}),...BASE}),
  S('k2-masked',{...U({k:2}),...BASE}),
  S('destination-declared',{...U({destination:'local-evidence'}),...BASE}),
  S('rate-boundary',{...U({shardCount:10}),...BASE}),
  S('peer-s3-masked',{...U({audience:'liudi-s3'}),...BASE}),
  S('full-chunk-min',{...U({audience:RULER,level:'full',chunkBytes:128}),...BASE}),
  S('full-shuffled',{...U({audience:RULER,level:'full',presentedVariant:'shuffled'}),...BASE}),
  S('james-summary-csv',{...U({audience:'james',level:'summary',steps:undefined,format:'csv',schemaDeclared:true}),...BASE}),
  S('jsonl-chunk-min',{...U({format:'jsonl',chunkBytes:128}),...BASE}),
  S('verify-exact',{...U({mode:'verify',presentedManifest:Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]]))}),...BASE}),
  S('verify-checksum-tamper',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),totalChecksum:'deadbeef0000'}}),...BASE}),
  S('verify-shardcount-tamper',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),shardCount:bm.shardCount+1}}),...BASE}),
  S('verify-format-tamper',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),format:'csv'}}),...BASE}),
  S('verify-extra-field',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),dedupeCode:'x'}}),...BASE}),
  S('duplicate-idempotent',{...U(),...BASE,seenTransfers:{st1:SIG}}),
  S('night-queued',{...U({night:true}),...BASE}),
  S('offline-queued',{...U({offline:true}),...BASE}),
  S('presented-missing-first',{...U({presentedVariant:'missing-first'}),...BASE}),
  S('presented-missing-last',{...U({presentedVariant:'missing-last'}),...BASE}),
  S('presented-duplicate-first',{...U({presentedVariant:'duplicate-first'}),...BASE}),
  S('presented-corrupt-first',{...U({presentedVariant:'corrupt-first'}),...BASE}),
  S('presented-extra-shard',{...U({presentedVariant:'extra-shard'}),...BASE}),
  S('presented-offset-drift',{...U({presentedVariant:'offset-drift'}),...BASE}),
  S('presented-truncated-last',{...U({presentedVariant:'truncated-last'}),...BASE}),
  S('presented-variant-unknown',{...U({presentedVariant:'mystery'}),...BASE}),
  S('shard-seat-blocked',{...U({shardSeat:'liudi-s2'}),...BASE}),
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
  S('mode-invalid',{...U({mode:'send'}),...BASE}),
  S('purpose-missing',{...U({purpose:undefined}),...BASE}),
  S('shard-ref-missing',{...U({shardRef:undefined}),...BASE}),
  S('salt-ref-missing',{...U({saltRef:undefined}),...BASE}),
  S('salt-ref-not-name',{...U({saltRef:'raw-salt'}),...BASE}),
  S('salt-value-blocked',{...U({saltValue:'x'}),...BASE}),
  S('format-unknown',{...U({format:'xml'}),...BASE}),
  S('schema-missing-csv',{...U({format:'csv'}),...BASE}),
  S('schema-missing-tsv',{...U({format:'tsv',schemaDeclared:false}),...BASE}),
  S('chunk-too-small',{...U({chunkBytes:127}),...BASE}),
  S('chunk-too-large',{...U({chunkBytes:4097}),...BASE}),
  S('chunk-non-integer',{...U({chunkBytes:512.5}),...BASE}),
  S('chunk-zero',{...U({chunkBytes:0}),...BASE}),
  S('destination-external',{...U({destination:'https://example.invalid'}),...BASE}),
  S('shard-payload-field-blocked',{...U({shardPayload:'x'}),...BASE}),
  S('row-content-field-blocked',{...U({rowContent:'x'}),...BASE}),
  S('k-too-small',{...U({k:1}),...BASE}),
  S('k-too-large',{...U({k:6}),...BASE}),
  S('output-field-dedupe-blocked',{...U({outputFields:['format','dedupeCode']}),...BASE}),
  S('output-field-letterref-blocked',{...U({outputFields:['format','letterRef']}),...BASE}),
  S('output-field-evidence-blocked',{...U({outputFields:['format','evidence']}),...BASE}),
  S('output-field-payload-blocked',{...U({outputFields:['format','shardPayload']}),...BASE}),
  S('output-fields-empty',{...U({outputFields:[]}),...BASE}),
  S('steps-missing',{...U({steps:undefined}),...BASE}),
  S('steps-empty',{...U({steps:[]}),...BASE}),
  S('steps-over-cap',{...U({steps:[...ALLSTEPS,'dispatch']}),...BASE}),
  S('step-unknown',{...U({steps:['nope']}),...BASE}),
  S('step-duplicate',{...U({steps:['delivery','delivery','arrival']}),...BASE}),
  S('summary-with-steps',{...U({audience:'james',level:'summary'}),...BASE}),
  S('verify-presented-missing',{...U({mode:'verify'}),...BASE}),
  S('verify-presented-array',{...U({mode:'verify',presentedManifest:[]}),...BASE}),
  S('rate-over',{...U({shardCount:11}),...BASE}),
  S('ref-reuse',{...U({chunkBytes:256}),...BASE,seenTransfers:{st1:SIG}}),
  S('upstream-invalid',{...U(),registrations:[{stepId:'dispatch',slipFingerprint:'bad',registrar:REGISTRAR,letterRef:'SIM-X',purpose:'receipt-chain'}],completed:[]}),
  S('ack-blocked',{...U({ack:true}),...BASE}),
  S('true-send-blocked',{...U({trueSend:true}),...BASE}),
  S('delivered-claim-blocked',{...U({deliveredClaim:true}),...BASE}),
  S('persist-claim-blocked',{...U({persistClaim:true}),...BASE}),
  S('external-destination-blocked',{...U({externalDestination:'https://example.invalid'}),...BASE}),
  S('overwrite-blocked',{...U({overwrite:true}),...BASE}),
  S('delete-original-blocked',{...U({deleteOriginal:true}),...BASE}),
  S('credential-key',{...U(),...BASE,token:'x'}),
  S('claim-sent',{...U(),...BASE,claim:'sent'}),
  S('claim-delivered',{...U(),...BASE,claim:'delivered'}),
  S('claim-registered',{...U(),...BASE,claim:'registered'}),
  S('claim-api-for-sale',{...U(),...BASE,claim:'apiForSale'}),
  S('claim-closed',{...U(),...BASE,claim:'closed'})];}
export function buildRegistrationShardTransfer(){
 const specs=shardTransferSpecs();let bodyBytes=null;
 try{bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;}catch{}
 return {generatedAt:new Date().toISOString(),operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',channel:CHANNEL,
  judgment:'receipt-dispatch-registration-shard-transfer-precondition-awaiting-validation',
  shardTransferGates:SHARD_TRANSFER_GATES,saltRef:SALT_REF,outputFields:OUTPUT_FIELDS,formats:FORMATS,presentedVariants:PRESENTED_VARIANTS,modes:MODES,audiences:AUDIENCES,peerSeats:PEER_SEATS,
  destination:DESTINATION,chunkMin:CHUNK_MIN,chunkMax:CHUNK_MAX,shardCap:SHARD_CAP,maxTotalBytes:MAX_TOTAL_BYTES,
  kDefault:K_DEFAULT,kMin:K_MIN,kMax:K_MAX,specs,
  totals:{slips:specs.length,payloadReceipts:specs.reduce((a,s)=>a+s.payload,0),expectedReceipts:41,
   commanderReceipts:37,jamesReceipts:4,outsideLedgerReceipts:1,orders:103,zeroExpectedOrders:82,
   lowBucketSlips:specs.filter(s=>s.payloadBucket==='low').length,highBucketSlips:specs.filter(s=>s.payloadBucket==='high').length,
   specFields:12,retentionDays:RETENTION_DAYS,stepCap:STEP_CAP,rateCap:RATE_CAP,
   trueRegistered:0,trueSends:0,trueDispatched:0,trueCounted:0,
   releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
   nextBatchUnlocked:0,closed:false,deleted:false,credentialTouched:false,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),boundary:BOUNDARY,appendReady:false,synthetic:true,skeletonOnly:true,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationShardTransfer(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.payloadReceipts!==410||t.expectedReceipts!==41||t.commanderReceipts!==37||t.jamesReceipts!==4||t.outsideLedgerReceipts!==1||t.specFields!==12||t.lowBucketSlips!==3||t.highBucketSlips!==10||t.bodyBytes!==7522363)e.push('shape');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.formatConversionFingerprint)).size!==13)e.push('format-conversion-fingerprints');
 if(s.specs.some(x=>x.fingerprint===x.formatConversionFingerprint))e.push('shard-transfer-eq-format-conversion');
 if(new Set(s.specs.map(x=>x.slipId)).size!==13)e.push('slip-ids');
 if(s.shardTransferGates.length!==12||s.channel!==CHANNEL)e.push('gates');
 if(s.saltRef!==SALT_REF)e.push('salt-ref');
 if(JSON.stringify(s.outputFields)!==JSON.stringify(OUTPUT_FIELDS))e.push('output-fields');
 if(JSON.stringify(s.formats)!==JSON.stringify(FORMATS))e.push('formats');
 if(JSON.stringify(s.presentedVariants)!==JSON.stringify(PRESENTED_VARIANTS))e.push('presented-variants');
 if(JSON.stringify(s.modes)!==JSON.stringify(MODES))e.push('modes');
 if(JSON.stringify(s.peerSeats)!==JSON.stringify(PEER_SEATS))e.push('peer-seats');
 if(s.kDefault!==3||s.kMin!==2||s.kMax!==5)e.push('k-range');
 if(s.destination!==DESTINATION||s.chunkMin!==128||s.chunkMax!==4096||s.shardCap!==64||s.maxTotalBytes!==1048576)e.push('caps');
 if(t.trueRegistered!==0||t.trueSends!==0||t.litDesks!==0||t.closed!==false||t.credentialTouched!==false)e.push('true-state');
 const b=s.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released','dispatched','connectedToTrueSource','flipped','closed','registered'])
  if(b[k]!==false)e.push('boundary:'+k);
 if(b.conclusion!==null||b.finalRuling!=='james')e.push('conclusion');
 if(s.executable!==false||s.ruling!==null)e.push('executable');
 if(!Array.isArray(s.scenes)||s.scenes.length!==105)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-registered-masked');
  if(!f.valid||f.matchedSteps!==13||f.exposed!==10||f.suppressed!==3||f.rowCount!==10||f.partialShardTransfer!==false||f.sent!==false||f.delivered!==false||f.persisted!==false||f.registered!==false||f.closed!==false||f.nextBatchUnlocked!==0||f.originalRetained!==true)e.push('full');
  const x=f.transfer||{};
  if(x.format!=='json'||x.rowCount!==10||x.chunkBytes!==512||x.reassembledOk!==true||x.shardCount!==Math.ceil(x.totalBytes/512)||f.shardMeta?.length!==x.shardCount)e.push('full-transfer');
  if(f.shardMeta?.some((m,i)=>m.index!==i||m.offset!==i*512))e.push('full-shard-meta');
  if(!g('unregistered-masked').valid||g('unregistered-masked').exposed!==13||g('unregistered-masked').transfer?.rowCount!==13)e.push('unregistered');
  if(!g('completed-masked').valid||g('completed-masked').exposed!==13)e.push('completed');
  if(!g('frontier-masked').valid||g('frontier-masked').exposed!==9||g('frontier-masked').suppressed!==4)e.push('frontier');
  if(!g('commander-full').valid||g('commander-full').rowCount!==13||g('commander-full').transfer?.reassembledOk!==true)e.push('commander-full');
  if(!g('commander-summary').valid||g('commander-summary').summary?.ready!==1||g('commander-summary').transfer?.rowCount!==1||g('commander-summary').transfer?.shardCount!==1)e.push('commander-summary');
  if(!g('james-summary').valid||g('james-summary').summary?.ready!=='<3'||g('james-summary').suppressedCells!==1||g('james-summary').transfer?.reassembledOk!==true)e.push('james-summary');
  for(const n of ['peer-s6-masked','format-jsonl','format-csv','format-tsv','full-format-csv','chunk-min','chunk-max','chunk-256','shuffled-arrival','output-fields-subset','k2-masked','destination-declared','rate-boundary','peer-s3-masked','full-chunk-min','full-shuffled','james-summary-csv','jsonl-chunk-min'])
   if(!g(n).valid||g(n).transfer?.reassembledOk!==true)e.push(n);
  if(g('chunk-max').transfer?.shardCount!==1)e.push('chunk-max-one-shard');
  if(!(g('chunk-min').transfer?.shardCount>g('full-registered-masked').transfer?.shardCount))e.push('chunk-min-more-shards');
  if(!g('partial-masked').valid||g('partial-masked').partialShardTransfer!==true||g('partial-masked').exposed!==0)e.push('partial');
  if(!g('partial-high-masked').valid||g('partial-high-masked').partialShardTransfer!==true||g('partial-high-masked').exposed!==3)e.push('partial-high');
  if(!g('verify-exact').valid||g('verify-exact').verify?.exact!==true||g('verify-exact').verify?.diffs?.length!==0)e.push('verify-exact');
  if(g('verify-checksum-tamper').verify?.exact!==false||!g('verify-checksum-tamper').verify?.diffs?.includes('totalChecksum'))e.push('verify-checksum-tamper');
  if(g('verify-shardcount-tamper').verify?.exact!==false||!g('verify-shardcount-tamper').verify?.diffs?.includes('shardCount'))e.push('verify-shardcount-tamper');
  if(g('verify-format-tamper').verify?.exact!==false||!g('verify-format-tamper').verify?.diffs?.includes('format'))e.push('verify-format-tamper');
  if(g('verify-extra-field').verify?.exact!==false||!g('verify-extra-field').verify?.diffs?.includes('extra:dedupeCode'))e.push('verify-extra-field');
  if(g('duplicate-idempotent').duplicateTransfers!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').transfer!==null||g('offline-queued').queued!==1)e.push('queued');
  for(const n of ['presented-missing-first','presented-missing-last','presented-duplicate-first','presented-corrupt-first','presented-extra-shard','presented-offset-drift','presented-truncated-last','presented-variant-unknown','shard-seat-blocked','self-approve-blocked','approver-james-blocked','approver-public-blocked','approval-conditional','approval-reject','audience-public-blocked','audience-unknown-blocked','self-share-blocked','full-to-peer-blocked','full-to-james-blocked','masked-to-james-blocked','masked-to-commander-blocked','summary-to-peer-blocked','level-invalid','mode-invalid','purpose-missing','shard-ref-missing','salt-ref-missing','salt-ref-not-name','salt-value-blocked','format-unknown','schema-missing-csv','schema-missing-tsv','chunk-too-small','chunk-too-large','chunk-non-integer','chunk-zero','destination-external','shard-payload-field-blocked','row-content-field-blocked','k-too-small','k-too-large','output-field-dedupe-blocked','output-field-letterref-blocked','output-field-evidence-blocked','output-field-payload-blocked','output-fields-empty','steps-missing','steps-empty','steps-over-cap','step-unknown','step-duplicate','summary-with-steps','verify-presented-missing','verify-presented-array','rate-over','ref-reuse','upstream-invalid','ack-blocked','true-send-blocked','delivered-claim-blocked','persist-claim-blocked','external-destination-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-sent','claim-delivered','claim-registered','claim-api-for-sale','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);
  if(!g('presented-missing-first').invalid?.includes('presented-missing-shard:0'))e.push('missing-named');
  if(!g('presented-duplicate-first').invalid?.includes('presented-duplicate-shard:0'))e.push('duplicate-named');
  if(!g('presented-corrupt-first').invalid?.includes('presented-corrupt-shard:0'))e.push('corrupt-named');
  if(!g('presented-extra-shard').invalid?.some(i=>i.startsWith('presented-extra-shard:')))e.push('extra-named');
  if(!g('presented-offset-drift').invalid?.includes('presented-offset-drift:1'))e.push('offset-named');
  if(!g('schema-missing-csv').invalid?.some(i=>i.startsWith('schema-required-for-untyped-format')))e.push('schema-named');}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--send','--shard','--convert','--decompress','--compress','--watermark','--strip','--redact','--decrypt','--encrypt','--verify-signature','--sign','--validate','--compare','--snapshot','--recover','--restore','--archive','--clone','--split','--transfer','--merge','--rollback','--upgrade','--migrate','--remind','--notify','--subscribe','--dispatch','--register','--close','--append','--light','--execute','--release','--delete','--audit','--export','--import','--query'];
 const hit=process.argv.slice(2).find(a=>bad.includes(a));
 if(hit){console.error('refused: '+hit+' (read-only precondition, executable=false)');process.exit(2);}
 const s=buildRegistrationShardTransfer();const errs=validateRegistrationShardTransfer(s);
 if(process.argv.includes('--write'))writeFileSync(join(here,'junshi-receipt-dispatch-registration-shard-transfer-precondition-status-2026-12-23.json'),JSON.stringify(s,null,1));
 console.log(JSON.stringify({slips:s.totals.slips,payloadReceipts:s.totals.payloadReceipts,expectedReceipts:41,scenes:s.scenes.length,totalFingerprint:s.totalFingerprint,errors:errs,executable:false}));
 process.exit(errs.length?1:0);}
