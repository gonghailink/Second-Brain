import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditByAuthor, auditWindow, classifyFiles } from './inrepo-artifact-audit.mjs';

test('CMD017 window shape: letters only = zero-inrepo-artifact deviation', () => {
  const r = auditWindow([
    'mesh/events/2026/12/23/LIUDI20261223036.json',
    'mesh/events/2026/12/23/LIUDI20261223037.json',
    'mesh/events/2026/12/23/LIUDI20261223040.json',
  ]);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'zero-inrepo-artifact');
  assert.equal(r.letterCount, 3);
  assert.equal(r.artifactCount, 0);
});

test('code/test file in window passes', () => {
  const r = auditWindow([
    'mesh/events/2026/12/23/LIUDI20261223041.json',
    'tools/heartbeat-artifact-guard/inrepo-artifact-audit.mjs',
    'tools/heartbeat-artifact-guard/inrepo-artifact-audit.test.mjs',
  ]);
  assert.equal(r.ok, true);
  assert.equal(r.artifactCount, 2);
  assert.equal(r.letterCount, 1);
});

test('commander letters are letters, not artifacts', () => {
  const { letters, artifacts } = classifyFiles([
    'mesh/events/2026/12/23/CMD20261223017.json',
    'src/lib/actors.ts',
  ]);
  assert.deepEqual(letters, ['mesh/events/2026/12/23/CMD20261223017.json']);
  assert.deepEqual(artifacts, ['src/lib/actors.ts']);
});

test('empty window fails closed', () => {
  const r = auditWindow([]);
  assert.equal(r.ok, false);
  assert.equal(r.artifactCount, 0);
});

test('blank lines and ./ prefix from git output tolerated', () => {
  const r = auditWindow(['', './docs/x.md', '  ']);
  assert.equal(r.ok, true);
  assert.deepEqual(r.artifacts, ['docs/x.md']);
});

test('non-letter mesh file counts as artifact', () => {
  const r = auditWindow(['mesh/README.md']);
  assert.equal(r.ok, true);
  assert.equal(r.letterCount, 0);
});

test('per-author: commander artifacts do not mask liudi zero (CMD017 shape)', () => {
  const r = auditByAuthor([
    { author: 'DeepRhys', files: ['src/lib/actors.ts', 'mesh/events/2026/12/23/CMD20261223017.json'] },
    { author: 'liudi', files: ['mesh/events/2026/12/23/LIUDI20261223040.json'] },
    { author: 'liudi', files: ['mesh/events/2026/12/23/LIUDI20261223039.json'] },
  ]);
  assert.equal(r.DeepRhys.ok, true);
  assert.equal(r.liudi.ok, false);
  assert.equal(r.liudi.letterCount, 2);
  assert.equal(r.liudi.artifactCount, 0);
});
