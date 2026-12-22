import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sendLetter } from './send-letter.mjs';

function tmpRepo() { return fs.mkdtempSync(path.join(os.tmpdir(), 'send-letter-')); }
const base = { from_member: 'liudi', to: 'commander', topic: 'tasks', level: 'routine', switch_word: '交付', ts_bj: '2026-12-23T02:55:00+08:00' };

test('pure heartbeat refused and nothing written', () => {
  const root = tmpRepo();
  const r = sendLetter({ ...base, id: 'LIUDI20261223901', title: '【心跳】六线在跑', body: '逐线补位' }, { repoRoot: root });
  assert.equal(r.ok, false); assert.equal(r.reason, 'pure-heartbeat-no-artifact');
  assert.equal(fs.existsSync(path.join(root, 'mesh')), false);
});
test('heartbeat with artifact path written to mesh/events', () => {
  const root = tmpRepo();
  const r = sendLetter({ ...base, id: 'LIUDI20261223902', title: '【心跳】', body: '实物 tools/heartbeat-artifact-guard/send-letter.mjs' }, { repoRoot: root });
  assert.equal(r.ok, true);
  assert.equal(fs.existsSync(path.join(root, r.path)), true);
});
test('heartbeat repeating old sha only refused', () => {
  const root = tmpRepo();
  const r = sendLetter({ ...base, id: 'LIUDI20261223903', title: '【心跳】实物09da36a1', body: '逐线补位' }, { repoRoot: root, previousArtifactSha: '09da36a1' });
  assert.equal(r.ok, false); assert.equal(r.reason, 'repeats-old-artifact-only');
});
test('non-heartbeat substantive letter written', () => {
  const root = tmpRepo();
  const r = sendLetter({ ...base, id: 'LIUDI20261223904', title: '【交付】send-letter入仓', body: 'tools/heartbeat-artifact-guard/send-letter.mjs' }, { repoRoot: root });
  assert.equal(r.ok, true); assert.equal(fs.existsSync(path.join(root, r.path)), true);
});
test('overwrite of existing letter refused', () => {
  const root = tmpRepo();
  const letter = { ...base, id: 'LIUDI20261223905', title: '【交付】x', body: 'a/b.mjs' };
  assert.equal(sendLetter(letter, { repoRoot: root }).ok, true);
  const r = sendLetter(letter, { repoRoot: root });
  assert.equal(r.ok, false); assert.equal(r.reason, 'already-exists');
});
