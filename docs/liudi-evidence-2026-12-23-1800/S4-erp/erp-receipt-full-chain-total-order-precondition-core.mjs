// 接口卡五栏:①归件器官 ERP+面板 ②输入 十层回执规格(投递/到场/确认/回送/归档/查询/导出/导入/审计/留存)每层48封+100单/预期48封 ③输出 回执全链统一总序DAG(步/依赖边/关键路径/真前沿)+总序闸判定 ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不接真账不追加不点亮不删除,总序齐≠已派发≠已销账,待指挥官验收不自销账
// 真缺口:十层各判本层、总对账只判十层逐封对版——回执全链真执行时谁先谁后(派发→投递→到场→确认→回送→归档→查询→导出→导入→审计→留存→总对账→关闭核)、依赖边/关键路径/真前沿/跳步挡,此前无实算;同名件施工前0、开关账「ERP回执全链总序」命中0。本包真调用总对账LAYERS聚合建DAG,不复制各层判定、不改上游本体。executable恒false。
import {createHash} from 'node:crypto';import {statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {LAYERS,reconcileGate} from './erp-receipt-full-chain-total-reconciliation-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
// 总序步(提案):归档依赖确认+回送(已回送历史封才可归档);审计依赖导入+归档;留存依赖归档+审计;总对账依赖留存+审计;关闭核殿后。
export const STEP_DEFS=[
 ['dispatch',null,[],0],['delivery','delivery',['dispatch'],48],['arrival','arrival',['delivery'],48],
 ['confirmation','confirmation',['arrival'],48],['return','return',['confirmation'],48],
 ['archive','archive',['confirmation','return'],48],['query','query',['archive'],48],
 ['export','export',['query'],48],['import','import',['export'],48],
 ['audit','audit',['import','archive'],48],['retention','retention',['archive','audit'],48],
 ['reconciliation',null,['retention','audit'],0],['close-check',null,['reconciliation'],0]];
export const PROPOSED_ORDER=STEP_DEFS.map(s=>s[0]);
const CRED=['token','secret','password','apiKey','credential','price','amount'];
export function layerFingerprints(){return Object.fromEntries(LAYERS.map(([n,specs])=>[n,sha(specs.map(s=>s.fingerprint).join(','))]));}
export function steps(){const lf=layerFingerprints();
 return STEP_DEFS.map(([id,layer,deps,payload],i)=>({id,layer,deps:[...deps],payload,seq:i+1,
  layerFingerprint:layer?lf[layer]:null,fingerprint:sha(JSON.stringify([id,deps,payload,layer?lf[layer]:null]))}));}
export function edges(){return STEP_DEFS.flatMap(([id,,deps])=>deps.map(d=>[d,id]));}
export function criticalPath(){const depth={};for(const [id,,deps] of STEP_DEFS)depth[id]=1+Math.max(0,...deps.map(d=>depth[d]||0));return Math.max(...Object.values(depth));}
export function frontier(completed=[]){const done=new Set(completed);
 return STEP_DEFS.filter(([id,,deps])=>!done.has(id)&&deps.every(d=>done.has(d))).map(s=>s[0]);}
export function unlockCurve(){const done=[];const curve=[];let f=frontier(done);
 while(f.length){done.push(...f);curve.push(done.length);f=frontier(done);}return curve;}
export function orderGate(input={}){
 const invalid=[];
 for(const k of CRED)if(k in input)invalid.push('credential-key:'+k);
 if(input.claim)invalid.push('claim:'+input.claim);
 const order=Array.isArray(input.order)?input.order:PROPOSED_ORDER;
 const known=new Set(PROPOSED_ORDER);const pos={};
 order.forEach((id,i)=>{if(!known.has(id))invalid.push('unknown-step:'+id);
  else if(id in pos)invalid.push('duplicate-step:'+id);else pos[id]=i;});
 for(const id of PROPOSED_ORDER)if(!(id in pos))invalid.push('missing-step:'+id);
 for(const [from,to] of edges())if(from in pos&&to in pos&&pos[from]>pos[to])invalid.push(`dependency-inverted:${from}->${to}`);
 const valid=invalid.length===0;
 return {valid,invalid:[...new Set(invalid)],order:[...order],steps:order.length,edges:edges().length,
  criticalPath:criticalPath(),frontier:frontier(),counted:0,closed:false,nextBatchUnlocked:0,
  dispatched:0,appended:0,lit:1,pendingLit:29,trueLedgerConnected:false,deleted:false,executable:false};}
export function scenarios(){
 const S=(name,input)=>({name,...orderGate(input)});
 const swap=(a,b)=>{const o=[...PROPOSED_ORDER];const ia=o.indexOf(a),ib=o.indexOf(b);[o[ia],o[ib]]=[o[ib],o[ia]];return {order:o};};
 const moveFirst=id=>({order:[id,...PROPOSED_ORDER.filter(x=>x!==id)]});
 return [S('proposed-order',{}),S('explicit-proposed',{order:[...PROPOSED_ORDER]}),
  S('archive-before-return',swap('return','archive')),S('retention-before-archive',moveFirst('retention')),
  S('query-before-archive',swap('archive','query')),S('confirmation-before-arrival',swap('arrival','confirmation')),
  S('delivery-before-dispatch',swap('dispatch','delivery')),S('export-before-query',swap('query','export')),
  S('import-before-export',swap('export','import')),S('audit-before-import',swap('import','audit')),
  S('reconciliation-early',moveFirst('reconciliation')),S('close-check-first',moveFirst('close-check')),
  S('missing-step',{order:PROPOSED_ORDER.slice(1)}),S('duplicate-step',{order:[...PROPOSED_ORDER,'archive']}),
  S('unknown-step',{order:[...PROPOSED_ORDER,'teleport']}),S('reversed',{order:[...PROPOSED_ORDER].reverse()}),
  S('credential-key',{token:'x'}),S('claim-closed',{claim:'closed'}),
  S('claim-true-ledger',{claim:'trueLedger'}),S('claim-appended',{claim:'appended'})];}
export function buildOrder(){
 const st=steps();const gate=orderGate();const recon=reconcileGate();
 const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',
  judgment:'receipt-full-chain-total-order-precondition-awaiting-ruling',
  proposedOrder:PROPOSED_ORDER,steps:st,edges:edges(),criticalPath:criticalPath(),
  frontier:frontier(),unlockCurve:unlockCurve(),
  totals:{orders:100,expectedReceipts:48,zeroExpectedOrders:52,layers:10,receiptsPerLayer:48,totalSpecs:480,
   rulers:'commander',steps:st.length,layerSteps:st.filter(s=>s.layer).length,payloadReceipts:st.reduce((a,s)=>a+s.payload,0),
   edges:edges().length,criticalPath:criticalPath(),frontier:frontier().length,reconciled:recon.reconciled??recon.valid,
   trueDispatched:0,trueCounted:0,closed:0,nextBatchUnlocked:0,appended:'0/29',lit:'1/29pending',
   readyCards:0,blockedCards:16,bodyBytes},
  totalFingerprint:sha(st.map(s=>s.fingerprint).join(',')),
  scenes:scenarios(),appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,
  deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,
  registered:false,trueLedgerConnected:false,deleted:false,ruling:null,pending_unique_total:null,executable:false};}
export function validateOrder(s){const e=[];if(!s||typeof s!=='object')return['not-object'];
 const t=s.totals||{};
 if(t.orders!==100||t.expectedReceipts!==48||t.zeroExpectedOrders!==52)e.push('orders');
 if(t.layers!==10||t.totalSpecs!==480||t.receiptsPerLayer!==48)e.push('specs');
 if(t.steps!==13||t.layerSteps!==10||t.payloadReceipts!==480)e.push('steps');
 if(t.edges!==16||t.criticalPath!==13||t.frontier!==1)e.push('dag');
 if(!Array.isArray(s.frontier)||s.frontier[0]!=='dispatch')e.push('frontier');
 if(!Array.isArray(s.steps)||new Set(s.steps.map(x=>x.fingerprint)).size!==13)e.push('step-fingerprints');
 if(t.trueCounted!==0||t.closed!==0||t.bodyBytes!==7522363)e.push('true-state');
 if(s.executable!==false||s.trueLedgerConnected!==false||s.deleted!==false)e.push('boundary');
 if(!Array.isArray(s.scenes)||s.scenes.length!==20)e.push('scenes');
 else{const c=s.scenes.find(x=>x.name==='proposed-order');
  if(!c||!c.valid||c.dispatched!==0||c.closed!==false||c.counted!==0)e.push('proposed');
  const d=s.scenes.find(x=>x.name==='archive-before-return');
  if(!d||d.valid||!d.invalid.some(x=>x.startsWith('dependency-inverted:return->archive')))e.push('inverted');}
 return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const bad=['--dispatch','--order','--close','--append','--light','--delete','--reconcile','--execute'];
 if(process.argv.some(a=>bad.includes(a))){console.error('拒绝:只读前置包不派发不接真账不追加不点亮不删除不关闭');process.exit(2);}
 const s=buildOrder();const errs=validateOrder(s);
 if(process.argv.includes('--write')){
  writeFileSync(join(here,'erp-receipt-full-chain-total-order-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
  writeFileSync(join(here,'erp-receipt-full-chain-total-order-precondition-page-2026-12-23.md'),
   `# ERP回执全链总序(一页,未发送)\n\n统一总序13步:派发→投递→到场→确认→回送→归档→查询→导出→导入→审计→留存→总对账→关闭核;依赖边16、关键路径13、真前沿仅派发1步;十层逐层48封、裁席全指挥官。跳步/依赖倒置/缺步/重复/未知步整拒。真派发0、计入0、追加0/29、点亮1/待29、未接真账、未关闭。总序齐≠已派发≠已销账。待指挥官验收,不自销账。\n`);}
 console.log(JSON.stringify({judgment:s.judgment,totals:s.totals,frontier:s.frontier,unlockCurve:s.unlockCurve,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length,validate:errs},null,2));
 process.exit(errs.length?1:0);}
