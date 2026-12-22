import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validateLetter } from './letter-schema.mjs';
import { sendLetter } from './send-letter.mjs';

const good = {
  id: 'LIUDI20261223029', from_member: 'liudi', to: 'commander', topic: 'tasks',
  level: 'routine', switch_word: '交付', reply_to: 'CMD20261223010',
  ledger_hint: 'LIUDI029', title: '【交付】x', body: 'tools/heartbeat-artifact-guard/letter-schema.mjs',
  evidence: 'tests', ts_bj: '2026-12-23T04:35:00+08:00',
};

test('well-formed letter passes', () => {
  assert.deepEqual(validateLetter(good), { ok: true, reason: 'schema-ok' });
});
test('missing switch_word rejected', () => {
  const { switch_word, ...rest } = good;
  assert.equal(validateLetter(rest).reason, 'missing-field:switch_word');
});
test('unknown switch word rejected', () => {
  assert.equal(validateLetter({ ...good, switch_word: '闲聊' }).reason, 'unknown-switch-word');
});
test('id date vs ts_bj mismatch rejected (misfile guard)', () => {
  assert.equal(validateLetter({ ...good, ts_bj: '2026-12-24T04:35:00+08:00' }).reason, 'id-date-ts-mismatch');
});
test('bad id format rejected', () => {
  assert.equal(validateLetter({ ...good, id: 'LIUDI29' }).reason, 'bad-id-format');
});
test('bad reply_to format rejected', () => {
  assert.equal(validateLetter({ ...good, reply_to: 'CMD010' }).reason, 'bad-reply-to-format');
});
test('ledger_hint mismatch rejected', () => {
  assert.equal(validateLetter({ ...good, ledger_hint: 'LIUDI030' }).reason, 'ledger-hint-mismatch');
});
test('send-letter refuses schema-bad letter and writes nothing', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'send-letter-schema-'));
  const r = sendLetter({ ...good, switch_word: '闲聊' }, { repoRoot: root });
  assert.equal(r.ok, false); assert.equal(r.reason, 'unknown-switch-word');
  assert.equal(fs.existsSync(path.join(root, 'mesh')), false);
});
test('send-letter writes schema-good letter', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'send-letter-schema-'));
  const r = sendLetter(good, { repoRoot: root });
  assert.equal(r.ok, true);
  assert.equal(fs.existsSync(path.join(root, r.path)), true);
});
