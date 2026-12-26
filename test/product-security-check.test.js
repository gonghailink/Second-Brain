'use strict';
const assert = require('node:assert');
const { validateProductSecurityPolicy, checkPermissionManifest,
  checkEgressWhitelist, checkProductSecurityGate, checkRuntimeAccess,
  checkSecurityIncident } = require('../src/lib/product_security_check.js');
let n = 0;
function t(name, fn) { fn(); n += 1; console.log('ok', name); }
const HASH = 'a'.repeat(64);
const base = { productId: 'p1', sellerId: 's1', artifactHash: HASH,
  scan: { scanner: 'platform-scanner', artifactHash: HASH,
    malware: 'pass', backdoor: 'pass',
    criticalFindings: 0, highFindings: 0 },
  permissions: [
    { permission: 'read_public_knowledge', justification: '答题要公开知识' },
    { permission: 'write_own_space', justification: '存商品自己的数据' }],
  sandbox: { enabled: true, filesystem: 'own_space_only' },
  egressDomains: [], egressDataClasses: [] };
t('clean product passes gate to human review', () => {
  const r = checkProductSecurityGate(base);
  assert.strictEqual(r.decision, 'security_gate_pass');
  assert.strictEqual(r.listed, false);
  assert.strictEqual(r.apiKeyAccess, false);
  assert.strictEqual(r.busAccess, false);
  assert.deepStrictEqual(r.defaultGranted, []);
});
t('malware or backdoor scan fail blocks', () => {
  assert.strictEqual(checkProductSecurityGate({ ...base,
    scan: { ...base.scan, malware: 'fail' } }).ok, false);
  assert.strictEqual(checkProductSecurityGate({ ...base,
    scan: { ...base.scan, backdoor: 'unknown' } }).ok, false);
  assert.strictEqual(checkProductSecurityGate({ ...base,
    scan: { ...base.scan, highFindings: 1 } }).ok, false);
});
t('scan must cover this artifact version', () => {
  assert.strictEqual(checkProductSecurityGate({ ...base,
    scan: { ...base.scan, artifactHash: 'b'.repeat(64) } }).ok, false);
  assert.strictEqual(checkProductSecurityGate({ ...base,
    artifactHash: 'short' }).ok, false);
});
t('permission theft manifest rejected', () => {
  for (const p of ['read_api_key', 'read_private_knowledge',
    'bus_access', 'impersonate_user', 'charge_payment']) {
    assert.strictEqual(checkPermissionManifest(
      [{ permission: p, justification: 'x' }]).ok, false, p);
  }
  assert.strictEqual(checkPermissionManifest(
    [{ permission: 'god_mode', justification: 'x' }]).ok, false);
  assert.strictEqual(checkPermissionManifest(
    [{ permission: 'notify_user' }]).ok, false);
});
t('sandbox required own space only', () => {
  assert.strictEqual(checkProductSecurityGate({ ...base,
    sandbox: { enabled: false } }).ok, false);
  assert.strictEqual(checkProductSecurityGate({ ...base,
    sandbox: { enabled: true, filesystem: 'host' } }).ok, false);
  assert.strictEqual(checkProductSecurityGate({ ...base,
    sandbox: { enabled: true, filesystem: 'own_space_only',
      busAccess: true } }).ok, false);
});
t('egress whitelist only no wildcard no private net', () => {
  const net = [{ permission: 'network_egress_whitelisted',
    justification: '调自己的服务' }];
  assert.strictEqual(checkEgressWhitelist({ permissions: net,
    egressDomains: ['*.evil.com'] }).ok, false);
  assert.strictEqual(checkEgressWhitelist({ permissions: net,
    egressDomains: ['127.0.0.1'] }).ok, false);
  assert.strictEqual(checkEgressWhitelist({ permissions: net,
    egressDomains: [] }).ok, false);
  assert.strictEqual(checkEgressWhitelist({ permissions: net,
    egressDomains: ['api.example.com'],
    egressDataClasses: ['private_knowledge'] }).ok, false);
  assert.strictEqual(checkEgressWhitelist({ permissions: net,
    egressDomains: ['api.example.com'],
    egressDataClasses: ['product_telemetry'] }).ok, true);
});
t('runtime never key private bus', () => {
  for (const resource of ['api_key', 'read_private_knowledge', 'bus']) {
    const r = checkRuntimeAccess({ productId: 'p1', resource,
      grantedPermissions: ['read_public_knowledge'] });
    assert.strictEqual(r.decision, 'deny', resource);
    assert.strictEqual(r.auditLogged, true);
  }
});
t('runtime only granted scope', () => {
  assert.strictEqual(checkRuntimeAccess({ productId: 'p1',
    resource: 'notify_user',
    grantedPermissions: [] }).decision, 'deny');
  assert.strictEqual(checkRuntimeAccess({ productId: 'p1',
    resource: 'read_public_knowledge',
    grantedPermissions: ['read_public_knowledge'] }).decision, 'allow');
  assert.strictEqual(checkRuntimeAccess({ productId: 'p1',
    resource: 'network_egress_whitelisted',
    grantedPermissions: ['network_egress_whitelisted'],
    egressDomains: ['api.example.com'],
    targetDomain: 'evil.com' }).decision, 'deny');
});
t('confirmed incident delist freeze notify', () => {
  const r = checkSecurityIncident({ productId: 'p1', sellerId: 's1',
    kind: 'permission_theft', confirmed: true, buyerCount: 12 });
  assert.strictEqual(r.decision, 'delist_freeze_notify');
  assert.strictEqual(r.delisted, true);
  assert.strictEqual(r.shopFrozen, true);
  assert.strictEqual(r.buyersNotified, true);
  assert.strictEqual(r.evidencePreserved, true);
  assert.ok(r.reinstateRequires.includes('rescan_pass'));
});
t('unconfirmed suspends pending investigation', () => {
  const r = checkSecurityIncident({ productId: 'p1', sellerId: 's1',
    kind: 'backdoor', confirmed: false });
  assert.strictEqual(r.decision, 'suspend_pending_investigation');
  assert.strictEqual(r.shopFrozen, false);
  assert.strictEqual(checkSecurityIncident({ productId: 'p1',
    sellerId: 's1', kind: 'backdoor', confirmed: 'yes' }).ok, false);
});
t('policy rejects skip scan self certify silent incident', () => {
  assert.strictEqual(validateProductSecurityPolicy(
    { skipScan: true }).ok, false);
  assert.strictEqual(validateProductSecurityPolicy(
    { sellerSelfCertify: true }).ok, false);
  assert.strictEqual(validateProductSecurityPolicy(
    { giveApiKeyToProduct: true }).ok, false);
  assert.strictEqual(validateProductSecurityPolicy(
    { silentIncident: true }).ok, false);
  assert.strictEqual(validateProductSecurityPolicy({}).ok, true);
});
t('credential and payment rejected not echoed price null', () => {
  const r = checkProductSecurityGate({ ...base,
    nested: { token: 'x' } });
  assert.strictEqual(r.ok, false);
  assert.ok(!JSON.stringify(r).includes('"x"'));
  assert.strictEqual(checkProductSecurityGate({ ...base,
    amount: 1 }).ok, false);
  const ok = checkProductSecurityGate(base);
  assert.strictEqual(ok.price, null);
  assert.strictEqual(ok.commission, null);
});
console.log(`product_security ${n}/${n} pass`);
