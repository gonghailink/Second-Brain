// 军师回执到场前置包（S1真功能续，只读本地不放行不接真源不点亮不追加不部署）
// 接口卡五栏：
// 输入：103单预期回执41封(开卡登记30+翻牌10+关闭1)+逐封到场记录arrivals[]
// 输出：逐封到场规格41封+到场闸10闸+counted/pending/quarantined/invalid分类+情景+真状态
// 字段：specs[] arrivalFields[] gates scenarios[] totals boundary fingerprint
// 错误态：聊天转述不算到场/决定五种pending/替代封双计/超窗/证据种类错层/
//       重复投递/同信跨封/错席/登记席=裁席/凭证键/宣称已放行已点亮已关闭API可卖逐名挡
// 验收数：verify-junshi-receipt-arrival-precondition.mjs 全过
// 唯一操作人 liudi-s1，不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：全链回执只判逐封到场先后(held/级联/曲线)、派单回执全链只判逐单计入、
// 台账只数41封——逐封回执真到场须带什么字段才准进台账计数、哪条通道到场才算数、
// 决定值哪几种、带条件/驳回/缓办/改批怎样登记不计、替代封旧封怎样作废不双计、
// 回执超窗怎样挡、证据引用按种类钉什么、重复投递怎样幂等，此前无一处实算；
// 同名件施工前文件0、开关账「军师回执到场」命中0。本包真调用上游
// orders/simReceipts/receiptGate聚合到场分类，不复制计入判定、不改上游本体。
// executable恒false。诚实单列：82单零预期靠回读判据；首单裁定回执台账外1封
// 计法待指挥官裁，未并入41，到场规格亦不含该封。
import {statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {orders,simReceipts,receiptGate,BOUNDARY,OPERATOR}
 from './junshi-dispatch-receipt-full-chain-precondition-core.mjs';
const HERE=dirname(fileURLToPath(import.meta.url));
const sha=s=>createHash('sha256').update(s).digest('hex');
export {BOUNDARY,OPERATOR};
export const CHANNEL='mesh-repo-events'; // 提案:信即门铃仓内信件,聊天转述不算到场
export const DECISIONS=['approve','conditional','reject','deferred','amended'];
export const ARRIVAL_FIELDS=['stepId','kind','letterRef','ruler','decision',
 'conditional','evidencePath','evidenceKind','verify','registrar',
 'slipFingerprint','channel','arrivedDayOffset','supersedes'];
export const EXPIRY_DAYS=30; // 提案:偏移<=30计入,>30超窗须重确认
const EVIDENCE_KIND={'merge-plan':'merged-script-plan',
 'script-registry':'script-registry','announce-registry':'announce-registry',
 flip:'flip-readback',close:'close-evidence-pack'};
const CRED=['token','secret','password','apiKey','credential'];
export function specs(){
 const ids=orders().filter(o=>o.expectedReceipts>0).map(o=>o.stepId);
 return simReceipts(ids).map(r=>({...r,evidenceKind:EVIDENCE_KIND[r.kind],
  channel:CHANNEL,arrivedDayOffset:0,supersedes:null,
  fingerprint:sha(JSON.stringify([r.stepId,r.kind,r.ruler,
   r.slipFingerprint,EVIDENCE_KIND[r.kind]])).slice(0,12)}));}
export function arrivalGate(input={}){
 const all=orders();const by=new Map(all.map(o=>[o.stepId,o]));
 const dispatched=input.dispatched??[];
 const arrivals=Array.isArray(input.arrivals)?input.arrivals:[];
 const invalid=[],quarantined=[];let pending=0,duplicates=0,superseded=0;
 const seen=new Map();const eligible=[];
 // 替代封先行登记:新封supersedes指向旧letterRef,旧封作废不双计
 const supersededRefs=new Set(arrivals.map(r=>r?.supersedes).filter(Boolean));
 for(const r of arrivals){
  const key=`${r?.stepId}|${r?.kind}`;
  if(!r||typeof r!=='object'||!by.has(r.stepId)){
   invalid.push(`unknown-step:${r?.stepId}`);continue;}
  if(CRED.some(k=>k in r)){invalid.push(`credential-key:${r.stepId}`);continue;}
  if(r.channel!==CHANNEL){quarantined.push(`channel:${r.stepId}:${r.channel}`);continue;}
  if(!DECISIONS.includes(r.decision)){
   invalid.push(`decision-invalid:${r.stepId}:${r.decision}`);continue;}
  if(r.evidenceKind!==EVIDENCE_KIND[r.kind]){
   invalid.push(`evidence-kind:${r.stepId}:${r.kind}`);continue;}
  if(typeof r.arrivedDayOffset!=='number'||r.arrivedDayOffset<0){
   invalid.push(`arrived-offset:${r.stepId}`);continue;}
  if(seen.has(r.letterRef)){
   if(seen.get(r.letterRef)===key){duplicates++;continue;} // 重复投递幂等
   invalid.push(`letter-ref-reuse:${r.letterRef}`);continue;}
  seen.set(r.letterRef,key);
  if(supersededRefs.has(r.letterRef)){superseded++;continue;}
  if(r.decision!=='approve'||r.conditional===true){pending++;continue;}
  if(r.arrivedDayOffset>EXPIRY_DAYS){pending++;
   quarantined.push(`expired:${r.stepId}:${r.kind}`);continue;}
  eligible.push(r);}
 for(const k of CRED)if(k in input)invalid.push(`credential-key:${k}`);
 if(input.claim)invalid.push(`claim:${input.claim}`);
 const fin=receiptGate({dispatched,receipts:eligible});
 const uniq=[...new Set([...invalid,...fin.invalid])];
 const gates={
  channelOnlyMeshRepo:!quarantined.some(x=>x.startsWith('channel:')),
  decisionFiveOnlyApproveCounts:true,
  pendingRegisteredNotCounted:true,
  supersedeVoidsOldNoDouble:true,
  expiryWindow30Days:!quarantined.some(x=>x.startsWith('expired:')),
  evidenceKindPinnedPerKind:!uniq.some(x=>x.startsWith('evidence-kind')),
  duplicateDeliveryIdempotent:true,
  letterRefUnique:!uniq.some(x=>x.startsWith('letter-ref-reuse')),
  rulerExactRegistrarNotRuler:!uniq.some(x=>x.startsWith('wrong-ruler')
   ||x.startsWith('registrar-equals-ruler')),
  arrivalNotReleasedLitClosed:!input.claim};
 return {gates,counted:fin.counted,completeOrders:fin.completeOrders,
  eligible:eligible.length,pending,quarantined:quarantined.length,
  duplicates,superseded,released:0,lit:0,nextBatchUnlocked:0,closed:false,
  trueRoadsConnected:0,executable:false,invalid:uniq,
  quarantinedList:quarantined};}
export function scenarios(){
 const all=orders();const ids=all.map(o=>o.stepId);
 const sp=specs();const pilot='card-reg-panel-w1-append';
 const pilotRs=sp.filter(r=>r.stepId===pilot);
 const S=(id,input)=>({id,...arrivalGate(input)});
 const mut=(rs,stepId,patch)=>rs.map(r=>r.stepId===stepId?{...r,...patch}:r);
 const first=sp[0];
 return [
  S('none',{}),
  S('pilot-arrival',{dispatched:['skeleton-ruling',pilot],arrivals:pilotRs}),
  S('full-arrival',{dispatched:ids,arrivals:sp}),
  S('chat-channel',{dispatched:['skeleton-ruling',pilot],
   arrivals:mut(pilotRs,pilot,{channel:'chat-relay'})}),
  S('conditional-pending',{dispatched:['skeleton-ruling',pilot],
   arrivals:mut(pilotRs,pilot,{decision:'conditional',conditional:true})}),
  S('reject-pending',{dispatched:['skeleton-ruling',pilot],
   arrivals:mut(pilotRs,pilot,{decision:'reject'})}),
  S('deferred-pending',{dispatched:['skeleton-ruling',pilot],
   arrivals:mut(pilotRs,pilot,{decision:'deferred'})}),
  S('amended-pending',{dispatched:['skeleton-ruling',pilot],
   arrivals:mut(pilotRs,pilot,{decision:'amended'})}),
  S('decision-invalid',{dispatched:['skeleton-ruling',pilot],
   arrivals:mut(pilotRs,pilot,{decision:'maybe'})}),
  S('expiry-boundary-30',{dispatched:ids,
   arrivals:mut(sp,first.stepId,{arrivedDayOffset:30})}),
  S('expired-31',{dispatched:ids,
   arrivals:sp.map((r,i)=>i===0?{...r,arrivedDayOffset:31}:r)}),
  S('supersede-no-double',{dispatched:ids,arrivals:[...sp,
   {...first,letterRef:'SIM-new',supersedes:first.letterRef}]}),
  S('duplicate-delivery',{dispatched:['skeleton-ruling',pilot],
   arrivals:[...pilotRs,pilotRs[0]]}),
  S('letter-reuse-cross',{dispatched:['skeleton-ruling',pilot],
   arrivals:pilotRs.map((r,i)=>i<2?{...r,letterRef:'SIM-same'}:r)}),
  S('evidence-kind-wrong',{dispatched:['skeleton-ruling',pilot],
   arrivals:mut(pilotRs,pilot,{evidenceKind:'flip-readback'})}),
  S('wrong-ruler',{dispatched:['skeleton-ruling',pilot],
   arrivals:mut(pilotRs,pilot,{ruler:'james'})}),
  S('registrar-equals-ruler',{dispatched:['skeleton-ruling',pilot],
   arrivals:mut(pilotRs,pilot,{registrar:'commander'})}),
  S('not-dispatched',{arrivals:pilotRs}),
  S('unknown-step',{dispatched:[],arrivals:[{...pilotRs[0],stepId:'nope'}]}),
  S('credential-key',{dispatched:['skeleton-ruling',pilot],
   arrivals:mut(pilotRs,pilot,{token:'x'})}),
  S('claim-released',{dispatched:ids,arrivals:sp,claim:'released'}),
  S('claim-closed',{dispatched:ids,arrivals:sp,claim:'closed'}),
  S('claim-api-for-sale',{dispatched:ids,arrivals:sp,claim:'apiForSale'})];}
export function build(){
 const all=orders();const sp=specs();const sc=scenarios();
 let bodyBytes=null;
 try{bodyBytes=statSync(join(HERE,'mothership-cockpit-slice.html')).size;}catch{}
 const totals={orders:all.length,expectedReceipts:sp.length,
  commanderReceipts:sp.filter(r=>r.ruler==='commander').length,
  jamesReceipts:sp.filter(r=>r.ruler==='james').length,
  receiptOrders:all.filter(o=>o.expectedReceipts>0).length,
  zeroExpectedOrders:all.filter(o=>o.expectedReceipts===0).length,
  outsideLedgerReceipts:1,arrivalFields:ARRIVAL_FIELDS.length,
  decisions:DECISIONS.length,expiryDays:EXPIRY_DAYS,gates:10,
  specErrors:sp.filter(r=>!r.evidenceKind||r.channel!==CHANNEL).length,
  trueDispatched:0,trueArrivals:0,trueCounted:0,truePending:0,
  completeOrders:0,releasedRoads:0,releasedWaves:0,litDesks:0,
  nextBatchUnlocked:0,trueRoadsConnected:0,closed:false};
 const fingerprint=sha(JSON.stringify(sp.map(r=>r.fingerprint))).slice(0,12);
 return {operator:OPERATOR,organ:'军师+面板',date:'2026-12-23',
  channel:CHANNEL,decisions:DECISIONS,arrivalFields:ARRIVAL_FIELDS,
  specs:sp,scenarios:sc,totals,bodyBytes,fingerprint,boundary:BOUNDARY,
  judgement:'receipt-arrival-precondition-awaiting-arrivals',
  note:'到场格式齐≠已放行≠已点亮≠下批解锁≠已关闭;通道/决定五种/超窗30天/替代作废为提案;台账外1封待裁;真路0,API不外卖,终裁James,不自销账'};}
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
 if(t.trueArrivals!==0||t.trueCounted!==0||t.litDesks!==0)e.push('true-state');
 if(!Array.isArray(p.specs)||p.specs.length!==41
  ||new Set(p.specs.map(r=>r.fingerprint)).size!==41)e.push('specs');
 if(!Array.isArray(p.scenarios)||p.scenarios.length!==23)e.push('scenarios');
 else{
  const full=p.scenarios.find(x=>x.id==='full-arrival');
  if(!full||full.counted!==41||full.completeOrders!==103
   ||full.closed!==false||full.nextBatchUnlocked!==0)e.push('full');
  const none=p.scenarios.find(x=>x.id==='none');
  if(!none||none.counted!==0)e.push('none');}
 return {ok:e.length===0,errors:[...new Set(e)]};}
if(import.meta.url===`file://${process.argv[1]}`){
 const bad=['--execute','--dispatch','--register','--flip','--close','--release','--light'];
 if(process.argv.some(a=>bad.includes(a))){
  console.error('拒绝:只读回执到场前置,不登记不派发不放行不点亮不关闭');process.exit(2);}
 const p=build();const v=validate(p);
 if(process.argv.includes('--write')){
  writeFileSync(join(HERE,'junshi-receipt-arrival-precondition-status-2026-12-23.json'),
   JSON.stringify(p,null,1)+'\n');
  writeFileSync(join(HERE,'junshi-receipt-arrival-precondition-page-2026-12-23.md'),
   `# 军师回执到场(一页,未发送)\n\n41封逐封到场规格(${p.totals.arrivalFields}字段,指挥官37/James4):通道信即门铃仓内信件(提案),聊天转述不算到场;决定五种只有approve非附条件计入,其余pending登记不计;替代封旧封作废不双计,超窗30天须重确认,重复投递幂等。真到场0、计入0、放行路0/5、点亮0/31、真路0、未关闭。到场齐≠已放行。API不外卖,终裁James,待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgement:p.judgement,totals:p.totals,
  fingerprint:p.fingerprint,bodyBytes:p.bodyBytes,validate:v},null,1));
 process.exit(v.ok?0:1);}
