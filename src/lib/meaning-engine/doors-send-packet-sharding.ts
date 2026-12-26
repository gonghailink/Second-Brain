// 意义引擎释放包分片口径 · 真接线新功能片 (liudi-new-s3w137-1225, 2026-12-25)
//
// 建在释放包分区/切分/打包片之上:分区管门确定性落哪一区,
// 切分管定序序列按上限切几段,打包管装箱,本片管分片本身
// ——整包拆成可独立核验、缺片可查、重组可对版的片,分完
// 不等于已真发出:
// - 分片绑死包:每案须 shardingCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+doorCount+备包人+申请人+上游
//   go 引用+分区引用;摘要变恒挡须重分片,无分区引用恒挡不
//   许凭空分片。声称已发出/已送达直接抛。
// - 方法先行:contiguous(定序连续块)/round-robin(定序轮转)/
//   hash(键取模)三法,unknown 抛。contiguous/round-robin 须
//   每门 sequence 从 0 起连续唯一,缺号/重号逐件点名;hash 按
//   FNV-1a(明标不冒充签名)对 shardKey 取模重算,缺键逐件点
//   名不垫。permission/route/membership/sensitivity/audience
//   作分片键冒充权限恒挡——分片不放行,权限走会员系统接总
//   线接口;credential/raw-secret/raw-user-data 值恒挡。
// - 片结构逐件对账:片号从 0 起连续唯一、片 id 唯一、片摘要
//   64 位且片间唯一、空片须明标、声明数/占比按门数分母重算
//   对版(容忍可配);单片须明标 singleShard,未明标恒挡;片数
//   与声明 shardCount 不符点名。落片逐门重算:声明片员与重
//   算不符/漏门/片外门/跨片重复门逐件点名;全集未注入恒挡。
// - 缺片与重组有账:声明片号集合缺号逐号点名 missing-shard,
//   不许拿现有片冒充整包;重组指纹按片号序拼接片员重算
//   FNV-1a(明标不冒充签名),声明指纹未注入恒 null 不垫判定,
//   不符点名 reassembly-mismatch。片大小上限配置注入、未注
//   入恒 null,超限逐片点名;倾斜比(最大/最小,含空片恒 null
//   不冒充均衡)、空片占比、最大片占比如实报,上限未注入恒
//   null 不垫判定,超限点名。重分片移动有账:声明 movedCount
//   与上一分片落片对照重算对版,未给对照恒 null 不垫。
// - 来源分账:分片人不得是备包人,须时刻+证据不得未来;
//   high/critical 核片人独立。结果有效期必填,过期
//   sharding-expired 恒挡须重分片,临近 dueSoon。重分片有
//   界:须上一分片引用+成因,次数封顶可配。partial 剩余如实
//   报整批恒不通过;幂等唯一、同包一笔未终态;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读照
//   常、shardingClear 恒空、passed 恒 false、断言抛。
//   分片 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册分片案 0 个,真数未翻。
// 本片只判读释放包分片案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketShardingPriority = 'normal' | 'high' | 'critical';
export type SendPacketShardMethod = 'contiguous' | 'round-robin' | 'hash';
export type SendPacketReshardCause =
  | 'shard-count-change'
  | 'method-change'
  | 'content-change'
  | 'commander-order';

export interface SendPacketShardingConfig {
  enabled: boolean;
  maxEntries: number;
  maxShards: number;
  maxReshards: number;
  dueSoonHours: number;
  shareTolerance: number;
}

export const DEFAULT_SEND_PACKET_SHARDING_CONFIG: SendPacketShardingConfig = {
  enabled: false,
  maxEntries: 500,
  maxShards: 128,
  maxReshards: 3,
  dueSoonHours: 2,
  shareTolerance: 1e-9,
};

export const SEND_PACKET_SHARDING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:31:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  shardingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const FORBIDDEN_KEYS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

/** FNV-1a 32 位,明标不冒充签名;仅作确定性落片/重组重算。 */
export function sendPacketShardHash(key: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** 重组指纹:按片号序拼接片员 FNV-1a,明标不冒充签名。 */
export function sendPacketReassemblyFingerprint(shards: SendPacketShard[]): string {
  const sorted = [...shards].sort((a, b) => a.index - b.index);
  const joined = sorted.map((s) => `${s.index}:${s.doorRefs.join(',')}`).join('|');
  return sendPacketShardHash(joined).toString(16).padStart(8, '0');
}

export interface SendPacketShard {
  shardId: string;
  /** 片号,从 0 起连续。 */
  index: number;
  doorRefs: string[];
  declaredCount: number;
  /** 声明占比=片员数/门数;未声明不判。 */
  declaredShare?: number | null;
  shardDigest?: string | null;
  /** 空片须明标,不许藏空片。 */
  emptyDeclared?: boolean;
}

export interface SendPacketShardingEntry {
  doorRef: string;
  /** contiguous/round-robin 法定序号,从 0 起连续唯一。 */
  sequence?: number | null;
  /** hash 法分片键名;冒充权限键恒挡。 */
  shardKeyName?: string | null;
  /** hash 法分片键值;缺失逐件点名。 */
  shardKey?: string | null;
}

export interface SendPacketShardingCase {
  shardingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  shardingDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  partitioningRef?: string | null;
  priority: SendPacketShardingPriority;
  method: SendPacketShardMethod;
  shardCount: number;
  shards: SendPacketShard[];
  entries: SendPacketShardingEntry[];
  expectedDoorRefs?: string[] | null;
  declaredShardedCount: number;
  singleShardDeclared?: boolean;
  /** 声明重组指纹;未注入恒 null 不垫判定。 */
  declaredReassemblyFingerprint?: string | null;
  /** 片大小/倾斜/空片占比/最大片占比上限;未注入恒 null。 */
  maxShardSize?: number | null;
  maxSkewRatio?: number | null;
  maxEmptyShare?: number | null;
  maxShardShare?: number | null;
  /** 重分片移动对照:上一分片 doorRef->片号;未给 moved 恒 null。 */
  previousAssignment?: Record<string, number> | null;
  declaredMovedCount?: number | null;
  shardedBy?: string | null;
  shardedAt?: string | null;
  shardingEvidenceRef?: string | null;
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  reshardCount?: number;
  previousShardingRef?: string | null;
  reshardCause?: SendPacketReshardCause | null;
  shardingExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketShardingVerdict =
  | 'sharding-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'sharding-expired'
  | 'moot';

export interface SendPacketShardingResult {
  shardingCaseId: string;
  packetRef: string;
  verdict: SendPacketShardingVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  shardCount: number;
  shardedCount: number;
  emptyShardCount: number;
  /** 缺失片号逐号列;无缺恒空。 */
  missingShardIndices: number[];
  /** 空片占比(分母片数);无片恒 null。 */
  emptyShare: number | null;
  /** 最大片/最小片;含空片或无片恒 null 不冒充均衡。 */
  skewRatio: number | null;
  /** 最大片占比;无门恒 null。 */
  maxShardShare: number | null;
  /** 重组指纹重算值;声明未注入时 declaredFingerprintMatch 恒 null。 */
  reassemblyFingerprint: string;
  declaredFingerprintMatch: boolean | null;
  /** 重分片移动门数;未给对照恒 null。 */
  movedCount: number | null;
}

export interface SendPacketShardingSummary {
  enabled: boolean;
  results: SendPacketShardingResult[];
  shardingClear: string[];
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

function validateConfig(c: SendPacketShardingConfig): void {
  if (!Number.isInteger(c.maxEntries) || c.maxEntries < 1) throw new Error('maxEntries must be a positive integer');
  if (!Number.isInteger(c.maxShards) || c.maxShards < 1) throw new Error('maxShards must be a positive integer');
  if (!Number.isInteger(c.maxReshards) || c.maxReshards < 0) throw new Error('maxReshards must be a non-negative integer');
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
  if (!(c.shareTolerance >= 0)) throw new Error('shareTolerance must be >= 0');
}

function judgeCase(c: SendPacketShardingCase, nowMs: number, config: SendPacketShardingConfig): SendPacketShardingResult {
  if (c.claimedSent || c.claimedDelivered) throw new Error(`sharding case ${c.shardingCaseId} claims sent/delivered`);
  if (c.method !== 'contiguous' && c.method !== 'round-robin' && c.method !== 'hash') {
    throw new Error(`unknown shard method ${String(c.method)}`);
  }
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.shardingDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) blockers.push('digest-changed-reshard');
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (!c.partitioningRef) blockers.push('missing-partitioning-ref');
  if (c.scope === 'full' && c.shardingDoorCount !== c.doorCount) blockers.push('full-scope-door-mismatch');
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (!Number.isInteger(c.shardCount) || c.shardCount < 1) blockers.push('bad-shard-count');
  if (c.shardCount > config.maxShards) blockers.push('too-many-shards');
  if (c.shards.length !== c.shardCount) blockers.push('shard-count-mismatch');
  if (c.shardCount === 1 && !c.singleShardDeclared) blockers.push('single-shard-undeclared');
  if (c.entries.length > config.maxEntries) blockers.push('too-many-entries');
  if (c.entries.length !== c.shardingDoorCount) blockers.push('entry-count-mismatch');
  if (c.declaredShardedCount !== c.shardingDoorCount) blockers.push('declared-sharded-mismatch');

  // 片结构:片号连续唯一、片 id 唯一、摘要唯一、空片明标、声明数/占比对版、片大小上限
  const sorted = [...c.shards].sort((a, b) => a.index - b.index);
  const seenIds = new Set<string>();
  const seenDigests = new Set<string>();
  const seenIndices = new Set<number>();
  sorted.forEach((s) => {
    if (seenIndices.has(s.index)) blockers.push(`duplicate-shard-index:${s.shardId}`);
    seenIndices.add(s.index);
    if (seenIds.has(s.shardId)) blockers.push(`duplicate-shard:${s.shardId}`);
    seenIds.add(s.shardId);
    if (!s.shardDigest || !DIGEST_RE.test(s.shardDigest)) blockers.push(`bad-shard-digest:${s.shardId}`);
    else if (seenDigests.has(s.shardDigest)) blockers.push(`duplicate-shard-digest:${s.shardId}`);
    else seenDigests.add(s.shardDigest);
    if (s.doorRefs.length === 0 && !s.emptyDeclared) blockers.push(`empty-shard-undeclared:${s.shardId}`);
    if (s.declaredCount !== s.doorRefs.length) blockers.push(`declared-count-mismatch:${s.shardId}`);
    if (s.declaredShare !== undefined && s.declaredShare !== null && c.shardingDoorCount > 0) {
      const actual = s.doorRefs.length / c.shardingDoorCount;
      if (Math.abs(s.declaredShare - actual) > config.shareTolerance) blockers.push(`declared-share-mismatch:${s.shardId}`);
    }
    if (new Set(s.doorRefs).size !== s.doorRefs.length) blockers.push(`duplicate-door-in-shard:${s.shardId}`);
    if (c.maxShardSize !== undefined && c.maxShardSize !== null && s.doorRefs.length > c.maxShardSize) {
      blockers.push(`shard-too-large:${s.shardId}`);
    }
  });

  // 缺片逐号点名:声明片数内缺号不许冒充整包
  const missingShardIndices: number[] = [];
  if (Number.isInteger(c.shardCount) && c.shardCount >= 1) {
    for (let i = 0; i < c.shardCount; i++) {
      if (!seenIndices.has(i)) { missingShardIndices.push(i); blockers.push(`missing-shard:${i}`); }
    }
    for (const idx of seenIndices) {
      if (idx < 0 || idx >= c.shardCount) blockers.push(`shard-index-out-of-range:${idx}`);
    }
  }

  // 逐门重算落片
  const expectedAssignment = new Map<string, number>();
  const seenSequences = new Set<number>();
  for (const e of c.entries) {
    if (e.shardKeyName && FORBIDDEN_KEYS.includes(e.shardKeyName)) blockers.push(`forbidden-shard-key:${e.doorRef}`);
    if (e.shardKey && FORBIDDEN_VALUES.includes(e.shardKey)) blockers.push(`forbidden-shard-value:${e.doorRef}`);
    if (!Number.isInteger(c.shardCount) || c.shardCount < 1) continue;
    if (c.method === 'hash') {
      if (!e.shardKey) { blockers.push(`missing-shard-key:${e.doorRef}`); continue; }
      expectedAssignment.set(e.doorRef, sendPacketShardHash(e.shardKey) % c.shardCount);
    } else {
      if (e.sequence === undefined || e.sequence === null || !Number.isInteger(e.sequence) || e.sequence < 0) {
        blockers.push(`missing-sequence:${e.doorRef}`); continue;
      }
      if (seenSequences.has(e.sequence)) blockers.push(`duplicate-sequence:${e.doorRef}`);
      seenSequences.add(e.sequence);
      if (c.method === 'round-robin') {
        expectedAssignment.set(e.doorRef, e.sequence % c.shardCount);
      } else {
        const blockSize = Math.max(1, Math.ceil(c.shardingDoorCount / c.shardCount));
        expectedAssignment.set(e.doorRef, Math.min(c.shardCount - 1, Math.floor(e.sequence / blockSize)));
      }
    }
  }
  if (c.method !== 'hash' && c.shardingDoorCount > 0) {
    for (let i = 0; i < c.shardingDoorCount; i++) {
      if (!seenSequences.has(i)) blockers.push(`sequence-gap:${i}`);
    }
  }

  // 声明片员与重算/全集对账
  const declaredAssignment = new Map<string, number>();
  for (const s of sorted) {
    for (const ref of s.doorRefs) {
      if (declaredAssignment.has(ref)) blockers.push(`door-in-multiple-shards:${ref}`);
      declaredAssignment.set(ref, s.index);
    }
  }
  if (!c.expectedDoorRefs) blockers.push('missing-expected-door-refs');
  else {
    const expected = new Set(c.expectedDoorRefs);
    for (const ref of expected) if (!declaredAssignment.has(ref)) blockers.push(`missing-door:${ref}`);
    for (const ref of declaredAssignment.keys()) if (!expected.has(ref)) blockers.push(`unexpected-door:${ref}`);
  }
  for (const [ref, idx] of expectedAssignment) {
    const declared = declaredAssignment.get(ref);
    if (declared !== undefined && declared !== idx) blockers.push(`assignment-mismatch:${ref}`);
  }

  // 重组指纹:声明未注入恒 null 不垫判定
  const reassemblyFingerprint = sendPacketReassemblyFingerprint(c.shards);
  let declaredFingerprintMatch: boolean | null = null;
  if (c.declaredReassemblyFingerprint !== undefined && c.declaredReassemblyFingerprint !== null) {
    declaredFingerprintMatch = c.declaredReassemblyFingerprint === reassemblyFingerprint;
    if (!declaredFingerprintMatch) blockers.push('reassembly-mismatch');
  }

  // 倾斜/空片/最大片占比:上限未注入恒 null 不垫判定
  const sizes = sorted.map((s) => s.doorRefs.length);
  const emptyShardCount = sizes.filter((n) => n === 0).length;
  const emptyShare = sizes.length > 0 ? emptyShardCount / sizes.length : null;
  const skewRatio = sizes.length > 0 && Math.min(...sizes) > 0 ? Math.max(...sizes) / Math.min(...sizes) : null;
  const maxShardShare = c.shardingDoorCount > 0 && sizes.length > 0 ? Math.max(...sizes) / c.shardingDoorCount : null;
  if (c.maxSkewRatio !== undefined && c.maxSkewRatio !== null && skewRatio !== null && skewRatio > c.maxSkewRatio) {
    blockers.push('skew-excess');
  }
  if (c.maxEmptyShare !== undefined && c.maxEmptyShare !== null && emptyShare !== null && emptyShare > c.maxEmptyShare) {
    blockers.push('empty-share-excess');
  }
  if (c.maxShardShare !== undefined && c.maxShardShare !== null && maxShardShare !== null && maxShardShare > c.maxShardShare) {
    blockers.push('shard-share-excess');
  }

  // 重分片移动:未给对照恒 null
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
  }

  // 来源分账与时限
  if (!c.shardedBy) blockers.push('missing-sharded-by');
  else if (c.shardedBy === c.preparedBy) blockers.push('self-sharding');
  const shardedAt = parseTime(c.shardedAt);
  if (shardedAt === null) blockers.push('missing-sharded-at');
  else if (shardedAt > nowMs) blockers.push('sharded-at-future');
  if (!c.shardingEvidenceRef) blockers.push('missing-sharding-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy) blockers.push('missing-verifier');
    else if (c.verifiedBy === c.shardedBy || c.verifiedBy === c.preparedBy) blockers.push('verifier-not-independent');
    if (!c.verifyEvidenceRef) blockers.push('missing-verify-evidence');
  }
  const reshardCount = c.reshardCount ?? 0;
  if (reshardCount > 0) {
    if (!c.previousShardingRef) blockers.push('reshard-missing-previous-ref');
    if (!c.reshardCause) blockers.push('reshard-missing-cause');
  }
  if (reshardCount > config.maxReshards) blockers.push('too-many-reshards');
  if (c.objectionOpen) blockers.push('objection-open');

  const expiresAt = parseTime(c.shardingExpiresAt);
  if (expiresAt === null) blockers.push('missing-sharding-expiry');
  const effectiveAt = parseTime(c.effectiveAt);

  let verdict: SendPacketShardingVerdict = 'sharding-ready';
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expiresAt !== null && expiresAt <= nowMs) verdict = 'sharding-expired';
  else if (effectiveAt !== null && effectiveAt > nowMs) verdict = 'awaiting-effective';
  else if (blockers.length > 0) verdict = 'blocked';
  if (verdict === 'sharding-expired') blockers.push('sharding-expired');
  if (verdict === 'awaiting-effective') blockers.push('awaiting-effective');

  return {
    shardingCaseId: c.shardingCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon: expiresAt !== null && expiresAt > nowMs && expiresAt - nowMs <= config.dueSoonHours * 3600_000,
    shardCount: c.shardCount,
    shardedCount: declaredAssignment.size,
    emptyShardCount,
    missingShardIndices,
    emptyShare,
    skewRatio,
    maxShardShare,
    reassemblyFingerprint,
    declaredFingerprintMatch,
    movedCount,
  };
}

export function judgeSendPacketSharding(
  cases: SendPacketShardingCase[],
  now: string,
  config: SendPacketShardingConfig = DEFAULT_SEND_PACKET_SHARDING_CONFIG,
): SendPacketShardingSummary {
  validateConfig(config);
  const nowMs = Date.parse(now);
  if (Number.isNaN(nowMs)) throw new Error('now must be a valid timestamp');
  const results = cases.map((c) => judgeCase(c, nowMs, config));

  // 幂等唯一、同包一笔未终态
  const seenKeys = new Set<string>();
  const openPackets = new Set<string>();
  cases.forEach((c, i) => {
    if (seenKeys.has(c.idempotencyKey)) {
      results[i].blockers.push('duplicate-idempotency-key');
      if (results[i].verdict === 'sharding-ready') results[i].verdict = 'blocked';
    }
    seenKeys.add(c.idempotencyKey);
    if (results[i].verdict !== 'moot') {
      if (openPackets.has(c.packetRef)) {
        results[i].blockers.push('packet-already-open');
        if (results[i].verdict === 'sharding-ready') results[i].verdict = 'blocked';
      }
      openPackets.add(c.packetRef);
    }
  });

  const shardingClear = config.enabled
    ? results.filter((r) => r.verdict === 'sharding-ready' && r.blockers.length === 0).map((r) => r.shardingCaseId)
    : [];
  return {
    enabled: config.enabled,
    results,
    shardingClear,
    passed: config.enabled && cases.length > 0 && shardingClear.length === cases.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketShardingClear(
  cases: SendPacketShardingCase[],
  now: string,
  config: SendPacketShardingConfig = DEFAULT_SEND_PACKET_SHARDING_CONFIG,
): SendPacketShardingSummary {
  const summary = judgeSendPacketSharding(cases, now, config);
  if (!summary.passed) throw new Error('send packet sharding not clear (default-off or blockers present)');
  return summary;
}
