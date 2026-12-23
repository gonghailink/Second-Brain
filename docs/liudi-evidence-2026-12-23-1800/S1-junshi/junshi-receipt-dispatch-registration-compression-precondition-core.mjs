// 接口卡五栏:①归件器官 军师+面板 ②输入 回执链13单登记水印规格(watermarkSpecs真导入)+登记水印闸(registrationWatermarkGate真调用取full/masked/summary视图行与标记)+压缩请求(压缩席/批准席/受众/级别/用途/saltRef名/k/单集/compressionRef/mode/algorithm/compressionLevel/chunkBytes/dictRef名/manifestFields/presentedManifest)+node:zlib内存压缩真算字节数与往返校验 ③输出 13单登记压缩规格(12字段)+压缩闸判定(算法白名单gzip/brotli/zstd与级别范围/明文none降级整拒/字典只记dictRef名材料整拒/原文与压缩体校验和绑定清单/膨胀上限1.1倍加64B帧头容差/解压炸弹比100与原文1MiB上限/分块1024-262144与块数/清单白名单7字段防防重码letterRef证据明文混入/呈递清单篡改逐项检出/缺单partialCompression/限速幂等夜里离线) ④唯一操作人 liudi-s1 ⑤边界 只读本地不放行不接真源不点亮不追加不部署不真压缩落盘不外发不登记不删原件不碰凭证值不持有盐值字典材料,军师API不外卖,终裁James,压缩齐≠已压缩落盘≠已省空间≠已登记≠已派发≠已放行≠已销账≠下批解锁,待指挥官验收不自销账
// 真缺口:登记查询只判逐查返回、导出只判整批出包、脱敏只判谁看哪级、水印只判逐行标记溯源、加密解密只判信封面——13单登记压缩面无一处实算:算法级别/膨胀与炸弹比/分块/清单篡改检出。同名件施工前文件0、开关账「军师回执派单登记压缩」命中0(ERP/备份/套餐同名件判各自13/14单,不混)。本包真调用上游registrationWatermarkGate取视图行,zlib只在内存真算不落盘,不复制水印/脱敏/查询/登记判定、不改上游本体。executable恒false。82单零预期靠回读判据;台账外1封待裁未并入41。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {gzipSync,gunzipSync,brotliCompressSync,brotliDecompressSync,zstdCompressSync,zstdDecompressSync,constants as ZC} from 'node:zlib';
import {REGISTRAR,RULER,BOUNDARY,OPERATOR,CHANNEL,RETENTION_DAYS} from './junshi-receipt-dispatch-registration-precondition-core.mjs';
import {querySpecs} from './junshi-receipt-dispatch-registration-query-precondition-core.mjs';
import {watermarkSpecs,registrationWatermarkGate,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,MARK_FIELDS} from './junshi-receipt-dispatch-registration-watermark-precondition-core.mjs';
import {STEP_CAP,RATE_CAP} from './junshi-receipt-dispatch-registration-decryption-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount','keyValue','privateKey','saltValue','salt','mappingTable','markKey','dictionaryMaterial','dictMaterial','plaintext'];
export {BOUNDARY,OPERATOR,CHANNEL,REGISTRAR,RULER,SALT_REF,PEER_SEATS,K_DEFAULT,K_MIN,K_MAX,MARK_FIELDS,RETENTION_DAYS,STEP_CAP,RATE_CAP};
export const MODES=['plan','verify'];
export const ALGORITHMS={gzip:[1,9],brotli:[0,11],zstd:[1,19]};
export const MAX_ORIGINAL_BYTES=1048576,MAX_EXPANSION_RATIO=1.1,FRAME_TOLERANCE=64,MAX_BOMB_RATIO=100;
export const CHUNK_MIN=1024,CHUNK_MAX=262144;
export const MANIFEST_FIELDS=['algorithm','compressionLevel','originalBytes','compressedBytes','originalChecksum','compressedChecksum','chunkCount'];
export const AUDIENCES=[RULER,'james',...PEER_SEATS];
export const COMPRESSION_GATES=['压缩席只认登记席liudi-s1,批准只认指挥官approve非附条件独立信,自批挡,James批准挡','受众只认指挥官/其余五席liudi-s2..s6/James,公开未知本席自发挡','级别承水印闸:full只指挥官,masked只其余五席,summary只James与指挥官,James明细挡','用途+compressionRef+saltRef名必填只记名saltref:liudi-s1-reg-redact-v1,混盐值/标记钥/映射表整拒,不持有盐值','算法白名单gzip/brotli/zstd与级别范围gzip1-9/brotli0-11/zstd1-19,明文none与未知算法降级整拒','字典只记dictRef名dictref:前缀,字典材料整拒,不持有字典材料','原文与压缩体校验和绑定清单,呈递清单逐项重算对版篡改逐名挡','膨胀上限压缩体不超原文1.1倍加64字节帧头容差,小载荷膨胀超限整拒不冒充省空间','解压炸弹比上限原文/压缩体不超100且原文不超1MiB,超限整拒','清单载荷白名单7字段,不带防重码/letterRef/证据/明文,分块1024-262144字节块数向上取整','缺单标partialCompression,单次上限13单/限速10次提案,k2-5默认3承脱敏抑制','夜里离线挂队不测算,重复幂等compressionRef异参复用挡,只读内存真算不落盘不改状态不产生ack不外发不覆盖不删原件'];
export function compressionSpecs(){return watermarkSpecs().map(s=>({stepId:s.stepId,slipId:s.slipId,layer:s.layer,seq:s.seq,deps:[...s.deps],
 payload:s.payload,payloadBucket:s.payloadBucket,ruler:s.ruler,registrar:s.registrar,watermarkFingerprint:s.fingerprint,
 retentionDays:RETENTION_DAYS,
 fingerprint:sha('junshi-reg-compression:'+s.stepId+':'+s.fingerprint)}));}
export function compressBuffer(algorithm,level,buf){
 if(algorithm==='gzip')return gzipSync(buf,{level,mtime:0});
 if(algorithm==='brotli')return brotliCompressSync(buf,{params:{[ZC.BROTLI_PARAM_QUALITY]:level}});
 return zstdCompressSync(buf,{params:{[ZC.ZSTD_c_compressionLevel]:level}});}
export function decompressBuffer(algorithm,buf){
 if(algorithm==='gzip')return gunzipSync(buf);
 if(algorithm==='brotli')return brotliDecompressSync(buf);
 return zstdDecompressSync(buf);}
export function manifestFor(algorithm,compressionLevel,payload,chunkBytes){
 const original=Buffer.from(payload,'utf8');const compressed=compressBuffer(algorithm,compressionLevel,original);
 const roundtrip=decompressBuffer(algorithm,compressed);
 return {algorithm,compressionLevel,originalBytes:original.length,compressedBytes:compressed.length,
  originalChecksum:sha(original),compressedChecksum:sha(compressed),
  chunkCount:Math.max(1,Math.ceil(original.length/chunkBytes)),
  ratio:original.length?+(compressed.length/original.length).toFixed(4):0,
  bombRatio:compressed.length?+(original.length/compressed.length).toFixed(2):0,
  roundtripOk:roundtrip.equals(original)};}
export function registrationCompressionGate(input={}){
 const invalid=[];const sp=compressionSpecs();
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const u=input.compression||{};
 for(const k of CRED)if(k in u)invalid.push('credential-key:'+k);
 const mode=u.mode||'plan';const algorithm=u.algorithm||'gzip';
 const compressionLevel=u.compressionLevel??6;const chunkBytes=u.chunkBytes??65536;
 if(!u.compressionSeat||!u.approver||!u.audience||!u.level||!u.purpose||!u.compressionRef||!u.saltRef)invalid.push('compression-field-missing');
 if(!MODES.includes(mode))invalid.push('mode-invalid:'+mode);
 if(u.compressionSeat&&u.compressionSeat!==REGISTRAR)invalid.push('compression-seat-blocked:'+u.compressionSeat);
 if(u.approver&&u.approver!==RULER)invalid.push(u.approver===u.compressionSeat||u.approver===REGISTRAR?'self-approve-blocked':'approver-blocked:'+u.approver);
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
 else{const[lo,hi]=ALGORITHMS[algorithm];
  if(!Number.isInteger(compressionLevel)||compressionLevel<lo||compressionLevel>hi)invalid.push('compression-level-out-of-range:'+algorithm+':'+compressionLevel);}
 if(!Number.isInteger(chunkBytes)||chunkBytes<CHUNK_MIN||chunkBytes>CHUNK_MAX)invalid.push('chunk-bytes-out-of-range:'+chunkBytes);
 if(u.dictRef!==undefined&&(typeof u.dictRef!=='string'||!u.dictRef.startsWith('dictref:')))invalid.push('dictref-name-only');
 const manifestFields=Array.isArray(u.manifestFields)&&u.manifestFields.length?u.manifestFields:MANIFEST_FIELDS;
 for(const f of manifestFields)if(!MANIFEST_FIELDS.includes(f))invalid.push('manifest-field-not-whitelisted:'+f);
 if(u.manifestFields&&!u.manifestFields.length)invalid.push('manifest-fields-empty');
 if((u.compressionCount??1)>RATE_CAP)invalid.push('rate-over-cap:'+u.compressionCount);
 if(u.ack)invalid.push('compression-produces-ack');
 if(u.trueCompression)invalid.push('true-compression-blocked');
 if(u.persistClaim)invalid.push('persist-claim-blocked');
 if(u.spaceSavedClaim)invalid.push('space-saved-claim-blocked');
 if(u.bombClaim)invalid.push('bomb-claim-blocked');
 if(u.externalDestination)invalid.push('external-destination-blocked');
 if(u.overwrite)invalid.push('overwrite-blocked');
 if(u.deleteOriginal)invalid.push('delete-original');
 const queued=!!(u.night||u.offline);
 if(u.level==='summary'&&u.steps?.length)invalid.push('summary-with-steps');
 // 上游水印视图真调用
 const up=registrationWatermarkGate({watermark:{watermarkSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',
  audience:u.audience,level:u.level,purpose:u.purpose,watermarkRef:'cp-up-'+(u.compressionRef||'x'),saltRef:u.saltRef,k,
  steps:u.level==='summary'?undefined:u.steps},
  registrations:input.registrations||[],completed:input.completed||[]});
 if(!up.valid)for(const e of up.invalid)invalid.push('upstream:'+e);
 let manifest=null;
 if(up.valid&&(algorithm in ALGORITHMS)&&Number.isInteger(compressionLevel)&&Number.isInteger(chunkBytes)&&chunkBytes>=CHUNK_MIN&&chunkBytes<=CHUNK_MAX){
  const payload=u.level==='summary'?JSON.stringify({summary:up.summary,summaryMark:up.summaryMark}):JSON.stringify(up.rows);
  try{manifest=manifestFor(algorithm,compressionLevel,payload,chunkBytes);}catch{invalid.push('compress-failed');}
  if(manifest){
   if(!manifest.roundtripOk)invalid.push('roundtrip-mismatch');
   if(manifest.originalBytes>MAX_ORIGINAL_BYTES)invalid.push('original-over-cap:'+manifest.originalBytes);
   if(manifest.compressedBytes>manifest.originalBytes*MAX_EXPANSION_RATIO+FRAME_TOLERANCE)invalid.push('expansion-over-cap');
   if(manifest.bombRatio>MAX_BOMB_RATIO)invalid.push('bomb-ratio-over-cap:'+manifest.bombRatio);}}
 let verify=null;
 if(mode==='verify'){
  const p=u.presentedManifest;
  if(!p||typeof p!=='object'||Array.isArray(p))invalid.push('presented-manifest-required');
  else if(manifest){const diffs=[];
   for(const f of MANIFEST_FIELDS)if(p[f]!==manifest[f])diffs.push(f);
   for(const f of Object.keys(p))if(!MANIFEST_FIELDS.includes(f))diffs.push('extra:'+f);
   verify={exact:diffs.length===0,diffs};}}
 let duplicateCompressions=0;const seenU=input.seenCompressions||{};
 const sig=JSON.stringify([mode,u.audience,u.level,u.purpose,u.saltRef,k,[...(u.steps||[])].sort().join(','),algorithm,compressionLevel,chunkBytes,manifestFields.join(',')]);
 if(u.compressionRef&&seenU[u.compressionRef]){if(seenU[u.compressionRef]===sig)duplicateCompressions=1;else invalid.push('compression-ref-reuse:'+u.compressionRef);}
 const valid=invalid.length===0;const active=valid&&!queued;
 return {valid,invalid:[...new Set(invalid)],mode,audience:u.audience||null,level:u.level||null,k,algorithm,compressionLevel,chunkBytes,
  manifest:active?manifest:null,verify:active?verify:null,
  rowCount:valid?up.rowCount:0,exposed:valid?up.exposed:0,suppressed:valid?up.suppressed:0,
  summary:active?up.summary:null,suppressedCells:valid?up.suppressedCells:0,
  matchedSteps:valid?up.matchedSteps:0,
  partialCompression:valid&&u.level!=='summary'&&Array.isArray(u.steps)&&u.steps.length>0&&u.steps.length<13,
  totalSlips:13,payloadReceipts:410,expectedReceipts:41,
  queued:valid&&queued?1:0,duplicateCompressions,compressed:false,persisted:false,spaceSaved:false,
  registered:false,originalRetained:true,ackProduced:false,stateMutated:false,
  dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,deleted:false,credentialTouched:false,executable:false};}
const ALL=querySpecs();const ALLSTEPS=ALL.map(s=>s.stepId);
const regs=list=>list.map(s=>({stepId:s.stepId,slipFingerprint:s.slipFingerprint,registrar:REGISTRAR,letterRef:'SIM-'+s.slipId,purpose:'receipt-chain'}));
const FULLREGS=regs(ALL);const BASE={registrations:FULLREGS,completed:[]};
const U=(extra={})=>({compression:{compressionSeat:REGISTRAR,approver:RULER,approvalDecision:'approve',approvalRef:'SIM-APPROVE-CP1',
 audience:'liudi-s2',level:'masked',purpose:'reg-compression',compressionRef:'cp1',saltRef:SALT_REF,k:3,
 steps:[...ALLSTEPS],algorithm:'gzip',compressionLevel:6,chunkBytes:65536,...extra}});
const SIG=JSON.stringify(['plan','liudi-s2','masked','reg-compression',SALT_REF,3,[...ALLSTEPS].sort().join(','),'gzip',6,65536,MANIFEST_FIELDS.join(',')]);
const baseManifest=()=>registrationCompressionGate({...U(),...BASE}).manifest;
export function scenarios(){
 const S=(name,input)=>{const r=registrationCompressionGate(input);
  return {name,valid:r.valid,invalid:r.invalid,manifest:r.manifest,verify:r.verify,rowCount:r.rowCount,
   exposed:r.exposed,suppressed:r.suppressed,matchedSteps:r.matchedSteps,partialCompression:r.partialCompression,
   summary:r.summary,suppressedCells:r.suppressedCells,queued:r.queued,duplicateCompressions:r.duplicateCompressions,
   originalRetained:r.originalRetained,compressed:r.compressed,persisted:r.persisted,spaceSaved:r.spaceSaved,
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
  S('chunk-1024',{...U({chunkBytes:1024}),...BASE}),
  S('dictref-name',{...U({dictRef:'dictref:junshi-reg-v1'}),...BASE}),
  S('partial-masked',{...U({steps:ALLSTEPS.slice(0,3)}),...BASE}),
  S('partial-high-masked',{...U({steps:['delivery','arrival','confirmation']}),...BASE}),
  S('manifest-fields-subset',{...U({manifestFields:['algorithm','originalBytes']}),...BASE}),
  S('rate-boundary',{...U({compressionCount:10}),...BASE}),
  S('verify-exact',{...U({mode:'verify',presentedManifest:Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]]))}),...BASE}),
  S('verify-checksum-tamper',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),originalChecksum:'deadbeef0000'}}),...BASE}),
  S('verify-size-tamper',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),compressedBytes:bm.compressedBytes+1}}),...BASE}),
  S('verify-algorithm-tamper',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),algorithm:'zstd'}}),...BASE}),
  S('verify-extra-field',{...U({mode:'verify',presentedManifest:{...Object.fromEntries(MANIFEST_FIELDS.map(f=>[f,bm[f]])),dedupeCode:'x'}}),...BASE}),
  S('duplicate-idempotent',{...U(),...BASE,seenCompressions:{cp1:SIG}}),
  S('night-queued',{...U({night:true}),...BASE}),
  S('offline-queued',{...U({offline:true}),...BASE}),
  S('compression-seat-blocked',{...U({compressionSeat:'liudi-s2'}),...BASE}),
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
  S('compression-ref-missing',{...U({compressionRef:undefined}),...BASE}),
  S('salt-ref-missing',{...U({saltRef:undefined}),...BASE}),
  S('salt-ref-not-name',{...U({saltRef:'raw-salt'}),...BASE}),
  S('salt-value-blocked',{...U({saltValue:'x'}),...BASE}),
  S('algorithm-none-blocked',{...U({algorithm:'none'}),...BASE}),
  S('algorithm-unknown-blocked',{...U({algorithm:'lz4'}),...BASE}),
  S('gzip-level-over',{...U({compressionLevel:10}),...BASE}),
  S('gzip-level-zero',{...U({compressionLevel:0}),...BASE}),
  S('brotli-level-over',{...U({algorithm:'brotli',compressionLevel:12}),...BASE}),
  S('zstd-level-over',{...U({algorithm:'zstd',compressionLevel:20}),...BASE}),
  S('level-non-integer',{...U({compressionLevel:6.5}),...BASE}),
  S('chunk-too-small',{...U({chunkBytes:512}),...BASE}),
  S('chunk-too-large',{...U({chunkBytes:262145}),...BASE}),
  S('chunk-non-integer',{...U({chunkBytes:1024.5}),...BASE}),
  S('dictref-not-name',{...U({dictRef:'raw-dict'}),...BASE}),
  S('dict-material-blocked',{...U({dictionaryMaterial:'x'}),...BASE}),
  S('plaintext-field-blocked',{...U({plaintext:'x'}),...BASE}),
  S('k-too-small',{...U({k:1}),...BASE}),
  S('k-too-large',{...U({k:6}),...BASE}),
  S('manifest-field-dedupe-blocked',{...U({manifestFields:['algorithm','dedupeCode']}),...BASE}),
  S('manifest-field-letterref-blocked',{...U({manifestFields:['algorithm','letterRef']}),...BASE}),
  S('manifest-field-evidence-blocked',{...U({manifestFields:['algorithm','evidence']}),...BASE}),
  S('manifest-field-empty-blocked',{...U({manifestFields:['algorithm','']}),...BASE}),
  S('manifest-fields-empty',{...U({manifestFields:[]}),...BASE}),
  S('steps-missing',{...U({steps:undefined}),...BASE}),
  S('steps-empty',{...U({steps:[]}),...BASE}),
  S('steps-over-cap',{...U({steps:[...ALLSTEPS,'dispatch']}),...BASE}),
  S('step-unknown',{...U({steps:['nope']}),...BASE}),
  S('step-duplicate',{...U({steps:['delivery','delivery','arrival']}),...BASE}),
  S('summary-with-steps',{...U({audience:'james',level:'summary'}),...BASE}),
  S('verify-presented-missing',{...U({mode:'verify'}),...BASE}),
  S('verify-presented-array',{...U({mode:'verify',presentedManifest:[]}),...BASE}),
  S('rate-over',{...U({compressionCount:11}),...BASE}),
  S('ref-reuse',{...U({compressionLevel:9}),...BASE,seenCompressions:{cp1:SIG}}),
  S('upstream-invalid',{...U(),registrations:[{stepId:'dispatch',slipFingerprint:'bad',registrar:REGISTRAR,letterRef:'SIM-X',purpose:'receipt-chain'}],completed:[]}),
  S('ack-blocked',{...U({ack:true}),...BASE}),
  S('true-compression-blocked',{...U({trueCompression:true}),...BASE}),
  S('persist-claim-blocked',{...U({persistClaim:true}),...BASE}),
  S('space-saved-claim-blocked',{...U({spaceSavedClaim:true}),...BASE}),
  S('bomb-claim-blocked',{...U({bombClaim:true}),...BASE}),
  S('external-destination-blocked',{...U({externalDestination:'https://example.invalid'}),...BASE}),
  S('overwrite-blocked',{...U({overwrite:true}),...BASE}),
  S('delete-original-blocked',{...U({deleteOriginal:true}),...BASE}),
  S('credential-key',{...U(),...BASE,token:'x'}),
  S('claim-compressed',{...U(),...BASE,claim:'compressed'}),
  S('claim-persisted',{...U(),...BASE,claim:'persisted'}),
  S('claim-registered',{...U(),...BASE,claim:'registered'}),
  S('claim-api-for-sale',{...U(),...BASE,claim:'apiForSale'}),
  S('claim-closed',{...U(),...BASE,claim:'closed'})];}
export function buildRegistrationCompression(){
 const specs=compressionSpecs();let bodyBytes=null;
 try{bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;}catch{}
 return {generatedAt:new Date().toISOString(),operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',channel:CHANNEL,
  judgment:'receipt-dispatch-registration-compression-precondition-awaiting-validation',
  compressionGates:COMPRESSION_GATES,saltRef:SALT_REF,manifestFields:MANIFEST_FIELDS,modes:MODES,audiences:AUDIENCES,peerSeats:PEER_SEATS,
  algorithms:ALGORITHMS,maxOriginalBytes:MAX_ORIGINAL_BYTES,maxExpansionRatio:MAX_EXPANSION_RATIO,frameTolerance:FRAME_TOLERANCE,
  maxBombRatio:MAX_BOMB_RATIO,chunkMin:CHUNK_MIN,chunkMax:CHUNK_MAX,
  kDefault:K_DEFAULT,kMin:K_MIN,kMax:K_MAX,specs,
  totals:{slips:specs.length,payloadReceipts:specs.reduce((a,s)=>a+s.payload,0),expectedReceipts:41,
   commanderReceipts:37,jamesReceipts:4,outsideLedgerReceipts:1,orders:103,zeroExpectedOrders:82,
   lowBucketSlips:specs.filter(s=>s.payloadBucket==='low').length,highBucketSlips:specs.filter(s=>s.payloadBucket==='high').length,
   specFields:12,retentionDays:RETENTION_DAYS,stepCap:STEP_CAP,rateCap:RATE_CAP,
   trueRegistered:0,trueCompressions:0,trueDispatched:0,trueCounted:0,
   releasedRoads:0,releasedWaves:0,litDesks:0,trueRoadsConnected:0,
   nextBatchUnlocked:0,closed:false,deleted:false,credentialTouched:false,bodyBytes},
  totalFingerprint:sha(specs.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),boundary:BOUNDARY,appendReady:false,synthetic:true,skeletonOnly:true,
  ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistrationCompression(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.payloadReceipts!==410||t.expectedReceipts!==41||t.commanderReceipts!==37||t.jamesReceipts!==4||t.outsideLedgerReceipts!==1||t.specFields!==12||t.lowBucketSlips!==3||t.highBucketSlips!==10||t.bodyBytes!==7522363)e.push('shape');
 if(!Array.isArray(s.specs)||new Set(s.specs.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(new Set(s.specs.map(x=>x.watermarkFingerprint)).size!==13)e.push('watermark-fingerprints');
 if(s.specs.some(x=>x.fingerprint===x.watermarkFingerprint))e.push('compression-eq-watermark');
 if(new Set(s.specs.map(x=>x.slipId)).size!==13)e.push('slip-ids');
 if(s.compressionGates.length!==12||s.channel!==CHANNEL)e.push('gates');
 if(s.saltRef!==SALT_REF)e.push('salt-ref');
 if(JSON.stringify(s.manifestFields)!==JSON.stringify(MANIFEST_FIELDS))e.push('manifest-fields');
 if(JSON.stringify(s.modes)!==JSON.stringify(MODES))e.push('modes');
 if(JSON.stringify(s.algorithms)!==JSON.stringify(ALGORITHMS))e.push('algorithms');
 if(JSON.stringify(s.peerSeats)!==JSON.stringify(PEER_SEATS))e.push('peer-seats');
 if(s.kDefault!==3||s.kMin!==2||s.kMax!==5)e.push('k-range');
 if(s.maxOriginalBytes!==1048576||s.maxBombRatio!==100||s.chunkMin!==1024||s.chunkMax!==262144)e.push('caps');
 if(t.trueRegistered!==0||t.trueCompressions!==0||t.litDesks!==0||t.closed!==false||t.credentialTouched!==false)e.push('true-state');
 const b=s.boundary||{};
 for(const k of ['deployed','apiForSale','accepted','executed','lit','released','dispatched','connectedToTrueSource','flipped','closed','registered'])
  if(b[k]!==false)e.push('boundary:'+k);
 if(b.conclusion!==null||b.finalRuling!=='james')e.push('conclusion');
 if(s.executable!==false||s.ruling!==null)e.push('executable');
 if(!Array.isArray(s.scenes)||s.scenes.length!==94)e.push('scenes');
 else{const g=n=>s.scenes.find(x=>x.name===n)||{};
  const f=g('full-registered-masked');
  if(!f.valid||f.matchedSteps!==13||f.exposed!==10||f.suppressed!==3||f.rowCount!==10||f.partialCompression!==false||f.compressed!==false||f.persisted!==false||f.spaceSaved!==false||f.registered!==false||f.closed!==false||f.nextBatchUnlocked!==0||f.originalRetained!==true)e.push('full');
  const m=f.manifest||{};
  if(m.algorithm!=='gzip'||m.compressionLevel!==6||!(m.originalBytes>0)||!(m.compressedBytes>0)||m.compressedBytes>=m.originalBytes||m.roundtripOk!==true||m.chunkCount!==1||m.bombRatio>100)e.push('full-manifest');
  if(!g('unregistered-masked').valid||g('unregistered-masked').exposed!==13||g('unregistered-masked').manifest?.roundtripOk!==true)e.push('unregistered');
  if(!g('completed-masked').valid||g('completed-masked').exposed!==13)e.push('completed');
  if(!g('frontier-masked').valid||g('frontier-masked').exposed!==9||g('frontier-masked').suppressed!==4)e.push('frontier');
  if(!g('commander-full').valid||g('commander-full').rowCount!==13||g('commander-full').manifest?.originalBytes<=m.originalBytes)e.push('commander-full');
  if(!g('commander-summary').valid||g('commander-summary').summary?.ready!==1||g('commander-summary').manifest?.roundtripOk!==true)e.push('commander-summary');
  if(!g('james-summary').valid||g('james-summary').summary?.ready!=='<3'||g('james-summary').suppressedCells!==1||g('james-summary').manifest?.roundtripOk!==true)e.push('james-summary');
  for(const n of ['peer-s6-masked','brotli-11','brotli-0','zstd-3','zstd-19','gzip-1','gzip-9','dictref-name','manifest-fields-subset','rate-boundary'])
   if(!g(n).valid||g(n).manifest?.roundtripOk!==true)e.push(n);
  if(g('brotli-11').manifest?.compressedBytes>=g('brotli-0').manifest?.compressedBytes)e.push('brotli-level-order');
  if(!g('chunk-1024').valid||g('chunk-1024').manifest?.chunkCount!==Math.ceil(m.originalBytes/1024)||g('chunk-1024').manifest?.chunkCount<2)e.push('chunk-1024');
  if(!g('partial-masked').valid||g('partial-masked').partialCompression!==true||g('partial-masked').exposed!==0||g('partial-masked').suppressed!==3||g('partial-masked').manifest?.roundtripOk!==true)e.push('partial');
  if(!g('partial-high-masked').valid||g('partial-high-masked').partialCompression!==true||g('partial-high-masked').exposed!==3)e.push('partial-high');
  if(!g('verify-exact').valid||g('verify-exact').verify?.exact!==true||g('verify-exact').verify?.diffs?.length!==0)e.push('verify-exact');
  if(g('verify-checksum-tamper').verify?.exact!==false||!g('verify-checksum-tamper').verify?.diffs?.includes('originalChecksum'))e.push('verify-checksum-tamper');
  if(g('verify-size-tamper').verify?.exact!==false||!g('verify-size-tamper').verify?.diffs?.includes('compressedBytes'))e.push('verify-size-tamper');
  if(g('verify-algorithm-tamper').verify?.exact!==false||!g('verify-algorithm-tamper').verify?.diffs?.includes('algorithm'))e.push('verify-algorithm-tamper');
  if(g('verify-extra-field').verify?.exact!==false||!g('verify-extra-field').verify?.diffs?.includes('extra:dedupeCode'))e.push('verify-extra-field');
  if(g('duplicate-idempotent').duplicateCompressions!==1)e.push('dup');
  if(g('night-queued').queued!==1||g('night-queued').manifest!==null||g('offline-queued').queued!==1)e.push('queued');
  for(const n of ['compression-seat-blocked','self-approve-blocked','approver-james-blocked','approver-public-blocked','approval-conditional','approval-reject','audience-public-blocked','audience-unknown-blocked','self-share-blocked','full-to-peer-blocked','full-to-james-blocked','masked-to-james-blocked','masked-to-commander-blocked','summary-to-peer-blocked','level-invalid','mode-invalid','purpose-missing','compression-ref-missing','salt-ref-missing','salt-ref-not-name','salt-value-blocked','algorithm-none-blocked','algorithm-unknown-blocked','gzip-level-over','gzip-level-zero','brotli-level-over','zstd-level-over','level-non-integer','chunk-too-small','chunk-too-large','chunk-non-integer','dictref-not-name','dict-material-blocked','plaintext-field-blocked','k-too-small','k-too-large','manifest-field-dedupe-blocked','manifest-field-letterref-blocked','manifest-field-evidence-blocked','manifest-field-empty-blocked','manifest-fields-empty','steps-missing','steps-empty','steps-over-cap','step-unknown','step-duplicate','summary-with-steps','verify-presented-missing','verify-presented-array','rate-over','ref-reuse','upstream-invalid','ack-blocked','true-compression-blocked','persist-claim-blocked','space-saved-claim-blocked','bomb-claim-blocked','external-destination-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-compressed','claim-persisted','claim-registered','claim-api-for-sale','claim-closed'])
   if(g(n).valid!==false||!g(n).invalid?.length)e.push('blocked-'+n);}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--compress','--decompress','--watermark','--strip','--redact','--decrypt','--encrypt','--verify-signature','--sign','--validate','--compare','--snapshot','--recover','--restore','--archive','--clone','--split','--transfer','--merge','--rollback','--upgrade','--migrate','--remind','--send','--notify','--subscribe','--dispatch','--register','--close','--append','--light','--execute','--release','--delete','--audit','--export','--import','--query'];
 const hit=process.argv.slice(2).find(a=>bad.includes(a));
 if(hit){console.error('refused: '+hit+' (read-only precondition, executable=false)');process.exit(2);}
 const s=buildRegistrationCompression();const errs=validateRegistrationCompression(s);
 if(process.argv.includes('--write'))writeFileSync(join(here,'junshi-receipt-dispatch-registration-compression-precondition-status-2026-12-23.json'),JSON.stringify(s,null,1));
 console.log(JSON.stringify({slips:s.totals.slips,payloadReceipts:s.totals.payloadReceipts,expectedReceipts:41,scenes:s.scenes.length,totalFingerprint:s.totalFingerprint,errors:errs,executable:false}));
 process.exit(errs.length?1:0);}
