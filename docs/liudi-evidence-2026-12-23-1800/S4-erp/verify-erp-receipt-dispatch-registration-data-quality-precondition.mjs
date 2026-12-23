import {readFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {buildRegistrationDataQuality,validateRegistrationDataQuality,evaluateQuality,dataQualitySpecs} from './erp-receipt-dispatch-registration-data-quality-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));let pass=0,fail=0;
const ok=(c,n)=>{if(c)pass++;else{fail++;console.log('FAIL',n);}};
const s=buildRegistrationDataQuality(),t=s.totals;
ok(validateRegistrationDataQuality(s).length===0,'validate-clean');
ok(t.slips===13&&t.expectedReceipts===483&&t.dependencyEdges===16&&t.partitions===11,'shape');
ok(t.peekSteps===1&&t.checkSteps===12,'roles');
ok(t.allPassed===12&&t.allPeeked===1&&t.allAvgScore>0.99,'all-flow');
ok(t.collapseIncomplete===1&&t.staleCount===1&&t.multiDuplicates===1,'faults');
ok(new Set(s.specs.map(x=>x.fingerprint)).size===13,'fingerprints');
ok(s.specs.every(x=>x.fingerprint!==x.traceFingerprint),'fingerprint-distinct');
ok(s.qualityGates.length===12&&s.executable===false&&s.qualityExecuted===false&&s.ruling===null,'boundary');
ok(t.trueRegistered===0&&t.trueChecks===0&&t.trueCleaned===0&&t.closed===0,'true-state');
for(const sc of s.scenes)ok(typeof sc.valid==='boolean'&&sc.qualityExecuted===false&&sc.closed===false,'scene-'+sc.name);
// 闸直测:六维阈值/塌方不被平均掩盖/分母为零/边界
const SPECS=dataQualitySpecs();
const E=(step,extra={})=>({step,fieldsPresent:1000,fieldsRequired:1000,
 validValues:1000,totalValues:1000,duplicateKeys:0,totalKeys:1000,
 consistentPairs:1000,totalPairs:1000,ageSec:3600,
 referenceMatches:1000,referenceTotal:1000,...extra});
const ALL=SPECS.map(x=>E(x.step));
const mut=(step,extra)=>ALL.map(e=>e.step===step?{...e,...extra}:e);
ok(evaluateQuality(ALL).passed===12,'direct-all');
ok(evaluateQuality([E('dispatch')]).passed===1,'direct-single');
ok(evaluateQuality(mut('delivery',{fieldsPresent:989})).incomplete===1,'direct-incomplete');
ok(evaluateQuality(mut('delivery',{fieldsPresent:990})).passed===12,'direct-completeness-boundary');
ok(evaluateQuality(mut('delivery',{validValues:900})).invalidValues===1,'direct-validity');
ok(evaluateQuality(mut('delivery',{duplicateKeys:1})).passed===12,'direct-duplicate-boundary');
ok(evaluateQuality(mut('delivery',{duplicateKeys:2})).duplicates===1,'direct-duplicates');
ok(evaluateQuality(mut('delivery',{consistentPairs:900})).inconsistent===1,'direct-consistency');
ok(evaluateQuality(mut('delivery',{ageSec:86400})).passed===12,'direct-age-boundary');
ok(evaluateQuality(mut('delivery',{ageSec:86401})).stale===1,'direct-stale');
ok(evaluateQuality(mut('delivery',{referenceMatches:900})).inaccurate===1,'direct-accuracy');
const col=evaluateQuality(mut('delivery',{fieldsPresent:500}));
ok(col.incomplete===1&&col.lowScore===1&&col.passed===11,'direct-collapse-not-averaged');
ok(evaluateQuality(mut('delivery',{fieldsPresent:0,fieldsRequired:0})).zeroDenominator===1,'direct-zero-denominator');
ok(evaluateQuality(ALL,{completeness:1.01}).incomplete===12,'direct-threshold-tighten');
for(const [n,mut2] of [['slips',x=>x.totals.slips=12],['receipts',x=>x.totals.expectedReceipts=48],
 ['passed',x=>x.totals.allPassed=13],['collapse',x=>x.totals.collapseIncomplete=0],
 ['age',x=>x.policy.maxAgeSec=999999],['collapseRule',x=>x.policy.collapseRule='average-ok'],
 ['dims',x=>x.policy.dimensions=5],['gates',x=>x.qualityGates.pop()],
 ['exec',x=>x.executable=true],['quality',x=>x.qualityExecuted=true],
 ['cleaned',x=>x.trueCleaned=true],['ruling',x=>x.ruling='done'],['scenes',x=>x.scenes.pop()]]){
 const c=JSON.parse(JSON.stringify(s));mut2(c);
 ok(validateRegistrationDataQuality(c).length>0,'tamper-'+n);}
const status=JSON.parse(readFileSync(join(here,'erp-receipt-dispatch-registration-data-quality-precondition-status-2026-12-23.json'),'utf8'));
ok(validateRegistrationDataQuality(status).length===0,'status-readback');
ok(status.totalFingerprint===s.totalFingerprint,'status-fingerprint');
console.log(`${pass} pass / ${fail} fail`);
process.exit(fail?1:0);
