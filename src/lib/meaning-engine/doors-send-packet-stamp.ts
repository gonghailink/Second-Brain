// 意义引擎释放包戳记口径 · 真接线新功能片 (liudi-new-s3w171-1225, 2026-12-25)
//
// 建在释放包封条/指纹/保管/交接片之上:封条管封没封、
// 指纹管内容算出来是什么、保管管在谁手里、交接管责任
// 转移,本片管戳记本身——谁在什么时刻、凭什么时钟、按
// 什么序号给哪一版包盖了什么戳,盖戳不等于已真发出:
// - 戳绑死包:每案须 stampCaseId+packetRef+packetDigest+
//   currentDigest 全等+备包人+申请人+上游 go 引用+戳记
//   引用;摘要变恒挡须重盖。声称已发出/已送达直接抛;
//   戳记不是批准也不是签名,声称已批准/已签名逐件点名
//   stamp-not-approval / stamp-not-signature,不许拿盖了
//   戳冒充批了、签了、放行了。
// - 盖戳人铁律:只许 membership/commander/bus 盖戳,
//   user/user-ai 盖戳判 stamper-not-privileged(戳记权不
//   下放 AI、不甩给用户);bus 只许盖 received/handed-over
//   两类运送戳,盖 membership-checked/inspected/sealed
//   判 bus-stamp-out-of-scope——总线只运送不核验不封印。
//   盖戳人是备包人判 self-stamp,自备自盖不采信;未知
//   盖戳人类型/未知戳类逐件点名。
// - 时刻与时钟:stampedAt 必带时区偏移(无偏移判
//   stamp-time-no-timezone,钟面含糊不采信)、不得未来
//   (stamp-in-future)、不得早于备包时刻 preparedAt
//   (stamp-before-prepared,倒填日期恒挡)。时钟源白名单
//   ntp/system,manual 手填时钟判 manual-clock 恒挡;
//   时钟偏差 clockOffsetSeconds 须登记,偏差上限未注入
//   恒 null 不判定、注入超限判 clock-skew-excess。
//   戳记年龄上限未注入恒 null、超限 stamp-stale。
// - 序号与链:sequence 须正整数;有上一戳须带
//   previousStampRef+previousStampedAt+previousSequence,
//   序号须恰为上一序号+1(跳号/重号/倒退逐件点名
//   sequence-gap / sequence-not-advanced),时刻须不早于
//   上一戳(stamp-time-regressed);首戳序号须为 1 且不
//   得声称有上一戳。戳链断了不许靠新戳冒充连续。
// - 戳记校验值逐件重算:按
//   packetRef:stampKind:stamperId:stampedAt:sequence:
//   packetDigest 做 FNV-1a 64 重算,明标只是戳记对版
//   校验、不冒充签名;声明校验值不符恒挡
//   stamp-check-mismatch,改时刻/改盖戳人/改序号/换包
//   都会露出。标签冒充权限/credential 恒挡。
// - 范围与作废:stampDoorCount 未注入恒挡、覆盖不足
//   判 stamp-scope-exceeded 并报差数;只为 user-ai 盖戳
//   无 membership-delivery 点名(同一会员开关)。作废
//   须作废引用+作废人且非盖戳人本人,作废后声称有效
//   直接抛;过期 stamp-expired 恒挡须重盖,临近 dueSoon。
// - 来源分账:high/critical 核戳人独立于盖戳人/备包人。
//   重盖有界:须上一戳引用+成因,次数封顶可配。partial
//   剩余如实报整批恒不通过;幂等唯一;同包一笔未终态;
//   生效未到 awaiting-effective,异议恒挡,取代/召回
//   moot,空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读
//   照常、stampClear 恒空、passed 恒 false、断言抛。
//   盖戳 ≠ 已批准 ≠ 已签名 ≠ 已真发出 ≠ 已送达 ≠ 闭环
//   ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册戳记案 0 个,真数未翻。
// 本片只判读释放包戳记案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketStampPriority = 'normal' | 'high' | 'critical';
export type SendPacketStampKind =
  | 'received' | 'inspected' | 'sealed' | 'handed-over' | 'membership-checked' | string;
export type SendPacketStamperType =
  | 'membership' | 'commander' | 'bus' | 'user' | 'user-ai' | string;
export type SendPacketClockSource = 'ntp' | 'system' | 'manual' | string;
export type SendPacketReStampCause =
  | 'content-change' | 'stamp-voided' | 'clock-correction' | 'commander-order';

export interface SendPacketStampConfig {
  enabled: boolean;
  maxEntries: number;
  maxReStamps: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_STAMP_CONFIG: SendPacketStampConfig = {
  enabled: false,
  maxEntries: 500,
  maxReStamps: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_STAMP_SNAPSHOT = {
  snapshotAt: '2026-12-25T19:32:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  stampClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const STAMP_KINDS = new Set([
  'received', 'inspected', 'sealed', 'handed-over', 'membership-checked',
]);
const BUS_STAMP_KINDS = new Set(['received', 'handed-over']);
const STAMPER_TYPES = new Set(['membership', 'commander', 'bus', 'user', 'user-ai']);
const CLOCK_SOURCES = new Set(['ntp', 'system', 'manual']);
const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;
const TZ_RE = /(Z|[+-]\d{2}:\d{2})$/;

export interface SendPacketStampCase {
  stampCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  preparedBy: string;
  preparedAt: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  stampRef?: string | null;
  priority: SendPacketStampPriority;
  stampKind: SendPacketStampKind;
  stamperId: string;
  stamperType: SendPacketStamperType;
  /** 盖戳时刻;须带时区偏移。 */
  stampedAt: string;
  clockSource?: SendPacketClockSource | null;
  /** 登记的时钟偏差秒;未登记恒挡。 */
  clockOffsetSeconds?: number | null;
  /** 时钟偏差上限秒;未注入恒 null 不判定。 */
  maxClockSkewSeconds?: number | null;
  /** 戳记年龄上限秒;未注入恒 null 不判定。 */
  maxStampAgeSeconds?: number | null;
  sequence: number;
  previousStampRef?: string | null;
  previousStampedAt?: string | null;
  previousSequence?: number | null;
  /** 声明戳记校验值(FNV-1a 对版,非签名);注入逐字对版。 */
  declaredStampCheck?: string | null;
  stampLabel?: string | null;
  /** 本戳覆盖门数;未注入恒挡。 */
  stampDoorCount?: number | null;
  /** 本包应覆盖门数;注入才比覆盖。 */
  requiredDoorCount?: number | null;
  /** 只为 user-ai 盖戳时须另有 membership-delivery。 */
  stampFor?: string | null;
  membershipDeliveryRef?: string | null;
  evidenceRef?: string | null;
  reportExpiresAt: string;
  verifierId?: string | null;
  voidedRef?: string | null;
  voidedBy?: string | null;
  claimedVoidedValid?: boolean;
  reStampCount?: number;
  reStampCause?: SendPacketReStampCause | null;
  partial?: boolean;
  remainingCount?: number;
  effectiveAt?: string | null;
  objectionRef?: string | null;
  supersededByRef?: string | null;
  recalledRef?: string | null;
  idempotencyKey: string;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  claimedApproved?: boolean;
  claimedSigned?: boolean;
}

export interface SendPacketStampResult {
  stampCaseId: string;
  packetRef: string;
  verdict: string;
  blockers: string[];
  warnings: string[];
  stampKind: string;
  sequence: number;
  stampAgeSeconds: number | null;
  stampCheck: string;
  scopeShortfall: number | null;
}

export interface SendPacketStampSummary {
  results: SendPacketStampResult[];
  stampClear: string[];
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

/** FNV-1a 64 戳记对版校验:只对版戳记字段,不冒充签名。 */
export function computeSendPacketStampCheck(c: {
  packetRef: string;
  stampKind: string;
  stamperId: string;
  stampedAt: string;
  sequence: number;
  packetDigest?: string | null;
}): string {
  const text = [
    c.packetRef, c.stampKind, c.stamperId, c.stampedAt,
    String(c.sequence), c.packetDigest ?? '',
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

export function summarizeSendPacketStamp(
  cases: SendPacketStampCase[],
  now: string,
  config: SendPacketStampConfig = DEFAULT_SEND_PACKET_STAMP_CONFIG,
): SendPacketStampSummary {
  const nowMs = parseTime(now, 'now');
  if (cases.length > config.maxEntries) throw new Error('too many stamp cases');
  const seenIdem = new Set<string>();
  const seenPacket = new Set<string>();
  const results: SendPacketStampResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`stamp case ${c.stampCaseId} claims sent/delivered`);
    }
    if (c.voidedRef && c.claimedVoidedValid) {
      throw new Error(`stamp case ${c.stampCaseId} voided but claimed valid`);
    }
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (c.claimedApproved) blockers.push('stamp-not-approval');
    if (c.claimedSigned) blockers.push('stamp-not-signature');
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) {
      blockers.push('packet-digest-missing');
    }
    if (c.currentDigest !== c.packetDigest) blockers.push('digest-changed');
    if (!c.goDecisionRef) blockers.push('go-ref-missing');
    if (!c.stampRef) blockers.push('stamp-ref-missing');
    if (!c.evidenceRef) blockers.push('evidence-missing');
    if (seenIdem.has(c.idempotencyKey)) blockers.push('idempotency-duplicate');
    seenIdem.add(c.idempotencyKey);
    if (seenPacket.has(c.packetRef)) blockers.push('packet-duplicate-open');
    seenPacket.add(c.packetRef);

    if (!STAMP_KINDS.has(c.stampKind)) blockers.push(`unknown-stamp-kind:${c.stampKind}`);
    if (!STAMPER_TYPES.has(c.stamperType)) {
      blockers.push(`unknown-stamper-type:${c.stamperType}`);
    } else if (c.stamperType === 'user' || c.stamperType === 'user-ai') {
      blockers.push('stamper-not-privileged');
    } else if (c.stamperType === 'bus' && !BUS_STAMP_KINDS.has(c.stampKind)) {
      blockers.push(`bus-stamp-out-of-scope:${c.stampKind}`);
    }
    if (c.stamperId === c.preparedBy) blockers.push('self-stamp');

    if (!TZ_RE.test(c.stampedAt)) blockers.push('stamp-time-no-timezone');
    const stampedMs = parseTime(c.stampedAt, 'stampedAt');
    const preparedMs = parseTime(c.preparedAt, 'preparedAt');
    if (stampedMs > nowMs) blockers.push('stamp-in-future');
    if (stampedMs < preparedMs) blockers.push('stamp-before-prepared');
    const stampAgeSeconds = stampedMs > nowMs
      ? null
      : Math.floor((nowMs - stampedMs) / 1000);
    if (c.maxStampAgeSeconds != null && stampAgeSeconds != null &&
        stampAgeSeconds > c.maxStampAgeSeconds) {
      blockers.push('stamp-stale');
    }

    if (!c.clockSource) blockers.push('clock-source-missing');
    else if (!CLOCK_SOURCES.has(c.clockSource)) {
      blockers.push(`unknown-clock-source:${c.clockSource}`);
    } else if (c.clockSource === 'manual') blockers.push('manual-clock');
    if (c.clockOffsetSeconds == null ||
        !Number.isFinite(c.clockOffsetSeconds)) {
      blockers.push('clock-offset-not-registered');
    } else if (c.maxClockSkewSeconds != null &&
               Math.abs(c.clockOffsetSeconds) > c.maxClockSkewSeconds) {
      blockers.push('clock-skew-excess');
    }

    if (!Number.isInteger(c.sequence) || c.sequence < 1) {
      blockers.push(`bad-sequence:${c.sequence}`);
    }
    const hasPrevious = c.previousStampRef != null ||
      c.previousStampedAt != null || c.previousSequence != null;
    if (c.sequence === 1 && hasPrevious) blockers.push('first-stamp-claims-previous');
    if (c.sequence > 1 && !hasPrevious) blockers.push('previous-stamp-missing');
    if (hasPrevious && c.sequence > 1) {
      if (!c.previousStampRef || !c.previousStampedAt ||
          c.previousSequence == null) {
        blockers.push('previous-stamp-incomplete');
      } else {
        if (c.previousSequence >= c.sequence) {
          blockers.push('sequence-not-advanced');
        } else if (c.sequence !== c.previousSequence + 1) {
          blockers.push(`sequence-gap:${c.previousSequence}->${c.sequence}`);
        }
        if (parseTime(c.previousStampedAt, 'previousStampedAt') > stampedMs) {
          blockers.push('stamp-time-regressed');
        }
      }
    }

    const stampCheck = computeSendPacketStampCheck(c);
    if (c.declaredStampCheck != null && c.declaredStampCheck !== stampCheck) {
      blockers.push('stamp-check-mismatch');
    }
    const label = (c.stampLabel ?? '').toLowerCase();
    if (FORBIDDEN_LABELS.some((f) => label.includes(f)) ||
        FORBIDDEN_VALUES.some((f) => label.includes(f))) {
      blockers.push('label-forbidden');
    }

    let scopeShortfall: number | null = null;
    if (c.stampDoorCount == null) blockers.push('stamp-scope-not-injected');
    else if (!Number.isInteger(c.stampDoorCount) || c.stampDoorCount < 0) {
      blockers.push(`bad-stamp-door-count:${c.stampDoorCount}`);
    } else if (c.requiredDoorCount != null &&
               c.stampDoorCount < c.requiredDoorCount) {
      scopeShortfall = c.requiredDoorCount - c.stampDoorCount;
      blockers.push(`stamp-scope-exceeded:shortfall-${scopeShortfall}`);
    }
    if (c.stampFor === 'user-ai' && !c.membershipDeliveryRef) {
      blockers.push('user-ai-stamp-without-membership-delivery');
    }

    if (c.voidedRef) {
      blockers.push('stamp-voided');
      if (!c.voidedBy) blockers.push('voider-missing');
      else if (c.voidedBy === c.stamperId) blockers.push('self-void');
    }
    if ((c.priority === 'high' || c.priority === 'critical') &&
        (!c.verifierId || c.verifierId === c.stamperId ||
         c.verifierId === c.preparedBy)) {
      blockers.push('verifier-not-independent');
    }
    const expMs = parseTime(c.reportExpiresAt, 'reportExpiresAt');
    if (expMs <= nowMs) blockers.push('stamp-expired');
    else if (expMs - nowMs <= config.dueSoonHours * 3600_000) warnings.push('due-soon');
    const reCount = c.reStampCount ?? 0;
    if (reCount > config.maxReStamps) blockers.push('re-stamp-cap-exceeded');
    if (reCount > 0 && (!c.previousStampRef || !c.reStampCause)) {
      blockers.push('re-stamp-ref-or-cause-missing');
    }
    if (c.partial) blockers.push(`partial-remaining:${c.remainingCount ?? 'unknown'}`);
    if (c.effectiveAt && parseTime(c.effectiveAt, 'effectiveAt') > nowMs) {
      blockers.push('awaiting-effective');
    }
    if (c.objectionRef) blockers.push('objection-open');
    let verdict = 'stamp-ready';
    if (c.supersededByRef || c.recalledRef) verdict = 'moot';
    else if (blockers.length > 0) verdict = 'stamp-blocked';
    if (verdict === 'moot') blockers.push('moot');
    return {
      stampCaseId: c.stampCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      warnings,
      stampKind: c.stampKind,
      sequence: c.sequence,
      stampAgeSeconds,
      stampCheck,
      scopeShortfall,
    };
  });
  if (cases.length === 0) {
    return {
      results, stampClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = config.enabled
    ? results.filter((r) => r.verdict === 'stamp-ready').map((r) => r.stampCaseId)
    : [];
  return {
    results,
    stampClear: clear,
    passed: clear.length === results.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketStampClear(summary: SendPacketStampSummary): void {
  if (!summary.passed) throw new Error('send packet stamp not clear');
}
