// 意义引擎释放包检查点口径 · 真接线新功能片 (liudi-new-s3w146-1225, 2026-12-25)
//
// 建在释放包水位/流水/复制片之上:水位管多分区推进到哪、
// 流水管事件偏移连不连续、复制管副本应用到哪,本片管检查点
// 本身——屏障在各分区对齐没对齐、状态快照摘要对不对版、
// 这个点能不能拿来恢复,报检查点不等于已真发出:
// - 检查点绑死包:每案须 checkpointCaseId+packetRef+
//   packetDigest(64 位)+currentDigest 全等+备包人+申请人
//   +上游 go 引用+水位引用;摘要变恒挡须重打检查点,无水位
//   引用恒挡不许凭空打点。声称已发出/已送达直接抛。
// - 屏障对齐逐分区重算:分区未注入(null)恒挡不垫判定;
//   分区 id 唯一,屏障偏移须非负整数且不超分区头偏移
//   barrier-beyond-head(没到的事件不许先打点)。对齐偏移=
//   各分区屏障偏移最小值,声明对版,不许拿最快分区冒充
//   全局对齐点。标签冒充权限/credential 恒挡。
// - 对齐偏斜有界:偏斜=max-min 屏障偏移逐件重算,上限
//   maxAlignmentSkew 未注入恒 null 不判定,超限点名
//   alignment-skew-excess——偏斜过大恢复会丢/重事件,不许
//   冒充一致检查点。未对齐分区(barrierAcked=false)逐件
//   点名 barrier-unacked,全对齐才算一致。
// - 状态快照对版:stateDigest 须 64 位且与声明
//   declaredStateDigest 全等,不等 state-digest-mismatch;
//   快照字节数须正整数,增量检查点须上一检查点引用+
//   增量字节不超全量,无上一引用 incremental-without-base
//   恒挡;全量检查点带增量字节点名 full-with-delta。
// - 恢复点有效性:恢复偏移不得超对齐偏移
//   restore-beyond-checkpoint(恢复到没打点的未来恒挡);
//   检查点序号只进不退,上一序号注入则本期须大于它,
//   回退/重号 checkpoint-sequence-regression。打点间隔:
//   上一打点时刻注入则间隔重算,超 maxCheckpointInterval
//   Seconds(注入才判定)点名 checkpoint-interval-excess,
//   未注入恒 null。保留份数 retainedCheckpoints 注入逐数
//   对版,少于 minRetained(注入才判定)点名
//   retention-short——只剩一份不许冒充可恢复。
// - 新鲜度:打点时刻 checkpointAt 不得未来,新鲜度上限
//   未注入恒 null、超限 checkpoint-stale 恒挡,旧点不许
//   冒充现点。声明分区数/对齐偏移/偏斜注入逐数对版,
//   未声明恒 null。
// - 来源分账:打点人不得是备包人,须时刻+证据不得未来;
//   high/critical 核点人独立。结果有效期必填,过期
//   checkpoint-expired 恒挡须重打,临近 dueSoon。重打有界:
//   须上一检查点引用+成因,次数封顶可配。partial 剩余如实
//   报整批恒不通过;幂等唯一、同包一笔未终态;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,
//   空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读
//   照常、checkpointClear 恒空、passed 恒 false、断言抛。
//   报检查点 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册检查点案 0 个,真数未翻。
// 本片只判读释放包检查点案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketCheckpointPriority = 'normal' | 'high' | 'critical';
export type SendPacketCheckpointKind = 'full' | 'incremental';
export type SendPacketReCheckpointCause =
  | 'barrier-advanced'
  | 'partition-added'
  | 'content-change'
  | 'commander-order';

export interface SendPacketCheckpointConfig {
  enabled: boolean;
  maxEntries: number;
  maxPartitions: number;
  maxReCheckpoints: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_CHECKPOINT_CONFIG: SendPacketCheckpointConfig = {
  enabled: false,
  maxEntries: 500,
  maxPartitions: 1024,
  maxReCheckpoints: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_CHECKPOINT_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:56:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  checkpointClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketCheckpointPartition {
  partitionId: string;
  /** 分区头偏移(已到的最大偏移)。 */
  headOffset: number;
  /** 本分区屏障偏移,不得超头。 */
  barrierOffset: number;
  /** 屏障是否已确认对齐;false 逐件点名。 */
  barrierAcked?: boolean;
  partitionLabel?: string | null;
}

export interface SendPacketCheckpointCase {
  checkpointCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  watermarkRef?: string | null;
  priority: SendPacketCheckpointPriority;
  kind: SendPacketCheckpointKind;
  /** 检查点序号,只进不退。 */
  checkpointSequence: number;
  /** 上一检查点序号;未注入恒 null 不判回退。 */
  previousCheckpointSequence?: number | null;
  /** 分区屏障;未注入(null)恒挡不垫。 */
  partitions?: SendPacketCheckpointPartition[] | null;
  /** 对齐偏斜上限;未注入恒 null 不判定。 */
  maxAlignmentSkew?: number | null;
  /** 状态快照摘要 64 位。 */
  stateDigest?: string | null;
  declaredStateDigest?: string | null;
  /** 快照全量字节数,须正整数。 */
  snapshotBytes?: number | null;
  /** 增量字节数;增量型必填且不超全量,全量型须缺/零。 */
  deltaBytes?: number | null;
  /** 上一检查点引用;增量型必填。 */
  baseCheckpointRef?: string | null;
  /** 拟恢复偏移;不得超对齐偏移,未注入恒 null。 */
  restoreOffset?: number | null;
  /** 打点时刻。 */
  checkpointAt: string;
  /** 上一打点时刻;未注入间隔恒 null。 */
  previousCheckpointAt?: string | null;
  /** 打点间隔上限秒;未注入不判定。 */
  maxCheckpointIntervalSeconds?: number | null;
  /** 新鲜度上限秒;未注入恒 null 不判定。 */
  maxCheckpointAgeSeconds?: number | null;
  /** 保留份数实数;注入逐数对版。 */
  retainedCheckpoints?: number | null;
  declaredRetainedCheckpoints?: number | null;
  /** 最少保留份数;未注入不判定。 */
  minRetainedCheckpoints?: number | null;
  declaredPartitionCount?: number | null;
  declaredAlignedOffset?: number | null;
  declaredAlignmentSkew?: number | null;
  reportedBy: string;
  reportedAt: string;
  reportEvidenceRef?: string | null;
  reportExpiresAt: string;
  verifierId?: string | null;
  reCheckpointCount?: number;
  previousCheckpointRef?: string | null;
  reCheckpointCause?: SendPacketReCheckpointCause | null;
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

export interface SendPacketCheckpointResult {
  checkpointCaseId: string;
  packetRef: string;
  verdict: string;
  blockers: string[];
  warnings: string[];
  partitionCount: number | null;
  ackedPartitionCount: number;
  alignedOffset: number | null;
  alignmentSkew: number | null;
  slowestPartitionId: string | null;
  checkpointIntervalSeconds: number | null;
  restoreOffset: number | null;
}

export interface SendPacketCheckpointSummary {
  results: SendPacketCheckpointResult[];
  checkpointClear: string[];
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

export function summarizeSendPacketCheckpoint(
  cases: SendPacketCheckpointCase[],
  now: string,
  config: SendPacketCheckpointConfig = DEFAULT_SEND_PACKET_CHECKPOINT_CONFIG,
): SendPacketCheckpointSummary {
  const nowMs = parseTime(now, 'now');
  if (cases.length > config.maxEntries) throw new Error('too many checkpoint cases');
  const seenIdem = new Set<string>();
  const seenPacket = new Set<string>();
  const results: SendPacketCheckpointResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`checkpoint case ${c.checkpointCaseId} claims sent/delivered`);
    }
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('packet-digest-missing');
    if (c.currentDigest !== c.packetDigest) blockers.push('digest-changed');
    if (!c.goDecisionRef) blockers.push('go-ref-missing');
    if (!c.watermarkRef) blockers.push('watermark-ref-missing');
    if (seenIdem.has(c.idempotencyKey)) blockers.push('idempotency-duplicate');
    seenIdem.add(c.idempotencyKey);
    if (seenPacket.has(c.packetRef)) blockers.push('packet-duplicate-open');
    seenPacket.add(c.packetRef);

    if (!Number.isInteger(c.checkpointSequence) || c.checkpointSequence < 0) {
      blockers.push('bad-checkpoint-sequence');
    } else if (c.previousCheckpointSequence != null &&
               c.checkpointSequence <= c.previousCheckpointSequence) {
      blockers.push(
        `checkpoint-sequence-regression:` +
        `${c.previousCheckpointSequence}->${c.checkpointSequence}`,
      );
    }

    const partitions = c.partitions ?? null;
    if (partitions == null) blockers.push('partitions-not-injected');
    if ((partitions?.length ?? 0) > config.maxPartitions) {
      blockers.push('too-many-partitions');
    }
    if (partitions != null && partitions.length === 0) blockers.push('no-partitions');
    const seenPartitions = new Set<string>();
    let ackedCount = 0;
    let minBarrier = Infinity;
    let maxBarrier = -Infinity;
    let slowestId: string | null = null;
    for (const p of partitions ?? []) {
      if (seenPartitions.has(p.partitionId)) {
        blockers.push(`duplicate-partition:${p.partitionId}`);
      }
      seenPartitions.add(p.partitionId);
      const badHead = !Number.isInteger(p.headOffset) || p.headOffset < 0;
      const badBarrier = !Number.isInteger(p.barrierOffset) || p.barrierOffset < 0;
      if (badHead) blockers.push(`bad-head-offset:${p.partitionId}`);
      if (badBarrier) blockers.push(`bad-barrier-offset:${p.partitionId}`);
      if (!badHead && !badBarrier && p.barrierOffset > p.headOffset) {
        blockers.push(`barrier-beyond-head:${p.partitionId}`);
      }
      if (p.barrierAcked === false) {
        blockers.push(`barrier-unacked:${p.partitionId}`);
      } else {
        ackedCount += 1;
      }
      const label = (p.partitionLabel ?? '').toLowerCase();
      if (FORBIDDEN_LABELS.some((f) => label.includes(f)) ||
          FORBIDDEN_VALUES.some((f) => label.includes(f))) {
        blockers.push(`label-forbidden:${p.partitionId}`);
      }
      if (!badBarrier) {
        if (p.barrierOffset < minBarrier) {
          minBarrier = p.barrierOffset;
          slowestId = p.partitionId;
        }
        maxBarrier = Math.max(maxBarrier, p.barrierOffset);
      }
    }
    const partitionCount = partitions == null ? null : partitions.length;
    const hasPartitions = partitions != null && partitions.length > 0;
    const alignedOffset = hasPartitions && minBarrier !== Infinity ? minBarrier : null;
    const alignmentSkew = hasPartitions && maxBarrier !== -Infinity
      ? maxBarrier - minBarrier
      : null;
    if (alignmentSkew != null && c.maxAlignmentSkew != null &&
        alignmentSkew > c.maxAlignmentSkew) {
      blockers.push(`alignment-skew-excess:${alignmentSkew}`);
    }
    if (c.declaredPartitionCount != null &&
        c.declaredPartitionCount !== partitionCount) {
      blockers.push('declared-partition-count-mismatch');
    }
    if (c.declaredAlignedOffset != null &&
        c.declaredAlignedOffset !== alignedOffset) {
      blockers.push('declared-aligned-offset-mismatch');
    }
    if (c.declaredAlignmentSkew != null &&
        c.declaredAlignmentSkew !== alignmentSkew) {
      blockers.push('declared-alignment-skew-mismatch');
    }

    if (!c.stateDigest || !DIGEST_RE.test(c.stateDigest)) {
      blockers.push('state-digest-missing');
    } else if (c.declaredStateDigest != null &&
               c.declaredStateDigest !== c.stateDigest) {
      blockers.push('state-digest-mismatch');
    }
    const snapshotBytes = c.snapshotBytes ?? null;
    if (snapshotBytes == null || !Number.isInteger(snapshotBytes) || snapshotBytes <= 0) {
      blockers.push('bad-snapshot-bytes');
    }
    if (c.kind === 'incremental') {
      if (!c.baseCheckpointRef) blockers.push('incremental-without-base');
      if (c.deltaBytes == null || !Number.isInteger(c.deltaBytes) || c.deltaBytes < 0) {
        blockers.push('bad-delta-bytes');
      } else if (snapshotBytes != null && c.deltaBytes > snapshotBytes) {
        blockers.push('delta-exceeds-snapshot');
      }
    } else if (c.deltaBytes != null && c.deltaBytes !== 0) {
      blockers.push('full-with-delta');
    }

    const restoreOffset = c.restoreOffset ?? null;
    if (restoreOffset != null) {
      if (!Number.isInteger(restoreOffset) || restoreOffset < 0) {
        blockers.push('bad-restore-offset');
      } else if (alignedOffset != null && restoreOffset > alignedOffset) {
        blockers.push(`restore-beyond-checkpoint:${restoreOffset}>${alignedOffset}`);
      }
    }

    const checkpointMs = parseTime(c.checkpointAt, 'checkpointAt');
    if (checkpointMs > nowMs) blockers.push('checkpoint-in-future');
    else if (c.maxCheckpointAgeSeconds != null &&
             (nowMs - checkpointMs) / 1000 > c.maxCheckpointAgeSeconds) {
      blockers.push('checkpoint-stale');
    }
    let intervalSeconds: number | null = null;
    if (c.previousCheckpointAt != null) {
      const prevMs = parseTime(c.previousCheckpointAt, 'previousCheckpointAt');
      intervalSeconds = (checkpointMs - prevMs) / 1000;
      if (intervalSeconds < 0) blockers.push('checkpoint-interval-negative');
      else if (c.maxCheckpointIntervalSeconds != null &&
               intervalSeconds > c.maxCheckpointIntervalSeconds) {
        blockers.push(`checkpoint-interval-excess:${intervalSeconds}`);
      }
    }

    if (c.declaredRetainedCheckpoints != null &&
        c.declaredRetainedCheckpoints !== (c.retainedCheckpoints ?? null)) {
      blockers.push('declared-retained-mismatch');
    }
    if (c.retainedCheckpoints != null && c.minRetainedCheckpoints != null &&
        c.retainedCheckpoints < c.minRetainedCheckpoints) {
      blockers.push(`retention-short:${c.retainedCheckpoints}`);
    }

    if (c.reportedBy === c.preparedBy) blockers.push('self-report');
    if (!c.reportEvidenceRef) blockers.push('evidence-missing');
    if (parseTime(c.reportedAt, 'reportedAt') > nowMs) blockers.push('reported-in-future');
    if ((c.priority === 'high' || c.priority === 'critical') &&
        (!c.verifierId || c.verifierId === c.reportedBy || c.verifierId === c.preparedBy)) {
      blockers.push('verifier-not-independent');
    }
    const expMs = parseTime(c.reportExpiresAt, 'reportExpiresAt');
    if (expMs <= nowMs) blockers.push('checkpoint-expired');
    else if (expMs - nowMs <= config.dueSoonHours * 3600_000) warnings.push('due-soon');
    const reCount = c.reCheckpointCount ?? 0;
    if (reCount > config.maxReCheckpoints) blockers.push('re-checkpoint-cap-exceeded');
    if (reCount > 0 && (!c.previousCheckpointRef || !c.reCheckpointCause)) {
      blockers.push('re-checkpoint-ref-or-cause-missing');
    }
    if (c.partial) blockers.push(`partial-remaining:${c.remainingCount ?? 'unknown'}`);
    if (c.effectiveAt && parseTime(c.effectiveAt, 'effectiveAt') > nowMs) {
      blockers.push('awaiting-effective');
    }
    if (c.objectionRef) blockers.push('objection-open');
    let verdict = 'checkpoint-ready';
    if (c.supersededByRef || c.recalledRef) verdict = 'moot';
    else if (blockers.length > 0) verdict = 'checkpoint-blocked';
    if (verdict === 'moot') blockers.push('moot');
    return {
      checkpointCaseId: c.checkpointCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      warnings,
      partitionCount,
      ackedPartitionCount: ackedCount,
      alignedOffset,
      alignmentSkew,
      slowestPartitionId: slowestId,
      checkpointIntervalSeconds: intervalSeconds,
      restoreOffset,
    };
  });
  if (cases.length === 0) {
    return {
      results, checkpointClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = config.enabled
    ? results.filter((r) => r.verdict === 'checkpoint-ready').map((r) => r.checkpointCaseId)
    : [];
  return {
    results,
    checkpointClear: clear,
    passed: clear.length === results.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketCheckpointClear(
  summary: SendPacketCheckpointSummary,
): void {
  if (!summary.passed) throw new Error('send packet checkpoint not clear');
}
