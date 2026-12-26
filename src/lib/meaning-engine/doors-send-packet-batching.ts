// 意义引擎释放包分批口径 · 真接线新功能片 (liudi-new-s3w123-1225, 2026-12-25)
//
// 建在释放包调度/路由/派发/决策片之上:调度管什么时候发,
// 路由管走哪条道,派发管分派给谁,本片管分批本身——
// 一个包的门怎样切成几批、每批多少、顺序怎样、余数落哪,
// 切好批不等于已真发出:
// - 分批绑死包:每案须 batchingCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人+上游 go 决策
//   引用;摘要坏逐件点名恒挡。分批后包摘要变了
//   (currentDigest 不全等)恒挡须重新分批,不拿旧切法罩新包。
//   声称已发出/已送达直接抛:分批只切分,不等于已发出。
// - 切分对账不丢门不重门:各批 doorRefs 合计须恰覆盖
//   declaredDoorRefs 全集,缺门逐件点名 missing、批外门
//   extra、跨批重复 duplicate 恒挡;批数与声明批数对版,
//   空批恒挡。批大小上限可配,超上限恒挡须再切;批大小
//   下限可配,末批余数可小于下限但须明标 remainder,
//   非末批小于下限恒挡,不切碎批凑数。
// - 顺序确定不挑好看的报:批序 batchIndex 从 1 连续递增
//   不跳号不重复;批间依赖只许指向更小 batchIndex,指向
//   自己或更大判 dependency-cycle 恒挡;就绪案按优先级→
//   doorCount→caseId 确定性排序。
// - 容量与读量分账:单批预估 D1 读量如实登记,预算未注入
//   恒 null 不垫判定并挡就绪,单批超预算恒挡;全案预估
//   读量合计如实报。high/critical 案批数超上限(可配)
//   恒挡,防高优先切太碎拖慢。
// - 改切有界:rebatchCount>0 须上一分批引用+成因登记,
//   改切次数封顶可配;分批人不得是备包人,分批须时刻+
//   证据、不得在未来。范围 full 须覆盖全部 doorCount,
//   partial 未分批门数如实报 remainingDoorCount 但整批
//   恒不通过;幂等键批内唯一、同包只许一笔未终态分批,
//   防双切。生效未到 awaiting-effective,异议未消恒挡,
//   取代/召回 moot,空批(案)恒不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,batchingClear 恒空、passed 恒 false、断言抛。
//   分批 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本分批模型内在册分批案 0 个,真数未翻。
// 本片只判读释放包分批案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketBatchingPriority = 'normal' | 'high' | 'critical';
export type SendPacketRebatchCause =
  | 'capacity-changed'
  | 'door-set-changed'
  | 'budget-changed'
  | 'commander-order';

export interface SendPacketBatchingConfig {
  enabled: boolean;
  maxBatchSize: number;
  minBatchSize: number;
  estimatedReadBudgetPerBatch: number | null;
  maxBatchesHighPriority: number;
  maxRebatches: number;
}

export const DEFAULT_SEND_PACKET_BATCHING_CONFIG: SendPacketBatchingConfig = {
  enabled: false,
  maxBatchSize: 20,
  minBatchSize: 5,
  estimatedReadBudgetPerBatch: null,
  maxBatchesHighPriority: 11,
  maxRebatches: 3,
};

export const SEND_PACKET_BATCHING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:12:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  batchingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketBatch {
  batchIndex: number;
  doorRefs: string[];
  estimatedReads: number;
  dependsOnBatchIndexes?: number[];
  remainder?: boolean;
}

export interface SendPacketBatchingCase {
  batchingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  declaredDoorRefs: string[];
  declaredBatchCount: number;
  batches: SendPacketBatch[];
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  priority: SendPacketBatchingPriority;
  batchedBy?: string | null;
  batchedAt?: string | null;
  batchingEvidenceRef?: string | null;
  rebatchCount?: number;
  previousBatchingRef?: string | null;
  rebatchCause?: SendPacketRebatchCause | null;
  idempotencyKey: string;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
}

export type SendPacketBatchingStatus =
  | 'clear'
  | 'blocked'
  | 'awaiting-effective'
  | 'moot';

export interface SendPacketBatchingVerdict {
  batchingCaseId: string;
  status: SendPacketBatchingStatus;
  reasons: string[];
  missingDoorRefs: string[];
  extraDoorRefs: string[];
  duplicateDoorRefs: string[];
  batchedDoorCount: number;
  remainingDoorCount: number;
  totalEstimatedReads: number;
  budgetInjected: boolean;
}

export interface SendPacketBatchingSummary {
  total: number;
  clear: number;
  blocked: number;
  awaitingEffective: number;
  moot: number;
  batchingClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;

function parseTime(v: string | null | undefined, field: string): number | null {
  if (v == null) return null;
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`invalid time ${field}: ${v}`);
  return t;
}

export function evaluateSendPacketBatching(
  cases: SendPacketBatchingCase[],
  config: SendPacketBatchingConfig = DEFAULT_SEND_PACKET_BATCHING_CONFIG,
  nowIso = '2026-12-25T18:12:00+08:00',
): { verdicts: SendPacketBatchingVerdict[]; summary: SendPacketBatchingSummary } {
  if (!Number.isInteger(config.maxBatchSize) || config.maxBatchSize < 1) throw new Error('maxBatchSize must be positive integer');
  if (!Number.isInteger(config.minBatchSize) || config.minBatchSize < 1 || config.minBatchSize > config.maxBatchSize) throw new Error('minBatchSize invalid');
  if (config.estimatedReadBudgetPerBatch != null && config.estimatedReadBudgetPerBatch < 0) throw new Error('budget invalid');
  const now = parseTime(nowIso, 'now')!;
  const seenKeys = new Map<string, string>();
  const activePackets = new Map<string, string>();

  const verdicts = cases.map((c): SendPacketBatchingVerdict => {
    if (!c.batchingCaseId || !c.packetRef || !c.idempotencyKey) throw new Error('case id/packetRef/idempotencyKey required');
    if (c.claimedSent || c.claimedDelivered) throw new Error(`batching is not sent/delivered: ${c.batchingCaseId}`);
    if (!Number.isInteger(c.doorCount) || c.doorCount < 0) throw new Error('doorCount invalid');
    const reasons: string[] = [];
    if (c.superseded || c.recalled) {
      return { batchingCaseId: c.batchingCaseId, status: 'moot', reasons: ['moot'], missingDoorRefs: [], extraDoorRefs: [], duplicateDoorRefs: [], batchedDoorCount: 0, remainingDoorCount: c.doorCount, totalEstimatedReads: 0, budgetInjected: config.estimatedReadBudgetPerBatch != null };
    }
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) reasons.push('packet-digest-invalid');
    if (c.currentDigest != null && c.packetDigest != null && c.currentDigest !== c.packetDigest) reasons.push('packet-digest-changed-rebatch-required');
    if (!c.goDecisionRef) reasons.push('go-decision-missing');
    if (c.declaredDoorRefs.length !== c.doorCount) reasons.push('declared-door-count-mismatch');
    if (new Set(c.declaredDoorRefs).size !== c.declaredDoorRefs.length) reasons.push('declared-door-duplicate');
    if (c.batches.length !== c.declaredBatchCount) reasons.push('declared-batch-count-mismatch');
    if (c.batches.length === 0) reasons.push('no-batches');

    const declared = new Set(c.declaredDoorRefs);
    const seen = new Set<string>();
    const duplicates = new Set<string>();
    const extra = new Set<string>();
    let totalReads = 0;
    const indexes = c.batches.map((b) => b.batchIndex).sort((a, b) => a - b);
    indexes.forEach((idx, i) => { if (idx !== i + 1) reasons.push('batch-index-not-continuous'); });
    const maxIndex = indexes.length ? indexes[indexes.length - 1] : 0;

    for (const b of c.batches) {
      if (b.doorRefs.length === 0) reasons.push(`empty-batch-${b.batchIndex}`);
      if (b.doorRefs.length > config.maxBatchSize) reasons.push(`batch-too-large-${b.batchIndex}`);
      const isLast = b.batchIndex === maxIndex;
      if (b.doorRefs.length < config.minBatchSize && !(isLast && b.remainder)) reasons.push(`batch-too-small-${b.batchIndex}`);
      if (b.remainder && !isLast) reasons.push(`remainder-not-last-${b.batchIndex}`);
      if (!Number.isFinite(b.estimatedReads) || b.estimatedReads < 0) throw new Error('estimatedReads invalid');
      totalReads += b.estimatedReads;
      if (config.estimatedReadBudgetPerBatch == null) reasons.push('read-budget-not-injected');
      else if (b.estimatedReads > config.estimatedReadBudgetPerBatch) reasons.push(`batch-read-budget-exceeded-${b.batchIndex}`);
      for (const d of b.dependsOnBatchIndexes ?? []) {
        if (d >= b.batchIndex) reasons.push(`dependency-cycle-${b.batchIndex}`);
      }
      for (const ref of b.doorRefs) {
        if (seen.has(ref)) duplicates.add(ref);
        seen.add(ref);
        if (!declared.has(ref)) extra.add(ref);
      }
    }
    const missing = c.declaredDoorRefs.filter((r) => !seen.has(r));
    if (missing.length) reasons.push('missing-doors');
    if (extra.size) reasons.push('extra-doors');
    if (duplicates.size) reasons.push('duplicate-doors-across-batches');
    if ((c.priority === 'high' || c.priority === 'critical') && c.batches.length > config.maxBatchesHighPriority) reasons.push('too-many-batches-high-priority');
    if (!c.batchedBy || !c.batchedAt || !c.batchingEvidenceRef) reasons.push('batching-actor-evidence-missing');
    if (c.batchedBy && c.batchedBy === c.preparedBy) reasons.push('self-batching-not-trusted');
    const batchedAt = parseTime(c.batchedAt, 'batchedAt');
    if (batchedAt != null && batchedAt > now) reasons.push('batched-at-in-future');
    const rebatch = c.rebatchCount ?? 0;
    if (rebatch > config.maxRebatches) reasons.push('rebatch-limit-exceeded');
    if (rebatch > 0 && (!c.previousBatchingRef || !c.rebatchCause)) reasons.push('rebatch-ref-cause-missing');
    if (c.objectionOpen) reasons.push('objection-open');
    if (seenKeys.has(c.idempotencyKey)) reasons.push('idempotency-key-duplicate');
    seenKeys.set(c.idempotencyKey, c.batchingCaseId);
    if (activePackets.has(c.packetRef)) reasons.push('packet-already-has-active-batching');
    activePackets.set(c.packetRef, c.batchingCaseId);

    const batchedDoorCount = [...seen].filter((r) => declared.has(r)).length;
    const remainingDoorCount = Math.max(0, c.doorCount - batchedDoorCount);
    if (c.scope === 'partial') reasons.push('partial-scope-not-clear');
    if (c.scope === 'full' && remainingDoorCount > 0) reasons.push('full-scope-incomplete');

    const effectiveAt = parseTime(c.effectiveAt, 'effectiveAt');
    let status: SendPacketBatchingStatus = reasons.length ? 'blocked' : 'clear';
    if (!reasons.length && effectiveAt != null && effectiveAt > now) status = 'awaiting-effective';
    return {
      batchingCaseId: c.batchingCaseId,
      status,
      reasons: [...new Set(reasons)],
      missingDoorRefs: missing,
      extraDoorRefs: [...extra],
      duplicateDoorRefs: [...duplicates],
      batchedDoorCount,
      remainingDoorCount,
      totalEstimatedReads: totalReads,
      budgetInjected: config.estimatedReadBudgetPerBatch != null,
    };
  });

  const order = { critical: 0, high: 1, normal: 2 } as const;
  const byId = new Map(cases.map((c) => [c.batchingCaseId, c]));
  const clearIds = verdicts.filter((v) => v.status === 'clear')
    .sort((a, b) => order[byId.get(a.batchingCaseId)!.priority] - order[byId.get(b.batchingCaseId)!.priority]
      || byId.get(a.batchingCaseId)!.doorCount - byId.get(b.batchingCaseId)!.doorCount
      || a.batchingCaseId.localeCompare(b.batchingCaseId))
    .map((v) => v.batchingCaseId);

  const summary: SendPacketBatchingSummary = {
    total: verdicts.length,
    clear: verdicts.filter((v) => v.status === 'clear').length,
    blocked: verdicts.filter((v) => v.status === 'blocked').length,
    awaitingEffective: verdicts.filter((v) => v.status === 'awaiting-effective').length,
    moot: verdicts.filter((v) => v.status === 'moot').length,
    batchingClear: config.enabled ? clearIds : [],
    passed: config.enabled && verdicts.length > 0 && verdicts.every((v) => v.status === 'clear'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
  return { verdicts, summary };
}

export function assertSendPacketBatchingClear(
  cases: SendPacketBatchingCase[],
  config: SendPacketBatchingConfig = DEFAULT_SEND_PACKET_BATCHING_CONFIG,
  nowIso?: string,
): void {
  const { summary } = evaluateSendPacketBatching(cases, config, nowIso);
  if (!summary.passed) throw new Error('send packet batching not clear (default-off or blocked)');
}
