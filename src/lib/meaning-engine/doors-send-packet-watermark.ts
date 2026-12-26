// 意义引擎释放包水位口径 · 真接线新功能片 (liudi-new-s3w145-1225, 2026-12-25)
//
// 建在释放包流水/账本/同步片之上:流水管事件偏移连不连续、
// 账本管条目余额、同步管端点版本,本片管水位本身——多分区
// 各自水位推到哪、全局水位取谁、退没退、迟到界划在哪,
// 报水位不等于已真发出:
// - 水位绑死包:每案须 watermarkCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+备包人+申请人+上游 go 引用
//   +流水引用;摘要变恒挡须重报水位,无流水引用恒挡不许
//   凭空报水位。声称已发出/已送达直接抛。
// - 分区水位逐件重算:分区未注入(null)恒挡不垫判定;分区
//   id 唯一,水位偏移与分区头偏移须非负整数,水位超头恒挡
//   watermark-beyond-head(没到的事件不许先报水位)。标签
//   冒充权限/credential 恒挡。
// - 全局水位取最小:全局=各活跃分区水位最小值,声明全局
//   重算对版,不许拿最快分区冒充全局。空闲分区(idle)须
//   明标且带空闲证据才许排除出全局计算,无证据的空闲声称
//   恒挡 idle-without-evidence——不许把慢分区标空闲来抬
//   高全局水位;全部分区空闲时全局恒 null 不垫。
// - 水位只进不退:每分区上一水位 previousWatermarkOffset
//   注入则本期不得小于它,回退逐件点名 watermark-regression;
//   未注入恒 null 不判定、不编造推进量。全局上一水位同理。
// - 迟到界分开报:allowedLatenessOffsets 未注入恒 null 不
//   判定;注入则迟到界=全局水位-允许迟到,界下事件数
//   lateBelowBoundCount 注入逐数对版,超 maxLateBelowBound
//   (注入才判定)点名 late-excess——迟到事件不许静默丢弃
//   冒充准时。分区滞后=head-水位逐件重算,滞后上限未注入
//   不判定、超限点名 partition-lag-excess。
// - 新鲜度:水位观测时刻 observedAt 不得未来,新鲜度上限
//   未注入恒 null、超限 watermark-stale 恒挡,旧水位不许
//   冒充现水位。声明分区数/全局/迟到界注入逐数对版,
//   未声明恒 null。
// - 来源分账:报水位人不得是备包人,须时刻+证据不得未来;
//   high/critical 核水位人独立。结果有效期必填,过期
//   watermark-expired 恒挡须重报,临近 dueSoon。重报有界:
//   须上一水位引用+成因,次数封顶可配。partial 剩余如实
//   报整批恒不通过;幂等唯一、同包一笔未终态;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,
//   空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读
//   照常、watermarkClear 恒空、passed 恒 false、断言抛。
//   报水位 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册水位案 0 个,真数未翻。
// 本片只判读释放包水位案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketWatermarkPriority = 'normal' | 'high' | 'critical';
export type SendPacketReWatermarkCause =
  | 'partition-advanced'
  | 'partition-added'
  | 'content-change'
  | 'commander-order';

export interface SendPacketWatermarkConfig {
  enabled: boolean;
  maxEntries: number;
  maxPartitions: number;
  maxReWatermarks: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_WATERMARK_CONFIG: SendPacketWatermarkConfig = {
  enabled: false,
  maxEntries: 500,
  maxPartitions: 1024,
  maxReWatermarks: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_WATERMARK_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:54:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  watermarkClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketWatermarkPartition {
  partitionId: string;
  /** 分区头偏移(已到的最大偏移)。 */
  headOffset: number;
  /** 本分区水位偏移,不得超头。 */
  watermarkOffset: number;
  /** 上一期水位;未注入恒 null 不判回退。 */
  previousWatermarkOffset?: number | null;
  /** 空闲明标;须带空闲证据才许排除出全局。 */
  idle?: boolean;
  idleEvidenceRef?: string | null;
  partitionLabel?: string | null;
}

export interface SendPacketWatermarkCase {
  watermarkCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  journalRef?: string | null;
  priority: SendPacketWatermarkPriority;
  /** 分区水位;未注入(null)恒挡不垫。 */
  partitions?: SendPacketWatermarkPartition[] | null;
  /** 上一期全局水位;未注入恒 null 不判回退。 */
  previousGlobalWatermarkOffset?: number | null;
  /** 允许迟到偏移数;未注入迟到界恒 null 不判定。 */
  allowedLatenessOffsets?: number | null;
  /** 界下迟到事件数(实数);注入逐数对版。 */
  lateBelowBoundCount?: number | null;
  /** 界下迟到上限;未注入不判定。 */
  maxLateBelowBound?: number | null;
  /** 单分区滞后上限;未注入不判定。 */
  maxPartitionLag?: number | null;
  /** 水位观测时刻。 */
  observedAt: string;
  /** 新鲜度上限秒;未注入恒 null 不判定。 */
  maxWatermarkAgeSeconds?: number | null;
  declaredPartitionCount?: number | null;
  declaredGlobalWatermarkOffset?: number | null;
  declaredLatenessBoundOffset?: number | null;
  reportedBy: string;
  reportedAt: string;
  reportEvidenceRef?: string | null;
  reportExpiresAt: string;
  verifierId?: string | null;
  reWatermarkCount?: number;
  previousWatermarkRef?: string | null;
  reWatermarkCause?: SendPacketReWatermarkCause | null;
  partial?: boolean;
  remainingCount?: number;
  effectiveAt?: string | null;
  objectionRef?: string | null;
  supersededByRef?: string | null;
  recalledRef?: string | null;
  idempotencyKey: string;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
}

export interface SendPacketWatermarkResult {
  watermarkCaseId: string;
  packetRef: string;
  verdict: string;
  blockers: string[];
  warnings: string[];
  partitionCount: number | null;
  activePartitionCount: number | null;
  idlePartitionCount: number;
  globalWatermarkOffset: number | null;
  globalAdvance: number | null;
  latenessBoundOffset: number | null;
  maxPartitionLagObserved: number | null;
  slowestPartitionId: string | null;
}

export interface SendPacketWatermarkSummary {
  results: SendPacketWatermarkResult[];
  watermarkClear: string[];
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

export function summarizeSendPacketWatermark(
  cases: SendPacketWatermarkCase[],
  now: string,
  config: SendPacketWatermarkConfig = DEFAULT_SEND_PACKET_WATERMARK_CONFIG,
): SendPacketWatermarkSummary {
  const nowMs = parseTime(now, 'now');
  if (cases.length > config.maxEntries) throw new Error('too many watermark cases');
  const seenIdem = new Set<string>();
  const seenPacket = new Set<string>();
  const results: SendPacketWatermarkResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`watermark case ${c.watermarkCaseId} claims sent/delivered`);
    }
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('packet-digest-missing');
    if (c.currentDigest !== c.packetDigest) blockers.push('digest-changed');
    if (!c.goDecisionRef) blockers.push('go-ref-missing');
    if (!c.journalRef) blockers.push('journal-ref-missing');
    if (seenIdem.has(c.idempotencyKey)) blockers.push('idempotency-duplicate');
    seenIdem.add(c.idempotencyKey);
    if (seenPacket.has(c.packetRef)) blockers.push('packet-duplicate-open');
    seenPacket.add(c.packetRef);

    const partitions = c.partitions ?? null;
    if (partitions == null) blockers.push('partitions-not-injected');
    if ((partitions?.length ?? 0) > config.maxPartitions) {
      blockers.push('too-many-partitions');
    }
    if (partitions != null && partitions.length === 0) blockers.push('no-partitions');
    const seenPartitions = new Set<string>();
    let idleCount = 0;
    let maxLag: number | null = null;
    let slowestId: string | null = null;
    let slowestWatermark = Infinity;
    const active: SendPacketWatermarkPartition[] = [];
    for (const p of partitions ?? []) {
      if (seenPartitions.has(p.partitionId)) {
        blockers.push(`duplicate-partition:${p.partitionId}`);
      }
      seenPartitions.add(p.partitionId);
      const badHead = !Number.isInteger(p.headOffset) || p.headOffset < 0;
      const badWatermark = !Number.isInteger(p.watermarkOffset) || p.watermarkOffset < 0;
      if (badHead) blockers.push(`bad-head-offset:${p.partitionId}`);
      if (badWatermark) blockers.push(`bad-watermark-offset:${p.partitionId}`);
      if (!badHead && !badWatermark && p.watermarkOffset > p.headOffset) {
        blockers.push(`watermark-beyond-head:${p.partitionId}`);
      }
      if (p.previousWatermarkOffset != null &&
          p.watermarkOffset < p.previousWatermarkOffset) {
        blockers.push(
          `watermark-regression:${p.partitionId}:` +
          `${p.previousWatermarkOffset}->${p.watermarkOffset}`,
        );
      }
      const label = (p.partitionLabel ?? '').toLowerCase();
      if (FORBIDDEN_LABELS.some((f) => label.includes(f)) ||
          FORBIDDEN_VALUES.some((f) => label.includes(f))) {
        blockers.push(`label-forbidden:${p.partitionId}`);
      }
      if (p.idle) {
        idleCount += 1;
        if (!p.idleEvidenceRef) {
          blockers.push(`idle-without-evidence:${p.partitionId}`);
          active.push(p);
        } else {
          warnings.push(`idle-excluded:${p.partitionId}`);
        }
      } else {
        active.push(p);
      }
      if (!badHead && !badWatermark) {
        const lag = p.headOffset - p.watermarkOffset;
        maxLag = maxLag == null ? lag : Math.max(maxLag, lag);
        if (c.maxPartitionLag != null && lag > c.maxPartitionLag) {
          blockers.push(`partition-lag-excess:${p.partitionId}:${lag}`);
        }
      }
    }
    for (const p of active) {
      if (p.watermarkOffset < slowestWatermark) {
        slowestWatermark = p.watermarkOffset;
        slowestId = p.partitionId;
      }
    }
    const partitionCount = partitions == null ? null : partitions.length;
    const activeCount = partitions == null ? null : active.length;
    const globalWatermark = active.length > 0 ? slowestWatermark : null;
    if (partitions != null && partitions.length > 0 && active.length === 0) {
      warnings.push('all-partitions-idle');
    }
    let globalAdvance: number | null = null;
    if (globalWatermark != null && c.previousGlobalWatermarkOffset != null) {
      globalAdvance = globalWatermark - c.previousGlobalWatermarkOffset;
      if (globalAdvance < 0) {
        blockers.push(
          `global-watermark-regression:` +
          `${c.previousGlobalWatermarkOffset}->${globalWatermark}`,
        );
      }
    }
    let latenessBound: number | null = null;
    if (globalWatermark != null && c.allowedLatenessOffsets != null) {
      if (!Number.isInteger(c.allowedLatenessOffsets) || c.allowedLatenessOffsets < 0) {
        blockers.push('bad-allowed-lateness');
      } else {
        latenessBound = globalWatermark - c.allowedLatenessOffsets;
        if (c.lateBelowBoundCount != null && c.maxLateBelowBound != null &&
            c.lateBelowBoundCount > c.maxLateBelowBound) {
          blockers.push(`late-excess:${c.lateBelowBoundCount}`);
        }
      }
    }
    if (c.declaredPartitionCount != null &&
        c.declaredPartitionCount !== partitionCount) {
      blockers.push('declared-partition-count-mismatch');
    }
    if (c.declaredGlobalWatermarkOffset != null &&
        c.declaredGlobalWatermarkOffset !== globalWatermark) {
      blockers.push('declared-global-watermark-mismatch');
    }
    if (c.declaredLatenessBoundOffset != null &&
        c.declaredLatenessBoundOffset !== latenessBound) {
      blockers.push('declared-lateness-bound-mismatch');
    }

    const observedMs = parseTime(c.observedAt, 'observedAt');
    if (observedMs > nowMs) blockers.push('observed-in-future');
    else if (c.maxWatermarkAgeSeconds != null &&
             (nowMs - observedMs) / 1000 > c.maxWatermarkAgeSeconds) {
      blockers.push('watermark-stale');
    }

    if (c.reportedBy === c.preparedBy) blockers.push('self-report');
    if (!c.reportEvidenceRef) blockers.push('evidence-missing');
    if (parseTime(c.reportedAt, 'reportedAt') > nowMs) blockers.push('reported-in-future');
    if ((c.priority === 'high' || c.priority === 'critical') &&
        (!c.verifierId || c.verifierId === c.reportedBy || c.verifierId === c.preparedBy)) {
      blockers.push('verifier-not-independent');
    }
    const expMs = parseTime(c.reportExpiresAt, 'reportExpiresAt');
    if (expMs <= nowMs) blockers.push('watermark-expired');
    else if (expMs - nowMs <= config.dueSoonHours * 3600_000) warnings.push('due-soon');
    const reCount = c.reWatermarkCount ?? 0;
    if (reCount > config.maxReWatermarks) blockers.push('re-watermark-cap-exceeded');
    if (reCount > 0 && (!c.previousWatermarkRef || !c.reWatermarkCause)) {
      blockers.push('re-watermark-ref-or-cause-missing');
    }
    if (c.partial) blockers.push(`partial-remaining:${c.remainingCount ?? 'unknown'}`);
    if (c.effectiveAt && parseTime(c.effectiveAt, 'effectiveAt') > nowMs) {
      blockers.push('awaiting-effective');
    }
    if (c.objectionRef) blockers.push('objection-open');
    let verdict = 'watermark-ready';
    if (c.supersededByRef || c.recalledRef) verdict = 'moot';
    else if (blockers.length > 0) verdict = 'watermark-blocked';
    if (verdict === 'moot') blockers.push('moot');
    return {
      watermarkCaseId: c.watermarkCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      warnings,
      partitionCount,
      activePartitionCount: activeCount,
      idlePartitionCount: idleCount,
      globalWatermarkOffset: globalWatermark,
      globalAdvance,
      latenessBoundOffset: latenessBound,
      maxPartitionLagObserved: maxLag,
      slowestPartitionId: slowestId,
    };
  });
  if (cases.length === 0) {
    return {
      results, watermarkClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = config.enabled
    ? results.filter((r) => r.verdict === 'watermark-ready').map((r) => r.watermarkCaseId)
    : [];
  return {
    results,
    watermarkClear: clear,
    passed: clear.length === results.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketWatermarkClear(
  summary: SendPacketWatermarkSummary,
): void {
  if (!summary.passed) throw new Error('send packet watermark not clear');
}
