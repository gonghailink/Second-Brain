// 军师回执归档前置包（S1真功能续，只读本地不放行不接真源不点亮不追加不部署）
// 接口卡五栏：
// 输入：41封到场arrivals[]+确认acks[]+投递deliveries[]+回送returns[]+归档archives[]+夜里/离线标记
// 输出：逐封归档规格41封+归档闸10闸+archived/queued/counted/invalid分类+情景+真状态
// 字段：specs[] archiveFields[] archiveCategories[] gates scenarios[] totals boundary fingerprint
// 错误态：pending未回送/未确认/缺席抢先归档/类别错配/裁席自归/聊天通道/
//       保留期漂移/双批未声明/哈希链断/archiveRef跨封复用/指纹不钉本体/
//       夜里离线抢归/凭证键/宣称逐名挡
// 验收数：verify-junshi-receipt-archive-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：投递/到场/确认/回送只判流转——回执归档(终局留存)无一处实算：
// 哪类封可归档(已计入approved终局封/已回送作废历史封)、pending未回送/未确认/
// 缺席封能不能抢先归档、谁归档(登记席vs裁席自归)、字段指纹、哈希链防篡改、
// 重复幂等、保留期、删除双批、夜里离线挂队；同名件施工前文件0、
// 开关账「军师回执归档」命中0。本包真调用上游returnGate聚合计入/回送总数，
// 逐封只判归档类别资格，不复制上游计入判定、不改上游本体。executable恒false。
// 诚实单列：82单零预期靠回读判据；首单裁定回执台账外1封计法待指挥官裁，
// 未并入41，归档规格亦不含该封。归档席=登记席/通道唯一/保留期2555天为提案。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {specs as arrivalSpecs,CHANNEL,BOUNDARY,OPERATOR,EXPIRY_DAYS}
 from './junshi-receipt-arrival-precondition-core.mjs';
import {specs as ackSpecs}
 from './junshi-receipt-confirmation-precondition-core.mjs';
import {specs as deliverySpecs}
 from './junshi-receipt-delivery-precondition-core.mjs';
import {specs as returnSpecs,returnGate,RETURN_REASONS}
 from './junshi-receipt-return-precondition-core.mjs';
import {orders} from './junshi-dispatch-receipt-full-chain-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export {BOUNDARY,OPERATOR,CHANNEL};
export const RETENTION_DAYS=2555; // 提案:7年,到期删除须指挥官+James双批,永不删原件
export const ARCHIVE_CATEGORIES=['counted-final','returned-history'];
export const ARCHIVE_FIELDS=['stepId','kind','letterRef','archiveRef','archiver',
 'channel','category','retentionDays','dualApprovalForDelete',
 'prevArchiveHash','receiptFingerprint'];
const CRED=['token','secret','password','apiKey','credential'];
const keyOf=r=>`${r?.stepId}|${r?.kind}|${r?.letterRef}`;
export const archiveHashOf=r=>sha(JSON.stringify(
 [r.stepId,r.kind,r.letterRef,r.archiveRef,r.receiptFingerprint])).slice(0,12);
export function specs(){
 let prev='GENESIS';
 return returnSpecs().map((r,i)=>{
  const s={stepId:r.stepId,kind:r.kind,letterRef:r.letterRef,ruler:r.ruler,
   archiver:OPERATOR,channel:CHANNEL,
   archiveRef:`SIM-ARC-${String(i+1).padStart(3,'0')}`,
   category:'counted-final',retentionDays:RETENTION_DAYS,
   dualApprovalForDelete:true,prevArchiveHash:prev,
   receiptFingerprint:r.receiptFingerprint,
   fingerprint:sha(JSON.stringify([r.stepId,r.kind,r.letterRef,
    r.fingerprint,OPERATOR,CHANNEL,RETENTION_DAYS])).slice(0,12)};
  prev=archiveHashOf(s);return s;});}
// 逐封归档类别资格:只判类别,计入/回送总数仍由上游returnGate聚合
function classify(arr,dlv,acked,returned){
 if(!arr||!dlv)return {archivable:false,why:'archive-absent-receipt'};
 if(returned)return {archivable:true,category:'returned-history'};
 if(!acked)return {archivable:false,why:'archive-unacked-receipt'};
 if(arr.decision!=='approve'||arr.conditional===true)
  return {archivable:false,why:'archive-pending-receipt'};
 if((arr.arrivedDayOffset??0)>EXPIRY_DAYS)
  return {archivable:false,why:'archive-expired-receipt'};
 if(dlv.sender!==arr.ruler||dlv.channel!==CHANNEL||arr.channel!==CHANNEL)
  return {archivable:false,why:'archive-invalid-delivery'};
 return {archivable:true,category:'counted-final'};}
export function archiveGate(input={}){
 const arrivals=Array.isArray(input.arrivals)?input.arrivals:[];
 const deliveries=Array.isArray(input.deliveries)?input.deliveries:[];
 const acks=Array.isArray(input.acks)?input.acks:[];
 const returns=Array.isArray(input.returns)?input.returns:[];
 const archives=Array.isArray(input.archives)?input.archives:[];
 const arrBy=new Map(arrivals.map(r=>[keyOf(r),r]));
 const dlvBy=new Map(deliveries.map(r=>[keyOf(r),r]));
 const ackKeys=new Set(acks.map(keyOf));
 const returnedKeys=new Set(returns
  .filter(r=>r&&RETURN_REASONS.includes(r.reason)).map(keyOf));
 const specBy=new Map(specs().map(r=>[keyOf(r),r]));
 const invalid=[];let duplicateArchives=0,queued=0;
 const archivedKeys=new Set();const seenRef=new Map();
 let prevHash='GENESIS';
 for(const r of archives){
  const key=keyOf(r);
  if(!r||typeof r!=='object'
   ||ARCHIVE_FIELDS.some(f=>r[f]===undefined||r[f]===null)){
   invalid.push(`archive-field-missing:${r?.stepId}`);continue;}
  if(CRED.some(k=>k in r)){invalid.push(`credential-key:${r.stepId}`);continue;}
  const spec=specBy.get(key);
  if(!spec){invalid.push(`archive-unknown-receipt:${r.stepId}`);continue;}
  if(r.archiver!==OPERATOR){
   invalid.push(r.archiver===spec.ruler
    ?`ruler-self-archive:${r.stepId}`:`wrong-archiver:${r.stepId}`);continue;}
  if(r.channel!==CHANNEL){invalid.push(`channel:${r.stepId}:${r.channel}`);continue;}
  if(!ARCHIVE_CATEGORIES.includes(r.category)){
   invalid.push(`archive-category-invalid:${r.stepId}:${r.category}`);continue;}
  if(r.retentionDays!==RETENTION_DAYS){
   invalid.push(`retention-drift:${r.stepId}`);continue;}
  if(r.dualApprovalForDelete!==true){
   invalid.push(`dual-approval-undeclared:${r.stepId}`);continue;}
  if(r.receiptFingerprint!==spec.receiptFingerprint){
   invalid.push(`archive-fingerprint-mismatch:${r.stepId}`);continue;}
  const cls=classify(arrBy.get(key),dlvBy.get(key),ackKeys.has(key),
   returnedKeys.has(key));
  if(!cls.archivable){invalid.push(`${cls.why}:${r.stepId}`);continue;}
  if(cls.category!==r.category){
   invalid.push(`archive-category-mismatch:${r.stepId}:${r.category}!=${cls.category}`);
   continue;}
  if(input.night||input.offline){queued++;continue;} // 夜里/离线挂队不新归
  if(seenRef.has(r.archiveRef)){
   if(seenRef.get(r.archiveRef)===key){duplicateArchives++;continue;}
   invalid.push(`archive-ref-reuse:${r.archiveRef}`);continue;}
  if(archivedKeys.has(key)){duplicateArchives++;continue;}
  if(r.prevArchiveHash!==prevHash){
   invalid.push(`hash-chain-broken:${r.stepId}`);continue;}
  seenRef.set(r.archiveRef,key);archivedKeys.add(key);
  prevHash=archiveHashOf(r);}
 for(const k of CRED)if(k in input)invalid.push(`credential-key:${k}`);
 if(input.claim)invalid.push(`claim:${input.claim}`);
 const fin=returnGate({dispatched:input.dispatched??[],arrivals,acks,
  deliveries,returns});
 const uniq=[...new Set([...invalid,...fin.invalid])];
 const gates={
  archiverIsRegistrar:!uniq.some(x=>x.startsWith('ruler-self-archive')
   ||x.startsWith('wrong-archiver')),
  channelOnlyMeshRepo:!uniq.some(x=>x.startsWith('channel:')),
  categoryTwoMatchesState:!uniq.some(x=>x.startsWith('archive-category-')),
  pendingNotArchived:!uniq.some(x=>x.startsWith('archive-pending')
   ||x.startsWith('archive-unacked')||x.startsWith('archive-absent')),
  retentionPinned:!uniq.some(x=>x.startsWith('retention-drift')),
  dualApprovalDeclared:!uniq.some(x=>x.startsWith('dual-approval')),
  hashChainLinked:!uniq.some(x=>x.startsWith('hash-chain-broken')),
  duplicateArchiveIdempotent:true,
  fingerprintPinned:!uniq.some(x=>x.startsWith('archive-fingerprint')),
  archiveNotReleasedLitClosedDeleted:!input.claim};
 return {gates,counted:fin.counted,completeOrders:fin.completeOrders,
  returned:fin.returned,archived:archivedKeys.size,queued,
  pending:fin.pending,duplicateArchives,released:0,lit:0,
  nextBatchUnlocked:0,closed:false,deleted:false,trueRoadsConnected:0,
  executable:false,invalid:uniq};}
export function scenarios(){
 const all=orders();const ids=all.map(o=>o.stepId);
 const arr=arrivalSpecs();const ack=ackSpecs();const dlv=deliverySpecs();
 const rtn=returnSpecs();const arc=specs();
 const pilot='card-reg-panel-w1-append';
 const pA=arr.filter(r=>r.stepId===pilot);
 const pK=ack.filter(r=>r.stepId===pilot);
 const pD=dlv.filter(r=>r.stepId===pilot);
 const pR=rtn.filter(r=>r.stepId===pilot);
 const pC=arc.filter(r=>r.stepId===pilot);
 const base={dispatched:['skeleton-ruling',pilot],arrivals:pA,acks:pK,
  deliveries:pD};
 const S=(id,input)=>({id,...archiveGate(input)});
 const mut=(rs,patch)=>rs.map(r=>({...r,...patch}));
 // pilot三封归档哈希链按规格序重串(GENESIS起)
 const chain=rs=>{let prev='GENESIS';return rs.map(r=>{
  const s={...r,prevArchiveHash:prev};prev=archiveHashOf(s);return s;});};
 const pChain=chain(pC);
 const pend={...base,arrivals:mut(pA,{decision:'conditional',conditional:true})};
 return [
  S('none',{}),
  S('pilot-counted-archive',{...base,archives:pChain}),
  S('full-archive',{dispatched:ids,arrivals:arr,acks:ack,deliveries:dlv,
   archives:arc}),
  S('returned-history-archive',{...pend,returns:pR,
   archives:chain(mut(pC,{category:'returned-history'}))}),
  S('pending-archive-blocked',{...pend,archives:pChain}),
  S('unacked-archive-blocked',{...base,acks:[],archives:pChain}),
  S('absent-archive-blocked',{dispatched:base.dispatched,archives:pChain}),
  S('category-mismatch',{...base,
   archives:chain(mut(pC,{category:'returned-history'}))}),
  S('category-invalid',{...base,archives:chain(mut(pC,{category:'whatever'}))}),
  S('duplicate-archive',{...base,archives:[...pChain,pChain[0]]}),
  S('archive-ref-reuse',{...base,archives:chain(pC.map((r,i)=>
   i<2?{...r,archiveRef:'SIM-ARC-same'}:r))}),
  S('hash-chain-broken',{...base,
   archives:mut(pChain,{prevArchiveHash:'deadbeef0000'})}),
  S('night-queued',{...base,archives:pChain,night:true}),
  S('offline-queued',{...base,archives:pChain,offline:true}),
  S('chat-channel-archive',{...base,
   archives:chain(mut(pC,{channel:'chat-relay'}))}),
  S('ruler-self-archive',{...base,archives:chain(mut(pC,{archiver:'commander'}))}),
  S('wrong-archiver',{...base,archives:chain(mut(pC,{archiver:'liudi-s2'}))}),
  S('retention-drift',{...base,archives:chain(mut(pC,{retentionDays:365}))}),
  S('dual-approval-undeclared',{...base,
   archives:chain(mut(pC,{dualApprovalForDelete:false}))}),
  S('fingerprint-mismatch',{...base,
   archives:chain(mut(pC,{receiptFingerprint:'deadbeef0000'}))}),
  S('archive-field-missing',{...base,
   archives:pChain.map(({archiveRef,...r})=>r)}),
  S('credential-key',{...base,archives:chain(mut(pC,{token:'x'}))}),
  S('claim-released',{dispatched:ids,arrivals:arr,acks:ack,deliveries:dlv,
   archives:arc,claim:'released'}),
  S('claim-closed',{dispatched:ids,arrivals:arr,acks:ack,deliveries:dlv,
   archives:arc,claim:'closed'}),
  S('claim-deleted',{dispatched:ids,arrivals:arr,acks:ack,deliveries:dlv,
   archives:arc,claim:'deleted'}),
  S('claim-api-for-sale',{dispatched:ids,arrivals:arr,acks:ack,
   deliveries:dlv,archives:arc,claim:'apiForSale'})];}
export function build(){
 const all=orders();const sp=specs();const sc=scenarios();
 let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={orders:all.length,expectedReceipts:sp.length,
  commanderReceipts:sp.filter(r=>r.ruler==='commander').length,
  jamesReceipts:sp.filter(r=>r.ruler==='james').length,
  receiptOrders:all.filter(o=>o.expectedReceipts>0).length,
  zeroExpectedOrders:all.filter(o=>o.expectedReceipts===0).length,
  outsideLedgerReceipts:1,archiveFields:ARCHIVE_FIELDS.length,
  archiveCategories:ARCHIVE_CATEGORIES.length,gates:10,
  retentionDays:RETENTION_DAYS,
  specErrors:sp.filter(r=>r.archiver!==OPERATOR||r.channel!==CHANNEL
   ||r.retentionDays!==RETENTION_DAYS
   ||r.dualApprovalForDelete!==true).length,
  trueDispatched:0,trueArchives:0,trueCounted:0,trueQueued:0,
  completeOrders:0,releasedRoads:0,releasedWaves:0,litDesks:0,
  nextBatchUnlocked:0,trueRoadsConnected:0,closed:false,deleted:false};
 const fingerprint=sha(JSON.stringify(sp.map(r=>r.fingerprint))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',
  channel:CHANNEL,retentionDays:RETENTION_DAYS,
  archiveFields:ARCHIVE_FIELDS,archiveCategories:ARCHIVE_CATEGORIES,
  specs:sp,scenarios:sc,totals,bodyBytes,fingerprint,boundary:BOUNDARY,
  judgement:'receipt-archive-precondition-awaiting-archives',
  note:'归档≠已放行≠已点亮≠下批解锁≠已关闭≠已删除;可归档两类计入终局/回送历史,pending未回送未确认缺席不抢归;归档席=登记席/通道唯一/保留期2555天为提案,到期删除双批永不删原件,哈希链串联;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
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
 if(t.trueArchives!==0||t.trueCounted!==0||t.litDesks!==0
  ||t.deleted!==false)e.push('true-state');
 if(!Array.isArray(p.specs)||p.specs.length!==41
  ||new Set(p.specs.map(r=>r.fingerprint)).size!==41)e.push('specs');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==26)e.push('scenarios');
 else{
  const full=p.scenarios.find(x=>x.id==='full-archive');
  if(!full||full.archived!==41||full.counted!==41
   ||full.completeOrders!==103||full.closed!==false
   ||full.deleted!==false||full.nextBatchUnlocked!==0)e.push('full');
  const pilot=p.scenarios.find(x=>x.id==='pilot-counted-archive');
  if(!pilot||pilot.archived!==3||pilot.counted!==3)e.push('pilot');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--deliver','--ack',
  '--return','--archive','--flip','--close','--release','--light','--delete'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读回执归档前置,不归档不回送不投递不确认不登记不派发不放行不点亮不关闭不删除');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-receipt-archive-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-receipt-archive-precondition-page-2026-12-23.md'),
   `# 军师回执归档(一页,未发送)\n\n41封逐封归档规格(${p.totals.archiveFields}字段,指挥官37/James4):可归档两类——已计入终局封/已回送历史封,pending未回送、未确认、缺席封不抢先归档;归档席=登记席liudi-s1、裁席自归不算,通道信即门铃仓内信件(提案)、聊天转述不算归档,保留期2555天(7年,提案)、到期删除须指挥官+James双批、永不删原件,哈希链串联防篡改,夜里/离线挂队,重复归档幂等。真归档0、计入0、放行路0/5、点亮0/31、真路0、未关闭、未删除。归档≠已关闭≠已删除。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  fingerprint:p.fingerprint,bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
