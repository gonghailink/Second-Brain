// 意义引擎释放包分区口径 · 真接线新功能片 (liudi-new-s3w136-1225, 2026-12-25)
//
// 建在释放包分组/切分/排序片之上:分组管门按什么键归哪组,
// 切分管已定序序列按上限切哪几段,本片管分区本身——门按
// 哈希或范围确定性落入哪一区、区数与区界对不对、倾斜与
// 空区藏没藏,分完不等于已真发出:
// - 分区绑死包:每案须 partitioningCaseId+packetRef+
//   packetDigest(64 位)+currentDigest 全等+doorCount+备包人+
//   申请人+上游 go 引用+分组引用;摘要变恒挡须重分区,无
//   分组引用恒挡不许凭空分区。声称已发出/已送达直接抛。
// - 方法先行:hash/range 两法,unknown 抛。hash 按 FNV-1a
//   (明标不冒充签名)对 partitionKey 取模重算落区,缺键逐件
//   点名不垫;range 须每区 [rangeStart,rangeEnd) 区界连续
//   无缝无叠、末区含右端,值缺失/越界逐件点名,区界倒置/
//   有缝/重叠逐区点名。permission/route/membership/
//   sensitivity/audience 作分区键冒充权限恒挡——分区不放
//   行,权限走会员系统接总线接口;credential/raw-secret/
//   raw-user-data 值恒挡。
// - 落区逐门重算对账:声明区员与重算不符/漏门/区外门/跨
//   区重复门/空区未明标/重复区号/区号不连续/区数与声明
//   partitionCount 不符逐件点名;全集未注入恒挡。单区须明
//   标 singlePartition,未明标恒挡;空分区恒挡。每区声明数/
//   占比按门数分母重算对版,容忍可配。区摘要 64 位且区
//   间唯一,缺失/重复点名。
// - 倾斜与空区有账:最大/最小区、倾斜比(最大/最小,含空区
//   时恒 null 不冒充均衡)、空区数与占比、最大区占比如实
//   报;倾斜上限/空区占比上限/最大区占比上限配置注入、未
//   注入恒 null 不垫判定,超限逐件点名。重分区移动有账:
//   声明 movedCount 与上一分区落区对照重算对版,未给对照
//   恒 null 不垫。
// - 来源分账:分区人不得是备包人,须时刻+证据不得未来;
//   high/critical 核区人独立。结果有效期必填,过期
//   partitioning-expired 恒挡须重分区,临近 dueSoon。重分
//   区有界:须上一分区引用+成因,次数封顶可配。partial 剩
//   余如实报整批恒不通过;幂等唯一、同包一笔未终态;生效
//   未到 awaiting-effective,异议恒挡,取代/召回 moot,空
//   批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读照
//   常、partitioningClear 恒空、passed 恒 false、断言抛。
//   分区 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册分区案 0 个,真数未翻。
// 本片只判读释放包分区案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketPartitioningPriority = 'normal' | 'high' | 'critical';
export type SendPacketPartitionMethod = 'hash' | 'range';
export type SendPacketRepartitionCause =
  | 'partition-count-change'
  | 'boundary-change'
  | 'content-change'
  | 'commander-order';

export interface SendPacketPartitioningConfig {
  enabled: boolean;
  maxEntries: number;
  maxPartitions: number;
  maxRepartitions: number;
  dueSoonHours: number;
  shareTolerance: number;
}

export const DEFAULT_SEND_PACKET_PARTITIONING_CONFIG: SendPacketPartitioningConfig = {
  enabled: false,
  maxEntries: 500,
  maxPartitions: 128,
  maxRepartitions: 3,
  dueSoonHours: 2,
  shareTolerance: 1e-9,
};

export const SEND_PACKET_PARTITIONING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:29:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  partitioningClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const FORBIDDEN_KEYS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

/** FNV-1a 32 位,明标不冒充签名;仅作确定性落区重算。 */
export function sendPacketPartitionHash(key: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export interface SendPacketPartition {
  partitionId: string;
  /** 区号,从 0 起连续。 */
  index: number;
  doorRefs: string[];
  declaredCount: number;
  /** 声明占比=区员数/门数;未声明不判。 */
  declaredShare?: number | null;
  partitionDigest?: string | null;
  /** range 法区界 [rangeStart, rangeEnd),末区含右端。 */
  rangeStart?: number | null;
  rangeEnd?: number | null;
  /** 空区须明标,不许藏空区。 */
  emptyDeclared?: boolean;
}

export interface SendPacketPartitioningEntry {
  doorRef: string;
  /** hash 法分区键名;冒充权限键恒挡。 */
  partitionKeyName?: string | null;
  /** hash 法分区键值;缺失逐件点名。 */
  partitionKey?: string | null;
  /** range 法范围值;缺失/越界逐件点名。 */
  rangeValue?: number | null;
}

export interface SendPacketPartitioningCase {
  partitioningCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  partitioningDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  groupingRef?: string | null;
  priority: SendPacketPartitioningPriority;
  method: SendPacketPartitionMethod;
  partitionCount: number;
  partitions: SendPacketPartition[];
  entries: SendPacketPartitioningEntry[];
  expectedDoorRefs?: string[] | null;
  declaredPartitionedCount: number;
  singlePartitionDeclared?: boolean;
  /** 倾斜/空区/最大区占比上限;未注入恒 null 不垫判定。 */
  maxSkewRatio?: number | null;
  maxEmptyShare?: number | null;
  maxPartitionShare?: number | null;
  /** 重分区移动对照:上一分区 doorRef->区号;未给 moved 恒 null。 */
  previousAssignment?: Record<string, number> | null;
  declaredMovedCount?: number | null;
  partitionedBy?: string | null;
  partitionedAt?: string | null;
  partitioningEvidenceRef?: string | null;
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  repartitionCount?: number;
  previousPartitioningRef?: string | null;
  repartitionCause?: SendPacketRepartitionCause | null;
  partitioningExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketPartitioningVerdict =
  | 'partitioning-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'partitioning-expired'
  | 'moot';

export interface SendPacketPartitioningResult {
  partitioningCaseId: string;
  packetRef: string;
  verdict: SendPacketPartitioningVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  partitionCount: number;
  partitionedCount: number;
  emptyPartitionCount: number;
  /** 空区占比(分母区数);无区恒 null。 */
  emptyShare: number | null;
  /** 最大区/最小区;含空区或无区恒 null 不冒充均衡。 */
  skewRatio: number | null;
  /** 最大区占比;无门恒 null。 */
  maxPartitionShare: number | null;
  /** 重分区移动门数;未给对照恒 null。 */
  movedCount: number | null;
}

export interface SendPacketPartitioningSummary {
  enabled: boolean;
  results: SendPacketPartitioningResult[];
  partitioningClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: string | null | undefined): number | null {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

function validateConfig(c: SendPacketPartitioningConfig): void {
  if (!Number.isInteger(c.maxEntries) || c.maxEntries < 1) throw new Error('maxEntries must be a positive integer');
  if (!Number.isInteger(c.maxPartitions) || c.maxPartitions < 1) throw new Error('maxPartitions must be a positive integer');
  if (!Number.isInteger(c.maxRepartitions) || c.maxRepartitions < 0) throw new Error('maxRepartitions must be a non-negative integer');
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
  if (!(c.shareTolerance >= 0)) throw new Error('shareTolerance must be >= 0');
}

function judgeCase(c: SendPacketPartitioningCase, nowMs: number, config: SendPacketPartitioningConfig): SendPacketPartitioningResult {
  if (c.claimedSent || c.claimedDelivered) throw new Error(`partitioning case ${c.partitioningCaseId} claims sent/delivered`);
  if (c.method !== 'hash' && c.method !== 'range') throw new Error(`unknown partition method ${String(c.method)}`);
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.partitioningDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) blockers.push('digest-changed-repartition');
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (!c.groupingRef) blockers.push('missing-grouping-ref');
  if (c.scope === 'full' && c.partitioningDoorCount !== c.doorCount) blockers.push('full-scope-door-mismatch');
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (!Number.isInteger(c.partitionCount) || c.partitionCount < 1) blockers.push('bad-partition-count');
  if (c.partitionCount > config.maxPartitions) blockers.push('too-many-partitions');
  if (c.partitions.length !== c.partitionCount) blockers.push('partition-count-mismatch');
  if (c.partitionCount === 1 && !c.singlePartitionDeclared) blockers.push('single-partition-undeclared');
  if (c.entries.length > config.maxEntries) blockers.push('too-many-entries');
  if (c.entries.length !== c.partitioningDoorCount) blockers.push('entry-count-mismatch');
  if (c.declaredPartitionedCount !== c.partitioningDoorCount) blockers.push('declared-partitioned-mismatch');

  // 区结构:区号连续唯一、区 id 唯一、摘要唯一、空区明标、声明数/占比对版
  const sorted = [...c.partitions].sort((a, b) => a.index - b.index);
  const seenIds = new Set<string>();
  const seenDigests = new Set<string>();
  sorted.forEach((p, i) => {
    if (p.index !== i) blockers.push(`partition-index-gap:${p.partitionId}`);
    if (seenIds.has(p.partitionId)) blockers.push(`duplicate-partition:${p.partitionId}`);
    seenIds.add(p.partitionId);
    if (!p.partitionDigest || !DIGEST_RE.test(p.partitionDigest)) blockers.push(`bad-partition-digest:${p.partitionId}`);
    else if (seenDigests.has(p.partitionDigest)) blockers.push(`duplicate-partition-digest:${p.partitionId}`);
    else seenDigests.add(p.partitionDigest);
    if (p.doorRefs.length === 0 && !p.emptyDeclared) blockers.push(`empty-partition-undeclared:${p.partitionId}`);
    if (p.declaredCount !== p.doorRefs.length) blockers.push(`declared-count-mismatch:${p.partitionId}`);
    if (p.declaredShare !== undefined && p.declaredShare !== null && c.partitioningDoorCount > 0) {
      const actual = p.doorRefs.length / c.partitioningDoorCount;
      if (Math.abs(p.declaredShare - actual) > config.shareTolerance) blockers.push(`declared-share-mismatch:${p.partitionId}`);
    }
    if (new Set(p.doorRefs).size !== p.doorRefs.length) blockers.push(`duplicate-door-in-partition:${p.partitionId}`);
  });

  // range 区界:每区有界、start<end、相邻连续无缝无叠
  if (c.method === 'range') {
    sorted.forEach((p, i) => {
      if (p.rangeStart === undefined || p.rangeStart === null || p.rangeEnd === undefined || p.rangeEnd === null
        || !Number.isFinite(p.rangeStart) || !Number.isFinite(p.rangeEnd)) {
        blockers.push(`missing-range-bound:${p.partitionId}`);
        return;
      }
      if (!(p.rangeStart < p.rangeEnd)) blockers.push(`inverted-range:${p.partitionId}`);
      if (i > 0) {
        const prev = sorted[i - 1];
        if (prev.rangeEnd !== undefined && prev.rangeEnd !== null) {
          if (p.rangeStart > prev.rangeEnd) blockers.push(`range-gap:${p.partitionId}`);
          if (p.rangeStart < prev.rangeEnd) blockers.push(`range-overlap:${p.partitionId}`);
        }
      }
    });
  }

  // 逐门重算落区
  const expectedAssignment = new Map<string, number>();
  for (const e of c.entries) {
    if (e.partitionKeyName && FORBIDDEN_KEYS.includes(e.partitionKeyName)) blockers.push(`forbidden-partition-key:${e.doorRef}`);
    if (e.partitionKey && FORBIDDEN_VALUES.includes(e.partitionKey)) blockers.push(`forbidden-partition-value:${e.doorRef}`);
    if (c.method === 'hash') {
      if (!e.partitionKey) { blockers.push(`missing-partition-key:${e.doorRef}`); continue; }
      if (Number.isInteger(c.partitionCount) && c.partitionCount >= 1) {
        expectedAssignment.set(e.doorRef, sendPacketPartitionHash(e.partitionKey) % c.partitionCount);
      }
    } else {
      if (e.rangeValue === undefined || e.rangeValue === null || !Number.isFinite(e.rangeValue)) {
        blockers.push(`missing-range-value:${e.doorRef}`); continue;
      }
      const idx = sorted.findIndex((p, i) => {
        if (p.rangeStart === undefined || p.rangeStart === null || p.rangeEnd === undefined || p.rangeEnd === null) return false;
        const last = i === sorted.length - 1;
        return e.rangeValue! >= p.rangeStart && (last ? e.rangeValue! <= p.rangeEnd : e.rangeValue! < p.rangeEnd);
      });
      if (idx < 0) blockers.push(`range-value-out-of-bounds:${e.doorRef}`);
      else expectedAssignment.set(e.doorRef, sorted[idx].index);
    }
  }

  // 声明落区对账:漏门/区外门/跨区重复/落错区
  const declaredAssignment = new Map<string, number>();
  for (const p of c.partitions) {
    for (const ref of p.doorRefs) {
      if (declaredAssignment.has(ref)) blockers.push(`duplicate-door-across-partitions:${ref}`);
      declaredAssignment.set(ref, p.index);
    }
  }
  const entryRefs = new Set(c.entries.map((e) => e.doorRef));
  if (entryRefs.size !== c.entries.length) blockers.push('duplicate-entry-door');
  for (const ref of entryRefs) if (!declaredAssignment.has(ref)) blockers.push(`missing-door:${ref}`);
  for (const ref of declaredAssignment.keys()) if (!entryRefs.has(ref)) blockers.push(`door-outside-entries:${ref}`);
  for (const [ref, idx] of expectedAssignment) {
    const declared = declaredAssignment.get(ref);
    if (declared !== undefined && declared !== idx) blockers.push(`wrong-partition:${ref}`);
  }
  if (!c.expectedDoorRefs) blockers.push('missing-expected-doors');
  else {
    const expected = new Set(c.expectedDoorRefs);
    for (const ref of expected) if (!entryRefs.has(ref)) blockers.push(`expected-door-missing:${ref}`);
    for (const ref of entryRefs) if (!expected.has(ref)) blockers.push(`door-outside-expected:${ref}`);
  }

  // 倾斜/空区/最大区占比
  const counts = c.partitions.map((p) => p.doorRefs.length);
  const emptyPartitionCount = counts.filter((n) => n === 0).length;
  const emptyShare = c.partitions.length > 0 ? emptyPartitionCount / c.partitions.length : null;
  const maxCount = counts.length ? Math.max(...counts) : 0;
  const minCount = counts.length ? Math.min(...counts) : 0;
  const skewRatio = counts.length > 0 && minCount > 0 ? maxCount / minCount : null;
  const maxPartitionShare = c.partitioningDoorCount > 0 ? maxCount / c.partitioningDoorCount : null;
  if (c.maxSkewRatio !== undefined && c.maxSkewRatio !== null) {
    if (skewRatio === null) blockers.push('skew-unmeasurable-empty-partition');
    else if (skewRatio > c.maxSkewRatio) blockers.push('skew-excess');
  }
  if (c.maxEmptyShare !== undefined && c.maxEmptyShare !== null && emptyShare !== null && emptyShare > c.maxEmptyShare) {
    blockers.push('empty-share-excess');
  }
  if (c.maxPartitionShare !== undefined && c.maxPartitionShare !== null && maxPartitionShare !== null && maxPartitionShare > c.maxPartitionShare) {
    blockers.push('max-partition-share-excess');
  }

  // 重分区移动对照
  let movedCount: number | null = null;
  if (c.previousAssignment) {
    movedCount = 0;
    for (const [ref, idx] of declaredAssignment) {
      const prev = c.previousAssignment[ref];
      if (prev !== undefined && prev !== idx) movedCount++;
    }
    if (c.declaredMovedCount !== undefined && c.declaredMovedCount !== null && c.declaredMovedCount !== movedCount) {
      blockers.push('declared-moved-mismatch');
    }
  } else if (c.declaredMovedCount !== undefined && c.declaredMovedCount !== null) {
    blockers.push('declared-moved-without-previous');
  }

  // 来源分账
  if (!c.partitionedBy) blockers.push('missing-partitioned-by');
  else if (c.partitionedBy === c.preparedBy) blockers.push('self-partitioning');
  const partitionedAt = parseTime(c.partitionedAt);
  if (partitionedAt === null) blockers.push('missing-partitioned-at');
  else if (partitionedAt > nowMs) blockers.push('partitioned-at-future');
  if (!c.partitioningEvidenceRef) blockers.push('missing-partitioning-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-independent-verify');
    else if (c.verifiedBy === c.partitionedBy || c.verifiedBy === c.preparedBy) blockers.push('verify-not-independent');
  }

  // 重分区有界
  const repartitions = c.repartitionCount ?? 0;
  if (!Number.isInteger(repartitions) || repartitions < 0) blockers.push('bad-repartition-count');
  if (repartitions > config.maxRepartitions) blockers.push('repartition-cap-exceeded');
  if (repartitions > 0 && (!c.previousPartitioningRef || !c.repartitionCause)) blockers.push('repartition-without-previous-or-cause');

  const expiresAt = parseTime(c.partitioningExpiresAt);
  let dueSoon = false; let expired = false;
  if (expiresAt === null) blockers.push('missing-partitioning-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketPartitioningVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'partitioning-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'partitioning-ready';
  }
  if (expired && verdict === 'partitioning-expired') blockers.push('partitioning-expired');

  return {
    partitioningCaseId: c.partitioningCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    partitionCount: c.partitions.length,
    partitionedCount: declaredAssignment.size,
    emptyPartitionCount,
    emptyShare,
    skewRatio,
    maxPartitionShare,
    movedCount,
  };
}

export function summarizeSendPacketPartitioning(
  cases: SendPacketPartitioningCase[],
  now: string,
  config: SendPacketPartitioningConfig = DEFAULT_SEND_PACKET_PARTITIONING_CONFIG,
): SendPacketPartitioningSummary {
  validateConfig(config);
  const nowMs = parseTime(now);
  if (nowMs === null) throw new Error('now must be a valid timestamp');
  const seenKeys = new Set<string>();
  const activePackets = new Set<string>();
  const results = cases.map((c) => {
    const r = judgeCase(c, nowMs, config);
    if (seenKeys.has(c.idempotencyKey)) r.blockers.push('duplicate-idempotency-key');
    seenKeys.add(c.idempotencyKey);
    if (r.verdict !== 'moot') {
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-partitioning');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'partitioning-ready') r.verdict = 'blocked';
    return r;
  });
  const partitioningClear = config.enabled && cases.length > 0
    ? results.filter((r) => r.verdict === 'partitioning-ready').map((r) => r.partitioningCaseId)
    : [];
  return {
    enabled: config.enabled,
    results,
    partitioningClear,
    passed: config.enabled && cases.length > 0 && results.every((r) => r.verdict === 'partitioning-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketPartitioningClear(
  cases: SendPacketPartitioningCase[],
  now: string,
  config: SendPacketPartitioningConfig = DEFAULT_SEND_PACKET_PARTITIONING_CONFIG,
): void {
  const s = summarizeSendPacketPartitioning(cases, now, config);
  if (!s.passed) throw new Error('send packet partitioning not clear');
}
