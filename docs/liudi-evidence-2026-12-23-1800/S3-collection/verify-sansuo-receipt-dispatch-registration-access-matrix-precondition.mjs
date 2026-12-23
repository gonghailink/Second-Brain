import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPackage, validate, cellLevel, canonicalMatrix, evaluateChecks,
  OPERATIONS, SEATS } from './sansuo-receipt-dispatch-registration-access-matrix-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
const ok = (cond, name) => { if (cond) pass++; else { fail++; console.error('FAIL', name); } };
const p = buildPackage();
ok(validate(p).length === 0, 'validate-clean');
ok(p.specCount === 14 && p.expectedReceipts === 782 && p.dependencyEdges === 16, 'true-numbers');
ok(p.operationCount === 30 && p.seatCount === 9 && p.cellCount === 270, 'matrix-30x9');
ok(p.cellCounts.approve === 30 && p.cellCounts.propose === 30, 'approve-propose-30');
ok(p.cellCounts['view-masked'] === 150 && p.cellCounts['view-summary'] === 30 && p.cellCounts.deny === 30, 'masked-summary-deny');
ok((p.cellCounts.execute ?? 0) === 0, 'execute-zero');
ok(p.scenes.length === 100, 'scenes-100');
ok(p.scenes.filter(s => s.valid).length === 30, 'valid-30');
ok(p.trueState.registered === 0 && p.trueState.authorized === 0 && p.trueState.executed === 0, 'true-zero');
ok(p.trueState.threeLocksComplete === '0/17' && p.trueState.registration === '0/83', 'locks-registration');
ok(p.boundary.authorized === false && p.boundary.executed === false && p.boundary.closed === false, 'boundary');
ok(new Set(p.specs.map(s => s.fingerprint)).size === 14, 'fingerprint-unique');
ok(p.specs.every(s => s.fingerprint !== s.shardTransferFingerprint), 'fingerprint-fresh');
for (const s of p.scenes) ok(s.closed === false && s.dispatched === 0 && s.dispatchUnlocked === 0, 'scene-boundary:' + s.name);
for (const s of p.specs) ok(s.expectedReceipts > 0 && s.fingerprint.length === 12, 'spec:' + s.nodeKey);
// 直测逐格
ok(cellLevel('commander', 'query') === 'approve', 'cell-commander');
ok(cellLevel('james', 'query') === 'view-summary', 'cell-james');
ok(cellLevel('liudi-s3', 'query') === 'propose', 'cell-registrar');
ok(cellLevel('liudi-s1', 'query') === 'view-masked', 'cell-peer');
ok(cellLevel('public', 'query') === 'deny', 'cell-public');
ok(cellLevel('liudi-s9', 'query') === null && cellLevel('commander', 'nope') === null, 'cell-unknown');
ok(OPERATIONS.every(op => SEATS.every(seat => cellLevel(seat, op) !== 'execute')), 'no-execute-cell');
const m = canonicalMatrix();
ok(m.cellCount === 270 && m.checksum === p.matrixChecksum, 'canonical-checksum');
const ev = evaluateChecks(m.cells);
ok(ev.checked === 270 && ev.escalations.length === 0 && ev.unknown === 0, 'evaluate-canonical');
const ev2 = evaluateChecks([{ seat: 'liudi-s3', operation: 'query', level: 'approve' },
  { seat: 'public', operation: 'export', level: 'view-masked' },
  { seat: 'commander', operation: 'query', level: 'deny' }]);
ok(ev2.escalations.length === 2, 'evaluate-escalations-2-downgrade-ok');
// 篡改整拒
const tamper = (fn, name) => { const q = structuredClone(p); fn(q); ok(validate(q).length > 0, name); };
tamper(q => { q.expectedReceipts = 847; }, 'tamper-expected');
tamper(q => { q.cellCount = 271; }, 'tamper-cell-count');
tamper(q => { q.cellCounts.execute = 1; }, 'tamper-execute');
tamper(q => { q.cellCounts.approve = 31; }, 'tamper-approve');
tamper(q => { q.specs[0].fingerprint = q.specs[1].fingerprint; }, 'tamper-fingerprint');
tamper(q => { q.scenes.find(s => s.name === 'masked-canonical-all-unregistered').summary.executeCells = 1; }, 'tamper-scene-execute');
tamper(q => { q.scenes.find(s => s.name === 'escalation-registrar-approve').valid = true; }, 'tamper-escalation-valid');
tamper(q => { q.trueState.authorized = 1; }, 'tamper-authorized');
tamper(q => { q.trueState.threeLocksComplete = '17/17'; }, 'tamper-locks');
tamper(q => { q.boundary.closed = true; }, 'tamper-closed');
tamper(q => { q.dependencyEdges = 15; }, 'tamper-edges');
tamper(q => { q.bucketCounts.low = 3; }, 'tamper-bucket');
// status 回读
const status = JSON.parse(readFileSync(join(HERE,
  'sansuo-receipt-dispatch-registration-access-matrix-precondition-status-2026-12-23.json'), 'utf8'));
ok(status.totalFingerprint === p.totalFingerprint, 'status-fingerprint');
ok(status.cellCount === 270 && status.scenes.length === 100, 'status-shape');
ok(validate(status).length === 0, 'status-validate');
console.log(`${pass} pass / ${fail} fail`);
process.exit(fail ? 1 : 0);
