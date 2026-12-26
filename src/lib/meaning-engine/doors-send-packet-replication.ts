// 意义引擎释放包复制口径 · 真接线新功能片 (liudi-new-s3w140-1225, 2026-12-25)
//
// 建在释放包镜像/分片/打包片之上:镜像管整包全量复制到
// 哪几面镜、每面与正本逐门全等,本片管增量日志复制本身
// ——源头序号走到哪、每副本应用到哪、滞后几条、区间有
// 没有缺口、同序号摘要分没分叉、法定数够不够,复制完不
// 等于已真发出:
// - 复制绑死包:每案须 replicationCaseId+packetRef+
//   packetDigest(64 位)+currentDigest 全等+doorCount+
//   sourceSequence+备包人+申请人+上游 go 引用+镜像引用;
//   摘要变恒挡须重复制,无镜像引用恒挡不许凭空复制。声称
//   已发出/已送达直接抛。
// - 副本数先行:replicaCount 必须注入且 >=2——单副本不是
//   复制是单点,未注入/不足恒挡不垫判定;声明数与实数不
//   符点名。主备唯一:恰一副本 role=primary,其余
//   secondary,无主/双主逐件点名;主副本必须追平源头
//   (appliedThrough=sourceSequence),主落后恒挡。
// - 滞后逐副本重算:lag=sourceSequence-appliedThrough,
//   声明滞后不符点名;appliedThrough 越界/非整数恒挡。
//   maxLagEntries 未注入恒 null 不垫判定,超限逐副本点名
//   stale-replica。一致性必须注入:strong 任一副本滞后>0
//   恒挡 strong-consistency-lag;eventual 容忍限内滞后但
//   须 catchupRef 追赶引用,无引用判 unhandled-lag 恒挡,
//   有引用仍明标 lagging 不冒充已追平。剩余条数合计重算
//   对版,未声明恒 null。
// - 检查点与分叉:每副本 checkpointDigest 必填 64 位;追平
//   源头者须等于包摘要,不同即 diverged-replica;未追平者
//   摘要等于包摘要判 checkpoint-ahead-mismatch(声称追平
//   却报未追平)。同 appliedThrough 摘要互不相同判
//   fork-divergence 逐组点名——同序号两条历史是分叉,不许
//   静默选边。分叉无 repairRef 恒挡,有引用仍报
//   divergence-open 不冒充修好。
// - 区间缺口:appliedRanges 给了就逐副本重算须恰覆盖
//   [0,appliedThrough] 无缺口无重叠无越界,缺口逐段点名;
//   未给恒 null 不垫判定。健康副本=摘要对版+滞后在限内
//   (上限未注入时只认追平者,明标)+不在分叉组。法定数
//   quorumCount 注入才判 quorum-lost,超副本数是坏配置,
//   未注入 quorumMet 恒 null。副本标签冒充权限恒挡——
//   复制不放行,权限走会员系统接总线接口;credential/
//   raw-secret/raw-user-data 标签恒挡。
// - 来源分账:复制人不得是备包人,须时刻+证据不得未来;
//   high/critical 核复制人独立。结果有效期必填,过期
//   replication-expired 恒挡须重复制,临近 dueSoon。重复
//   制有界:须上一复制引用+成因,次数封顶可配。partial
//   剩余如实报整批恒不通过;幂等唯一、同包一笔未终态;
//   生效未到 awaiting-effective,异议恒挡,取代/召回
//   moot,空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读照
//   常、replicationClear 恒空、passed 恒 false、断言抛。
//   复制 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册复制案 0 个,真数未翻。
// 本片只判读释放包复制案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketReplicationPriority = 'normal' | 'high' | 'critical';
export type SendPacketRereplicationCause =
  | 'replica-count-change'
  | 'content-change'
  | 'fork-repair'
  | 'commander-order';
export type SendPacketReplicaRole = 'primary' | 'secondary';
export type SendPacketConsistency = 'strong' | 'eventual';

export interface SendPacketReplicationConfig {
  enabled: boolean;
  maxEntries: number;
  maxReplicas: number;
  maxRereplications: number;
  maxRepairs: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_REPLICATION_CONFIG: SendPacketReplicationConfig = {
  enabled: false,
  maxEntries: 500,
  maxReplicas: 32,
  maxRereplications: 3,
  maxRepairs: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_REPLICATION_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:41:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  replicationClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketReplica {
  replicaId: string;
  /** 副本号,从 0 起连续。 */
  index: number;
  role: SendPacketReplicaRole;
  /** 已应用到的源头序号(含);追平=sourceSequence。 */
  appliedThrough: number;
  /** 声明滞后条数;未声明不判。 */
  declaredLagEntries?: number | null;
  /** 检查点摘要;追平须等于包摘要。 */
  checkpointDigest?: string | null;
  /** 已应用区间 [from,to] 闭区间;给了须恰覆盖 [0,appliedThrough]。 */
  appliedRanges?: Array<[number, number]> | null;
  /** 副本标签;冒充权限/凭证恒挡。 */
  replicaLabel?: string | null;
  /** 分叉修复引用;分叉副本无此引用恒挡。 */
  repairRef?: string | null;
}

export interface SendPacketReplicationCase {
  replicationCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  /** 源头日志头序号;条数=sourceSequence+1。 */
  sourceSequence: number;
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  mirroringRef?: string | null;
  priority: SendPacketReplicationPriority;
  /** 一致性;未注入恒挡不垫。 */
  consistency?: SendPacketConsistency | null;
  /** 声明副本数;未注入恒挡。 */
  replicaCount?: number | null;
  replicas: SendPacketReplica[];
  /** 滞后上限(条);未注入恒 null 不判定。 */
  maxLagEntries?: number | null;
  /** 法定健康副本数;未注入恒 null。 */
  quorumCount?: number | null;
  /** 追赶引用;有滞后副本时必填。 */
  catchupRef?: string | null;
  /** 声明剩余条数合计;未声明恒 null。 */
  declaredRemainingEntries?: number | null;
  replicatedBy: string;
  replicatedAt: string;
  replicationEvidenceRef?: string | null;
  replicationExpiresAt: string;
  verifierId?: string | null;
  rereplicationCount?: number;
  previousReplicationRef?: string | null;
  rereplicationCause?: SendPacketRereplicationCause | null;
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

export interface SendPacketReplicationResult {
  replicationCaseId: string;
  packetRef: string;
  verdict: string;
  blockers: string[];
  warnings: string[];
  primaryReplicaId: string | null;
  healthyReplicaCount: number;
  laggingReplicaIds: string[];
  forkedReplicaIds: string[];
  totalRemainingEntries: number;
  quorumMet: boolean | null;
  maxLagEntries: number | null;
}

export interface SendPacketReplicationSummary {
  results: SendPacketReplicationResult[];
  replicationClear: string[];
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

export function summarizeSendPacketReplication(
  cases: SendPacketReplicationCase[],
  now: string,
  config: SendPacketReplicationConfig = DEFAULT_SEND_PACKET_REPLICATION_CONFIG,
): SendPacketReplicationSummary {
  const nowMs = parseTime(now, 'now');
  if (cases.length > config.maxEntries) throw new Error('too many replication cases');
  const seenIdem = new Set<string>();
  const seenPacket = new Set<string>();
  const results: SendPacketReplicationResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`replication case ${c.replicationCaseId} claims sent/delivered`);
    }
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('packet-digest-missing');
    if (c.currentDigest !== c.packetDigest) blockers.push('digest-changed');
    if (!c.goDecisionRef) blockers.push('go-ref-missing');
    if (!c.mirroringRef) blockers.push('mirroring-ref-missing');
    if (!Number.isInteger(c.sourceSequence) || c.sourceSequence < 0) blockers.push('source-sequence-bad');
    if (!c.consistency) blockers.push('consistency-not-injected');
    if (c.replicaCount == null) blockers.push('replica-count-not-injected');
    else if (c.replicaCount < 2) blockers.push('replica-count-too-few');
    else if (c.replicaCount !== c.replicas.length) blockers.push('replica-count-mismatch');
    if (c.replicas.length > config.maxReplicas) blockers.push('too-many-replicas');
    if (seenIdem.has(c.idempotencyKey)) blockers.push('idempotency-duplicate');
    seenIdem.add(c.idempotencyKey);
    if (seenPacket.has(c.packetRef)) blockers.push('packet-duplicate-open');
    seenPacket.add(c.packetRef);

    const primaries = c.replicas.filter((r) => r.role === 'primary');
    if (primaries.length === 0) blockers.push('primary-missing');
    if (primaries.length > 1) blockers.push(`primary-multiple:${primaries.map((r) => r.replicaId).join(',')}`);
    const primaryReplicaId = primaries.length === 1 ? primaries[0].replicaId : null;

    const indices = c.replicas.map((r) => r.index).sort((a, b) => a - b);
    indices.forEach((v, i) => { if (v !== i) blockers.push(`replica-index-gap:${i}`); });
    const ids = new Set<string>();
    for (const r of c.replicas) {
      if (ids.has(r.replicaId)) blockers.push(`replica-duplicate:${r.replicaId}`);
      ids.add(r.replicaId);
      const label = (r.replicaLabel ?? '').toLowerCase();
      if (FORBIDDEN_LABELS.some((f) => label.includes(f)) || FORBIDDEN_VALUES.some((f) => label.includes(f))) {
        blockers.push(`label-forbidden:${r.replicaId}`);
      }
    }

    const lagging: string[] = [];
    let totalRemaining = 0;
    const forked = new Set<string>();
    // 分叉:同 appliedThrough 摘要互异
    const bySeq = new Map<number, SendPacketReplica[]>();
    for (const r of c.replicas) {
      const g = bySeq.get(r.appliedThrough) ?? [];
      g.push(r); bySeq.set(r.appliedThrough, g);
    }
    for (const [seq, g] of bySeq) {
      const digests = new Set(g.map((r) => r.checkpointDigest).filter(Boolean));
      if (digests.size > 1) {
        g.forEach((r) => forked.add(r.replicaId));
        blockers.push(`fork-divergence:seq${seq}:${g.map((r) => r.replicaId).join(',')}`);
      }
    }

    let healthy = 0;
    for (const r of c.replicas) {
      let ok = true;
      if (!Number.isInteger(r.appliedThrough) || r.appliedThrough < 0 || r.appliedThrough > c.sourceSequence) {
        blockers.push(`applied-through-out-of-range:${r.replicaId}`); ok = false;
      }
      const lag = c.sourceSequence - r.appliedThrough;
      if (lag > 0) { lagging.push(r.replicaId); totalRemaining += lag; }
      if (r.declaredLagEntries != null && r.declaredLagEntries !== lag) {
        blockers.push(`declared-lag-mismatch:${r.replicaId}`); ok = false;
      }
      if (r.role === 'primary' && lag > 0) { blockers.push(`primary-behind:${r.replicaId}`); ok = false; }
      if (c.consistency === 'strong' && lag > 0) { blockers.push(`strong-consistency-lag:${r.replicaId}`); ok = false; }
      if (c.maxLagEntries != null && lag > c.maxLagEntries) {
        blockers.push(`stale-replica:${r.replicaId}`); ok = false;
      }
      if (!r.checkpointDigest || !DIGEST_RE.test(r.checkpointDigest)) {
        blockers.push(`checkpoint-digest-missing:${r.replicaId}`); ok = false;
      } else if (lag === 0 && r.checkpointDigest !== c.packetDigest) {
        blockers.push(`diverged-replica:${r.replicaId}`); ok = false;
      } else if (lag > 0 && r.checkpointDigest === c.packetDigest) {
        blockers.push(`checkpoint-ahead-mismatch:${r.replicaId}`); ok = false;
      }
      if (r.appliedRanges != null) {
        const ranges = [...r.appliedRanges].sort((a, b) => a[0] - b[0]);
        let cursor = 0;
        for (const [from, to] of ranges) {
          if (from > cursor) blockers.push(`range-gap:${r.replicaId}:${cursor}-${from - 1}`);
          if (from < cursor) blockers.push(`range-overlap:${r.replicaId}:${from}-${to}`);
          if (to > r.appliedThrough) blockers.push(`range-beyond-applied:${r.replicaId}:${from}-${to}`);
          cursor = Math.max(cursor, to + 1);
        }
        if (cursor <= r.appliedThrough) blockers.push(`range-gap:${r.replicaId}:${cursor}-${r.appliedThrough}`);
        if (blockers.some((b) => b.startsWith(`range-`) && b.includes(r.replicaId))) ok = false;
      }
      if (forked.has(r.replicaId)) {
        ok = false;
        if (!r.repairRef) blockers.push(`unhandled-divergence:${r.replicaId}`);
        else warnings.push(`divergence-open:${r.replicaId}`);
      }
      const lagOk = c.maxLagEntries != null ? lag <= c.maxLagEntries : lag === 0;
      if (ok && lagOk) healthy += 1;
    }
    if (lagging.length > 0) {
      warnings.push(`lagging:${lagging.join(',')}`);
      if (c.consistency === 'eventual' && !c.catchupRef) blockers.push('unhandled-lag');
    }
    if (c.declaredRemainingEntries != null && c.declaredRemainingEntries !== totalRemaining) {
      blockers.push('declared-remaining-mismatch');
    }
    let quorumMet: boolean | null = null;
    if (c.quorumCount != null) {
      if (c.quorumCount > c.replicas.length) blockers.push('quorum-exceeds-replicas');
      quorumMet = healthy >= c.quorumCount;
      if (!quorumMet) blockers.push('quorum-lost');
    }
    if (c.replicatedBy === c.preparedBy) blockers.push('self-replication');
    if (!c.replicationEvidenceRef) blockers.push('evidence-missing');
    if (parseTime(c.replicatedAt, 'replicatedAt') > nowMs) blockers.push('replicated-in-future');
    if ((c.priority === 'high' || c.priority === 'critical') &&
        (!c.verifierId || c.verifierId === c.replicatedBy || c.verifierId === c.preparedBy)) {
      blockers.push('verifier-not-independent');
    }
    const expMs = parseTime(c.replicationExpiresAt, 'replicationExpiresAt');
    if (expMs <= nowMs) blockers.push('replication-expired');
    else if (expMs - nowMs <= config.dueSoonHours * 3600_000) warnings.push('due-soon');
    const reCount = c.rereplicationCount ?? 0;
    if (reCount > config.maxRereplications) blockers.push('rereplication-cap-exceeded');
    if (reCount > 0 && (!c.previousReplicationRef || !c.rereplicationCause)) {
      blockers.push('rereplication-ref-or-cause-missing');
    }
    if (c.partial) blockers.push(`partial-remaining:${c.remainingCount ?? 'unknown'}`);
    if (c.effectiveAt && parseTime(c.effectiveAt, 'effectiveAt') > nowMs) blockers.push('awaiting-effective');
    if (c.objectionRef) blockers.push('objection-open');
    let verdict = 'replication-ready';
    if (c.supersededByRef || c.recalledRef) verdict = 'moot';
    else if (blockers.length > 0) verdict = 'replication-blocked';
    if (verdict === 'moot') blockers.push('moot');
    return {
      replicationCaseId: c.replicationCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      warnings,
      primaryReplicaId,
      healthyReplicaCount: healthy,
      laggingReplicaIds: lagging,
      forkedReplicaIds: [...forked],
      totalRemainingEntries: totalRemaining,
      quorumMet,
      maxLagEntries: c.maxLagEntries ?? null,
    };
  });
  if (cases.length === 0) {
    return { results, replicationClear: [], passed: false, delivered: false, accepted: false, price: null, chainClosed: false };
  }
  const clear = config.enabled
    ? results.filter((r) => r.verdict === 'replication-ready').map((r) => r.replicationCaseId)
    : [];
  return {
    results,
    replicationClear: clear,
    passed: config.enabled && results.every((r) => r.verdict === 'replication-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketReplicationClear(
  cases: SendPacketReplicationCase[],
  now: string,
  config: SendPacketReplicationConfig = DEFAULT_SEND_PACKET_REPLICATION_CONFIG,
): void {
  const s = summarizeSendPacketReplication(cases, now, config);
  if (!s.passed) throw new Error('send packet replication not clear (default-off or blocked)');
}
