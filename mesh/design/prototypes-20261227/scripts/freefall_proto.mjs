#!/usr/bin/env node
// Freefall hand/foot organ prototype (local only, no install, no driving).
// Rules (James 2026-12-25): the organ lives on the USER's own computer,
// paired and authorized; the gateway only sends tasks and receives status.
// Switch is an advanced feature, default OFF, fail-closed. Read/guide
// first; acting (mouse/keyboard) needs explicit per-task user
// authorization. Screen frames stay in the user layer (user-chosen model);
// frames/credentials never enter the gateway envelope, status, or audit.
// User permission == user-AI permission: an AI actor may never exceed the
// paired user's own permission set. Team AI uses the same gateway face.
// sellable=0, price=null, charging=false.
import { pathToFileURL } from 'node:url';

export const TIERS = Object.freeze(['free', 'entry', 'medium', 'advanced']);
export const MODES = Object.freeze(['observe', 'guide', 'act']);
export const SWITCH = Object.freeze({
  feature: 'freefall_hands', minTier: 'advanced', defaultOn: false,
  sellable: 0, price: null, charging: false,
});
// Actions never delegated to the organ, even with authorization.
export const FORBIDDEN_ACTIONS = Object.freeze([
  'enter_credential', 'payment', 'transfer_money', 'delete_irreversible',
  'change_password', 'disable_security',
]);
const FRAME_KEYS = ['frame', 'screenshot', 'image', 'screen', 'pixels'];
const CRED_KEYS = ['password', 'token', 'secret', 'credential', 'apiKey', 'api_key'];

const tierIdx = (t) => TIERS.indexOf(t);
const deny = (reason) => ({ ok: false, reason });

// Pairing registry: device -> owner user. Unpaired devices are invisible.
export class OrganBus {
  constructor() {
    this.devices = new Map(); // deviceId -> {owner, pairedAt, stopped}
    this.tasks = new Map();   // taskId -> task record
    this.audit = [];
  }
  pair({ deviceId, owner, userConsent } = {}) {
    if (!deviceId || !owner) return deny('missing_pairing_fields');
    if (userConsent !== true) return deny('pairing_requires_user_consent');
    if (this.devices.has(deviceId)) return deny('already_paired');
    this.devices.set(deviceId, { owner, pairedAt: Date.now(), stopped: false });
    return { ok: true, deviceId, owner };
  }
  unpair({ deviceId, owner } = {}) {
    const d = this.devices.get(deviceId);
    if (!d) return deny('unknown_device');
    if (d.owner !== owner) return deny('not_owner');
    this.devices.delete(deviceId);
    for (const t of this.tasks.values())
      if (t.deviceId === deviceId && t.state === 'running') t.state = 'revoked';
    return { ok: true };
  }
  // User kill switch: immediate, revokes running tasks on the device.
  stop({ deviceId, owner } = {}) {
    const d = this.devices.get(deviceId);
    if (!d) return deny('unknown_device');
    if (d.owner !== owner) return deny('not_owner');
    d.stopped = true;
    let revoked = 0;
    for (const t of this.tasks.values())
      if (t.deviceId === deviceId && t.state === 'running') { t.state = 'revoked'; revoked++; }
    return { ok: true, revoked };
  }
  resume({ deviceId, owner } = {}) {
    const d = this.devices.get(deviceId);
    if (!d) return deny('unknown_device');
    if (d.owner !== owner) return deny('not_owner');
    d.stopped = false;
    return { ok: true };
  }

  // Gateway task envelope: whitelist fields only. Frames/credentials in
  // the envelope are hard-rejected, never silently stripped.
  dispatch({ taskId, deviceId, actor, mode, action, tier, switchOn,
             userPermissions, actorPermissions, actGrant, now = Date.now() } = {}) {
    const reject = (reason) => { this.#log(taskId, actor, mode, reason); return deny(reason); };
    if (!taskId || this.tasks.has(taskId)) return reject('bad_or_duplicate_task');
    if (!MODES.includes(mode)) return reject('unknown_mode');
    if (switchOn !== true) return reject('switch_off');           // default off
    if (tierIdx(tier) < tierIdx(SWITCH.minTier)) return reject('tier_below_advanced');
    const d = this.devices.get(deviceId);
    if (!d) return reject('unpaired_device');
    if (d.stopped) return reject('user_stopped');
    if (!actor || !actor.id) return reject('unknown_actor');
    // User permission == user-AI permission: actor may not exceed user.
    const userPerms = new Set(userPermissions ?? []);
    for (const p of actorPermissions ?? [])
      if (!userPerms.has(p)) return reject('actor_exceeds_user_permission');
    if (actor.kind === 'user_ai' && actor.owner !== d.owner)
      return reject('user_ai_not_device_owner');
    if (FORBIDDEN_ACTIONS.includes(action)) return reject('forbidden_action');
    if (mode === 'act') {
      // Acting needs explicit per-task user authorization, unexpired,
      // scoped to this device and action. Observe/guide need none.
      if (!actGrant || actGrant.grantedBy !== d.owner)
        return reject('act_requires_user_authorization');
      if (actGrant.deviceId !== deviceId) return reject('grant_device_mismatch');
      if (!Array.isArray(actGrant.actions) || !actGrant.actions.includes(action))
        return reject('grant_action_not_scoped');
      if (!(actGrant.expiresAt > now)) return reject('grant_expired');
    }
    const task = { taskId, deviceId, actorId: actor.id, mode, action,
                   state: 'running', frameLocation: 'user_layer' };
    this.tasks.set(taskId, task);
    this.#log(taskId, actor, mode, 'dispatched');
    // Gateway sees task + state only, never frames.
    return { ok: true, taskId, state: 'running', frameLocation: 'user_layer' };
  }

  // Status coming back from the organ: state/progress only. Any frame or
  // credential field hard-rejects the whole status (fail-closed).
  reportStatus({ taskId, state, progress, ...rest } = {}) {
    const keys = Object.keys(rest);
    if (keys.some((k) => FRAME_KEYS.includes(k))) return deny('frame_must_stay_user_layer');
    if (keys.some((k) => CRED_KEYS.includes(k))) return deny('credential_in_status');
    const t = this.tasks.get(taskId);
    if (!t) return deny('unknown_task');
    if (t.state !== 'running') return deny('task_not_running');
    if (!['running', 'done', 'failed'].includes(state)) return deny('unknown_state');
    t.state = state;
    return { ok: true, taskId, state, progress: progress ?? null };
  }

  #log(taskId, actor, mode, verdict) {
    const row = { taskId: taskId ?? null, actorId: actor?.id ?? null, mode: mode ?? null, verdict };
    const s = JSON.stringify(row);
    if (FRAME_KEYS.some((k) => s.includes(`"${k}"`)) ||
        CRED_KEYS.some((k) => s.includes(`"${k}"`)))
      throw new Error('audit_scrub_failed');
    this.audit.push(row);
  }
}

function selftest() {
  let pass = 0, fail = 0;
  const eq = (name, got, want) => {
    if (JSON.stringify(got) === JSON.stringify(want)) pass++;
    else { fail++; console.log('FAIL', name, 'got', JSON.stringify(got), 'want', JSON.stringify(want)); }
  };
  const bus = new OrganBus();
  const userAI = { id: 'ai-1', kind: 'user_ai', owner: 'u1' };
  const base = { deviceId: 'pc1', actor: userAI, tier: 'advanced', switchOn: true,
                 userPermissions: ['read_screen', 'click'], actorPermissions: ['read_screen'] };
  eq('pair-no-consent', bus.pair({ deviceId: 'pc1', owner: 'u1' }).reason, 'pairing_requires_user_consent');
  eq('pair-ok', bus.pair({ deviceId: 'pc1', owner: 'u1', userConsent: true }).ok, true);
  eq('pair-dup', bus.pair({ deviceId: 'pc1', owner: 'u1', userConsent: true }).reason, 'already_paired');
  eq('switch-default-off', SWITCH.defaultOn, false);
  eq('dispatch-switch-off', bus.dispatch({ ...base, taskId: 't0', mode: 'observe', action: 'read_screen', switchOn: false }).reason, 'switch_off');
  eq('dispatch-tier-low', bus.dispatch({ ...base, taskId: 't0b', mode: 'observe', action: 'read_screen', tier: 'medium' }).reason, 'tier_below_advanced');
  eq('observe-ok', bus.dispatch({ ...base, taskId: 't1', mode: 'observe', action: 'read_screen' }).ok, true);
  eq('guide-ok', bus.dispatch({ ...base, taskId: 't2', mode: 'guide', action: 'read_screen' }).ok, true);
  eq('act-no-grant', bus.dispatch({ ...base, taskId: 't3', mode: 'act', action: 'click', actorPermissions: ['click'] }).reason, 'act_requires_user_authorization');
  const grant = { grantedBy: 'u1', deviceId: 'pc1', actions: ['click'], expiresAt: 2000 };
  eq('act-grant-ok', bus.dispatch({ ...base, taskId: 't4', mode: 'act', action: 'click', actorPermissions: ['click'], actGrant: grant, now: 1000 }).ok, true);
  eq('act-grant-expired', bus.dispatch({ ...base, taskId: 't5', mode: 'act', action: 'click', actorPermissions: ['click'], actGrant: grant, now: 3000 }).reason, 'grant_expired');
  eq('act-grant-scope', bus.dispatch({ ...base, taskId: 't6', mode: 'act', action: 'type', actorPermissions: ['click'], actGrant: grant, now: 1000 }).reason, 'grant_action_not_scoped');
  eq('act-grant-device', bus.dispatch({ ...base, taskId: 't7', mode: 'act', action: 'click', actorPermissions: ['click'], actGrant: { ...grant, deviceId: 'pc2' }, now: 1000 }).reason, 'grant_device_mismatch');
  eq('forbidden-payment', bus.dispatch({ ...base, taskId: 't8', mode: 'act', action: 'payment', actGrant: { ...grant, actions: ['payment'] }, now: 1000 }).reason, 'forbidden_action');
  eq('forbidden-credential', bus.dispatch({ ...base, taskId: 't9', mode: 'act', action: 'enter_credential', actGrant: { ...grant, actions: ['enter_credential'] }, now: 1000 }).reason, 'forbidden_action');
  eq('actor-exceeds-user', bus.dispatch({ ...base, taskId: 't10', mode: 'observe', action: 'read_screen', actorPermissions: ['admin'] }).reason, 'actor_exceeds_user_permission');
  eq('other-user-ai', bus.dispatch({ ...base, taskId: 't11', mode: 'observe', action: 'read_screen', actor: { id: 'ai-2', kind: 'user_ai', owner: 'u2' } }).reason, 'user_ai_not_device_owner');
  eq('team-ai-same-face', bus.dispatch({ ...base, taskId: 't12', mode: 'observe', action: 'read_screen', actor: { id: 'team-1', kind: 'team_ai' } }).ok, true);
  eq('unpaired', bus.dispatch({ ...base, taskId: 't13', deviceId: 'nope', mode: 'observe', action: 'read_screen' }).reason, 'unpaired_device');
  eq('unknown-mode', bus.dispatch({ ...base, taskId: 't14', mode: 'drive', action: 'click' }).reason, 'unknown_mode');
  eq('status-ok', bus.reportStatus({ taskId: 't1', state: 'done', progress: 100 }).ok, true);
  eq('status-frame-rejected', bus.reportStatus({ taskId: 't2', state: 'running', frame: 'base64...' }).reason, 'frame_must_stay_user_layer');
  eq('status-cred-rejected', bus.reportStatus({ taskId: 't2', state: 'running', password: 'x' }).reason, 'credential_in_status');
  eq('status-unknown-task', bus.reportStatus({ taskId: 'zz', state: 'done' }).reason, 'unknown_task');
  const stop = bus.stop({ deviceId: 'pc1', owner: 'u1' });
  eq('stop-ok', stop.ok, true);
  eq('stop-revokes-running', stop.revoked >= 1, true);
  eq('dispatch-while-stopped', bus.dispatch({ ...base, taskId: 't15', mode: 'observe', action: 'read_screen' }).reason, 'user_stopped');
  eq('stop-not-owner', bus.stop({ deviceId: 'pc1', owner: 'u2' }).reason, 'not_owner');
  eq('resume-ok', bus.resume({ deviceId: 'pc1', owner: 'u1' }).ok, true);
  eq('unpair-ok', bus.unpair({ deviceId: 'pc1', owner: 'u1' }).ok, true);
  eq('dispatch-after-unpair', bus.dispatch({ ...base, taskId: 't16', mode: 'observe', action: 'read_screen' }).reason, 'unpaired_device');
  eq('audit-no-frame', JSON.stringify(bus.audit).includes('"frame"'), false);
  eq('sellable', SWITCH.sellable, 0);
  eq('price', SWITCH.price, null);
  console.log(`selftest ${fail ? 'FAIL' : 'ok'} pass=${pass} fail=${fail} switchDefault=off minTier=advanced frame=user_layer sellable=0`);
  return fail;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--selftest')) process.exit(selftest() ? 1 : 0);
  console.log(JSON.stringify(SWITCH));
}
