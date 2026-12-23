// 验证:备份回执派单登记有序交付前置包 独立复核(真数+场景+闸直测+篡改整拒+status回读)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildReceiptDispatchRegistrationOrderedDelivery,
  validateReceiptDispatchRegistrationOrderedDelivery, evaluateOrderedDelivery,
  orderedSpecs, REGISTRAR, SALT_REF }
  from './backup-receipt-dispatch-registration-ordered-delivery-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
const t = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL', name); } };
const d = await buildReceiptDispatchRegistrationOrderedDelivery();
t('validate-clean', validateReceiptDispatchRegistrationOrderedDelivery(d).length === 0);
t('slips-14', d.slipCount === 14);
t('expected-326', d.expectedReceipts === 326);
t('events-342', d.expectedEvents === 342);
t('frontier', JSON.stringify(d.frontier) === JSON.stringify(['ledger', 'seat-ruling']));
t('fields-11', d.fields.length === 11 && d.outputFields.length === 11);
t('gates-12', d.gates.length === 12);
t('limits', d.limits.partitionCount === 4 && d.limits.bufferCap === 16
  && d.limits.eventCap === 56);
t('fingerprint-unique', new Set(d.specs.map(s => s.orderedFingerprint)).size === 14);
t('fingerprint-differs-upstream',
  d.specs.every(s => s.orderedFingerprint !== s.deadLetterFingerprint));
t('buckets', d.buckets.low === 2 && d.buckets.high === 12);
t('seat-inconsistent-6', d.seatInconsistent === 6);
t('four-evidence', d.fourEvidence === '0/4');
t('executable-false', d.executable === false && d.ruling === null);
t('flags-all-false', Object.values(d.flags).every(v => v === false));
t('true-state-zero', d.trueState.registered === 0 && d.trueState.delivered === 0
  && d.trueState.counted === 0 && d.trueState.closed === false);
const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
t('scenes-count', d.scenarios.length === 111);
for (const s of d.scenarios) {
  t('scene-' + s.name + '-flags', s.delivered === false && s.applied === false
    && s.closed === false);
}
const validNames = d.scenarios.filter(s => s.valid).map(s => s.name);
t('valid-count-23', validNames.length === 23);
t('full-delivered', sc['full-registered-masked'].ordered.eventCount === 14
  && sc['full-registered-masked'].ordered.deliveredCount === 14
  && sc['full-registered-masked'].ordered.bufferedCount === 0
  && sc['full-registered-masked'].ordered.watermarkSum === 14);
t('shuffled', sc['shuffled-reorders'].ordered.deliveredCount === 14
  && sc['shuffled-reorders'].ordered.bufferedCount === 0
  && sc['shuffled-reorders'].ordered.maxBufferDepth >= 1);
t('gap', sc['gap-buffered'].ordered.deliveredCount === 10
  && sc['gap-buffered'].ordered.bufferedCount === 3
  && sc['gap-buffered'].ordered.gapPartitionCount === 1
  && sc['gap-buffered'].ordered.watermarkSum === 10);
t('duplicate', sc['duplicate-sequence'].ordered.duplicateCount === 1
  && sc['duplicate-sequence'].ordered.deliveredCount === 14);
t('late', sc['late-sequence'].ordered.duplicateCount === 1
  && sc['late-sequence'].ordered.deliveredCount === 14);
t('overflow', sc['buffer-overflow'].ordered.deliveredCount === 0
  && sc['buffer-overflow'].ordered.bufferedCount === 4
  && sc['buffer-overflow'].ordered.overflowCount === 16);
t('single-partition', sc['single-partition'].ordered.deliveredCount === 14
  && sc['single-partition'].ordered.watermarkSum === 14);
t('terminal-0-events', sc['all-completed-masked'].ordered.eventCount === 0);
t('frontier-12-events', sc['frontier-completed-masked'].ordered.eventCount === 12);
t('verify-exact', sc['verify-exact'].verify.exact === true);
t('summary-ready-lt3', sc['summary-james'].summary.ready === '<3');
t('queued', sc['night-queue'].queued && sc['offline-queue'].queued);
t('dup-1', sc['duplicate-idempotent'].duplicates === 1);
// 闸直测:乱序缓冲/缺口填齐续交付/重复/溢出/分区并行
const mk = (slipNo, partition, sequence) => ({ slipNo, eventId: 'EVT-' + slipNo,
  operation: 'import', partition, sequence });
const reorder = evaluateOrderedDelivery(
  [mk('A', 0, 3), mk('B', 0, 2), mk('C', 0, 1)]);
t('eval-reorder', reorder.deliveredCount === 3 && reorder.bufferedCount === 0
  && JSON.stringify(reorder.deliveryOrder) === JSON.stringify(['C', 'B', 'A'])
  && reorder.watermarkSum === 3);
const gap = evaluateOrderedDelivery([mk('A', 0, 2), mk('B', 0, 3)]);
t('eval-gap', gap.deliveredCount === 0 && gap.bufferedCount === 2
  && gap.gapPartitionCount === 1 && gap.watermarkSum === 0);
const fill = evaluateOrderedDelivery(
  [mk('A', 0, 2), mk('B', 0, 3), mk('C', 0, 1)]);
t('eval-gap-fill', fill.deliveredCount === 3 && fill.bufferedCount === 0);
const dup = evaluateOrderedDelivery(
  [mk('A', 0, 1), mk('A', 0, 1), mk('B', 0, 2)]);
t('eval-dup', dup.duplicateCount === 1 && dup.deliveredCount === 2);
const ov = evaluateOrderedDelivery(
  [mk('A', 0, 2), mk('B', 0, 3), mk('C', 0, 4)], { bufferCap: 2 });
t('eval-overflow', ov.bufferedCount === 2 && ov.overflowCount === 1
  && ov.deliveredCount === 0);
const par = evaluateOrderedDelivery(
  [mk('A', 0, 2), mk('B', 1, 1), mk('C', 1, 2)]);
t('eval-partition-parallel', par.deliveredCount === 2 && par.bufferedCount === 1
  && par.gapPartitionCount === 1 && par.watermarkSum === 2);
// 篡改整拒
const tamper = (name, mutate) => {
  const copy = JSON.parse(JSON.stringify(d));
  mutate(copy);
  t('tamper-' + name, validateReceiptDispatchRegistrationOrderedDelivery(copy).length > 0);
};
tamper('expected-353', c => { c.expectedReceipts = 353; });
tamper('slip-count', c => { c.slipCount = 13; });
tamper('partition-count', c => { c.limits.partitionCount = 99; });
tamper('buffer-cap', c => { c.limits.bufferCap = 999; });
tamper('fingerprint-dup', c => {
  c.specs[1].orderedFingerprint = c.specs[0].orderedFingerprint; });
tamper('flag-true', c => { c.flags.delivered = true; });
tamper('true-state', c => { c.trueState.delivered = 14; });
tamper('scene-valid-flip', c => {
  c.scenarios.find(s => s.name === 'skip-gap-claim').valid = true; });
tamper('scene-count-flip', c => {
  c.scenarios.find(s => s.name === 'gap-buffered').ordered.deliveredCount = 14; });
tamper('watermark-flip', c => {
  c.scenarios.find(s => s.name === 'gap-buffered').ordered.watermarkSum = 14; });
// status 回读
const status = JSON.parse(readFileSync(join(HERE,
  'backup-receipt-dispatch-registration-ordered-delivery-precondition-status-2026-12-23.json'),
  'utf8'));
t('status-readback', status.totalFingerprint === d.totalFingerprint
  && status.expectedReceipts === 326 && status.scenarios.length === 111
  && validateReceiptDispatchRegistrationOrderedDelivery(status).length === 0);
t('operator', d.operator === REGISTRAR && d.saltRef === SALT_REF);
t('specs-cached', orderedSpecs().length === 14);
console.log(JSON.stringify({ pass, fail }));
process.exit(fail ? 1 : 0);
