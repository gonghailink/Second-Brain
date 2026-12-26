// 意义引擎释放包归属口径 · 真接线新功能片 (liudi-new-s3w172-1225, 2026-12-25)
//
// 建在释放包戳记/指纹/保管/交接/授权/同意片之上:戳记管
// 谁盖戳、指纹管内容是什么、保管管在谁手里、交接管责任
// 转移、授权管谁批这一包、同意管接收方本人点没点头,本片
// 管归属本身——这一包归谁、谁对它负责、受益人是谁、归属
// 从哪来有没有断链,归属不清不许发出:
// - 归属绑死包:每案须 attributionCaseId+packetRef+
//   packetDigest+currentDigest 全等+备包人+申请人+上游
//   go 引用+归属引用;摘要变恒挡须重认归属。声称已发出/
//   已送达直接抛;归属不是所有权转让也不是同意,声称已
//   转让/已同意/已批准逐件点名 attribution-not-transfer /
//   attribution-not-consent / attribution-not-approval,
//   不许拿归谁冒充卖了、同意了、批了。
// - 归属人铁律:归属主体只许 membership/commander/user,
//   bus 占归属判 bus-cannot-own(总线只运送不占归属),
//   user-ai 占归属判 user-ai-cannot-own(用户 AI 权限就是
//   用户权限、同一会员开关,归属记在用户本人名下不另设
//   AI 户头);未知主体类型逐件点名。责任人 accountableId
//   必须在册且与归属主体对版:归 membership 责任人须是
//   membership 侧、归 user 责任人须是该用户本人或
//   membership 侧,责任甩给 user-ai 判
//   accountability-to-user-ai 恒挡——AI 不担责。
// - 受益与范围:beneficiaryType 只许 user/membership/
//   commander,user-ai 受益须另有 membership-delivery
//   (同一会员开关)否则点名;受益人与归属主体不一致须带
//   beneficiaryReasonRef 说明,否则 beneficiary-mismatch
//   恒挡,不许包归甲受益乙还说不清。attributionDoorCount
//   未注入恒挡、覆盖不足判 attribution-scope-exceeded
//   并报差数。
// - 来源与转移链:originRef 来源引用必须在册,无来源判
//   attribution-no-origin(来路不明的包不认归属);转移
//   次数 transferCount>0 须带 previousOwnerRef+
//   transferReasonRef+transferAt,转移时刻不得未来、
//   不得早于备包时刻;前任归属与现归属同体判
//   transfer-to-self 不算转移;转移次数封顶可配,超限
//   transfer-cap-exceeded。归属链断了不许靠现归属冒充
//   一直归他。
// - 孤儿与争议:ownerId 缺失判 orphan-packet 恒挡(无主
//   包不许发出);disputeRef 争议在册判
//   attribution-disputed 恒挡,争议未决不许抢先发出;
//   声称无争议而争议在册直接抛。归属校验值逐件重算:按
//   packetRef:ownerId:ownerType:accountableId:
//   beneficiaryId:packetDigest 做 FNV-1a 64 重算,明标
//   只是归属对版校验、不冒充签名;声明校验值不符恒挡
//   attribution-check-mismatch,换归属人/换责任人/换
//   受益人/换包都会露出。标签冒充权限/credential 恒挡。
// - 时效与撤销:attributedAt 须带时区偏移、不得未来、
//   不得早于备包时刻;归属年龄上限未注入恒 null、超限
//   attribution-stale。撤销须撤销引用+撤销人且非归属
//   主体本人,撤销后声称有效直接抛;过期
//   attribution-expired 恒挡须重认,临近 dueSoon。
// - 来源分账:high/critical 核归属人独立于归属主体/
//   备包人。重认有界:须前任归属引用+成因。partial 剩余
//   如实报整批恒不通过;幂等唯一;同包一笔未终态;生效
//   未到 awaiting-effective,异议恒挡,取代/召回 moot,
//   空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读
//   照常、attributionClear 恒空、passed 恒 false、断言
//   抛。归属清楚 ≠ 已转让 ≠ 已同意 ≠ 已批准 ≠ 已真发出
//   ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册归属案 0 个,真数未翻。
// 本片只判读释放包归属案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketAttributionPriority = 'normal' | 'high' | 'critical';
export type SendPacketOwnerType =
  | 'membership' | 'commander' | 'user' | 'bus' | 'user-ai' | string;
export type SendPacketBeneficiaryType =
  | 'user' | 'membership' | 'commander' | 'user-ai' | string;
export type SendPacketReAttributionCause =
  | 'owner-change' | 'attribution-revoked' | 'dispute-resolved' | 'commander-order';

export interface SendPacketAttributionConfig {
  enabled: boolean;
  maxEntries: number;
  maxTransfers: number;
  maxReAttributions: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_ATTRIBUTION_CONFIG: SendPacketAttributionConfig = {
  enabled: false,
  maxEntries: 500,
  maxTransfers: 3,
  maxReAttributions: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_ATTRIBUTION_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:34:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  attributionClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const OWNER_TYPES = new Set(['membership', 'commander', 'user', 'bus', 'user-ai']);
const BENEFICIARY_TYPES = new Set(['user', 'membership', 'commander', 'user-ai']);
const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;
const TZ_RE = /(Z|[+-]\d{2}:\d{2})$/;

export interface SendPacketAttributionCase {
  attributionCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  preparedBy: string;
  preparedAt: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  attributionRef?: string | null;
  priority: SendPacketAttributionPriority;
  /** 归属主体 id;缺失即孤儿包。 */
  ownerId?: string | null;
  ownerType: SendPacketOwnerType;
  /** 责任人 id;不得是 user-ai。 */
  accountableId?: string | null;
  accountableType?: string | null;
  beneficiaryId?: string | null;
  beneficiaryType?: SendPacketBeneficiaryType | null;
  beneficiaryReasonRef?: string | null;
  membershipDeliveryRef?: string | null;
  /** 来源引用;无来源不认归属。 */
  originRef?: string | null;
  transferCount?: number;
  previousOwnerRef?: string | null;
  transferReasonRef?: string | null;
  transferAt?: string | null;
  disputeRef?: string | null;
  claimedNoDispute?: boolean;
  attributedAt: string;
  maxAttributionAgeSeconds?: number | null;
  declaredAttributionCheck?: string | null;
  attributionLabel?: string | null;
  attributionDoorCount?: number | null;
  requiredDoorCount?: number | null;
  evidenceRef?: string | null;
  reportExpiresAt: string;
  verifierId?: string | null;
  revokedRef?: string | null;
  revokedBy?: string | null;
  claimedRevokedValid?: boolean;
  reAttributionCount?: number;
  reAttributionCause?: SendPacketReAttributionCause | null;
  partial?: boolean;
  remainingCount?: number;
  effectiveAt?: string | null;
  objectionRef?: string | null;
  supersededByRef?: string | null;
  recalledRef?: string | null;
  idempotencyKey: string;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  claimedTransferred?: boolean;
  claimedConsented?: boolean;
  claimedApproved?: boolean;
}

export interface SendPacketAttributionResult {
  attributionCaseId: string;
  packetRef: string;
  verdict: string;
  blockers: string[];
  warnings: string[];
  ownerType: string;
  attributionAgeSeconds: number | null;
  attributionCheck: string;
  scopeShortfall: number | null;
}

export interface SendPacketAttributionSummary {
  results: SendPacketAttributionResult[];
  attributionClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}

/** FNV-1a 64 归属对版校验:只对版归属字段,不冒充签名。 */
export function computeSendPacketAttributionCheck(c: {
  packetRef: string;
  ownerId?: string | null;
  ownerType: string;
  accountableId?: string | null;
  beneficiaryId?: string | null;
  packetDigest?: string | null;
}): string {
  const text = [
    c.packetRef, c.ownerId ?? '', c.ownerType,
    c.accountableId ?? '', c.beneficiaryId ?? '', c.packetDigest ?? '',
  ].join(':');
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= BigInt(text.charCodeAt(i) & 0xff);
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, '0');
}

export function summarizeSendPacketAttribution(
  cases: SendPacketAttributionCase[],
  now: string,
  config: SendPacketAttributionConfig = DEFAULT_SEND_PACKET_ATTRIBUTION_CONFIG,
): SendPacketAttributionSummary {
  const nowMs = parseTime(now, 'now');
  if (cases.length > config.maxEntries) throw new Error('too many attribution cases');
  const seenIdem = new Set<string>();
  const seenPacket = new Set<string>();
  const results: SendPacketAttributionResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`attribution case ${c.attributionCaseId} claims sent/delivered`);
    }
    if (c.revokedRef && c.claimedRevokedValid) {
      throw new Error(`attribution case ${c.attributionCaseId} revoked but claimed valid`);
    }
    if (c.disputeRef && c.claimedNoDispute) {
      throw new Error(`attribution case ${c.attributionCaseId} disputed but claimed no dispute`);
    }
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (c.claimedTransferred) blockers.push('attribution-not-transfer');
    if (c.claimedConsented) blockers.push('attribution-not-consent');
    if (c.claimedApproved) blockers.push('attribution-not-approval');
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) {
      blockers.push('packet-digest-missing');
    }
    if (c.currentDigest !== c.packetDigest) blockers.push('digest-changed');
    if (!c.goDecisionRef) blockers.push('go-ref-missing');
    if (!c.attributionRef) blockers.push('attribution-ref-missing');
    if (!c.evidenceRef) blockers.push('evidence-missing');
    if (!c.originRef) blockers.push('attribution-no-origin');
    if (seenIdem.has(c.idempotencyKey)) blockers.push('idempotency-duplicate');
    seenIdem.add(c.idempotencyKey);
    if (seenPacket.has(c.packetRef)) blockers.push('packet-duplicate-open');
    seenPacket.add(c.packetRef);

    if (!c.ownerId) blockers.push('orphan-packet');
    if (!OWNER_TYPES.has(c.ownerType)) {
      blockers.push(`unknown-owner-type:${c.ownerType}`);
    } else if (c.ownerType === 'bus') {
      blockers.push('bus-cannot-own');
    } else if (c.ownerType === 'user-ai') {
      blockers.push('user-ai-cannot-own');
    }

    if (!c.accountableId) blockers.push('accountable-missing');
    if (c.accountableType === 'user-ai') blockers.push('accountability-to-user-ai');
    if (c.ownerType === 'membership' && c.accountableType != null &&
        c.accountableType !== 'membership' && c.accountableType !== 'commander') {
      blockers.push('accountable-owner-mismatch');
    }
    if (c.ownerType === 'user' && c.accountableId != null &&
        c.accountableId !== c.ownerId && c.accountableType !== 'membership') {
      blockers.push('accountable-owner-mismatch');
    }

    if (!c.beneficiaryId || !c.beneficiaryType) {
      blockers.push('beneficiary-missing');
    } else if (!BENEFICIARY_TYPES.has(c.beneficiaryType)) {
      blockers.push(`unknown-beneficiary-type:${c.beneficiaryType}`);
    } else {
      if (c.beneficiaryType === 'user-ai' && !c.membershipDeliveryRef) {
        blockers.push('user-ai-beneficiary-without-membership-delivery');
      }
      if (c.beneficiaryId !== c.ownerId && !c.beneficiaryReasonRef) {
        blockers.push('beneficiary-mismatch');
      }
    }

    const transfers = c.transferCount ?? 0;
    if (!Number.isInteger(transfers) || transfers < 0) {
      blockers.push(`bad-transfer-count:${transfers}`);
    }
    if (transfers > config.maxTransfers) blockers.push('transfer-cap-exceeded');
    if (transfers > 0) {
      if (!c.previousOwnerRef || !c.transferReasonRef || !c.transferAt) {
        blockers.push('transfer-chain-incomplete');
      } else {
        if (c.previousOwnerRef === c.ownerId) blockers.push('transfer-to-self');
        const transferMs = parseTime(c.transferAt, 'transferAt');
        if (transferMs > nowMs) blockers.push('transfer-in-future');
        if (transferMs < parseTime(c.preparedAt, 'preparedAt')) {
          blockers.push('transfer-before-prepared');
        }
      }
    }
    if (c.disputeRef) blockers.push('attribution-disputed');

    if (!TZ_RE.test(c.attributedAt)) blockers.push('attribution-time-no-timezone');
    const attributedMs = parseTime(c.attributedAt, 'attributedAt');
    if (attributedMs > nowMs) blockers.push('attribution-in-future');
    if (attributedMs < parseTime(c.preparedAt, 'preparedAt')) {
      blockers.push('attribution-before-prepared');
    }
    const attributionAgeSeconds = attributedMs > nowMs
      ? null
      : Math.floor((nowMs - attributedMs) / 1000);
    if (c.maxAttributionAgeSeconds != null && attributionAgeSeconds != null &&
        attributionAgeSeconds > c.maxAttributionAgeSeconds) {
      blockers.push('attribution-stale');
    }

    const attributionCheck = computeSendPacketAttributionCheck(c);
    if (c.declaredAttributionCheck != null &&
        c.declaredAttributionCheck !== attributionCheck) {
      blockers.push('attribution-check-mismatch');
    }
    const label = (c.attributionLabel ?? '').toLowerCase();
    if (FORBIDDEN_LABELS.some((f) => label.includes(f)) ||
        FORBIDDEN_VALUES.some((f) => label.includes(f))) {
      blockers.push('label-forbidden');
    }

    let scopeShortfall: number | null = null;
    if (c.attributionDoorCount == null) blockers.push('attribution-scope-not-injected');
    else if (!Number.isInteger(c.attributionDoorCount) || c.attributionDoorCount < 0) {
      blockers.push(`bad-attribution-door-count:${c.attributionDoorCount}`);
    } else if (c.requiredDoorCount != null &&
               c.attributionDoorCount < c.requiredDoorCount) {
      scopeShortfall = c.requiredDoorCount - c.attributionDoorCount;
      blockers.push(`attribution-scope-exceeded:shortfall-${scopeShortfall}`);
    }

    if (c.revokedRef) {
      blockers.push('attribution-revoked');
      if (!c.revokedBy) blockers.push('revoker-missing');
      else if (c.revokedBy === c.ownerId) blockers.push('self-revoke');
    }
    if ((c.priority === 'high' || c.priority === 'critical') &&
        (!c.verifierId || c.verifierId === c.ownerId ||
         c.verifierId === c.preparedBy)) {
      blockers.push('verifier-not-independent');
    }
    const expMs = parseTime(c.reportExpiresAt, 'reportExpiresAt');
    if (expMs <= nowMs) blockers.push('attribution-expired');
    else if (expMs - nowMs <= config.dueSoonHours * 3600_000) warnings.push('due-soon');
    const reCount = c.reAttributionCount ?? 0;
    if (reCount > config.maxReAttributions) blockers.push('re-attribution-cap-exceeded');
    if (reCount > 0 && (!c.previousOwnerRef || !c.reAttributionCause)) {
      blockers.push('re-attribution-ref-or-cause-missing');
    }
    if (c.partial) blockers.push(`partial-remaining:${c.remainingCount ?? 'unknown'}`);
    if (c.effectiveAt && parseTime(c.effectiveAt, 'effectiveAt') > nowMs) {
      blockers.push('awaiting-effective');
    }
    if (c.objectionRef) blockers.push('objection-open');
    let verdict = 'attribution-ready';
    if (c.supersededByRef || c.recalledRef) verdict = 'moot';
    else if (blockers.length > 0) verdict = 'attribution-blocked';
    if (verdict === 'moot') blockers.push('moot');
    return {
      attributionCaseId: c.attributionCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      warnings,
      ownerType: c.ownerType,
      attributionAgeSeconds,
      attributionCheck,
      scopeShortfall,
    };
  });
  if (cases.length === 0) {
    return {
      results, attributionClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = config.enabled
    ? results.filter((r) => r.verdict === 'attribution-ready')
        .map((r) => r.attributionCaseId)
    : [];
  return {
    results,
    attributionClear: clear,
    passed: clear.length === results.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketAttributionClear(
  summary: SendPacketAttributionSummary,
): void {
  if (!summary.passed) throw new Error('send packet attribution not clear');
}
