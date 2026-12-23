// 矩阵套餐对齐骨架样机（S6换真缺口，停双账/验收轮刷，主席令，先骨架后UI）
// 唯一操作人 liudi-s6。归件：器官矩阵社交+会员。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：createPackageGate({now}) 合成账户表；
//        setTier({user,tier})；getAccount(user)；
//        canSingleChat({user})；createGroup({user,groupId})；
//        dissolveGroup({user,groupId})；
//        registerDevice({user,deviceId})；removeDevice({user,deviceId})；
//        snapshot()；validateDesk()；validatePackageState(s)
//        套餐口径单源 TIERS（CMD20261223052 三档暂定 +
//        CMD20261223053 八件裁定）：普通 单聊免费/建群0/设备0；
//        中等 建群1/设备10；高等 建群10/设备100；群聊付费、
//        单聊免费；容量 4M/1G/10G 池化（面值对齐，计量不在本件）；
//        price=null（价格暂定未定死，等 James 接入付费时定，
//        本件不自定价不开收款）
//  输出：{ok, reason?, ...} 逐景逐名；四景 普通单聊免费但建群/
//        设备全拦、中等第1群/第10设备过而第2群/第11设备拦、
//        高等第10群/第100设备过而第11群/第101设备拦、
//        降级超额存量保留只读不删且新建全拦 全可跑
//  字段：账户 {user,tier,groups[],devices[],overQuota}；
//        建群配额只计自建群（加入他人群不占建群额，提案口径
//        待指挥官裁）；设备配额计已登记设备；解散群/移除设备
//        释放名额；降级超额不删存量（对齐用户数据生命周期：
//        降级先行不立即删），overQuota=true 时新建群/登记
//        设备全拦、单聊照常免费；审计只存动作与对象 id 不存
//        正文；price=null
//  错误态：bad_user/bad_tier/bad_group_id/bad_device_id/
//        group_chat_paid（普通建群，群聊付费）/
//        iot_not_included（普通登记设备）/
//        group_quota_exceeded/device_quota_exceeded/
//        duplicate_group/duplicate_device/group_not_found/
//        device_not_found/over_quota_readonly 逐名整拒
//  验收数：verify-matrix-social-package-align.mjs 全过
// 边界：只读本地合成样机；不登记不部署不公开不收费不自销账；
//       不接真会员账本/真支付/真设备/总线登记；试用7天、
//       付费周期、数据接口配额、店铺广告另收费不在本件；
//       建群额计自建/降级只读口径提案未定版，待指挥官裁；
//       价格与收款开通升 James。
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TIERS = Object.freeze({
  basic: Object.freeze({ tier: 'basic', label: '普通', groupQuota: 0,
    deviceQuota: 0, capacity: '4M', singleChat: 'free', groupChat: 'paid',
    iot: false, price: null }),
  medium: Object.freeze({ tier: 'medium', label: '中等', groupQuota: 1,
    deviceQuota: 10, capacity: '1G', singleChat: 'free', groupChat: 'paid',
    iot: true, price: null }),
  high: Object.freeze({ tier: 'high', label: '高等', groupQuota: 10,
    deviceQuota: 100, capacity: '10G', singleChat: 'free', groupChat: 'paid',
    iot: true, price: null }),
});
export const TIER_ORDER = ['basic', 'medium', 'high'];

const validId = (u) => typeof u === 'string' && u.trim().length > 0;

export function createPackageGate({ now = () => Date.now() } = {}) {
  const accounts = new Map(); // user -> {user,tier,groups:Set,devices:Set}
  const audit = [];
  const log = (action, actor, detail) => {
    const prev = audit.length ? audit[audit.length - 1].hash : 'genesis';
    const entry = { seq: audit.length + 1, action, actor, detail, at: now(), prev };
    entry.hash = createHash('sha256').update(JSON.stringify(entry))
      .digest('hex').slice(0, 16);
    audit.push(entry);
  };
  const bad = (reason, extra = {}) => ({ ok: false, reason, ...extra });
  const ensure = (user) => {
    if (!accounts.has(user)) {
      accounts.set(user, { user, tier: 'basic', groups: new Set(),
        devices: new Set() });
    }
    return accounts.get(user);
  };
  const overQuota = (a) => {
    const t = TIERS[a.tier];
    return a.groups.size > t.groupQuota || a.devices.size > t.deviceQuota;
  };
  const view = (a) => ({ user: a.user, tier: a.tier,
    groupQuota: TIERS[a.tier].groupQuota, deviceQuota: TIERS[a.tier].deviceQuota,
    capacity: TIERS[a.tier].capacity, price: null,
    groups: [...a.groups], devices: [...a.devices],
    groupCount: a.groups.size, deviceCount: a.devices.size,
    overQuota: overQuota(a) });

  const desk = {
    price: null, executed: false, registeredOnBus: false, deployed: false,
    publicOpen: false, charging: false, accepted: false, operator: 'liudi-s6',
    tiers: TIERS,
    setTier({ user, tier } = {}) {
      if (!validId(user)) return bad('bad_user');
      if (!TIER_ORDER.includes(tier)) return bad('bad_tier');
      const a = ensure(user);
      const from = a.tier;
      a.tier = tier;
      log('set_tier', user, `${from}->${tier}`);
      return { ok: true, account: view(a) };
    },
    getAccount(user) {
      if (!validId(user)) return bad('bad_user');
      return { ok: true, account: view(ensure(user)) };
    },
    // 单聊免费：三档全放行（含普通、含降级超额只读期）
    canSingleChat({ user } = {}) {
      if (!validId(user)) return bad('bad_user');
      const a = ensure(user);
      return { ok: true, allowed: true, charge: 'free', tier: a.tier,
        price: null };
    },
    // 群聊付费：普通建群全拦；中等1/高等10，超额拦
    createGroup({ user, groupId } = {}) {
      if (!validId(user)) return bad('bad_user');
      if (!validId(groupId)) return bad('bad_group_id');
      const a = ensure(user);
      if (a.groups.has(groupId)) return bad('duplicate_group');
      if (overQuota(a)) return bad('over_quota_readonly', { account: view(a) });
      const quota = TIERS[a.tier].groupQuota;
      if (quota === 0) return bad('group_chat_paid',
        { tier: a.tier, groupQuota: quota, price: null });
      if (a.groups.size >= quota) return bad('group_quota_exceeded',
        { tier: a.tier, groupQuota: quota, groupCount: a.groups.size });
      a.groups.add(groupId);
      log('create_group', user, groupId);
      return { ok: true, account: view(a) };
    },
    dissolveGroup({ user, groupId } = {}) {
      if (!validId(user)) return bad('bad_user');
      if (!validId(groupId)) return bad('bad_group_id');
      const a = ensure(user);
      if (!a.groups.has(groupId)) return bad('group_not_found');
      a.groups.delete(groupId);
      log('dissolve_group', user, groupId);
      return { ok: true, account: view(a) };
    },
    // 万物互联设备：普通不含；中等10/高等100，超额拦
    registerDevice({ user, deviceId } = {}) {
      if (!validId(user)) return bad('bad_user');
      if (!validId(deviceId)) return bad('bad_device_id');
      const a = ensure(user);
      if (a.devices.has(deviceId)) return bad('duplicate_device');
      if (overQuota(a)) return bad('over_quota_readonly', { account: view(a) });
      const quota = TIERS[a.tier].deviceQuota;
      if (quota === 0) return bad('iot_not_included',
        { tier: a.tier, deviceQuota: quota, price: null });
      if (a.devices.size >= quota) return bad('device_quota_exceeded',
        { tier: a.tier, deviceQuota: quota, deviceCount: a.devices.size });
      a.devices.add(deviceId);
      log('register_device', user, deviceId);
      return { ok: true, account: view(a) };
    },
    removeDevice({ user, deviceId } = {}) {
      if (!validId(user)) return bad('bad_user');
      if (!validId(deviceId)) return bad('bad_device_id');
      const a = ensure(user);
      if (!a.devices.has(deviceId)) return bad('device_not_found');
      a.devices.delete(deviceId);
      log('remove_device', user, deviceId);
      return { ok: true, account: view(a) };
    },
    auditTrail() { return audit.map((e) => ({ ...e })); },
    snapshot() {
      return { price: null, executed: false, registeredOnBus: false,
        deployed: false, publicOpen: false, charging: false, accepted: false,
        operator: 'liudi-s6',
        tiers: JSON.parse(JSON.stringify(TIERS)),
        accounts: [...accounts.values()].map(view),
        audit: audit.map((e) => ({ ...e })) };
    },
    validateDesk() { return validatePackageState(desk.snapshot()); },
  };
  return desk;
}

export function validatePackageState(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['executed', 'registeredOnBus', 'deployed', 'publicOpen',
    'charging', 'accepted']) if (s[f] !== false) errors.push(`${f}_not_false`);
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  // 配额单源逐数对版：篡改任一档配额/容量/价格整拒
  for (const name of TIER_ORDER) {
    const t = s.tiers?.[name], want = TIERS[name];
    if (!t) { errors.push(`tier_missing:${name}`); continue; }
    if (t.groupQuota !== want.groupQuota) errors.push(`group_quota:${name}`);
    if (t.deviceQuota !== want.deviceQuota) errors.push(`device_quota:${name}`);
    if (t.capacity !== want.capacity) errors.push(`capacity:${name}`);
    if (t.singleChat !== 'free') errors.push(`single_chat:${name}`);
    if (t.groupChat !== 'paid') errors.push(`group_chat:${name}`);
    if (t.price !== null) errors.push(`tier_price:${name}`);
  }
  for (const a of s.accounts || []) {
    if (!TIER_ORDER.includes(a.tier)) { errors.push(`bad_tier:${a.user}`); continue; }
    const t = TIERS[a.tier];
    if (a.groupQuota !== t.groupQuota) errors.push(`account_group_quota:${a.user}`);
    if (a.deviceQuota !== t.deviceQuota) errors.push(`account_device_quota:${a.user}`);
    if (a.price !== null) errors.push(`account_price:${a.user}`);
    if (a.groupCount !== (a.groups || []).length) errors.push(`group_count:${a.user}`);
    if (a.deviceCount !== (a.devices || []).length) errors.push(`device_count:${a.user}`);
    if (new Set(a.groups).size !== (a.groups || []).length) errors.push(`dup_group:${a.user}`);
    if (new Set(a.devices).size !== (a.devices || []).length) errors.push(`dup_device:${a.user}`);
    const wantOver = a.groupCount > t.groupQuota || a.deviceCount > t.deviceQuota;
    if (a.overQuota !== wantOver) errors.push(`over_quota_flag:${a.user}`);
  }
  let prev = 'genesis';
  for (const e of s.audit || []) {
    if (e.prev !== prev) { errors.push(`audit_chain:${e.seq}`); break; }
    const { hash, ...rest } = e;
    const expect = createHash('sha256').update(JSON.stringify(rest))
      .digest('hex').slice(0, 16);
    if (expect !== hash) { errors.push(`audit_hash:${e.seq}`); break; }
    prev = hash;
  }
  return { ok: errors.length === 0, errors,
    accounts: (s.accounts || []).length, auditEntries: (s.audit || []).length,
    price: null, executed: false, registeredOnBus: false, deployed: false,
    publicOpen: false, charging: false, accepted: false };
}

export function runDemo() {
  let clock = 1798000000000;
  const now = () => (clock += 1000);
  const d = createPackageGate({ now });
  // 景一 普通：单聊免费，建群/设备全拦
  const basicSingle = d.canSingleChat({ user: 'basic-user' });
  const basicGroup = d.createGroup({ user: 'basic-user', groupId: 'g-basic-1' });
  const basicDevice = d.registerDevice({ user: 'basic-user', deviceId: 'dev-basic-1' });
  // 景二 中等：1群/10设备过，第2群/第11设备拦
  d.setTier({ user: 'mid-user', tier: 'medium' });
  const midGroup1 = d.createGroup({ user: 'mid-user', groupId: 'g-mid-1' });
  const midGroup2 = d.createGroup({ user: 'mid-user', groupId: 'g-mid-2' });
  let midDevicesOk = 0;
  for (let i = 1; i <= 10; i++) {
    if (d.registerDevice({ user: 'mid-user', deviceId: `dev-mid-${i}` }).ok) midDevicesOk++;
  }
  const midDevice11 = d.registerDevice({ user: 'mid-user', deviceId: 'dev-mid-11' });
  // 解散/移除释放名额后可再建/再登记
  d.dissolveGroup({ user: 'mid-user', groupId: 'g-mid-1' });
  const midGroupAfterDissolve = d.createGroup({ user: 'mid-user', groupId: 'g-mid-3' });
  d.removeDevice({ user: 'mid-user', deviceId: 'dev-mid-1' });
  const midDeviceAfterRemove = d.registerDevice({ user: 'mid-user', deviceId: 'dev-mid-11' });
  // 景三 高等：10群/100设备过，第11群/第101设备拦
  d.setTier({ user: 'high-user', tier: 'high' });
  let highGroupsOk = 0, highDevicesOk = 0;
  for (let i = 1; i <= 10; i++) {
    if (d.createGroup({ user: 'high-user', groupId: `g-high-${i}` }).ok) highGroupsOk++;
  }
  const highGroup11 = d.createGroup({ user: 'high-user', groupId: 'g-high-11' });
  for (let i = 1; i <= 100; i++) {
    if (d.registerDevice({ user: 'high-user', deviceId: `dev-high-${i}` }).ok) highDevicesOk++;
  }
  const highDevice101 = d.registerDevice({ user: 'high-user', deviceId: 'dev-high-101' });
  // 景四 降级超额：高等->普通，存量保留不删、新建全拦、单聊照常
  const downgrade = d.setTier({ user: 'high-user', tier: 'basic' });
  const afterDownGroup = d.createGroup({ user: 'high-user', groupId: 'g-high-new' });
  const afterDownDevice = d.registerDevice({ user: 'high-user', deviceId: 'dev-high-new' });
  const afterDownSingle = d.canSingleChat({ user: 'high-user' });
  const kept = d.getAccount('high-user').account;
  return { desk: d, basicSingle, basicGroup, basicDevice, midGroup1, midGroup2,
    midDevicesOk, midDevice11, midGroupAfterDissolve, midDeviceAfterRemove,
    highGroupsOk, highGroup11, highDevicesOk, highDevice101, downgrade,
    afterDownGroup, afterDownDevice, afterDownSingle, kept,
    validate: d.validateDesk() };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const flag of ['--send', '--deploy', '--charge', '--register']) {
    if (process.argv.includes(flag)) {
      console.error(`refused: ${flag} (local prototype only)`);
      process.exit(2);
    }
  }
  const d = runDemo();
  const status = {
    item: 'matrix-social-package-align', operator: 'liudi-s6',
    organ: 'matrix-social+membership', synthetic: true,
    price: null, executed: false, registeredOnBus: false, deployed: false,
    publicOpen: false, charging: false, accepted: false,
    tiers: TIERS,
    demo: {
      basicSingleChat: d.basicSingle.charge,
      basicGroup: d.basicGroup.reason,
      basicDevice: d.basicDevice.reason,
      midGroup1Ok: d.midGroup1.ok, midGroup2: d.midGroup2.reason,
      midDevicesOk: d.midDevicesOk, midDevice11: d.midDevice11.reason,
      midGroupAfterDissolveOk: d.midGroupAfterDissolve.ok,
      midDeviceAfterRemoveOk: d.midDeviceAfterRemove.ok,
      highGroupsOk: d.highGroupsOk, highGroup11: d.highGroup11.reason,
      highDevicesOk: d.highDevicesOk, highDevice101: d.highDevice101.reason,
      downgradeOverQuota: d.downgrade.account.overQuota,
      keptGroups: d.kept.groupCount, keptDevices: d.kept.deviceCount,
      afterDownGroup: d.afterDownGroup.reason,
      afterDownDevice: d.afterDownDevice.reason,
      afterDownSingleChat: d.afterDownSingle.charge,
      validateOk: d.validate.ok,
    },
  };
  if (process.argv.includes('--write')) {
    const dir = dirname(fileURLToPath(import.meta.url));
    writeFileSync(join(dir, 'matrix-social-package-align-status-2026-12-23.json'),
      JSON.stringify(status, null, 1) + '\n');
  }
  console.log(JSON.stringify(status, null, 1));
}
