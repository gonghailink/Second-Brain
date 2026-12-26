'use strict';
const assert = require('assert');
const { validateRobotBrainPolicy, checkPairRobot,
  checkRobotCommand, checkUnpairRobot } = require('../src/lib/robot_brain_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const pair = { userId: 'u1', robotId: 'r1', deviceFingerprint: 'fp-abc123',
  protocol: 'mcp', ownerConsent: true, tierId: 'entry', connectedDevices: 1 };
const cmd = { userId: 'u1', robotId: 'r1', risk: 'reversible',
  pairingState: 'paired', online: true, scope: 'owner_authorized' };

t('policy ok / violations rejected', () => {
  assert.equal(validateRobotBrainPolicy({}).ok, true);
  for (const bad of [{ placement: 'general_settings' },
    { brainInsideRobotBodyOnly: true }, { platformBuildsRobotBody: true },
    { noOwnerConsentPairing: true }, { credentialValueStored: true },
    { keyOnBus: true }, { unlimitedDevicesFree: true },
    { irreversibleWithoutConfirm: true },
    { staleOfflineCommandsExecute: true }, { emergencyStopGated: true },
    { robotSeesPrivateKnowledge: true }, { robotSeesBusOrOthers: true },
    { unpairLocked: true }, { upgradeAtMarket: true }, { price: 9 }]) {
    assert.equal(validateRobotBrainPolicy(bad).ok, false, JSON.stringify(bad));
  }
});
t('entry tier pairs within 2-device quota, brain in cockpit', () => {
  const v = checkPairRobot(pair);
  assert.equal(v.decision, 'pair_ready');
  assert.equal(v.brainWhere, 'cockpit_user_brain');
  assert.equal(v.bodyWhere, 'robot_executes');
  assert.equal(v.deviceQuota, 2); assert.equal(v.paired, false);
  assert.equal(v.price, null); assert.equal(v.sellable, 0);
});
t('free tier cannot connect, guided to shop never market', () => {
  const v = checkPairRobot({ ...pair, tierId: 'free', connectedDevices: 0 });
  assert.equal(v.decision, 'device_quota_full');
  assert.equal(v.reason, 'iot_connect_entry_tier');
  assert.equal(v.where, 'shop');
});
t('quota full per tier 2/5/10, advanced no purchase action', () => {
  assert.equal(checkPairRobot({ ...pair, connectedDevices: 2 }).where, 'shop');
  assert.equal(checkPairRobot({ ...pair, tierId: 'medium',
    connectedDevices: 5 }).deviceQuota, 5);
  const adv = checkPairRobot({ ...pair, tierId: 'advanced', connectedDevices: 10 });
  assert.equal(adv.deviceQuota, 10); assert.equal(adv.nextStep, null);
});
t('admin superset unlimited devices', () => {
  const v = checkPairRobot({ ...pair, tierId: 'free',
    connectedDevices: 99, isAdmin: true });
  assert.equal(v.decision, 'pair_ready'); assert.equal(v.deviceQuota, null);
});
t('pairing needs consent, fingerprint, mcp/api protocol', () => {
  assert.equal(checkPairRobot({ ...pair, ownerConsent: false }).reason,
    'owner_consent_required');
  assert.equal(checkPairRobot({ ...pair, deviceFingerprint: '' }).reason,
    'fingerprint_required');
  assert.equal(checkPairRobot({ ...pair, deviceFingerprint: 'sk-live123' }).reason,
    'fingerprint_not_credential');
  assert.equal(checkPairRobot({ ...pair, protocol: 'bluetooth' }).reason,
    'protocol_mcp_or_api');
  assert.equal(checkPairRobot({ ...pair, protocol: 'api' }).decision, 'pair_ready');
});
t('credential fields rejected without echo', () => {
  const v = checkPairRobot({ ...pair, deviceKey: 'whatever' });
  assert.equal(v.reason, 'credential_field_rejected');
  assert.equal(JSON.stringify(v).includes('whatever'), false);
});
t('reversible command ready, brain decides body executes read-back', () => {
  const v = checkRobotCommand(cmd);
  assert.equal(v.decision, 'command_ready');
  assert.equal(v.brainDecides, true); assert.equal(v.bodyExecutes, true);
  assert.equal(v.readBackRequired, true); assert.equal(v.executed, false);
});
t('irreversible needs owner confirm now', () => {
  assert.equal(checkRobotCommand({ ...cmd, risk: 'irreversible' }).decision,
    'needs_owner_confirm_now');
  assert.equal(checkRobotCommand({ ...cmd, risk: 'irreversible',
    ownerConfirmedNow: true }).decision, 'command_ready');
  assert.equal(checkRobotCommand({ ...cmd, risk: 'read_only' }).decision,
    'command_ready');
});
t('unpaired and offline commands rejected, no stale execution', () => {
  assert.equal(checkRobotCommand({ ...cmd, pairingState: 'revoked' }).decision,
    'not_paired');
  const off = checkRobotCommand({ ...cmd, online: false });
  assert.equal(off.decision, 'robot_offline_command_expires');
  assert.equal(off.queuedStaleExecution, false);
});
t('emergency stop never gated, even unpaired offline', () => {
  const v = checkRobotCommand({ userId: 'u1', robotId: 'r1',
    command: 'emergency_stop', pairingState: 'revoked', online: false });
  assert.equal(v.decision, 'emergency_stop_now'); assert.equal(v.gated, false);
});
t('outside authorized scope rejected', () => {
  assert.equal(checkRobotCommand({ ...cmd, scope: 'private_knowledge' }).reason,
    'outside_authorized_scope');
});
t('owner unpairs anytime, data kept in user brain', () => {
  const v = checkUnpairRobot({ userId: 'u1', robotId: 'r1', requestedBy: 'owner' });
  assert.equal(v.decision, 'unpair_ready');
  assert.equal(v.commandsAfterUnpair, 'all_rejected');
  assert.equal(v.dataKeptInUserBrain, true);
  assert.equal(checkUnpairRobot({ userId: 'u1', robotId: 'r1',
    requestedBy: 'robot' }).reason, 'owner_only_unpair');
});
console.log(`${n} tests passed`);
