import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditLetters } from './audit-letters.mjs';

test('flags LIUDI023-style pure auto heartbeat', () => {
  const bad = auditLetters([{ id: 'LIUDI20261223023', title: '【心跳】六弟在跑 自动心跳', body: '【心跳】六弟在跑，逐线补位不停。自动心跳。', evidence: 'automatic ledger heartbeat' }]);
  assert.deepEqual(bad, [{ id: 'LIUDI20261223023', ok: false, reason: 'pure-heartbeat-no-artifact' }]);
});

test('heartbeat with artifact path not flagged', () => {
  assert.deepEqual(auditLetters([{ id: 'X1', title: '【心跳】', body: '实物 tools/heartbeat-artifact-guard/audit-letters.mjs' }]), []);
});

test('substantive non-heartbeat letter not flagged', () => {
  assert.deepEqual(auditLetters([{ id: 'X2', title: '【接上】回执', body: '办理完毕' }]), []);
});
