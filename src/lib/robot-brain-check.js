'use strict';
/** robot_brain_check.js — 驾驶舱接机器人·成为机器人大脑校验（纯逻辑）
 * 掌舵人问（2026-12-24）：驾驶舱可以接机器人吗？变成机器人的大脑。
 * 落法（万物脑接口定版）：大脑在驾驶舱/用户大脑节点里判断、记
 * 忆、说话，机器人是手脚身体在外执行——脑身分离，机器人坏了
 * 换身体大脑还在。机器人经🛰️万物智联「🤖机器人」功能按钮配
 * 对接入（设置集成一个按钮），走 MCP+API 双协议插座，平台只
 * 握接口协议层，不做机器人本体。会员面：接机器人属万物互联，
 * 入门起（iot_connect 最低入门），台数占万物互联配额（入门2/
 * 中级5/高级10，复用 quota_check 防漂移），超额去商店升级永
 * 不去市场，管理员超集不限台数照报用量。安全面：配对须主人
 * 亲确认、只登记设备指纹不收凭证值、钥匙存用户层不进总线；
 * 指令分只读/可逆/不可逆三档，不可逆（开门/付款/删除/动
 * 作伤人风险）须主人当场确认，离线指令过期作废不补执行旧
 * 令，急停永远可用不卡会员档位；机器人只见主人授权范围，
 * 私有知识不外泄、见不到总线与他人数据；解绑主人随时可，
 * 解绑后指令全拒、数据保留在用户大脑。本件不联网不落库不
 * 真连机器人，price=null、sellable=0。 */
const { DEFAULT_QUOTAS } = require('./quota_check.js');
const { TIERS } = require('./tier_charts.js');
const PROTOCOLS = Object.freeze(['mcp', 'api']);
const RISK_LEVELS = Object.freeze(['read_only', 'reversible', 'irreversible']);
const CREDENTIAL_FIELDS = ['apiKey', 'api_key', 'keyValue', 'key_value',
  'secret', 'token', 'password', 'authorization', 'bearer', 'deviceKey'];
function stop(reason, extra) {
  return { decision: 'stop', ok: false, reason, charge: 0, price: null,
    sellable: 0, usable: false, ...extra };
}
function isId(v) { return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= 128; }
function hasCredentialField(obj) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    if (CREDENTIAL_FIELDS.includes(k)) return k;
    const v = obj[k];
    if (v && typeof v === 'object') { const hit = hasCredentialField(v); if (hit) return hit; }
  }
  return null;
}
function tierKnown(id) { return TIERS.some((t) => t.id === id); }
/** 政策校验：脑身分离、接口层、配额、安全三档、急停不卡档。 */
function validateRobotBrainPolicy(p = {}) {
  const errors = [];
  if (p.placement !== undefined && p.placement !== 'connected_robot_button') {
    errors.push('robot_in_connected_button');
  }
  if (p.brainInsideRobotBodyOnly) errors.push('brain_in_cockpit_body_executes');
  if (p.platformBuildsRobotBody) errors.push('platform_interface_only_not_body');
  if (p.noOwnerConsentPairing) errors.push('pairing_needs_owner_consent');
  if (p.credentialValueStored) errors.push('fingerprint_only_key_user_layer');
  if (p.keyOnBus) errors.push('key_user_layer_never_bus');
  if (p.unlimitedDevicesFree) errors.push('devices_count_toward_iot_quota');
  if (p.irreversibleWithoutConfirm) errors.push('irreversible_needs_owner_confirm');
  if (p.staleOfflineCommandsExecute) errors.push('offline_commands_expire');
  if (p.emergencyStopGated) errors.push('emergency_stop_never_gated');
  if (p.robotSeesPrivateKnowledge) errors.push('robot_authorized_scope_only');
  if (p.robotSeesBusOrOthers) errors.push('robot_never_sees_bus_or_others');
  if (p.unpairLocked) errors.push('owner_can_unpair_anytime');
  if (p.upgradeAtMarket) errors.push('upgrade_at_shop_never_market');
  if (p.price !== undefined && p.price !== null) errors.push('price_null');
  return { ok: errors.length === 0, errors, charge: 0, price: null, sellable: 0 };
}
/** 配对判定：主人确认+指纹+协议+档位配额；超额去商店。 */
function checkPairRobot(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  const pol = validateRobotBrainPolicy(input.policy || {});
  if (!pol.ok) return stop('invalid_policy', { errors: pol.errors });
  if (!isId(input.userId) || !isId(input.robotId)) return stop('invalid_id');
  if (!isId(input.deviceFingerprint)) return stop('fingerprint_required');
  if (/^(sk-|ghp_|Bearer\s)/.test(input.deviceFingerprint)) {
    return stop('fingerprint_not_credential');
  }
  if (!PROTOCOLS.includes(input.protocol)) return stop('protocol_mcp_or_api');
  if (!input.ownerConsent) return stop('owner_consent_required');
  if (!tierKnown(input.tierId)) return stop('unknown_tier');
  const connected = input.connectedDevices;
  if (!Number.isInteger(connected) || connected < 0) return stop('bad_device_count');
  const quota = input.isAdmin ? Infinity : DEFAULT_QUOTAS[input.tierId].devices;
  if (connected >= quota) {
    return { decision: 'device_quota_full', ok: true, usable: false,
      tierId: input.tierId, connectedDevices: connected,
      deviceQuota: quota === Infinity ? null : quota,
      nextStep: input.tierId === 'advanced' ? null : 'upgrade_at_shop',
      where: input.tierId === 'advanced' ? null : 'shop',
      reason: input.tierId === 'free' ? 'iot_connect_entry_tier' : 'quota_full',
      charge: 0, price: null, sellable: 0 };
  }
  return { decision: 'pair_ready', ok: true, usable: false,
    robotId: input.robotId, protocol: input.protocol,
    placement: 'connected_robot_button',
    brainWhere: 'cockpit_user_brain', bodyWhere: 'robot_executes',
    connectedDevices: connected,
    deviceQuota: quota === Infinity ? null : quota,
    nextStep: 'host_pairs_and_verifies', paired: false,
    charge: 0, price: null, sellable: 0 };
}
/** 指令判定：急停直通；解绑/离线过期拒；不可逆须当场确认。 */
function checkRobotCommand(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  if (!isId(input.userId) || !isId(input.robotId)) return stop('invalid_id');
  if (input.command === 'emergency_stop') {
    return { decision: 'emergency_stop_now', ok: true, usable: true,
      gated: false, charge: 0, price: null, sellable: 0 };
  }
  if (!RISK_LEVELS.includes(input.risk)) return stop('unknown_risk');
  if (input.pairingState !== 'paired') {
    return { decision: 'not_paired', ok: true, usable: false,
      nextStep: 'pair_in_connected_robot_button',
      charge: 0, price: null, sellable: 0 };
  }
  if (input.online !== true) {
    return { decision: 'robot_offline_command_expires', ok: true,
      usable: false, queuedStaleExecution: false,
      nextStep: 'retry_when_online', charge: 0, price: null, sellable: 0 };
  }
  if (input.scope !== 'owner_authorized') return stop('outside_authorized_scope');
  if (input.risk === 'irreversible' && input.ownerConfirmedNow !== true) {
    return { decision: 'needs_owner_confirm_now', ok: true, usable: false,
      nextStep: 'owner_confirms_in_cockpit',
      charge: 0, price: null, sellable: 0 };
  }
  return { decision: 'command_ready', ok: true, usable: false,
    risk: input.risk, brainDecides: true, bodyExecutes: true,
    readBackRequired: true, nextStep: 'host_sends_and_reads_back',
    executed: false, charge: 0, price: null, sellable: 0 };
}
/** 解绑判定：主人随时可，解绑后全拒，数据留用户大脑。 */
function checkUnpairRobot(input = {}) {
  if (hasCredentialField(input)) return stop('credential_field_rejected');
  if (!isId(input.userId) || !isId(input.robotId)) return stop('invalid_id');
  if (input.requestedBy !== 'owner') return stop('owner_only_unpair');
  return { decision: 'unpair_ready', ok: true, usable: false,
    commandsAfterUnpair: 'all_rejected', dataKeptInUserBrain: true,
    fingerprintDeleted: true, nextStep: 'host_revokes_and_wipes_robot_cache',
    unpaired: false, charge: 0, price: null, sellable: 0 };
}
module.exports = { PROTOCOLS, RISK_LEVELS, validateRobotBrainPolicy,
  checkPairRobot, checkRobotCommand, checkUnpairRobot };
