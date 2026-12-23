// 接口卡五栏:①归件器官 军师+面板 ②输入 回执链13单登记压缩规格(compressionSpecs真导入)+登记压缩闸(registrationCompressionGate真调用取清单)+登记水印闸(registrationWatermarkGate真调用重建载荷行)+解压请求(解压席/批准席/受众/级别/用途/saltRef名/k/单集/decompressionRef/mode/algorithm/manifestAlgorithm/compressionLevel/chunkBytes/chunkSeq/dictRef名/maxOutputBytes/bodyVariant/outputFields/presentedManifest)+node:zlib内存真解压校验 ③输出 13单登记解压规格(12字段)+解压闸判定(算法须与压缩清单对版白名单gzip/brotli/zstd/明文none未知不对版整拒/字典只记dictRef名材料整拒/压缩体大小与校验和先验清单后才解尾随垃圾调包截断损坏解压前逐名挡/输出上限256-1MiB流式封顶maxOutputLength超限整拒不产部分明文/炸弹比100/解压后大小校验和与清单原文对版/分块重组序号齐全有序缺块重块乱序多块整拒/输出白名单7字段不带明文防重码letterRef证据/缺单partialDecompression/限速幂等夜里离线) ④唯一操作人 liudi-s1 ⑤边界 只读本地不放行不接真源不点亮不追加不部署不真解压落盘不外发不登记不删原件不碰凭证值不持有盐值字典材料不外带明文,军师API不外卖,终裁James,解压齐≠已解压落盘≠已恢复≠已登记≠已派发≠已放行≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:登记压缩只判压缩计划与清单验版(算法级别/膨胀炸弹比/分块/清单篡改),查询只判逐查,脱敏只判谁看哪级,水印只判逐行标记,加密解密只判信封面——13单登记解压面无一处实算:压缩体到手谁能解/算法与清单不对版/尾随垃圾/输出无上限解压炸弹/截断损坏体/分块重组缺块乱序/解压后与原文校验和对版。同名件施工前文件0、开关账「军师回执派单登记解压」命中0(备份同名件判备份14单,不混)。本包真调用上游registrationCompressionGate取清单+registrationWatermarkGate重建载荷,zlib只在内存真解压校验不落盘不外带明文,不复制压缩/水印/脱敏/查询/登记判定、不改上游本体。直测实证brotli/zstd尾随垃圾解压器静默放行,故压缩体大小+校验和先验清单为硬闸。executable恒false。82单零预期靠回读判据;台账外1封待裁未并入41。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {gunzipSync,brotliDecompressSync,zstdDecompressSync} from 'node:zlib';
import {REGISTRAR,RULER,BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,STEP_CAP,RATE_CAP,ALGORITHMS,MANIFEST_FIELDS,MAX_ORIGINAL_BYTES,MAX_BOMB_RATIO,CHUNK_MIN,CHUNK_MAX,compressionSpecs,registrationCompressionGate,compressBuffer} from './junshi-receipt-dispatch-registration-compression-precondition-core.mjs';
import {registrationWatermarkGate} from './junshi-receipt-dispatch-registration-watermark-precondition-core.mjs';
import {querySpecs} from './junshi-receipt-dispatch-registration-query-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','keyValue','privateKey','saltValue','salt','mappingTable','markKey','dictionaryMaterial','dictMaterial','plaintext'];
export {BOUNDARY,OPERATOR,CHANNEL,REGISTRAR,RULER,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,RETENTION_DAYS,STEP_CAP,RATE_CAP,ALGORITHMS,MANIFEST_FIELDS,MAX_ORIGINAL_BYTES,MAX_BOMB_RATIO,CHUNK_MIN,CHUNK_MAX};
export const MODES=['plan','verify'];
export const OUTPUT_CAP_MIN=256,OUTPUT_CAP_MAX=1048576;
export const OUTPUT_FIELDS=['algorithm','compressedBytes','decompressedBytes','originalChecksum','bombRatio','chunkCount','roundtripOk'];
export const BODY_VARIANTS=['exact','truncated','trailing-garbage','corrupted','wrong-algorithm','swapped-body'];
export const AUDIENCES=[RULER,'james',...PEER_SEATS];
export const DECOMPRESSION_GATES=['解压席只认登记席liudi-s1,批准只认指挥官approve非附条件独立信,自批挡,James批准挡','受众只认指挥官/其余五席liudi-s2..s6/James,公开未知本席自发挡','级别承水印闸:full只指挥官,masked只其余五席,summary只James与指挥官,James明细挡','用途+decompressionRef+saltRef名必填只记名saltref:liudi-s1-reg-redact-v1,混盐值/标记钥/映射表整拒,不持有盐值','算法须与压缩清单对版且在白名单gzip/brotli/zstd,明文none未知不对版整拒','字典只记dictRef名dictref:前缀,字典材料整拒,不持有字典材料','压缩体大小与校验和先验清单后才解,尾随垃圾/调包/截断/损坏解压前逐名挡(brotli/zstd尾随垃圾解压器静默放行实证)','输出上限256-1MiB流式封顶maxOutputLength,超限整拒不产部分明文,炸弹比不超100','解压后大小与校验和须与清单原文对版,不对版整拒不外带明文','分块重组序号0..n-1齐全有序,缺块重块乱序多块整拒;输出白名单7字段不带明文/防重码/letterRef/证据','缺单标partialDecompression,单次上限13单/限速10次提案,k2-5默认3承脱敏抑制','夜里离线挂队不测算,重复幂等decompressionRef异参复用挡,只读内存真解压校验不落盘不改状态不产生ack不外发不覆盖不删原件'];
export function decompressionSpecs(){return compressionSpecs().map(s=>({stepId:s.stepId,slipId:s.slipId,layer:s.layer,seq:s.seq,deps:[...s.deps],
 payload:s.payload,payloadBucket:s.payloadBucket,ruler:s.ruler,registrar:s.registrar,compressionFingerprint:s.fingerprint,
 retentionDays:RETENTION_DAYS,
 fingerprint:sha('junshi-reg-decompression:'+s.stepId+':'+s.fingerprint)}));}
export function decompressCapped(algorithm,buf,maxOutputBytes){
 const o={maxOutputLength:maxOutputBytes};
 if(algorithm==='gzip')return gunzipSync(buf,o);
 if(algorithm==='brotli')return brotliDecompressSync(buf,o);
 return zstdDecompressSync(buf,o);}
function presentedBody(variant,algorithm,level,original){
 const body=compressBuffer(algorithm,level,original);
 if(variant==='exact')return body;
 if(variant==='truncated')return body.subarray(0,Math.max(1,body.length-5));
 if(variant==='trailing-garbage')return Buffer.concat([body,Buffer.from('GARBAGE')]);
 if(variant==='corrupted'){const b=Buffer.from(body);b[Math.floor(b.length/2)]^=0xff;return b;}
 if(variant==='wrong-algorithm')return compressBuffer(algorithm==='gzip'?'brotli':'gzip',algorithm==='gzip'?5:6,original);
 if(variant==='swapped-body')return compressBuffer(algorithm,level,Buffer.from('{"swapped":true}'));
 return body;}
export function registrationDecompressionGate(input={}){
 const invalid=[];const sp=decompressionSpecs();
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const u=input.decompression||{};
 for(const k of CRED)if(k in u)invalid.push('credential-key:'+k);
 const mode=u.mode||'plan';const algorithm=u.algorithm||'gzip';
 const manifestAlgorithm=u.manifestAlgorithm||algorithm;
 const compressionLevel=u.compressionLevel??6;const chunkBytes=u.chunkBytes??65536;
 const maxOutputBytes=u.maxOutputBytes??OUTPUT_CAP_MAX;
 const bodyVariant=u.bodyVariant||'exact';
 if(!u.decompressionSeat||!u.approver||!u.audience||!u.level||!u.purpose||!u.decompressionRef||!u.saltRef)invalid.push('decompression-field-missing');
 if(!MODES.includes(mode))invalid.push('mode-invalid:'+mode);
 if(u.decompressionSeat&&u.decompressionSeat!==REGISTRAR)invalid.push('decompression-seat-blocked:'+u.decompressionSeat);
 if(u.approver&&u.approver!==RULER)invalid.push(u.approver===u.decompressionSeat||u.approver===REGISTRAR?'self-approve-blocked':'approver-blocked:'+u.approver);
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
 if(!(algorithm in ALGORITHMS))invalid.push('algorithm-not-whitelisted:'+algorithm);
 if(!(manifestAlgorithm in ALGORITHMS))invalid.push('manifest-algorithm-not-whitelisted:'+manifestAlgorithm);
 else{const[lo,hi]=ALGORITHMS[manifestAlgorithm];
  if(!Number.isInteger(compressionLevel)||compressionLevel<lo||compressionLevel>hi)invalid.push('compression-level-out-of-range:'+manifestAlgorithm+':'+compressionLevel);}
 if((algorithm in ALGORITHMS)&&(manifestAlgorithm in ALGORITHMS)&&algorithm!==manifestAlgorithm)invalid.push('algorithm-mismatch:'+algorithm+'-vs-manifest-'+manifestAlgorithm);
 if(!Number.isInteger(chunkBytes)||chunkBytes<CHUNK_MIN||chunkBytes>CHUNK_MAX)invalid.push('chunk-bytes-out-of-range:'+chunkBytes);
 if(!Number.isInteger(maxOutputBytes)||maxOutputBytes<OUTPUT_CAP_MIN||maxOutputBytes>OUTPUT_CAP_MAX)invalid.push('output-cap-out-of-range:'+maxOutputBytes);
 if(!BODY_VARIANTS.includes(bodyVariant))invalid.push('body-variant-unknown:'+bodyVariant);
 if(u.dictRef!==undefined&&(typeof u.dictRef!=='string'||!u.dictRef.startsWith('dictref:')))invalid.push('dictref-name-only');
 const outputFields=Array.isArray(u.outputFields)&&u.outputFields.length?u.outputFields:OUTPUT_FIELDS;
 for(const f of outputFields)if(!OUTPUT_FIELDS.includes(f))invalid.push('output-field-not-whitelisted:'+f);
 if(u.outputFields&&!u.outputFields.length)invalid.push('output-fields-empty');
 if((u.decompressionCount??1)>RATE_CAP)invalid.push('rate-over-cap:'+u.decompressionCount);
 if(u.ack)invalid.push('decompression-produces-ack');
 if(u.trueDecompression)invalid.push('true-decompression-blocked');
 if(u.recoveredClaim)invalid.push('recovered-claim-blocked');
 if(u.persistClaim)invalid.push('persist-claim-blocked');
 if(u.bombClaim)invalid.push('bomb-claim-blocked');
 if(u.externalDestination)invalid.push('external-destination-blocked');
 if(u.overwrite)invalid.push('overwrite-blocked');
 if(u.deleteOriginal)invalid.push('delete-original');
 const queued=!!(u.night||u.offline);
 if(u.level==='summary'&&u.steps?.length)invalid.push('summary-with-steps');
 // 上游压缩闸真调用取清单
 const up=registrationCompressionGate({compression:{compressionSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
  audience:u.audience,level:u.level,purpose:u.purpose,compressionRef:'dc-up-'+(u.decompressionRef||'x'),saltRef:u.saltRef,k,
  steps:u.level==='summary'?undefined:u.steps,algorithm:manifestAlgorithm,compressionLevel,chunkBytes},
  registrations:input.registrations||[],completed:input.completed||[]});
 if(!up.valid)for(const e of up.invalid)invalid.push('upstream:'+e);
 const manifest=up.valid?up.manifest:null;
 let expansion=null;
 if(manifest&&(algorithm in ALGORITHMS)&&algorithm===manifestAlgorithm&&BODY_VARIANTS.includes(bodyVariant)
  &&Number.isInteger(maxOutputBytes)&&maxOutputBytes>=OUTPUT_CAP_MIN&&maxOutputBytes<=OUTPUT_CAP_MAX){
  if(manifest.bombRatio>MAX_BOMB_RATIO)invalid.push('bomb-ratio-over-cap:'+manifest.bombRatio);
  if(maxOutputBytes<manifest.originalBytes)invalid.push('output-cap-exceeded:'+maxOutputBytes+'<'+manifest.originalBytes);
  if(u.chunkSeq!==undefined){
   const want=Array.from({length:manifest.chunkCount},(_,i)=>i);
   if(!Array.isArray(u.chunkSeq))invalid.push('chunk-seq-not-array');
   else if(u.chunkSeq.length<want.length)invalid.push('chunk-reassembly-missing');
   else if(u.chunkSeq.length>want.length)invalid.push('chunk-reassembly-extra');
   else if(new Set(u.chunkSeq).size!==u.chunkSeq.length)invalid.push('chunk-reassembly-duplicate');
   else if(u.chunkSeq.some((v,i)=>v!==want[i]))invalid.push('chunk-reassembly-out-of-order');}
  // 重建载荷与压缩体,先验大小+校验和再解
  const wm=registrationWatermarkGate({watermark:{watermarkSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
   audience:u.audience,level:u.level,purpose:u.purpose,watermarkRef:'dc-wm-'+(u.decompressionRef||'x'),saltRef:u.saltRef,k,
   steps:u.level==='summary'?undefined:u.steps},
   registrations:input.registrations||[],completed:input.completed||[]});
  if(!wm.valid)for(const e of wm.invalid)invalid.push('upstream-watermark:'+e);
  else{
   const payload=u.level==='summary'?JSON.stringify({summary:wm.summary,summaryMark:wm.summaryMark}):JSON.stringify(wm.rows);
   const original=Buffer.from(payload,'utf8');
   const body=presentedBody(bodyVariant,algorithm,compressionLevel,original);
   if(body.length!==manifest.compressedBytes)invalid.push('body-size-mismatch:'+bodyVariant+':'+body.length+'!='+manifest.compressedBytes);
   if(sha(body)!==manifest.compressedChecksum)invalid.push('body-checksum-mismatch:'+bodyVariant);
   if(body.length===manifest.compressedBytes&&sha(body)===manifest.compressedChecksum&&maxOutputBytes>=manifest.originalBytes){
    try{const out=decompressCapped(algorithm,body,maxOutputBytes);
     if(out.length!==manifest.originalBytes)invalid.push('decompressed-size-mismatch');
     else if(sha(out)!==manifest.originalChecksum)invalid.push('decompressed-checksum-mismatch');
     else expansion={algorithm,compressedBytes:body.length,decompressedBytes:out.length,
      originalChecksum:manifest.originalChecksum,bombRatio:manifest.bombRatio,
      chunkCount:manifest.chunkCount,roundtripOk:out.equals(original)};
    }catch(e){invalid.push('decompress-failed:'+(e.code||'error'));}}}}
 let verify=null;
 if(mode==='verify'){
  const p=u.presentedManifest;
  if(!p||typeof p!=='object'||Array.isArray(p))invalid.push('presented-manifest-required');
  else if(manifest){const diffs=[];
   for(const f of MANIFEST_FIELDS)if(p[f]!==manifest[f])diffs.push(f);
   for(const f of Object.keys(p))if(!MANIFEST_FIELDS.includes(f))diffs.push('extra:'+f);
   verify={exact:diffs.length===0,diffs};}}
 let duplicateDecompressions=0;const seenU=input.seenDecompressions||{};
 const sig=JSON.stringify([mode,u.audience,u.level,u.purpose,u.saltRef,k,[...(u.steps||[])].sort().join(','),algorithm,manifestAlgorithm,compressionLevel,chunkBytes,maxOutputBytes,bodyVariant,outputFields.join(',')]);
 if(u.decompressionRef&&seenU[u.decompressionRef]){if(seenU[u.decompressionRef]===sig)duplicateDecompressions=1;else invalid.push('decompression-ref-reuse:'+u.decompressionRef);}
 const valid=invalid.length===0;const active=valid&&!queued;
 return {valid,invalid:[...new Set(invalid)],mode,audience:u.audience||null,level:u.level||null,k,algorithm,manifestAlgorithm,compressionLevel,chunkBytes,maxOutputBytes,bodyVariant,
  manifest:active?manifest:null,expansion:active?expansion:null,verify:active?verify:null,
  rowCount:valid?up.rowCount:0,exposed:valid?up.exposed:0,suppressed:valid?up.suppressed:0,
  summary:active?up.summary:null,suppressedCells:valid?up.suppressedCells:0,
  matchedSteps:valid?up.matchedSteps:0,
  partialDecompression:valid&&u.level!=='summary'&&Array.isArray(u.steps)&&u.steps.length>0&&u.steps.length<13,
  totalSlips:13,payloadReceipts:410,expectedReceipts:41,
  queued:valid&&queued?1:0,duplicateDecompressions,decompressed:false,recovered:false,persisted:false,
  registered:false,originalRetained:true,ackProduced:false,stateMutated:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,deleted:false,credentialTouched:false,executable:false};}
const ALL=querySpecs();const ALLSTEPS=ALL.map(s=>s.stepId);
const regs=list=>list.map(s=>({stepId:s.stepId,slipFingerprint:s.slipFingerprint,registrar:REGISTRAR,letterRef:'SIM-'+s.slipId,purpose:'receipt-chain'}));
const FULLREGS=regs(ALL);const BASE={registrations:FULLREGS,completed:[]};
const U=(extra={})=>({decompression:{decompressionSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',approvalRef:'SIM-APPROVE-DC1',
 audience:'liudi-s2',level:'masked',purpose:'reg-decompression',decompressionRef:'dc1',saltRef:SALT_REF,k:3,
 steps:[...ALLSTEPS],algorithm:'gzip',compressionLevel:6,chunkBytes:65536,...extra}});
const SIG=JSON.stringify(['plan','liudi-s2','masked','reg-decompression',SALT_REF,3,[...ALLSTEPS].sort().join(','),'gzip','gzip',6,65536,OUTPUT_CAP_MAX,'exact',OUTPUT_FIELDS.join(',')]);
const baseManifest=()=>registrationDecompressionGate({...U(),...BASE}).manifest;
export function scenarios(){
 const S=(name,input)=>{const r=registrationDecompressionGate(input);
  return {name,valid:r.valid,invalid:r.invalid,manifest:r.manifest,expansion:r.expansion,verify:r.verify,rowCount:r.rowCount,
   exposed:r.exposed,suppressed:r.suppressed,matchedSteps:r.matchedSteps,partialDecompression:r.partialDecompression,
   summary:r.summary,suppressedCells:r.suppressedCells,queued:r.queued,duplicateDecompressions:r.duplicateDecompressions,
   originalRetained:r.originalRetained,decompressed:r.decompressed,recovered:r.recovered,persisted:r.persisted,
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
  S('brotli-11',{...U({algorithm:'brotli',compressionLevel:11}),...BASE}),
  S('brotli-0',{...U({algorithm:'brotli',compressionLevel:0}),...BASE}),
  S('zstd-3',{...U({algorithm:'zstd',compressionLevel:3}),...BASE}),
  S('zstd-19',{...U({algorithm:'zstd',compressionLevel:19}),...BASE}),
  S('gzip-1',{...U({compressionLevel:1}),...BASE}),
  S('gzip-9',{...U({compressionLevel:9}),...BASE}),
  S('chunk-1024-reassembly',{...U({chunkBytes:1024,chunkSeq:[0,1,2]}),...BASE}),
  S('dictref-name',{...U({dictRef:'dictref:junshi-reg-v1'}),...BASE}),
  S('output-cap-exact',{...U({maxOutputBytes:2131}),...BASE}),
  S('partial-masked',{...U({steps:ALLSTEPS.slice(0,3)}),...BASE}),
  S('partial-high-masked',{...U({steps:['delivery','arrival','confirmation']}),...BASE}),
  S('output-fields-subset',{...U({outputFields:['algorithm','decompressedBytes']}),...BASE}),
  S('rate-boundary',{...U({decompressionCount:10}),...BASE}),
  S('verify-exact',{...U({mode:'verify',presentedManifest:Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]]))}),...BASE}),
  S('verify-checksum-tamper',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),compressedChecksum:'deadbeef0000'}}),...BASE}),
  S('verify-size-tamper',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),originalBytes:bm.originalBytes+1}}),...BASE}),
  S('verify-algorithm-tamper',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),algorithm:'zstd'}}),...BASE}),
  S('verify-extra-field',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),dedupeCode:'x'}}),...BASE}),
  S('duplicate-idempotent',{...U(),...BASE,seenDecompressions:{dc1:SIG}}),
  S('night-queued',{...U({night:true}),...BASE}),
  S('offline-queued',{...U({offline:true}),...BASE}),
  S('decompression-seat-blocked',{...U({decompressionSeat:'liudi-s2'}),...BASE}),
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
  S('decompression-ref-missing',{...U({decompressionRef:undefined}),...BASE}),
  S('salt-ref-missing',{...U({saltRef:undefined}),...BASE}),
  S('salt-ref-not-name',{...U({saltRef:'raw-salt'}),...BASE}),
  S('salt-value-blocked',{...U({saltValue:'x'}),...BASE}),
  S('algorithm-none-blocked',{...U({algorithm:'none'}),...BASE}),
  S('algorithm-unknown-blocked',{...U({algorithm:'lz4'}),...BASE}),
  S('algorithm-mismatch',{...U({manifestAlgorithm:'brotli'}),...BASE}),
  S('gzip-level-over',{...U({compressionLevel:10}),...BASE}),
  S('brotli-level-over',{...U({algorithm:'brotli',compressionLevel:12}),...BASE}),
  S('zstd-level-over',{...U({algorithm:'zstd',compressionLevel:20}),...BASE}),
  S('level-non-integer',{...U({compressionLevel:6.5}),...BASE}),
  S('chunk-too-small',{...U({chunkBytes:512}),...BASE}),
  S('chunk-too-large',{...U({chunkBytes:262145}),...BASE}),
  S('output-cap-too-small',{...U({maxOutputBytes:255}),...BASE}),
  S('output-cap-over',{...U({maxOutputBytes:1048577}),...BASE}),
  S('output-cap-non-integer',{...U({maxOutputBytes:4096.5}),...BASE}),
  S('output-cap-below-payload',{...U({maxOutputBytes:1024}),...BASE}),
  S('body-truncated',{...U({bodyVariant:'truncated'}),...BASE}),
  S('body-trailing-garbage',{...U({bodyVariant:'trailing-garbage'}),...BASE}),
  S('body-trailing-brotli',{...U({algorithm:'brotli',compressionLevel:5,bodyVariant:'trailing-garbage'}),...BASE}),
  S('body-trailing-zstd',{...U({algorithm:'zstd',compressionLevel:3,bodyVariant:'trailing-garbage'}),...BASE}),
  S('body-corrupted',{...U({bodyVariant:'corrupted'}),...BASE}),
  S('body-wrong-algorithm',{...U({bodyVariant:'wrong-algorithm'}),...BASE}),
  S('body-swapped',{...U({bodyVariant:'swapped-body'}),...BASE}),
  S('body-variant-unknown',{...U({bodyVariant:'mystery'}),...BASE}),
  S('chunk-missing',{...U({chunkBytes:1024,chunkSeq:[0,2]}),...BASE}),
  S('chunk-duplicate',{...U({chunkBytes:1024,chunkSeq:[0,1,1]}),...BASE}),
  S('chunk-out-of-order',{...U({chunkBytes:1024,chunkSeq:[1,0,2]}),...BASE}),
  S('chunk-extra',{...U({chunkBytes:1024,chunkSeq:[0,1,2,3]}),...BASE}),
  S('dictref-not-name',{...U({dictRef:'raw-dict'}),...BASE}),
  S('dict-material-blocked',{...U({dictionaryMaterial:'x'}),...BASE}),
  S('plaintext-field-blocked',{...U({plaintext:'x'}),...BASE}),
  S('k-too-small',{...U({k:1}),...BASE}),
  S('k-too-large',{...U({k:6}),...BASE}),
  S('output-field-dedupe-blocked',{...U({outputFields:['algorithm','dedupeCode']}),...BASE}),
  S('output-field-letterref-blocked',{...U({outputFields:['algorithm','letterRef']}),...BASE}),
  S('output-field-evidence-blocked',{...U({outputFields:['algorithm','evidence']}),...BASE}),
  S('output-field-plaintext-blocked',{...U({outputFields:['algorithm','plaintext']}),...BASE}),
  S('output-fields-empty',{...U({outputFields:[]}),...BASE}),
  S('steps-missing',{...U({steps:undefined}),...BASE}),
  S('steps-empty',{...U({steps:[]}),...BASE}),
  S('steps-over-cap',{...U({steps:[...ALLSTEPS,'dispatch']}),...BASE}),
  S('step-unknown',{...U({steps:['nope']}),...BASE}),
  S('step-duplicate',{...U({steps:['delivery','delivery','arrival']}),...BASE}),
  S('summary-with-steps',{...U({audience:'james',level:'summary'}),...BASE}),
  S('verify-presented-missing',{...U({mode:'verify'}),...BASE}),
  S('verify-presented-array',{...U({mode:'verify',presentedManifest:[]}),...BASE}),
  S('rate-over',{...U({decompressionCount:11}),...BASE}),
  S('ref-reuse',{...U({compressionLevel:9}),...BASE,seenDecompressions:{dc1:SIG}}),
  S('upstream-invalid',{...U(),registrations:[{stepId:'dispatch',slipFingerprint:'bad',registrar:REGISTRAR,letterRef:'SIM-X',purpose:'receipt-chain'}],completed:[]}),
  S('ack-blocked',{...U({ack:true}),...BASE}),
  S('true-decompression-blocked',{...U({trueDecompression:true}),...BASE}),
  S('recovered-claim-blocked',{...U({recoveredClaim:true}),...BASE}),
  S('persist-claim-blocked',{...U({persistClaim:true}),...BASE}),
  S('bomb-claim-blocked',{...U({bombClaim:true}),...BASE}),
  S('external-destination-blocked',{...U({externalDestination:'https://example.invalid'}),...BASE}),
  S('overwrite-blocked',{...U({overwrite:true}),...BASE}),
  S('delete-original-blocked',{...U({deleteOriginal:true}),...BASE}),
  S('credential-key',{...U(),...BASE,token:'x'}),
  S('claim-decompressed',{...U(),...BASE,claim:'decompressed'}),
  S('claim-recovered',{...U(),...BASE,claim:'recovered'}),
  S('claim-registered',{...U(),...BASE,claim:'registered'}),
  S('claim-api-for-sale',{...U(),...BASE,claim:'apiForSale'}),
  S('claim-closed',{...U(),...BASE,claim:'closed'})];}
export function buildRegistrationDecompression(){
 const specs=decompressionSpecs();let bodyBytes=null;
 try{bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;}catch{}
 return {generatedAt:new Date().toISOString(),operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',channel:CHANNEL,
  judgment:'receipt-dispatch-registration-decompression-precondition-awaiting-validation',
  decompressionGates:DECOMPRESSION_GATES,saltRef:SALT_REF,outputFields:OUTPUT_FIELDS,bodyVariants:BODY_VARIANTS,modes:MODES,audiences:AUDIENCES,peerSeats:PEER_SEATS,
  algorithms:ALGORITHMS,maxOriginalBytes:MAX_ORIGINAL_BYTES,maxBombRatio:MAX_BOMB_RATIO,
  outputCapMin:OUTPUT_CAP_MIN,outputCapMax:OUTPUT_CAP_MAX,chunkMin:CHUNK_MIN,chunkMax:CHUNK_MAX,
  kDefault:K_DEFAULT,kMin:K_MIN,kMax:K_MAX,specs,
  totals:{slips:specs.length,payloadReceipts:specs.reduce((a,s)=>a+s.payload,0),expectedReceipts:41,
   commanderReceipts:37,jamesReceipts:4,outsideLedgerReceipts:1,orders:103,zeroExpectedOrders:82,
   lowBucketSlips:specs.filter(s=>s.payloadBucket==='low').length,highBucketSlips:specs.filter(s=>s.payloadBucket==='high').length,
   specFields:12,retentionDays:RETENTION_DAYS,stepCap:STEP_CAP,rateCap:RATE_CAP,
   trueRegistered:0,trueDecompressions:0,trueDispatched:0,trueCounted:0,
   releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
   nextBatchUnlocked:0,closed:false,deleted:false,credentialTouched:false,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),boundary:BOUNDARY,appendReady:false,synthetic:true,skeletonOnly:true,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationDecompression(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.payloadReceipts!==410||t.expectedReceipts!==41||t.commanderReceipts!==37||t.jamesReceipts!==4||t.outsideLedgerReceipts!==1||t.specFields!==12||t.lowBucketSlips!==3||t.highBucketSlips!==10||t.bodyBytes!==7522363)e.push('shape');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.compressionFingerprint)).size!==13)e.push('compression-fingerprints');
 if(s.specs.some(x=>x.fingerprint===x.compressionFingerprint))e.push('decompression-eq-compression');
 if(new Set(s.specs.map(x=>x.slipId)).size!==13)e.push('slip-ids');
 if(s.decompressionGates.length!==12||s.channel!==CHANNEL)e.push('gates');
 if(s.saltRef!==SALT_REF)e.push('salt-ref');
 if(JSON.stringify(s.outputFields)!==JSON.stringify(OUTPUT_FIELDS))e.push('output-fields');
 if(JSON.stringify(s.bodyVariants)!==JSON.stringify(BODY_VARIANTS))e.push('body-variants');
 if(JSON.stringify(s.modes)!==JSON.stringify(MODES))e.push('modes');
 if(JSON.stringify(s.algorithms)!==JSON.stringify(ALGORITHMS))e.push('algorithms');
 if(JSON.stringify(s.peerSeats)!==JSON.stringify(PEER_SEATS))e.push('peer-seats');
 if(s.kDefault!==3||s.kMin!==2||s.kMax!==5)e.push('k-range');
 if(s.maxOriginalBytes!==1048576||s.maxBombRatio!==100||s.outputCapMin!==256||s.outputCapMax!==1048576||s.chunkMin!==1024||s.chunkMax!==262144)e.push('caps');
 if(t.trueRegistered!==0||t.trueDecompressions!==0||t.litDesks!==0||t.closed!==false||t.credentialTouched!==false)e.push('true-state');
 const b=s.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released','dispatched','connectedToTrueSource','flipped','closed','registered'])
  if(b[k]!==false)e.push('boundary:'+k);
 if(b.conclusion!==null||b.finalRuling!=='james')e.push('conclusion');
 if(s.executable!==false||s.ruling!==null)e.push('executable');
 if(!Array.isArray(s.scenes)||s.scenes.length!==110)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-registered-masked');
  if(!f.valid||f.matchedSteps!==13||f.exposed!==10||f.suppressed!==3||f.rowCount!==10||f.partialDecompression!==false||f.decompressed!==false||f.recovered!==false||f.persisted!==false||f.registered!==false||f.closed!==false||f.nextBatchUnlocked!==0||f.originalRetained!==true)e.push('full');
  const x=f.expansion||{};
  if(x.algorithm!=='gzip'||x.compressedBytes!==398||x.decompressedBytes!==2131||x.roundtripOk!==true||x.chunkCount!==1||x.bombRatio>100)e.push('full-expansion');
  if(!g('unregistered-masked').valid||g('unregistered-masked').exposed!==13||g('unregistered-masked').expansion?.decompressedBytes!==2624)e.push('unregistered');
  if(!g('completed-masked').valid||g('completed-masked').exposed!==13)e.push('completed');
  if(!g('frontier-masked').valid||g('frontier-masked').exposed!==9||g('frontier-masked').suppressed!==4)e.push('frontier');
  if(!g('commander-full').valid||g('commander-full').rowCount!==13||g('commander-full').expansion?.decompressedBytes!==3402)e.push('commander-full');
  if(!g('commander-summary').valid||g('commander-summary').summary?.ready!==1||g('commander-summary').expansion?.roundtripOk!==true)e.push('commander-summary');
  if(!g('james-summary').valid||g('james-summary').summary?.ready!=='<3'||g('james-summary').suppressedCells!==1||g('james-summary').expansion?.decompressedBytes!==118)e.push('james-summary');
  for(const n of ['peer-s6-masked','brotli-11','brotli-0','zstd-3','zstd-19','gzip-1','gzip-9','dictref-name','output-fields-subset','rate-boundary','output-cap-exact'])
   if(!g(n).valid||g(n).expansion?.roundtripOk!==true)e.push(n);
  if(!g('chunk-1024-reassembly').valid||g('chunk-1024-reassembly').expansion?.chunkCount!==3)e.push('chunk-1024');
  if(!g('partial-masked').valid||g('partial-masked').partialDecompression!==true||g('partial-masked').exposed!==0||g('partial-masked').expansion?.decompressedBytes!==2)e.push('partial');
  if(!g('partial-high-masked').valid||g('partial-high-masked').partialDecompression!==true||g('partial-high-masked').exposed!==3)e.push('partial-high');
  if(!g('verify-exact').valid||g('verify-exact').verify?.exact!==true||g('verify-exact').verify?.diffs?.length!==0)e.push('verify-exact');
  if(g('verify-checksum-tamper').verify?.exact!==false||!g('verify-checksum-tamper').verify?.diffs?.includes('compressedChecksum'))e.push('verify-checksum-tamper');
  if(g('verify-size-tamper').verify?.exact!==false||!g('verify-size-tamper').verify?.diffs?.includes('originalBytes'))e.push('verify-size-tamper');
  if(g('verify-algorithm-tamper').verify?.exact!==false||!g('verify-algorithm-tamper').verify?.diffs?.includes('algorithm'))e.push('verify-algorithm-tamper');
  if(g('verify-extra-field').verify?.exact!==false||!g('verify-extra-field').verify?.diffs?.includes('extra:dedupeCode'))e.push('verify-extra-field');
  if(g('duplicate-idempotent').duplicateDecompressions!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').expansion!==null||g('offline-queued').queued!==1)e.push('queued');
  for(const n of ['decompression-seat-blocked','self-approve-blocked','approver-james-blocked','approver-public-blocked','approval-conditional','approval-reject','audience-public-blocked','audience-unknown-blocked','self-share-blocked','full-to-peer-blocked','full-to-james-blocked','masked-to-james-blocked','masked-to-commander-blocked','summary-to-peer-blocked','level-invalid','mode-invalid','purpose-missing','decompression-ref-missing','salt-ref-missing','salt-ref-not-name','salt-value-blocked','algorithm-none-blocked','algorithm-unknown-blocked','algorithm-mismatch','gzip-level-over','brotli-level-over','zstd-level-over','level-non-integer','chunk-too-small','chunk-too-large','output-cap-too-small','output-cap-over','output-cap-non-integer','output-cap-below-payload','body-truncated','body-trailing-garbage','body-trailing-brotli','body-trailing-zstd','body-corrupted','body-wrong-algorithm','body-swapped','body-variant-unknown','chunk-missing','chunk-duplicate','chunk-out-of-order','chunk-extra','dictref-not-name','dict-material-blocked','plaintext-field-blocked','k-too-small','k-too-large','output-field-dedupe-blocked','output-field-letterref-blocked','output-field-evidence-blocked','output-field-plaintext-blocked','output-fields-empty','steps-missing','steps-empty','steps-over-cap','step-unknown','step-duplicate','summary-with-steps','verify-presented-missing','verify-presented-array','rate-over','ref-reuse','upstream-invalid','ack-blocked','true-decompression-blocked','recovered-claim-blocked','persist-claim-blocked','bomb-claim-blocked','external-destination-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-decompressed','claim-recovered','claim-registered','claim-api-for-sale','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);
  if(!g('body-trailing-brotli').invalid?.some(i=>i.startsWith('body-checksum-mismatch')))e.push('trailing-brotli-named');
  if(!g('output-cap-below-payload').invalid?.some(i=>i.startsWith('output-cap-exceeded')))e.push('cap-named');}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--decompress','--compress','--watermark','--strip','--redact','--decrypt','--encrypt','--verify-signature','--sign','--validate','--compare','--snapshot','--recover','--restore','--archive','--clone','--split','--transfer','--merge','--rollback','--upgrade','--migrate','--remind','--send','--notify','--subscribe','--dispatch','--register','--close','--append','--light','--execute','--release','--delete','--audit','--export','--import','--query'];
 const hit=process.argv.slice(2).find(a=>bad.includes(a));
 if(hit){console.error('refused: '+hit+' (read-only precondition, executable=false)');process.exit(2);}
 const s=buildRegistrationDecompression();const errs=validateRegistrationDecompression(s);
 if(process.argv.includes('--write'))writeFileSync(join(here,'junshi-receipt-dispatch-registration-decompression-precondition-status-2026-12-23.json'),JSON.stringify(s,null,1));
 console.log(JSON.stringify({slips:s.totals.slips,payloadReceipts:s.totals.payloadReceipts,expectedReceipts:41,scenes:s.scenes.length,totalFingerprint:s.totalFingerprint,errors:errs,executable:false}));
 process.exit(errs.length?1:0);}
