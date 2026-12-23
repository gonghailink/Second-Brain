// 接口卡五栏:①归件器官 ERP+面板 ②输入 回执全链总序13步(派发+十层+总对账+关闭核)+十层每层48封 ③输出 13单派单登记规格(单号/防重码/指纹/预期回执/真前沿)+登记闸判定 ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不接真账不追加不点亮不删除,登记齐≠已派发≠已销账,待指挥官验收不自销账
// 真缺口:100单派单登记只判施工全链、回执总序只判13步谁先谁后——13步逐单登记什么(单号/防重码/指纹钉步指纹/逐单预期回执/真前沿/全登记几单ready/跳前沿与同信复用与指纹漂移怎样挡)此前无实算;同名件施工前0。本包真调用上游steps/frontier聚合,不复制判定、不改上游本体。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {steps,frontier,PROPOSED_ORDER} from './erp-receipt-full-chain-total-order-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
const CRED=['token','secret','password','apiKey','credential','price','amount'];
// 预期回执(提案):层单48封;派发/总对账/关闭核各1封(放行/对账/关闭回执),共483封,待指挥官裁,不与台账48封混计。
export function slips(){return steps().map((s,i)=>{
 const slipNo='S4-ORD-'+String(i+1).padStart(3,'0');
 const expectedReceipts=s.layer?48:1;
 const core={slipNo,step:s.id,layer:s.layer,seq:s.seq,deps:s.deps,payload:s.payload,expectedReceipts,
  ruler:'commander',registrar:'liudi-s4',stepFingerprint:s.fingerprint,layerFingerprint:s.layerFingerprint,
  antiDupCode:sha('anti:'+slipNo+':'+s.id)};
 return {...core,fingerprint:sha(JSON.stringify(core))};});}
export const SLIP_FIELDS=['slipNo','step','layer','seq','deps','payload','expectedReceipts','ruler','registrar','stepFingerprint','layerFingerprint','antiDupCode','fingerprint'];
export function registerGate(input={}){
 const invalid=[];const all=slips();const byStep=Object.fromEntries(all.map(s=>[s.step,s]));
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 if(input.seat==='public')invalid.push('public-seat');
 if(input.seat&&!['liudi-s4','commander'].includes(input.seat))invalid.push('unknown-seat:'+input.seat);
 if(input.registrations&&!input.purpose)invalid.push('purpose-required');
 const regs=Array.isArray(input.registrations)?input.registrations:[];
 const seenStep=new Set(),seenRef=new Set(),registered=[];
 for(const r of regs){
  for(const k of CRED)if(k in r)invalid.push('credential-key:'+k);
  const spec=byStep[r.step];
  if(!spec){invalid.push('unknown-slip:'+r.step);continue;}
  if(seenStep.has(r.step))invalid.push('duplicate-registration:'+r.step);seenStep.add(r.step);
  if(r.slipNo&&r.slipNo!==spec.slipNo)invalid.push('slip-no-drift:'+r.step);
  if(r.fingerprint&&r.fingerprint!==spec.fingerprint)invalid.push('fingerprint-drift:'+r.step);
  if(r.antiDupCode&&r.antiDupCode!==spec.antiDupCode)invalid.push('anti-dup-drift:'+r.step);
  if(r.ruler&&r.ruler!==spec.ruler)invalid.push('ruler-drift:'+r.step);
  if((r.registrar||'liudi-s4')===spec.ruler)invalid.push('registrar-equals-ruler:'+r.step);
  if(!r.letterRef)invalid.push('letter-ref-required:'+r.step);
  else if(seenRef.has(r.letterRef))invalid.push('letter-ref-reuse:'+r.letterRef);else seenRef.add(r.letterRef);
  registered.push(r.step);}
 const completed=new Set(Array.isArray(input.completed)?input.completed:[]);
 for(const c of completed)if(!byStep[c])invalid.push('unknown-completed:'+c);
 const valid=invalid.length===0;
 const ready=valid?registered.filter(id=>byStep[id].deps.every(d=>completed.has(d))):[];
 return {valid,invalid:[...new Set(invalid)],registered:valid?registered.length:0,ready:ready.length,readySteps:ready,
  frontier:frontier([...completed]),dispatched:0,counted:0,closed:false,nextBatchUnlocked:0,
  appended:0,lit:1,pendingLit:29,trueLedgerConnected:false,deleted:false,executable:false};}
const reg=(ids,extra={})=>({purpose:'dispatch-registration',registrations:ids.map(id=>({step:id,letterRef:'L-'+id,...extra}))});
export function scenarios(){
 const S=(name,input)=>({name,...registerGate(input)});
 const all=[...PROPOSED_ORDER];
 return [S('none',{}),S('all-registered',reg(all)),
  S('frontier-completed',{...reg(all),completed:['dispatch']}),
  S('all-completed',{...reg(all),completed:all}),
  S('skip-frontier',reg(['delivery'])),
  S('duplicate',{purpose:'x',registrations:[{step:'dispatch',letterRef:'L1'},{step:'dispatch',letterRef:'L2'}]}),
  S('letter-ref-reuse',{purpose:'x',registrations:[{step:'dispatch',letterRef:'L1'},{step:'delivery',letterRef:'L1'}]}),
  S('fingerprint-drift',reg(['dispatch'],{fingerprint:'deadbeef0000'})),
  S('slip-no-drift',reg(['dispatch'],{slipNo:'S4-ORD-999'})),
  S('anti-dup-drift',reg(['dispatch'],{antiDupCode:'deadbeef0000'})),
  S('ruler-drift',reg(['dispatch'],{ruler:'james'})),
  S('registrar-equals-ruler',reg(['dispatch'],{registrar:'commander'})),
  S('unknown-slip',reg(['teleport'])),S('missing-letter-ref',{purpose:'x',registrations:[{step:'dispatch'}]}),
  S('purpose-missing',{registrations:[{step:'dispatch',letterRef:'L1'}]}),
  S('public-seat',{seat:'public'}),S('unknown-seat',{seat:'nobody'}),
  S('credential-key',{token:'x'}),S('claim-dispatched',{claim:'dispatched'}),
  S('claim-closed',{claim:'closed'}),S('claim-true-ledger',{claim:'trueLedger'})];}
export function buildRegistration(){
 const all=slips();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-dispatch-slip-registration-precondition-awaiting-ruling',
  slipFields:SLIP_FIELDS,slips:all,frontier:frontier(),
  totals:{slips:all.length,layerSlips:all.filter(s=>s.layer).length,expectedReceipts:all.reduce((a,s)=>a+s.expectedReceipts,0),
   payloadReceipts:all.reduce((a,s)=>a+s.payload,0),rulers:'commander',registrar:'liudi-s4',
   frontier:frontier().length,trueRegistered:0,trueDispatched:0,trueCounted:0,closed:0,nextBatchUnlocked:0,
   appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(all.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,trueLedgerConnected:false,deleted:false,ruling:null,pending_unique_total:null,executable:false};}
export function validateRegistration(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.slips!==13||t.layerSlips!==10||t.expectedReceipts!==483||t.payloadReceipts!==480)e.push('slips');
 if(!Array.isArray(s.slips)||new Set(s.slips.map(x=>x.slipNo)).size!==13)e.push('slip-nos');
 if(new Set(s.slips.map(x=>x.antiDupCode)).size!==13||new Set(s.slips.map(x=>x.fingerprint)).size!==13)e.push('fingerprints');
 if(s.slips.some(x=>Object.keys(x).length!==13))e.push('fields');
 if(!Array.isArray(s.frontier)||s.frontier.length!==1||s.frontier[0]!=='dispatch')e.push('frontier');
 if(t.trueRegistered!==0||t.trueDispatched!==0||t.closed!==0||t.bodyBytes!==7522363)e.push('true-state');
 if(s.executable!==false||s.trueLedgerConnected!==false||s.deleted!==false)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==21)e.push('scenes');
 else{const a=s.scenes.find(x=>x.name==='all-registered');
  if(!a||!a.valid||a.registered!==13||a.ready!==1||a.dispatched!==0)e.push('all-registered');
  const b=s.scenes.find(x=>x.name==='all-completed');
  if(!b||b.ready!==13||b.closed!==false)e.push('all-completed');
  const c=s.scenes.find(x=>x.name==='skip-frontier');
  if(!c||c.ready!==0)e.push('skip-frontier');}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--dispatch','--register','--close','--append','--light','--delete','--execute'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不派发不登记不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildRegistration();const errs=validateRegistration(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-dispatch-slip-registration-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-dispatch-slip-registration-precondition-page-2026-12-23.md'),
   `# ERP派单登记(一页,未发送)\n\n13单=派发+十层层单+总对账+关闭核,逐单13字段,单号S4-ORD-001..013/防重码/指纹各13唯一;预期回执提案483封(层单48封、派发/总对账/关闭核各1封,不与台账48封混计);真前沿仅派发1单,全登记ready只1。跳前沿/同信复用/指纹漂移/登记席=裁席整拒。真登记0、真派发0、追加0/29、点亮1/待29、未接真账、未关闭。登记齐≠已派发≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,frontier:s.frontier,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
