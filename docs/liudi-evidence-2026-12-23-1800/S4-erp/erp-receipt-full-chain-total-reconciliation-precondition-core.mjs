// 接口卡五栏:①归件器官 ERP+面板 ②输入 十层回执规格(投递/到场/确认/回送/归档/查询/导出/导入/审计/留存)每层48封 ③输出 全链总对账判定(逐封同封/指纹唯一/漂移整拒) ④唯一操作人 liudi-s4 ⑤边界 只读本地不派发不接真账不追加不点亮不删除,总对账齐≠已销账,待指挥官验收不自销账
import {createHash} from 'node:crypto';import {readFileSync,statSync,writeFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {DELIVERY_SPECS} from './erp-receipt-delivery-precondition-core.mjs';
import {ARRIVAL_SPECS} from './erp-receipt-arrival-precondition-core.mjs';
import {ACK_SPECS} from './erp-receipt-confirmation-precondition-core.mjs';
import {RETURN_SPECS} from './erp-receipt-return-precondition-core.mjs';
import {ARCHIVE_SPECS} from './erp-receipt-archive-precondition-core.mjs';
import {QUERY_SPECS} from './erp-receipt-query-precondition-core.mjs';
import {EXPORT_SPECS} from './erp-receipt-export-precondition-core.mjs';
import {IMPORT_SPECS} from './erp-receipt-import-precondition-core.mjs';
import {AUDIT_SPECS} from './erp-receipt-audit-precondition-core.mjs';
import {RETENTION_SPECS} from './erp-receipt-retention-execution-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
export const LAYERS=[['delivery',DELIVERY_SPECS],['arrival',ARRIVAL_SPECS],['confirmation',ACK_SPECS],['return',RETURN_SPECS],['archive',ARCHIVE_SPECS],['query',QUERY_SPECS],['export',EXPORT_SPECS],['import',IMPORT_SPECS],['audit',AUDIT_SPECS],['retention',RETENTION_SPECS]];
export const CROSS_FIELDS=['step','layer','ruler','channel'];
const FORBIDDEN=['token','secret','password','credential','apiKey','price','amount'];
export function reconcileGate({layers=LAYERS,claims={}}={}){
 const reasons=[];let checks=0;const names=layers.map(x=>x[0]);
 if(layers.length!==10)reasons.push('layer_count');
 if(new Set(names).size!==names.length)reasons.push('layer_duplicate');
 for(const [n,specs] of layers){if(!Array.isArray(specs)||specs.length!==48)reasons.push('spec_count:'+n);
  if(new Set((specs||[]).map(s=>s.fingerprint)).size!==(specs||[]).length)reasons.push('fingerprint_duplicate:'+n);
  for(const s of specs||[])for(const k of Object.keys(s))if(FORBIDDEN.includes(k))reasons.push('forbidden_key:'+k);}
 const base=new Map();
 for(const [n,specs] of layers)for(const s of specs||[]){if(!base.has(s.step))base.set(s.step,{});
  const b=base.get(s.step);for(const f of CROSS_FIELDS){checks++;if(s[f]===undefined)continue;
   if(b[f]===undefined)b[f]=s[f];else if(b[f]!==s[f])reasons.push(`drift:${n}:${s.step}:${f}`);}}
 const matched=[...base.keys()].filter(step=>!reasons.some(r=>r.includes(':'+step+':'))).length;
 for(const c of ['closed','appended','lit','trueLedger','deleted'])if(claims[c])reasons.push('claim_'+c);
 const valid=reasons.length===0;
 return {valid,reasons:[...new Set(reasons)],checks,matchedReceipts:valid?48:matched,layerCount:layers.length,totalSpecs:layers.reduce((a,x)=>a+(x[1]?.length||0),0),
  counted:0,closed:false,nextBatchUnlocked:0,appended:0,lit:1,pendingLit:29,trueLedgerConnected:false,deleted:false,executable:false};}
const clone=()=>LAYERS.map(([n,s])=>[n,s.map(x=>({...x}))]);
export function buildReconciliation(){
 const layers=LAYERS.map(([n,specs])=>({name:n,specs:specs.length,uniqueFingerprints:new Set(specs.map(s=>s.fingerprint)).size,
  rulers:[...new Set(specs.map(s=>s.ruler))],fingerprint:sha(specs.map(s=>s.fingerprint).join(','))}));
 const scenes=[];const add=(name,l,claims)=>scenes.push({name,...reconcileGate({layers:l,claims})});
 add('all-ten-reconciled',clone());
 add('missing-layer',clone().slice(0,9));
 for(let i=0;i<10;i++){const l=clone();l[i][1][0]={...l[i][1][0],ruler:'james'};add('drift-'+l[i][0],l);}
 {const l=clone();l[0][1][1]={...l[0][1][1],fingerprint:l[0][1][0].fingerprint};add('fingerprint-duplicate',l);}
 {const l=clone();l[0][1]=l[0][1].slice(0,47);add('spec-missing',l);}
 {const l=clone();l[0][1][0]={...l[0][1][0],token:'x'};add('credential-key',l);}
 add('claim-closed',clone(),{closed:true});add('claim-true-ledger',clone(),{trueLedger:true});add('claim-appended',clone(),{appended:true});
 const gate=reconcileGate();const bodyBytes=statSync(join(here,'mothership-cockpit-slice.html')).size;
 return {generatedAt:new Date().toISOString(),operator:'liudi-s4',organ:'ERP+面板',judgment:'receipt-full-chain-total-reconciliation-awaiting-ruling',
  layers,layerCount:10,receiptsPerLayer:48,totalSpecs:480,crossFields:CROSS_FIELDS,checks:gate.checks,matchedReceipts:gate.matchedReceipts,
  reconciled:gate.valid,totalFingerprint:sha(layers.map(x=>x.fingerprint).join(',')),
  trueState:{dispatched:0,counted:0,closed:0,nextBatchUnlocked:0,appended:'0/29',lit:'1/29pending',readyCards:0,blockedCards:16,bodyBytes},
  scenes,appendReady:false,synthetic:true,applied:false,appendedToBody:false,panelLit:false,deployed:false,executed:false,accepted:false,cardShown:false,announced:false,scriptWritten:false,registered:false,trueLedgerConnected:false,deleted:false,ruling:null,pending_unique_total:null,executable:false};}
export function validateReconciliation(s){const e=[];if(s.layerCount!==10||s.layers?.length!==10)e.push('layers');if(s.totalSpecs!==480)e.push('specs');
 if(s.matchedReceipts!==48)e.push('matched');if(!s.reconciled)e.push('reconciled');if(s.trueState.counted!==0)e.push('counted');
 if(s.trueState.bodyBytes!==7522363)e.push('body');if(s.executable!==false)e.push('executable');return e;}
if(process.argv[1]===fileURLToPath(import.meta.url)){const s=buildReconciliation();
 if(process.argv.includes('--reconcile')){console.error('拒绝:只读前置包不真对账销账');process.exit(2);}
 if(process.argv.includes('--write'))writeFileSync(join(here,'erp-receipt-full-chain-total-reconciliation-precondition-status-2026-12-23.json'),JSON.stringify(s,null,2));
 console.log(JSON.stringify({layers:s.layerCount,totalSpecs:s.totalSpecs,checks:s.checks,matched:s.matchedReceipts,reconciled:s.reconciled,totalFingerprint:s.totalFingerprint,scenes:s.scenes.length},null,2));}
