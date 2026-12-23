// 验证:军师回执派单登记乐观并发前置包(S1,只读本地不放行不接真源不真应用不真执行不外发不登记不删原件不碰凭证值不持有盐值)
import {readFileSync} from 'node:fs';import {dirname,join} from 'node:path';import {fileURLToPath} from 'node:url';
import {buildRegistrationOptimistic,validateRegistrationOptimistic,registrationOptimisticGate,optimisticSpecs,currentVersionsFor,casCounts,assessWrites,SALT_REF,OUTPUT_FIELDS,OPERATIONS,WRITE_SEATS,RETRY_CAP,MODES,PEER_SEATS} from './junshi-receipt-dispatch-registration-optimistic-concurrency-precondition-core.mjs';
const here=dirname(fileURLToPath(import.meta.url));
let pass=0,fail=0;const ok=(n,c)=>{c?pass++:(fail++,console.log('FAIL',n));};
const s=buildRegistrationOptimistic(),t=s.totals;
ok('validate',validateRegistrationOptimistic(s).length===0);
ok('slips13',t.slips===13);ok('payload410',t.payloadReceipts===410);
ok('receipts41',t.expectedReceipts===41&&t.commanderReceipts===37&&t.jamesReceipts===4&&t.outsideLedgerReceipts===1);
ok('buckets',t.lowBucketSlips===3&&t.highBucketSlips===10);
ok('spec-fields12',t.specFields===12&&Object.keys(s.specs[0]).length===12);
ok('salt-ref-name',SALT_REF==='saltref:liudi-s1-reg-redact-v1');
ok('output-fields11',OUTPUT_FIELDS.length===11&&!OUTPUT_FIELDS.includes('writes')&&!OUTPUT_FIELDS.includes('letterRef'));
ok('operations34',OPERATIONS.length===34&&OPERATIONS.includes('optimistic-concurrency'));
ok('write-seats',JSON.stringify(WRITE_SEATS)==='["liudi-s1","commander"]');
ok('retry-cap',RETRY_CAP===3);ok('modes2',MODES.length===2);ok('peers5',PEER_SEATS.length===5);
ok('cas-counts',t.versionSum===13&&t.registeredCount===13&&t.completedCount===0&&t.maxVersion===1);
ok('fingerprint-unique',new Set(s.specs.map(x=>x.fingerprint)).size===13);
ok('rate-fingerprint-unique',new Set(s.specs.map(x=>x.rateLimitFingerprint)).size===13);
ok('optimistic-ne-rate',s.specs.every(x=>x.fingerprint!==x.rateLimitFingerprint));
ok('slip-unique',new Set(s.specs.map(x=>x.slipId)).size===13);
ok('body',t.bodyBytes===7522363);
ok('true-state',t.trueRegistered===0&&t.trueCasApplied===0&&t.trueExecuted===0&&t.litDesks===0&&t.closed===false&&t.credentialTouched===false);
ok('boundary',s.boundary.apiForSale===false&&s.boundary.conclusion===null&&s.boundary.finalRuling==='james');
ok('scenes110',s.scenes.length===110);
const g=n=>s.scenes.find(x=>x.name===n);
ok('full',g('full-registered-masked').valid&&g('full-registered-masked').exposed===10&&g('full-registered-masked').suppressed===3&&g('full-registered-masked').casApplied===false&&g('full-registered-masked').applied===false&&g('full-registered-masked').executed===false&&g('full-registered-masked').registered===false&&g('full-registered-masked').originalRetained===true);
ok('full-cas',g('full-registered-masked').cas.matchedCount===13&&g('full-registered-masked').cas.conflictCount===0&&g('full-registered-masked').cas.wouldApplyCount===13&&g('full-registered-masked').cas.versionSumBefore===13&&g('full-registered-masked').cas.versionSumAfter===26&&g('full-registered-masked').cas.atomic===true&&g('full-registered-masked').cas.casChecksum===s.counts.casChecksum);
ok('state-sets',g('unregistered-masked').cas.versionSumBefore===0&&g('unregistered-masked').cas.versionSumAfter===13&&g('completed-masked').terminalCount===13&&g('completed-masked').wouldApplyCount===0&&g('frontier-masked').matchedCount===12&&g('frontier-masked').terminalCount===1);
ok('commander',g('commander-full').rowCount===13&&g('commander-summary').summary.ready===1);
ok('james-summary',g('james-summary').summary.ready==='<3'&&g('james-summary').suppressedCells===1);
ok('stale-atomic',g('stale-one-atomic').valid&&g('stale-one-atomic').matchedCount===12&&g('stale-one-atomic').conflictCount===1&&g('stale-one-atomic').wouldApplyCount===0&&g('stale-all').conflictCount===13);
ok('bump',g('concurrent-bump-matched').matchedCount===13&&g('concurrent-bump-matched').cas.versionSumBefore===14&&g('concurrent-bump-matched').cas.versionSumAfter===27);
ok('retry',g('retry-reread').valid&&g('retry-cap-boundary').valid&&g('retry-reread').cas.retryAttempt===1&&g('retry-reread').cas.reread===true);
ok('partial',g('partial-masked').partialOptimisticConcurrency===true&&g('partial-masked').exposed===0&&g('partial-high-masked').exposed===3);
ok('verify-exact',g('verify-exact').verify.exact===true&&g('verify-exact').verify.diffs.length===0);
ok('verify-tamper',g('verify-version-sum-tamper').verify.diffs.includes('versionSum')&&g('verify-completed-tamper').verify.diffs.includes('completedCount')&&g('verify-checksum-tamper').verify.diffs.includes('casChecksum')&&g('verify-extra-field').verify.diffs.includes('extra:dedupeCode'));
ok('dup',g('duplicate-idempotent').duplicateChecks===1);
ok('night',g('night-queued').queued===1&&g('night-queued').cas===null);
ok('offline',g('offline-queued').queued===1);
for(const n of ['blind-write-blocked','blind-write-null','force-overwrite-blocked','future-version-blocked','expected-negative','expected-fraction','write-duplicate','write-step-unknown','writes-empty','writes-over-cap','writes-not-array','write-seat-james','write-seat-peer','write-seat-public','write-seat-unknown','terminal-write-claim','version-skip','version-rollback','retry-without-reread','retry-over-cap','retry-negative','current-version-unknown','current-version-invalid','current-version-fraction','write-field-dedupe','write-field-letterref','write-field-evidence','write-field-payload','check-seat-blocked','self-approve-blocked','approver-james-blocked','approver-public-blocked','approval-conditional','approval-reject','audience-public-blocked','audience-unknown-blocked','self-share-blocked','full-to-peer-blocked','full-to-james-blocked','masked-to-james-blocked','masked-to-commander-blocked','summary-to-peer-blocked','level-invalid','mode-invalid','purpose-missing','optimistic-ref-missing','salt-ref-missing','salt-ref-not-name','salt-value-blocked','cas-body-blocked','write-body-blocked','k-too-small','k-too-large','output-field-dedupe-blocked','output-field-letterref-blocked','output-field-evidence-blocked','output-field-writes-blocked','output-fields-empty','steps-missing','steps-empty','steps-over-cap','step-unknown','step-duplicate','summary-with-steps','verify-presented-missing','verify-presented-array','rate-over','ref-reuse','upstream-invalid','ack-blocked','true-apply-blocked','applied-claim-blocked','execute-claim-blocked','external-destination-blocked','overwrite-blocked','delete-original-blocked','credential-key','claim-applied','claim-registered','claim-api-for-sale','claim-closed'])
 ok('blocked-'+n,g(n).valid===false&&g(n).invalid.length>0);
ok('blind-named',g('blind-write-blocked').invalid.some(i=>i.startsWith('blind-write-blocked:')));
ok('future-named',g('future-version-blocked').invalid.some(i=>i.startsWith('future-version-blocked:')));
ok('stale-named',g('stale-one-atomic').conflicts[0].startsWith('stale-version-conflict:'));
ok('retry-named',g('retry-without-reread').invalid.includes('retry-without-reread'));
ok('skip-named',g('version-skip').invalid.some(i=>i.startsWith('version-skip-blocked:')));
const direct={optimistic:{checkSeat:'liudi-s1',approver:'commander',approvalDecision:'approve',audience:'james',level:'summary',purpose:'x',optimisticRef:'oc9',saltRef:SALT_REF,writeSeat:'liudi-s1',writes:[{stepId:'delivery',expectedVersion:0}]}};
ok('gate-direct',registrationOptimisticGate(direct).valid===true&&registrationOptimisticGate(direct).cas.wouldApplyCount===1);
ok('gate-no-apply',registrationOptimisticGate(direct).casApplied===false&&registrationOptimisticGate(direct).applied===false&&registrationOptimisticGate(direct).executed===false&&registrationOptimisticGate(direct).credentialTouched===false);
ok('gate-james-detail',registrationOptimisticGate({optimistic:{...direct.optimistic,level:'masked',steps:['delivery']}}).valid===false);
ok('specs-direct',optimisticSpecs().length===13);
{const v=currentVersionsFor([{stepId:'delivery'}],['arrival']);ok('versions-base',v.versions.delivery===1&&v.versions.arrival===2&&v.versions.confirmation===0&&v.problems.length===0);}
{const c=casCounts([],[]);ok('counts-unregistered',c.versionSum===0&&c.unregisteredCount===13&&c.maxVersion===0);}
ok('assess-matched',assessWrites([{stepId:'delivery',expectedVersion:0}],[],[]).wouldApplyCount===1);
ok('assess-stale-atomic',assessWrites([{stepId:'delivery',expectedVersion:0},{stepId:'arrival',expectedVersion:1}],[{stepId:'delivery'},{stepId:'arrival'}],[]).wouldApplyCount===0);
ok('assess-terminal',assessWrites([{stepId:'delivery',expectedVersion:2}],[{stepId:'delivery'}],['delivery']).terminalCount===1);
ok('assess-blind',assessWrites([{stepId:'delivery'}],[],[]).problems.some(p=>p.startsWith('blind-write-blocked:')));
for(const [name,mut] of [['tamper-slips',x=>{x.totals.slips=12;}],['tamper-payload',x=>{x.totals.payloadReceipts=409;}],
 ['tamper-receipts',x=>{x.totals.expectedReceipts=42;}],['tamper-fingerprint',x=>{x.specs[1].fingerprint=x.specs[0].fingerprint;}],
 ['tamper-body',x=>{x.totals.bodyBytes=1;}],['tamper-gates',x=>{x.optimisticGates=x.optimisticGates.slice(0,11);}],
 ['tamper-output',x=>{x.outputFields=[...x.outputFields,'writes'];}],['tamper-version-sum',x=>{x.totals.versionSum=12;}],
 ['tamper-retry-cap',x=>{x.totals.retryCap=9;}],['tamper-counts',x=>{x.counts.versionSum=99;}],
 ['tamper-true-state',x=>{x.totals.trueCasApplied=1;}],['tamper-boundary',x=>{x.boundary.apiForSale=true;}],
 ['tamper-scenes',x=>{x.scenes=x.scenes.slice(0,109);}],
 ['tamper-full',x=>{x.scenes.find(v=>v.name==='full-registered-masked').casApplied=true;}],
 ['tamper-cas',x=>{x.scenes.find(v=>v.name==='full-registered-masked').cas.wouldApplyCount=99;}]]){
 const x=JSON.parse(JSON.stringify(s));mut(x);ok(name,validateRegistrationOptimistic(x).length>0);}
try{const disk=JSON.parse(readFileSync(join(here,'junshi-receipt-dispatch-registration-optimistic-concurrency-precondition-status-2026-12-23.json'),'utf8'));
 ok('status-readback',validateRegistrationOptimistic(disk).length===0&&disk.totalFingerprint===s.totalFingerprint);}
catch{ok('status-readback',false);}
console.log(pass+' pass / '+fail+' fail');
process.exit(fail?1:0);
