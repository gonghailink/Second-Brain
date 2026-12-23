// 矩阵数据接口配额骨架样机（S6续真缺口，停轮刷，先骨架后UI）
// 唯一操作人 liudi-s6。归件：器官矩阵社交+会员+总线。
// 接口卡五栏（开工前写死，与证据同文）：
//  输入：createDataQuotaGate({now,windowMs}) 合成账户表；
//        setTier({user,tier})；activateData({user})；
//        deactivateData({user})；
//        registerByoSource({user,sourceId,endpoint,keyRef})；
//        callPlatformData({user,scope,units})；
//        callByoSource({user,sourceId,units})；
//        getAccount(user)；snapshot()；validateDesk()；
//        validateDataQuotaState(s)
//        口径单源：CMD20261223052 三档暂定 + CMD20261223053
//        八件裁定——普通无数据接口；中等自带数据源、key
//        不进总线（用户层直连，busLoad=0）；高等可用我们
//        数据、开通制（默认关、开通才走总线）、分档配额、
//        超额降速排队不加费；军师API不外卖（三档全拦）；
//        price=null（价格暂定未定死，等 James 定，本件
//        不自定价不开收款）
//        配额带数值为提案样机数（标准档窗口1000单位、
//        降速系数0.25），未定版，待指挥官裁；裁定只改
//        QUOTA_BANDS 单源不改判定逻辑
//  输出：{ok, reason?, ...} 逐景逐名；五景 普通平台数据/
//        自带源全拦、中等自带源直连过且不进总线而平台
//        数据拦、高等未开通拦/开通后配额内全速过/超额
//        降速排队不加费、军师scope三档全拦、自带源
//        SSRF与原始key全拦 全可跑
//  字段：账户 {user,tier,dataActivated,byoSources[],
//        windowUsed,degradedCalls}；自带源只存 sourceId/
//        endpoint/keyRef（服务端引用名，原始key值永不
//        入参入账）；平台调用计 windowUsed，超配额不拒
//        只降速（degraded=true,extraCharge=0,price=null）；
//        窗口滚动重置 windowUsed；审计只存动作与对象id
//        不存正文不存key；price=null
//  错误态：bad_user/bad_tier/bad_units/bad_scope/
//        data_not_included（普通平台数据）/
//        byo_not_included（普通自带源）/
//        platform_data_high_only（中等平台数据）/
//        data_not_activated（高等未开通）/
//        strategist_not_for_sale（军师scope三档）/
//        bad_source_id/bad_endpoint/ssrf_blocked/
//        raw_key_forbidden/bad_key_ref/duplicate_source/
//        source_not_found 逐名整拒
//  验收数：verify-matrix-data-quota.mjs 全过
// 边界：只读本地合成样机；不部署不收费不自销账不登记
//       总线；不接真数据/真key/真会员账本/真支付；
//       配额带数值/窗口时长提案未定版待指挥官裁；
//       价格与收款开通、商用数据路线升 James。
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TIERS, TIER_ORDER } from './matrix-social-package-align-core.mjs';

export { TIERS, TIER_ORDER };
// 提案样机数，未定版：高等开通后标准档窗口配额与降速系数
export const QUOTA_BANDS = Object.freeze({
  high: Object.freeze({ band: 'standard-proposal', windowUnits: 1000,
    overage: 'slowdown-queue', slowdownFactor: 0.25, extraCharge: 0 }),
});
export const DATA_POLICY = Object.freeze({
  basic: Object.freeze({ platformData: false, byoSource: false, viaBus: false }),
  medium: Object.freeze({ platformData: false, byoSource: true, viaBus: false }),
  high: Object.freeze({ platformData: 'activation', byoSource: true, viaBus: true }),
  strategistForSale: false, price: null,
});
const RAW_KEY_FIELDS = ['apiKey', 'api_key', 'key', 'secret', 'token',
  'password', 'credential'];
const validId = (u) => typeof u === 'string' && u.trim().length > 0;

// SSRF 拦：内网/回环/链路本地/云元数据地址与非 https
export function ssrfCheck(endpoint) {
  if (!validId(endpoint)) return 'bad_endpoint';
  let url;
  try { url = new URL(endpoint); } catch { return 'bad_endpoint'; }
  if (url.protocol !== 'https:') return 'ssrf_blocked';
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') ||
      host.endsWith('.internal')) return 'ssrf_blocked';
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) || (a === 169 && b === 254) ||
        a >= 224) return 'ssrf_blocked';
  }
  if (host === '::1' || host.startsWith('[::1') || host.startsWith('fe80') ||
      host.startsWith('fc') || host.startsWith('fd')) return 'ssrf_blocked';
  return null;
}

export function createDataQuotaGate({ now = () => Date.now(),
  windowMs = 24 * 3600 * 1000 } = {}) {
  const accounts = new Map();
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
      accounts.set(user, { user, tier: 'basic', dataActivated: false,
        byoSources: new Map(), windowStart: now(), windowUsed: 0,
        degradedCalls: 0, platformCalls: 0, byoCalls: 0 });
    }
    const a = accounts.get(user);
    if (now() - a.windowStart >= windowMs) { // 窗口滚动重置配额计数
      a.windowStart = now(); a.windowUsed = 0;
    }
    return a;
  };
  const view = (a) => ({ user: a.user, tier: a.tier,
    platformData: DATA_POLICY[a.tier].platformData,
    byoSource: DATA_POLICY[a.tier].byoSource,
    dataActivated: a.dataActivated,
    quotaBand: a.tier === 'high' ? QUOTA_BANDS.high.band : null,
    windowUnits: a.tier === 'high' ? QUOTA_BANDS.high.windowUnits : 0,
    windowUsed: a.windowUsed, degradedCalls: a.degradedCalls,
    platformCalls: a.platformCalls, byoCalls: a.byoCalls,
    byoSources: [...a.byoSources.values()].map((s) => ({ ...s })),
    price: null });

  const desk = {
    price: null, executed: false, registeredOnBus: false, deployed: false,
    publicOpen: false, charging: false, accepted: false, operator: 'liudi-s6',
    tiers: TIERS, quotaBands: QUOTA_BANDS, dataPolicy: DATA_POLICY,
    setTier({ user, tier } = {}) {
      if (!validId(user)) return bad('bad_user');
      if (!TIER_ORDER.includes(tier)) return bad('bad_tier');
      const a = ensure(user);
      const from = a.tier; a.tier = tier;
      if (tier !== 'high') a.dataActivated = false; // 降级即关开通面
      log('set_tier', user, `${from}->${tier}`);
      return { ok: true, account: view(a) };
    },
    // 开通制：高等默认关，开通才可用我们数据（缓解总线、过滤不用数据的高等用户）
    activateData({ user } = {}) {
      if (!validId(user)) return bad('bad_user');
      const a = ensure(user);
      if (a.tier === 'basic') return bad('data_not_included', { tier: a.tier, price: null });
      if (a.tier === 'medium') return bad('platform_data_high_only', { tier: a.tier, price: null });
      a.dataActivated = true;
      log('activate_data', user, QUOTA_BANDS.high.band);
      return { ok: true, account: view(a) };
    },
    deactivateData({ user } = {}) {
      if (!validId(user)) return bad('bad_user');
      const a = ensure(user);
      a.dataActivated = false;
      log('deactivate_data', user, '-');
      return { ok: true, account: view(a) };
    },
    // 自带源：中等/高等可登记，key 只存服务端引用名，原始值入参即拒
    registerByoSource(input = {}) {
      const { user, sourceId, endpoint, keyRef } = input;
      if (!validId(user)) return bad('bad_user');
      for (const f of RAW_KEY_FIELDS) {
        if (input[f] !== undefined) return bad('raw_key_forbidden', { field: f });
      }
      if (!validId(sourceId)) return bad('bad_source_id');
      const a = ensure(user);
      if (!DATA_POLICY[a.tier].byoSource) return bad('byo_not_included',
        { tier: a.tier, price: null });
      const ssrf = ssrfCheck(endpoint);
      if (ssrf) return bad(ssrf);
      if (!validId(keyRef) || !keyRef.startsWith('srvref:')) return bad('bad_key_ref');
      if (a.byoSources.has(sourceId)) return bad('duplicate_source');
      // key 不进总线：用户层直连，viaBus 恒 false、busLoad 恒 0
      a.byoSources.set(sourceId, { sourceId, endpoint, keyRef,
        route: 'direct_user_layer', viaBus: false, busLoad: 0 });
      log('register_byo_source', user, sourceId);
      return { ok: true, account: view(a) };
    },
    callByoSource({ user, sourceId, units = 1 } = {}) {
      if (!validId(user)) return bad('bad_user');
      if (!Number.isFinite(units) || units <= 0) return bad('bad_units');
      const a = ensure(user);
      const s = a.byoSources.get(sourceId);
      if (!s) return bad('source_not_found');
      a.byoCalls++;
      log('call_byo_source', user, sourceId);
      return { ok: true, route: s.route, viaBus: false, busLoad: 0,
        degraded: false, extraCharge: 0, price: null };
    },
    // 我们数据：仅高等+已开通；配额内全速，超额降速排队不加费不硬拒
    callPlatformData({ user, scope = 'data', units = 1 } = {}) {
      if (!validId(user)) return bad('bad_user');
      if (!validId(scope)) return bad('bad_scope');
      if (!Number.isFinite(units) || units <= 0) return bad('bad_units');
      const a = ensure(user);
      if (scope === 'strategist' || scope === 'junshi') {
        return bad('strategist_not_for_sale', { tier: a.tier, price: null });
      }
      if (a.tier === 'basic') return bad('data_not_included', { tier: a.tier, price: null });
      if (a.tier === 'medium') return bad('platform_data_high_only', { tier: a.tier, price: null });
      if (!a.dataActivated) return bad('data_not_activated', { tier: a.tier, price: null });
      const band = QUOTA_BANDS.high;
      const over = a.windowUsed + units > band.windowUnits;
      a.windowUsed += units; a.platformCalls++;
      if (over) a.degradedCalls++;
      log('call_platform_data', user, over ? 'degraded' : 'full');
      return { ok: true, viaBus: true, degraded: over,
        speedFactor: over ? band.slowdownFactor : 1,
        queue: over ? 'slowdown-queue' : 'normal',
        windowUsed: a.windowUsed, windowUnits: band.windowUnits,
        extraCharge: 0, price: null };
    },
    getAccount(user) {
      if (!validId(user)) return bad('bad_user');
      return { ok: true, account: view(ensure(user)) };
    },
    auditTrail() { return audit.map((e) => ({ ...e })); },
    snapshot() {
      return { price: null, executed: false, registeredOnBus: false,
        deployed: false, publicOpen: false, charging: false, accepted: false,
        operator: 'liudi-s6', quotaBands: JSON.parse(JSON.stringify(QUOTA_BANDS)),
        dataPolicy: JSON.parse(JSON.stringify(DATA_POLICY)),
        accounts: [...accounts.values()].map(view),
        audit: audit.map((e) => ({ ...e })) };
    },
    validateDesk() { return validateDataQuotaState(desk.snapshot()); },
  };
  return desk;
}

export function validateDataQuotaState(s) {
  const errors = [];
  if (!s || typeof s !== 'object') return { ok: false, errors: ['bad_state'] };
  if (s.price !== null) errors.push('price_not_null');
  for (const f of ['executed', 'registeredOnBus', 'deployed', 'publicOpen',
    'charging', 'accepted']) if (s[f] !== false) errors.push(`${f}_not_false`);
  if (s.operator !== 'liudi-s6') errors.push('bad_operator');
  const band = s.quotaBands?.high, want = QUOTA_BANDS.high;
  if (!band || band.windowUnits !== want.windowUnits ||
      band.slowdownFactor !== want.slowdownFactor ||
      band.extraCharge !== 0 || band.overage !== 'slowdown-queue') {
    errors.push('quota_band_tampered');
  }
  for (const name of TIER_ORDER) {
    const p = s.dataPolicy?.[name], w = DATA_POLICY[name];
    if (!p || p.platformData !== w.platformData ||
        p.byoSource !== w.byoSource || p.viaBus !== w.viaBus) {
      errors.push(`data_policy:${name}`);
    }
  }
  if (s.dataPolicy?.strategistForSale !== false) errors.push('strategist_for_sale');
  if (s.dataPolicy?.price !== null) errors.push('policy_price');
  for (const a of s.accounts || []) {
    if (!TIER_ORDER.includes(a.tier)) { errors.push(`bad_tier:${a.user}`); continue; }
    if (a.price !== null) errors.push(`account_price:${a.user}`);
    if (a.dataActivated && a.tier !== 'high') errors.push(`activated_not_high:${a.user}`);
    if (a.tier !== 'high' && a.windowUsed > 0) errors.push(`platform_used_not_high:${a.user}`);
    for (const src of a.byoSources || []) {
      if (src.viaBus !== false || src.busLoad !== 0 ||
          src.route !== 'direct_user_layer') errors.push(`byo_on_bus:${a.user}:${src.sourceId}`);
      if (!String(src.keyRef || '').startsWith('srvref:')) errors.push(`byo_key_ref:${a.user}`);
      for (const f of RAW_KEY_FIELDS) {
        if (src[f] !== undefined) errors.push(`byo_raw_key:${a.user}:${f}`);
      }
      if (ssrfCheck(src.endpoint)) errors.push(`byo_ssrf:${a.user}:${src.sourceId}`);
    }
    if (a.tier === 'basic' && (a.byoSources || []).length) errors.push(`basic_byo:${a.user}`);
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
  const d = createDataQuotaGate({ now });
  // 景一 普通：平台数据/自带源/开通全拦
  const basicPlatform = d.callPlatformData({ user: 'basic-user' });
  const basicByo = d.registerByoSource({ user: 'basic-user', sourceId: 's1',
    endpoint: 'https://example.com/api', keyRef: 'srvref:basic-1' });
  const basicActivate = d.activateData({ user: 'basic-user' });
  // 景二 中等：自带源直连过不进总线，平台数据拦
  d.setTier({ user: 'mid-user', tier: 'medium' });
  const midRegister = d.registerByoSource({ user: 'mid-user', sourceId: 'stable-1',
    endpoint: 'https://api.example.org/v1', keyRef: 'srvref:mid-stable-1' });
  const midCall = d.callByoSource({ user: 'mid-user', sourceId: 'stable-1', units: 50 });
  const midPlatform = d.callPlatformData({ user: 'mid-user' });
  const midActivate = d.activateData({ user: 'mid-user' });
  // 景三 高等：未开通拦，开通后配额内全速、超额降速不加费
  d.setTier({ user: 'high-user', tier: 'high' });
  const highBeforeActivate = d.callPlatformData({ user: 'high-user', units: 10 });
  const highActivate = d.activateData({ user: 'high-user' });
  const highFull = d.callPlatformData({ user: 'high-user', units: 600 });
  const highEdge = d.callPlatformData({ user: 'high-user', units: 400 });
  const highOver = d.callPlatformData({ user: 'high-user', units: 1 });
  // 景四 军师scope三档全拦
  const strategistBasic = d.callPlatformData({ user: 'basic-user', scope: 'strategist' });
  const strategistMid = d.callPlatformData({ user: 'mid-user', scope: 'strategist' });
  const strategistHigh = d.callPlatformData({ user: 'high-user', scope: 'strategist' });
  // 景五 SSRF与原始key全拦
  const ssrfPrivate = d.registerByoSource({ user: 'mid-user', sourceId: 'evil-1',
    endpoint: 'https://192.168.1.1/admin', keyRef: 'srvref:x' });
  const ssrfMeta = d.registerByoSource({ user: 'mid-user', sourceId: 'evil-2',
    endpoint: 'https://169.254.169.254/latest/meta-data', keyRef: 'srvref:x' });
  const rawKey = d.registerByoSource({ user: 'mid-user', sourceId: 'evil-3',
    endpoint: 'https://api.example.org/v1', keyRef: 'srvref:x', apiKey: 'SHOULD-NOT-ENTER' });
  return { desk: d, basicPlatform, basicByo, basicActivate, midRegister,
    midCall, midPlatform, midActivate, highBeforeActivate, highActivate,
    highFull, highEdge, highOver, strategistBasic, strategistMid,
    strategistHigh, ssrfPrivate, ssrfMeta, rawKey, validate: d.validateDesk() };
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
    item: 'matrix-data-quota', operator: 'liudi-s6',
    organ: 'matrix-social+membership+bus', synthetic: true,
    price: null, executed: false, registeredOnBus: false, deployed: false,
    publicOpen: false, charging: false, accepted: false,
    quotaBands: QUOTA_BANDS, dataPolicy: DATA_POLICY,
    demo: {
      basicPlatform: d.basicPlatform.reason, basicByo: d.basicByo.reason,
      basicActivate: d.basicActivate.reason,
      midRegisterOk: d.midRegister.ok, midCallViaBus: d.midCall.viaBus,
      midCallBusLoad: d.midCall.busLoad, midPlatform: d.midPlatform.reason,
      midActivate: d.midActivate.reason,
      highBeforeActivate: d.highBeforeActivate.reason,
      highActivateOk: d.highActivate.ok,
      highFullDegraded: d.highFull.degraded, highEdgeDegraded: d.highEdge.degraded,
      highOverDegraded: d.highOver.degraded,
      highOverSpeedFactor: d.highOver.speedFactor,
      highOverExtraCharge: d.highOver.extraCharge,
      strategist: [d.strategistBasic.reason, d.strategistMid.reason,
        d.strategistHigh.reason],
      ssrfPrivate: d.ssrfPrivate.reason, ssrfMeta: d.ssrfMeta.reason,
      rawKey: d.rawKey.reason, validateOk: d.validate.ok,
    },
  };
  if (process.argv.includes('--write')) {
    const dir = dirname(fileURLToPath(import.meta.url));
    writeFileSync(join(dir, 'matrix-data-quota-status-2026-12-23.json'),
      JSON.stringify(status, null, 1) + '\n');
  }
  console.log(JSON.stringify(status, null, 1));
}
