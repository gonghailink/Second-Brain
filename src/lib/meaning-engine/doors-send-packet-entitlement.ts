// 意义引擎释放包权益口径 · 真接线新功能片 (liudi-new-s3w156-1225, 2026-12-25)
//
// 建在释放包契约/前置/依赖片之旁:契约管谁承诺了什么、
// 前置管释放前门槛、依赖管外部对象满足没满足,本片管权益
// 本身——谁有权接收/使用这包门、权益从哪来、范围多大、
// 还剩多少、过期撤销没,不拿有包冒充有权:
// - 权益来源铁律:每条权益须 grantRef(授予引用)+grantor
//   且 grantor 必须是 membership(会员系统接总线接口管
//   开关/权限,总线只验票不自授权益),grantor 非
//   membership 判 entitlement-grantor-not-membership;
//   自授(grantorRef=holderRef)判 self-granted-entitlement
//   不采信;无 grantRef 判 ungranted-entitlement。
// - 持有人与用户AI同权:holderKind 白名单 user/user-ai/
//   developer/vendor,用户AI权益须带 ownerRef 指向其用户
//   且 scope 不得宽于 ownerScopeDoorCount(用户权限就是
//   用户AI权限,AI 不另设一套更宽权限),宽于判
//   user-ai-scope-exceeds-owner;user 无 ownerRef 照常,
//   user-ai 缺 ownerRef 判 user-ai-without-owner。
// - 范围逐件重算:scopeDoorCount 须 1..包门数,超包判
//   scope-exceeds-packet;usedDoorCount 不得超 scope,超
//   判 entitlement-overused 并报超数;剩余=scope-used
//   逐件重算,声明剩余不符判 remaining-mismatch;剩余零
//   判 entitlement-exhausted 不冒充仍可用。档位 tier 只
//   作标签不带价格,未知档位点名,price 恒 null。
// - 时效与撤销:生效在未来判 not-yet-effective,过期判
//   entitlement-expired;revokedRef 在判 entitlement-
//   revoked 恒挡,撤销后 claimedEntitled 仍 true 直接抛
//   (撤销不冒充仍有权);suspendedRef 在判 entitlement-
//   suspended 暂挡不计可用,恢复须带 resumedRef 且时刻
//   在暂停之后,否则点名。dueSoon 窗未注入不报、注入后
//   只报临近过期仍可用权益,不挡。
// - 不可转让:transferable 恒须 false,声明可转让判
//   entitlement-transferable-forbidden(权益绑会员开关,
//   转手不冒充新持有人有权);transferredToRef 在判
//   entitlement-transferred 恒挡,受让人须另行授予。
// - 必备可选分账:mandatory 权益不可用判 entitlement-
//   unavailable 恒挡且触发 regrant-required(须重新授予
//   不静默放过),optional 不可用逐件点名;每包零
//   mandatory 判 no-mandatory-entitlement,权益表空不
//   冒充有权。类别白名单六类:receive/use/resell/
//   redistribute/api-access/support,未知类别点名不计
//   可用;resell/redistribute 须另带 resaleApprovalRef,
//   缺失判 resale-without-approval(转售资格另审,
//   普通付费不自动有转售权)。同包 entitlementId 重复
//   点名。
// - 覆盖与声明:权益数/必备数/可用数/不可用数逐数重算,
//   声明可用数对版,claimedEntitled 与重算不符逐件点名,
//   声称全有权而有不可用直接抛;可用率分母零恒 null;
//   观察独立、证据/go 齐、摘要 64 位十六进制、门数界、
//   空批不通过、packetRef 重复抛、超批恒挡;声称已发出
//   /已送达抛——有权不冒充送达。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常,entitlementClear 恒空、passed 恒 false、
//   断言抛。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本权益模型内在册案 0 个,真数未翻。
// 本片只判读释放包权益,不真发出、不真授予、不碰 D1、
// 不改包状态;delivered=false accepted=false price=null
// chainClosed=false。

export interface SendPacketEntitlementConfig {
  enabled: boolean;
  maxDoorCount: number;
  maxBatchPackets: number;
  dueSoonWindowSeconds: number | null;
}

export const DEFAULT_SEND_PACKET_ENTITLEMENT_CONFIG: SendPacketEntitlementConfig = {
  enabled: false,
  maxDoorCount: 208,
  maxBatchPackets: 500,
  dueSoonWindowSeconds: null,
};

export const SEND_PACKET_ENTITLEMENT_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:12:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  delivered: 0,
  chainClosed: 0,
  deliveredFlag: false,
  accepted: false,
  price: null,
} as const;

export type SendPacketEntitlementKind =
  | 'receive' | 'use' | 'resell' | 'redistribute' | 'api-access' | 'support';
export type SendPacketEntitlementHolderKind = 'user' | 'user-ai' | 'developer' | 'vendor';

const KNOWN_KINDS: ReadonlySet<string> = new Set([
  'receive', 'use', 'resell', 'redistribute', 'api-access', 'support',
]);
const KNOWN_HOLDERS: ReadonlySet<string> = new Set(['user', 'user-ai', 'developer', 'vendor']);
const KNOWN_TIERS: ReadonlySet<string> = new Set(['free', 'entry', 'mid', 'high']);
const RESALE_KINDS: ReadonlySet<string> = new Set(['resell', 'redistribute']);

export interface SendPacketEntitlement {
  entitlementId: string;
  kind: string;
  mandatory: boolean;
  holderKind: string;
  holderRef: string;
  ownerRef: string | null;
  ownerScopeDoorCount: number | null;
  tier: string;
  grantor: string;
  grantorRef: string;
  grantRef: string | null;
  scopeDoorCount: number;
  usedDoorCount: number;
  claimedRemaining: number | null;
  effectiveAt: string;
  expiresAt: string | null;
  revokedRef: string | null;
  suspendedRef: string | null;
  suspendedAt: string | null;
  resumedRef: string | null;
  resumedAt: string | null;
  transferable: boolean;
  transferredToRef: string | null;
  resaleApprovalRef: string | null;
  evidenceRef: string | null;
  claimedEntitled: boolean;
}

export interface SendPacketEntitlementPacket {
  packetRef: string;
  packetDigest: string;
  doorCount: number;
  preparedAt: string;
  entitlements: SendPacketEntitlement[];
}

export interface SendPacketEntitlementCase {
  entitlementCaseId: string;
  preparedBy: string;
  observedBy: string;
  observedAt: string;
  evidenceRef: string;
  goDecisionRef: string;
  packets: SendPacketEntitlementPacket[];
  claimedUsableCount: number | null;
  claimedAllEntitled: boolean;
  claimedSent: boolean;
  claimedDelivered: boolean;
}

export interface SendPacketEntitlementFinding {
  code: string;
  packetRef: string | null;
  entitlementId: string | null;
  detail: string;
}

export interface SendPacketEntitlementResult {
  entitlementCaseId: string;
  packetCount: number;
  entitlementCount: number;
  mandatoryCount: number;
  optionalCount: number;
  usableCount: number;
  mandatoryUsableCount: number;
  unavailableCount: number;
  remainingTotal: number;
  usableRatio: number | null;
  unavailable: { packetRef: string; entitlementId: string; mandatory: boolean }[];
  dueSoon: { packetRef: string; entitlementId: string }[];
  regrantRequired: boolean;
  regrantOwed: { packetRef: string; entitlementId: string }[];
  findings: SendPacketEntitlementFinding[];
  clear: boolean;
}

export interface SendPacketEntitlementSummary {
  results: SendPacketEntitlementResult[];
  entitlementClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;

function parseTime(v: string | null): number | null {
  if (v === null) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

export function evaluateSendPacketEntitlement(
  c: SendPacketEntitlementCase,
  now: string,
  config: SendPacketEntitlementConfig = DEFAULT_SEND_PACKET_ENTITLEMENT_CONFIG,
): SendPacketEntitlementResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error('entitlement judgement is not sent/delivered');
  }
  const findings: SendPacketEntitlementFinding[] = [];
  const add = (code: string, packetRef: string | null, entitlementId: string | null, detail: string) =>
    findings.push({ code, packetRef, entitlementId, detail });
  const nowMs = parseTime(now);
  if (nowMs === null) throw new Error('bad now');
  const packets = c.packets;
  const n = packets.length;
  const seenPacket = new Set<string>();
  for (const p of packets) {
    if (seenPacket.has(p.packetRef)) throw new Error(`duplicate packetRef ${p.packetRef}`);
    seenPacket.add(p.packetRef);
  }
  if (n === 0) add('empty-batch', null, null, '空批恒不通过');
  if (n > config.maxBatchPackets) add('batch-too-large', null, null, `单批 ${n} 超上限 ${config.maxBatchPackets} 须分批`);
  if (!c.evidenceRef) add('missing-evidence', null, null, '观察证据缺失');
  if (!c.goDecisionRef) add('missing-go-ref', null, null, '上游 go 引用缺失');
  if (c.observedBy === c.preparedBy) add('self-observed', null, null, '观察人不得是备包人');
  const observedMs = parseTime(c.observedAt);
  if (observedMs === null || observedMs > nowMs) add('bad-observed-at', null, null, '观察时刻坏或在未来');

  let entitlementCount = 0;
  let mandatoryCount = 0;
  let optionalCount = 0;
  let usableCount = 0;
  let mandatoryUsableCount = 0;
  let remainingTotal = 0;
  const unavailable: SendPacketEntitlementResult['unavailable'] = [];
  const dueSoon: SendPacketEntitlementResult['dueSoon'] = [];
  const regrantOwed: SendPacketEntitlementResult['regrantOwed'] = [];

  for (const p of packets) {
    if (!DIGEST_RE.test(p.packetDigest)) add('bad-digest', p.packetRef, null, '摘要须 64 位十六进制');
    if (!Number.isInteger(p.doorCount) || p.doorCount < 1 || p.doorCount > config.maxDoorCount) {
      add('bad-door-count', p.packetRef, null, `门数 ${p.doorCount} 越界`);
    }
    const preparedMs = parseTime(p.preparedAt);
    if (preparedMs === null || preparedMs > nowMs) add('bad-prepared-at', p.packetRef, null, '备包时刻坏或在未来');
    const mandatoryHere = p.entitlements.filter((e) => e.mandatory).length;
    if (mandatoryHere === 0) add('no-mandatory-entitlement', p.packetRef, null, '零必备权益,表不冒充有权');
    const seenId = new Set<string>();
    for (const e of p.entitlements) {
      entitlementCount++;
      if (e.mandatory) mandatoryCount++; else optionalCount++;
      let ok = true;
      if (seenId.has(e.entitlementId)) { add('duplicate-entitlement', p.packetRef, e.entitlementId, '同一权益重复登记'); ok = false; }
      seenId.add(e.entitlementId);
      if (!KNOWN_KINDS.has(e.kind)) { add('unknown-entitlement-kind', p.packetRef, e.entitlementId, `类别 ${e.kind} 不在白名单`); ok = false; }
      if (!KNOWN_HOLDERS.has(e.holderKind)) { add('unknown-holder-kind', p.packetRef, e.entitlementId, `持有人类 ${e.holderKind} 不在白名单`); ok = false; }
      if (!KNOWN_TIERS.has(e.tier)) { add('unknown-tier', p.packetRef, e.entitlementId, `档位 ${e.tier} 不在白名单,只作标签不带价格`); ok = false; }
      if (!e.grantRef) { add('ungranted-entitlement', p.packetRef, e.entitlementId, '无授予引用,有包不冒充有权'); ok = false; }
      if (e.grantor !== 'membership') {
        add('entitlement-grantor-not-membership', p.packetRef, e.entitlementId,
          `授予方 ${e.grantor} 不是会员系统,总线只验票不自授权益`);
        ok = false;
      }
      if (e.grantorRef === e.holderRef) {
        add('self-granted-entitlement', p.packetRef, e.entitlementId, '自授权益不采信');
        ok = false;
      }
      if (e.holderKind === 'user-ai') {
        if (!e.ownerRef) {
          add('user-ai-without-owner', p.packetRef, e.entitlementId, '用户AI权益须指向其用户');
          ok = false;
        } else if (e.ownerScopeDoorCount === null) {
          add('user-ai-owner-scope-missing', p.packetRef, e.entitlementId, '用户范围未注入,不垫判定AI不宽于用户');
          ok = false;
        } else if (Number.isInteger(e.scopeDoorCount) && e.scopeDoorCount > e.ownerScopeDoorCount) {
          add('user-ai-scope-exceeds-owner', p.packetRef, e.entitlementId,
            `AI范围 ${e.scopeDoorCount} 宽于用户范围 ${e.ownerScopeDoorCount},用户权限就是AI权限`);
          ok = false;
        }
      }
      if (!Number.isInteger(e.scopeDoorCount) || e.scopeDoorCount < 1) {
        add('bad-scope-door-count', p.packetRef, e.entitlementId, `范围门数 ${e.scopeDoorCount} 须正整数`);
        ok = false;
      } else if (Number.isInteger(p.doorCount) && e.scopeDoorCount > p.doorCount) {
        add('scope-exceeds-packet', p.packetRef, e.entitlementId, `范围 ${e.scopeDoorCount} 超包门数 ${p.doorCount}`);
        ok = false;
      }
      let remaining: number | null = null;
      if (!Number.isInteger(e.usedDoorCount) || e.usedDoorCount < 0) {
        add('bad-used-door-count', p.packetRef, e.entitlementId, `已用门数 ${e.usedDoorCount} 须非负整数`);
        ok = false;
      } else if (Number.isInteger(e.scopeDoorCount) && e.scopeDoorCount >= 1) {
        remaining = e.scopeDoorCount - e.usedDoorCount;
        if (remaining < 0) {
          add('entitlement-overused', p.packetRef, e.entitlementId, `已用超范围 ${-remaining} 门`);
          ok = false;
        } else if (remaining === 0) {
          add('entitlement-exhausted', p.packetRef, e.entitlementId, '权益已用尽,不冒充仍可用');
          ok = false;
        }
        if (e.claimedRemaining !== null && e.claimedRemaining !== remaining) {
          add('remaining-mismatch', p.packetRef, e.entitlementId, `声明剩余 ${e.claimedRemaining} 实算 ${remaining}`);
          ok = false;
        }
      }
      const effectiveMs = parseTime(e.effectiveAt);
      if (effectiveMs === null) { add('bad-effective-at', p.packetRef, e.entitlementId, '生效时刻坏'); ok = false; }
      else if (effectiveMs > nowMs) { add('not-yet-effective', p.packetRef, e.entitlementId, '权益尚未生效'); ok = false; }
      const expiresMs = parseTime(e.expiresAt);
      if (e.expiresAt !== null && expiresMs === null) { add('bad-expires-at', p.packetRef, e.entitlementId, '过期时刻坏'); ok = false; }
      else if (expiresMs !== null && expiresMs <= nowMs) {
        add('entitlement-expired', p.packetRef, e.entitlementId, '权益已过期,过期不冒充仍有权');
        ok = false;
      }
      if (e.revokedRef !== null) {
        if (e.claimedEntitled) throw new Error('claimed entitled but entitlement revoked');
        add('entitlement-revoked', p.packetRef, e.entitlementId, '权益已撤销恒挡');
        ok = false;
      }
      if (e.suspendedRef !== null) {
        const suspendedMs = parseTime(e.suspendedAt);
        const resumedMs = parseTime(e.resumedAt);
        const resumed = e.resumedRef !== null && resumedMs !== null
          && (suspendedMs === null || resumedMs > suspendedMs) && resumedMs <= nowMs;
        if (!resumed) {
          add('entitlement-suspended', p.packetRef, e.entitlementId, '权益暂停中暂挡不计可用,恢复须引用且时刻在暂停之后');
          ok = false;
        }
      }
      if (e.transferable) {
        add('entitlement-transferable-forbidden', p.packetRef, e.entitlementId, '权益绑会员开关不可转让');
        ok = false;
      }
      if (e.transferredToRef !== null) {
        add('entitlement-transferred', p.packetRef, e.entitlementId, '已转手恒挡,受让人须另行授予');
        ok = false;
      }
      if (RESALE_KINDS.has(e.kind) && !e.resaleApprovalRef) {
        add('resale-without-approval', p.packetRef, e.entitlementId, '转售/再分发须另审批准,普通付费不自动有转售权');
        ok = false;
      }
      if (!e.evidenceRef) { add('entitlement-no-evidence', p.packetRef, e.entitlementId, '权益须证据引用'); ok = false; }
      if (ok && expiresMs !== null && config.dueSoonWindowSeconds !== null
        && expiresMs > nowMs && expiresMs - nowMs <= config.dueSoonWindowSeconds * 1000) {
        dueSoon.push({ packetRef: p.packetRef, entitlementId: e.entitlementId });
      }
      if (e.claimedEntitled !== ok) {
        add('claimed-entitled-mismatch', p.packetRef, e.entitlementId, `声明有权=${e.claimedEntitled} 重算=${ok}`);
      }
      if (ok) {
        usableCount++;
        if (e.mandatory) mandatoryUsableCount++;
        if (remaining !== null && remaining > 0) remainingTotal += remaining;
      } else {
        unavailable.push({ packetRef: p.packetRef, entitlementId: e.entitlementId, mandatory: e.mandatory });
        if (e.mandatory) {
          regrantOwed.push({ packetRef: p.packetRef, entitlementId: e.entitlementId });
          add('entitlement-unavailable', p.packetRef, e.entitlementId, '必备权益不可用恒挡');
          add('regrant-required', p.packetRef, e.entitlementId, '必备权益不可用须重新授予,不静默放过');
        } else {
          add('optional-entitlement-unavailable', p.packetRef, e.entitlementId, '可选权益不可用逐件点名');
        }
      }
    }
  }

  if (c.claimedAllEntitled && unavailable.length > 0) {
    throw new Error('claimed all entitled but unavailable entitlements exist');
  }
  if (c.claimedUsableCount !== null && c.claimedUsableCount !== usableCount) {
    add('claimed-usable-count-mismatch', null, null, `声明可用数 ${c.claimedUsableCount} 实算 ${usableCount}`);
  }

  return {
    entitlementCaseId: c.entitlementCaseId,
    packetCount: n,
    entitlementCount,
    mandatoryCount,
    optionalCount,
    usableCount,
    mandatoryUsableCount,
    unavailableCount: unavailable.length,
    remainingTotal,
    usableRatio: entitlementCount === 0 ? null : usableCount / entitlementCount,
    unavailable,
    dueSoon,
    regrantRequired: findings.some((f) => f.code === 'regrant-required'),
    regrantOwed,
    findings,
    clear: findings.length === 0,
  };
}

export function summarizeSendPacketEntitlement(
  cases: SendPacketEntitlementCase[],
  now: string,
  config: SendPacketEntitlementConfig = DEFAULT_SEND_PACKET_ENTITLEMENT_CONFIG,
): SendPacketEntitlementSummary {
  const results = cases.map((c) => evaluateSendPacketEntitlement(c, now, config));
  if (!config.enabled || cases.length === 0) {
    return {
      results, entitlementClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = results.filter((r) => r.clear).map((r) => r.entitlementCaseId);
  return {
    results,
    entitlementClear: clear,
    passed: clear.length === results.length,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSendPacketEntitlementClear(
  summary: SendPacketEntitlementSummary,
): void {
  if (!summary.passed) throw new Error('send packet entitlement not clear');
}
