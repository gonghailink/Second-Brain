import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkHeartbeat } from './guard.mjs';

test('pure heartbeat no artifact rejected', () => {
  assert.equal(checkHeartbeat({ title: '【心跳】六线在跑', body: '逐线补位' }).ok, false);
});
test('heartbeat repeating old sha only rejected', () => {
  const r = checkHeartbeat({ title: '【心跳】实物4cb94a91 tests28/28', body: '' }, { previousArtifactSha: '4cb94a91' });
  assert.equal(r.ok, false); assert.equal(r.reason, 'repeats-old-artifact-only');
});
test('heartbeat with artifact path passes', () => {
  assert.equal(checkHeartbeat({ title: '【心跳】', body: '实物 tools/heartbeat-artifact-guard/guard.mjs tests pass' }).ok, true);
});
test('heartbeat with new commit passes', () => {
  assert.equal(checkHeartbeat({ title: '【心跳】', body: '提交 abc1234' }, { previousArtifactSha: '4cb94a91' }).ok, true);
});
test('heartbeat with explicit blocker passes', () => {
  assert.equal(checkHeartbeat({ title: '【心跳】', body: '卡点：等指挥官裁定，恢复条件=裁定信入仓' }).ok, true);
});
test('non-heartbeat letter not gated', () => {
  assert.equal(checkHeartbeat({ title: '【交付】某功能', body: 'done' }).ok, true);
});
