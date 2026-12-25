'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { buildDeliveryPackage, evaluateWriteBudget, LocalSimulatedTransport, deliverPackage } = require('./delivery_adapter');

const root = path.resolve(__dirname, '../../..');
const arxivDir = path.join(root, 'semantic-true-fetch-arxiv-20261225');
function makePackage() {
  const entriesRawBytes = fs.readFileSync(path.join(arxivDir, 'arxiv-electron-entries.json'));
  return buildDeliveryPackage({
    catalogueCard: JSON.parse(fs.readFileSync(path.join(arxivDir, 'catalogue-card.json'), 'utf8')),
    entriesDocument: JSON.parse(entriesRawBytes.toString('utf8')),
    entriesRawBytes,
    sourceFiles: ['semantic-true-fetch-arxiv-20261225/catalogue-card.json', 'semantic-true-fetch-arxiv-20261225/arxiv-electron-entries.json'],
    createdAt: '2026-12-25T10:54:36+08:00',
  });
}
function tmp() { return fs.mkdtempSync(path.join(os.tmpdir(), 'gw-aladdin-adapter-')); }

test('builds auditable arXiv package with stable idempotency key', () => {
  const a = makePackage(); const b = makePackage();
  assert.equal(a.source.source_id, 'arxiv-api');
  assert.equal(a.entries.length, 10);
  assert.equal(a.idempotency_key, b.idempotency_key);
  assert.equal(a.package_sha256, b.package_sha256);
  assert.equal(a.write_budget.estimated_write_rows, 13);
  assert.equal(a.delivery_state.delivered_to_gw, false);
  assert.equal(a.target.proposed_tools_exist_on_gw, false);
});

test('write budget warns and hard-stops', () => {
  const pkg = makePackage();
  assert.equal(evaluateWriteBudget(pkg, { usedRows: 69990 }).warning, true);
  assert.equal(evaluateWriteBudget(pkg, { usedRows: 89995 }).allowed, false);
});

test('retries transient simulated failure then receipt readback succeeds', async () => {
  const dir = tmp(); const pkg = makePackage();
  const transport = new LocalSimulatedTransport({ storeFile: path.join(dir, 'receipts.json'), failuresBeforeSuccess: 1 });
  const result = await deliverPackage({ pkg, ledgerFile: path.join(dir, 'ledger.json'), transport, budget: { usedRows: 1000 } });
  assert.equal(result.status, 'simulated_accepted_not_delivered');
  assert.equal(result.attempts.length, 2);
  assert.equal(result.receipt_readback_ok, true);
  assert.equal(result.delivered_to_aladdin, false);
  const again = await deliverPackage({ pkg, ledgerFile: path.join(dir, 'ledger.json'), transport, budget: { usedRows: 1000 } });
  assert.equal(again.status, 'already_recorded');
  assert.equal(transport.calls, 2);
});

test('budget hard stop does not call transport', async () => {
  const dir = tmp(); const pkg = makePackage();
  const transport = new LocalSimulatedTransport({ storeFile: path.join(dir, 'receipts.json') });
  const result = await deliverPackage({ pkg, ledgerFile: path.join(dir, 'ledger.json'), transport, budget: { usedRows: 89995 } });
  assert.equal(result.status, 'blocked_write_budget');
  assert.equal(transport.calls, 0);
});

test('non-retryable failure stops after one attempt', async () => {
  const dir = tmp(); const pkg = makePackage();
  const transport = new LocalSimulatedTransport({ storeFile: path.join(dir, 'receipts.json'), failuresBeforeSuccess: 9, retryable: false, failureCode: 'simulated_rejected' });
  const result = await deliverPackage({ pkg, ledgerFile: path.join(dir, 'ledger.json'), transport, budget: { usedRows: 0 } });
  assert.equal(result.status, 'failed_non_retryable');
  assert.equal(result.attempts.length, 1);
});
