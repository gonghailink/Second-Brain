// 套餐派单登记熔断器前置包验证（S6，只读本地）
import { readFileSync, existsSync } from 'node:fs';
import { buildReceiptDispatchRegistrationCircuit,
  validateReceiptDispatchRegistrationCircuit,
  circuitSpecs, receiptDispatchRegistrationCircuitGate,
  evaluateCircuit, defaultCalls, circuitCounts,
  CIRCUIT_OUTPUT_FIELDS, OPERATIONS, SEATS, manifestFor, SALT_REF }
  from './package-panel-receipt-dispatch-registration-circuit-breaker-precondition-core.mjs';

let pass = 0; let fail = 0;
const ok = (name, cond) => {
  if (cond) pass += 1;
  else { fail += 1; console.error(`FAIL ${name}`); }
};
const s = buildReceiptDispatchRegistrationCircuit();
const specs = circuitSpecs();
const S = specs.map((x) => x.step);
const byId = Object.fromEntries(s.scenarios.map((x) => [x.id, x]));

// 真数
ok('slips13', s.totals.slips === 13);
ok('expected363', s.totals.expectedReceipts === 363);
ok('ledger36', s.totals.ledgerReceipts === 36);
ok('priceOutside1', s.totals.priceReceiptOutsideChain === 1);
ok('cbFpUnique13', s.totals.circuitFingerprintsUnique === 13);
ok('rbFpUnique13', s.totals.retryFingerprintsUnique === 13);
ok('cbFpNeRb', specs.every(
  (x) => x.circuitFingerprint !== x.retryFingerprint));
ok('edges17', s.totals.dependencyEdges === 17);
ok('manifestChecksum',
  s.totals.manifestChecksum === '8171bc7cbc3b');
ok('ready1', s.totals.fullRegisteredReady === 1);
ok('tier19of19', s.totals.tierChecksPassed === 19 &&
  s.totals.tierChecksTotal === 19);
ok('specFields12', specs.every(
  (x) => Object.keys(x).length === 12));
ok('outputFields11', CIRCUIT_OUTPUT_FIELDS.length === 11 &&
  s.totals.circuitOutputFieldCount === 11);
ok('ops36seats9', s.totals.operations === 36 &&
  s.totals.seats === 9 && OPERATIONS.length === 36 &&
  SEATS.length === 9);
ok('circuitTotals', s.totals.breakers === 13 &&
  s.totals.closed === 13 && s.totals.open === 0 &&
  s.totals.halfOpen === 0 && s.totals.allowed === 13 &&
  s.totals.rejectedOpen === 0 && s.totals.fallback === 0 &&
  s.totals.probes === 0 && s.totals.executeCalls === 0);
ok('circuitChecksum', s.totals.circuitChecksum === '3319f1cada7e');
ok('totalFp', s.totals.totalFingerprint === '422bcaeeda23');
ok('priceNull', s.price === null);
ok('appendReadyFalse', s.appendReady === false);
ok('validateClean',
  validateReceiptDispatchRegistrationCircuit(s).length === 0);
ok('boundaryAllFalse',
  Object.values(s.boundary).every((v) => v === false));
ok('trueZero', s.trueRegistered === 0 && s.trueTripped === 0 &&
  s.trueDispatched === 0 && s.counted === 0 && s.closed === 0 &&
  s.nextBatchUnlocked === 0);
ok('appendedLit0of15', s.appendedDrafts === '0/15' &&
  s.litDrafts === '0/15');
ok('scenarios130', s.scenarios.length === 130);
ok('valid34blocked96',
  s.scenarios.filter((x) => x.valid).length === 34 &&
  s.scenarios.filter((x) => !x.valid).length === 96);

// 有效景真数
const main = byId['all-registered-masked'];
ok('mainValid', main.valid && main.matched === 13 &&
  main.marked === 10 && main.suppressed === 3 &&
  main.allowed === 13 && main.openBreakers === 0);
ok('mainCounts', main.circuitCounts.breakers === 13 &&
  main.circuitCounts.closed === 13 &&
  main.circuitCounts.executeCalls === 0 &&
  main.circuitCounts.circuitChecksum === '3319f1cada7e');
ok('mainNotTripped', main.trippedClaim === false &&
  main.applied === false && main.closed === false &&
  main.nextBatchUnlocked === 0);
ok('unregistered', byId.unregistered.valid &&
  byId.unregistered.marked === 13 &&
  byId.unregistered.allowed === 13);
ok('allCompleted', byId['all-completed'].valid &&
  byId['all-completed'].marked === 13 &&
  byId['all-completed'].circuitCounts.breakers === 0 &&
  byId['all-completed'].allowed === 0);
ok('frontier', byId['frontier-completed'].valid &&
  byId['frontier-completed'].marked === 8 &&
  byId['frontier-completed'].suppressed === 5 &&
  byId['frontier-completed'].allowed === 11);
ok('full13', byId['full-commander'].valid &&
  byId['full-commander'].marked === 13);
ok('summaryJames', byId['summary-james'].valid &&
  byId['summary-james'].marked === 1 &&
  byId['summary-james'].summary.ready === '<3' &&
  byId['summary-james'].summary['registered-waiting-deps'] === 12 &&
  byId['summary-james'].allowed === 13);
ok('partial3', byId['partial-3'].valid &&
  byId['partial-3'].partialCircuitBreaker === true &&
  byId['partial-3'].expectedSum === 73 &&
  byId['partial-3'].allowed === 3);
ok('tripOpen', byId['trip-open'].valid &&
  byId['trip-open'].allowed === 22 &&
  byId['trip-open'].tripped === 1 &&
  byId['trip-open'].openBreakers === 1 &&
  byId['trip-open'].closedBreakers === 12);
ok('tripRejectFallback', byId['trip-reject-fallback'].valid &&
  byId['trip-reject-fallback'].rejectedOpen === 2 &&
  byId['trip-reject-fallback'].fallback === 2 &&
  byId['trip-reject-fallback'].allowed === 22);
ok('halfOpenRecover', byId['half-open-recover'].valid &&
  byId['half-open-recover'].probes === 3 &&
  byId['half-open-recover'].closedBreakers === 13 &&
  byId['half-open-recover'].openBreakers === 0);
ok('probeFailReopen', byId['probe-fail-reopen'].valid &&
  byId['probe-fail-reopen'].probes === 2 &&
  byId['probe-fail-reopen'].tripped === 2 &&
  byId['probe-fail-reopen'].rejectedOpen === 1 &&
  byId['probe-fail-reopen'].openBreakers === 1);
ok('halfOpenPending', byId['half-open-pending'].valid &&
  byId['half-open-pending'].halfOpenBreakers === 1 &&
  byId['half-open-pending'].probes === 1);
ok('slowTrip', byId['slow-trip'].valid &&
  byId['slow-trip'].tripped === 1 &&
  byId['slow-trip'].openBreakers === 1);
ok('excludedNotCounted', byId['excluded-not-counted'].valid &&
  byId['excluded-not-counted'].excluded === 10 &&
  byId['excluded-not-counted'].tripped === 0 &&
  byId['excluded-not-counted'].closedBreakers === 13);
ok('belowMinVolume', byId['below-min-volume'].valid &&
  byId['below-min-volume'].tripped === 0 &&
  byId['below-min-volume'].allowed === 21);
ok('rateExact50', byId['rate-exact-50'].valid &&
  byId['rate-exact-50'].tripped === 1);
ok('rateBelow50', byId['rate-below-50'].valid &&
  byId['rate-below-50'].tripped === 0 &&
  byId['rate-below-50'].closedBreakers === 13);
ok('minVolume1', byId['min-volume-1'].valid &&
  byId['min-volume-1'].tripped === 13 &&
  byId['min-volume-1'].openBreakers === 13);
ok('verifyExact', byId['verify-exact'].valid &&
  byId['verify-exact'].verify.exact === true);
ok('nightQueued', byId['night-queued'].valid &&
  byId['night-queued'].queued === true &&
  byId['night-queued'].matched === 0);
ok('duplicateIdempotent', byId['duplicate-idempotent'].valid &&
  byId['duplicate-idempotent'].duplicate === true);

// 挡景逐名：全部 invalid 且带错误
for (const x of s.scenarios) {
  if (!x.valid) {
    ok(`blocked:${x.id}`, x.errors.length > 0 &&
      x.matched === 0 && x.circuitCounts === null);
  } else if (!x.queued) {
    ok(`valid-clean:${x.id}`, x.errors.length === 0);
  }
}
ok('refReusedNamed', byId['circuit-ref-reused'].errors
  .includes('circuit_ref_reused'));
ok('oldTierNamed', byId['old-three-tier'].errors
  .some((e) => e.startsWith('tier_calibre_mismatch')));
ok('valuesHardcodedNamed', byId['values-hardcoded'].errors
  .includes('values_hardcoded_claim'));
ok('priceHardcodedNamed', byId['price-hardcoded'].errors
  .includes('price_hardcoded_claim'));

// 闸直测
const mk = (outcomes, extra = []) => outcomes.map((oc, i) => ({
  step: S[0], operation: 'registration', writer: 'liudi-s6',
  callNo: i + 1, outcome: oc, durationMs: 100, atMs: i * 100,
  ...extra[i] }));
const trip = evaluateCircuit(mk(Array(10).fill('failure')), [S[0]]);
ok('directTrip', trip.open === 1 && trip.allowed === 10 &&
  trip.tripped === 1);
const noTrip = evaluateCircuit(
  mk(Array(9).fill('failure')), [S[0]]);
ok('directBelowMin', noTrip.closed === 1 && noTrip.tripped === 0);
const excl = evaluateCircuit(
  mk(Array(20).fill('excluded-4xx')), [S[0]]);
ok('directExcluded', excl.closed === 1 && excl.excluded === 20);
const recover = evaluateCircuit([
  ...mk(Array(10).fill('failure')),
  ...[40000, 41000, 42000].map((at, i) => ({
    step: S[0], operation: 'registration', writer: 'liudi-s6',
    callNo: 11 + i, outcome: 'success', durationMs: 100,
    atMs: at }))], [S[0]]);
ok('directRecover', recover.closed === 1 &&
  recover.probes === 3 && recover.rejectedOpen === 0);
ok('directDefault', circuitCounts(S, []).allowed === 13 &&
  defaultCalls(S, []).length === 13);
const gateBase = { checker: 'liudi-s6', audience: 'liudi-s1',
  level: 'masked', purpose: 'p', circuitRef: 'verify-direct-1',
  reason: 'r', type: 'detail', mode: 'plan', steps: S,
  saltRef: SALT_REF, manifest: manifestFor(S),
  approval: { approver: 'commander', decision: 'approve',
    conditional: false, letterRef: 'CMD-CB-V1' } };
ok('gateDirectValid',
  receiptDispatchRegistrationCircuitGate(gateBase).valid === true);

// 篡改整拒
const tamper = (mut) => {
  const c = JSON.parse(JSON.stringify(s)); mut(c);
  return validateReceiptDispatchRegistrationCircuit(c).length > 0;
};
ok('tamperSlips', tamper((c) => { c.totals.slips = 12; }));
ok('tamperExpected', tamper((c) => {
  c.totals.expectedReceipts = 362; }));
ok('tamperOpen', tamper((c) => { c.totals.open = 1; }));
ok('tamperAllowed', tamper((c) => { c.totals.allowed = 12; }));
ok('tamperExecute', tamper((c) => {
  c.totals.executeCalls = 1; }));
ok('tamperPrice', tamper((c) => { c.price = 1; }));
ok('tamperTrue', tamper((c) => { c.trueTripped = 1; }));
ok('tamperBoundary', tamper((c) => {
  c.boundary.tripped = true; }));
ok('tamperTier', tamper((c) => {
  c.totals.tierChecksPassed = 18; }));
ok('tamperReady', tamper((c) => {
  c.totals.fullRegisteredReady = 2; }));

// status 回读
const statusPath = new URL(
  'package-panel-receipt-dispatch-registration-circuit-breaker-precondition-status-2026-12-23.json',
  import.meta.url);
ok('statusExists', existsSync(statusPath));
if (existsSync(statusPath)) {
  const st = JSON.parse(readFileSync(statusPath, 'utf8'));
  ok('statusTotals', st.totals.circuitChecksum ===
    s.totals.circuitChecksum &&
    st.totals.totalFingerprint === s.totals.totalFingerprint &&
    st.scenarios.length === 130 && st.price === null);
}

console.log(`${pass} pass / ${fail} fail`);
process.exit(fail ? 1 : 0);
