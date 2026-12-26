// 意义引擎释放包切分口径 · 真接线新功能片 (liudi-new-s3w135-1225, 2026-12-25)
//
// 建在释放包分组/排序/打包片之上:分组管门按什么键归哪组,
// 打包管整包怎么装,本片管切分本身——已排好序的门序列按
// 什么上限切成哪几段、段界落在哪、尾段余多少,切完不等于
// 已真发出:
// - 切分绑死包:每案须 segmentingCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+doorCount+备包人+申请人+上游
//   go 引用+排序引用;摘要变恒挡须重切分,无排序引用恒挡不
//   许对未定序序列切分。声称已发出/已送达直接抛。
// - 上限有账:每段门数上限/字节上限至少注入其一,都没注入
//   恒挡不垫判定不许拍脑袋切;上限须为正。切分逐段贪心重
//   算对账:按序列顺序逐门装段,装不下才开新段,声明段与
//   重算不符逐段点名——能装却提前切(碎段)、超上限硬塞、
//   跳门重排逐件点名。单门本身超字节上限须独占一段并明标
//   oversizeSingle,未明标/与他门同段恒挡。
// - 顺序与全集对账:段拼接须与声明序列逐门全等,漏门/段
//   外门/跨段重复门/空段/重复段号/段序乱序逐件点名;序列
//   全集未注入恒挡,序列外门逐件点名。段数/切分门数/总字
//   节声明逐数对版,每段声明门数/字节/占比重算对版,容忍
//   可配。段摘要 64 位且段间唯一,缺失/重复点名。
// - 尾段与填充有账:尾段门数/字节如实报,尾段即余数不许
//   藏;非尾段填充率(段字节/字节上限或段门数/门数上限)
//   下限配置注入、未注入恒 null 不垫判定,跌破逐段点名;
//   段大小均衡(最大段/最小段字节比)上限未注入不判定,超
//   限点名。单段切分须明标 singleSegment,未明标恒挡;空
//   切分恒挡。
// - 来源分账:切分人不得是备包人,须时刻+证据不得未来;
//   high/critical 核切人独立。结果有效期必填,过期
//   segmenting-expired 恒挡须重切分,临近 dueSoon。重切分
//   有界:须上一切分引用+成因,次数封顶可配。partial 剩余
//   如实报整批恒不通过;幂等唯一、同包一笔未终态;生效未
//   到 awaiting-effective,异议恒挡,取代/召回 moot,空批
//   不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读照常、
//   segmentingClear 恒空、passed 恒 false、断言抛。切分 ≠
//   已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册切分案 0 个,真数未翻。
// 本片只判读释放包切分案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketSegmentingPriority = 'normal' | 'high' | 'critical';
export type SendPacketResegmentCause =
  | 'cap-change'
  | 'sequence-change'
  | 'content-change'
  | 'commander-order';

export interface SendPacketSegmentingConfig {
  enabled: boolean;
  maxEntries: number;
  maxSegments: number;
  maxResegments: number;
  dueSoonHours: number;
  shareTolerance: number;
}

export const DEFAULT_SEND_PACKET_SEGMENTING_CONFIG: SendPacketSegmentingConfig = {
  enabled: false,
  maxEntries: 500,
  maxSegments: 128,
  maxResegments: 3,
  dueSoonHours: 2,
  shareTolerance: 1e-9,
};

export const SEND_PACKET_SEGMENTING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:28:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  segmentingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketSegment {
  segmentId: string;
  /** 段序,从 0 起连续。 */
  index: number;
  doorRefs: string[];
  declaredCount: number;
  declaredBytes: number;
  /** 声明字节占比=段字节/总字节;未声明不判。 */
  declaredShare?: number | null;
  segmentDigest?: string | null;
  /** 单门超字节上限独占一段时须明标。 */
  oversizeSingle?: boolean;
}

export interface SendPacketSegmentingEntry {
  doorRef: string;
  sizeBytes: number;
}

export interface SendPacketSegmentingCase {
  segmentingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  segmentingDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  sequencingRef?: string | null;
  priority: SendPacketSegmentingPriority;
  /** 已定序门序列,顺序即切分顺序,不许重排。 */
  entries: SendPacketSegmentingEntry[];
  segments: SendPacketSegment[];
  expectedDoorRefs?: string[] | null;
  /** 每段门数/字节上限至少注入其一;都没注入恒挡不垫判定。 */
  maxDoorsPerSegment?: number | null;
  maxBytesPerSegment?: number | null;
  declaredSegmentCount: number;
  declaredSegmentedCount: number;
  declaredTotalBytes: number;
  /** 非尾段填充率下限;未注入恒 null 不垫判定。 */
  minFillRatio?: number | null;
  /** 段字节均衡比上限;未注入恒 null 不垫判定。 */
  maxBalanceRatio?: number | null;
  /** 单段切分须明标。 */
  singleSegment?: boolean;
  segmentedBy?: string | null;
  segmentedAt?: string | null;
  segmentingEvidenceRef?: string | null;
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  resegmentCount?: number;
  previousSegmentingRef?: string | null;
  resegmentCause?: SendPacketResegmentCause | null;
  segmentingExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketSegmentingVerdict =
  | 'segmenting-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'segmenting-expired'
  | 'moot';

export interface SendPacketSegmentingResult {
  segmentingCaseId: string;
  packetRef: string;
  verdict: SendPacketSegmentingVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  segmentCount: number;
  segmentedCount: number;
  totalBytes: number;
  /** 尾段门数/字节;无段恒 null。 */
  tailCount: number | null;
  tailBytes: number | null;
  /** 非尾段最低填充率;无上限或无非尾段恒 null。 */
  minNonTailFillRatio: number | null;
  /** 最大段/最小段字节比;无段恒 null。 */
  balanceRatio: number | null;
  oversizeSingleCount: number;
}

export interface SendPacketSegmentingSummary {
  enabled: boolean;
  results: SendPacketSegmentingResult[];
  segmentingClear: string[];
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

function validateConfig(c: SendPacketSegmentingConfig): void {
  if (!Number.isInteger(c.maxEntries) || c.maxEntries < 1) throw new Error('maxEntries must be a positive integer');
  if (!Number.isInteger(c.maxSegments) || c.maxSegments < 1) throw new Error('maxSegments must be a positive integer');
  if (!Number.isInteger(c.maxResegments) || c.maxResegments < 0) throw new Error('maxResegments must be a non-negative integer');
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
  if (!(c.shareTolerance >= 0)) throw new Error('shareTolerance must be >= 0');
}

function judgeCase(c: SendPacketSegmentingCase, nowMs: number, config: SendPacketSegmentingConfig): SendPacketSegmentingResult {
  if (c.claimedSent || c.claimedDelivered) throw new Error(`segmenting case ${c.segmentingCaseId} claims sent/delivered`);
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.segmentingDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) blockers.push('digest-changed-resegment');
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (!c.sequencingRef) blockers.push('missing-sequencing-ref');
  if (c.scope === 'full' && c.segmentingDoorCount !== c.doorCount) blockers.push('full-scope-door-mismatch');
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (c.entries.length === 0) blockers.push('empty-segmenting');
  if (c.entries.length > config.maxEntries) blockers.push('too-many-entries');
  if (c.segments.length === 0) blockers.push('empty-segments');
  if (c.segments.length > config.maxSegments) blockers.push('too-many-segments');

  const maxDoors = c.maxDoorsPerSegment ?? null;
  const maxBytes = c.maxBytesPerSegment ?? null;
  if (maxDoors === null && maxBytes === null) blockers.push('segment-cap-missing');
  if (maxDoors !== null && (!Number.isInteger(maxDoors) || maxDoors < 1)) blockers.push('bad-max-doors-per-segment');
  if (maxBytes !== null && !(maxBytes > 0)) blockers.push('bad-max-bytes-per-segment');
  const capsValid = (maxDoors === null || (Number.isInteger(maxDoors) && maxDoors >= 1))
    && (maxBytes === null || maxBytes > 0)
    && (maxDoors !== null || maxBytes !== null);

  const universe = c.expectedDoorRefs ? new Set(c.expectedDoorRefs) : null;
  if (universe === null) blockers.push('door-universe-missing');
  else if (universe.size !== c.doorCount) blockers.push('door-universe-count-mismatch');

  const bytesByDoor = new Map<string, number>();
  const seenDoors = new Set<string>();
  let totalBytes = 0;
  for (const e of c.entries) {
    if (seenDoors.has(e.doorRef)) blockers.push(`duplicate-entry-door:${e.doorRef}`);
    seenDoors.add(e.doorRef);
    if (universe !== null && !universe.has(e.doorRef)) blockers.push(`entry-outside-universe:${e.doorRef}`);
    if (!(e.sizeBytes > 0) || !Number.isFinite(e.sizeBytes)) blockers.push(`bad-entry-size:${e.doorRef}`);
    else {
      bytesByDoor.set(e.doorRef, e.sizeBytes);
      totalBytes += e.sizeBytes;
    }
  }
  if (universe !== null) {
    for (const ref of universe) if (!seenDoors.has(ref)) blockers.push(`unsegmented-entry-door:${ref}`);
  }

  // 贪心重算:顺序逐门装段,装不下才开新段;超大单门独占
  const expectedSegments: string[][] = [];
  if (capsValid) {
    let cur: string[] = [];
    let curBytes = 0;
    for (const e of c.entries) {
      const size = bytesByDoor.get(e.doorRef) ?? 0;
      const fitsDoors = maxDoors === null || cur.length + 1 <= maxDoors;
      const fitsBytes = maxBytes === null || curBytes + size <= maxBytes;
      if (cur.length > 0 && (!fitsDoors || !fitsBytes)) {
        expectedSegments.push(cur);
        cur = [];
        curBytes = 0;
      }
      cur.push(e.doorRef);
      curBytes += size;
    }
    if (cur.length > 0) expectedSegments.push(cur);
  }

  const seenSegmentIds = new Set<string>();
  const seenDigests = new Set<string>();
  const assignedDoorSegment = new Map<string, string>();
  let oversizeSingleCount = 0;
  c.segments.forEach((s, i) => {
    if (seenSegmentIds.has(s.segmentId)) blockers.push(`duplicate-segment-id:${s.segmentId}`);
    seenSegmentIds.add(s.segmentId);
    if (!SLUG_RE.test(s.segmentId)) blockers.push(`bad-segment-id:${s.segmentId}`);
    if (s.index !== i) blockers.push(`segment-index-mismatch:${s.segmentId}`);
    if (s.doorRefs.length === 0) blockers.push(`empty-segment:${s.segmentId}`);
    if (!s.segmentDigest || !DIGEST_RE.test(s.segmentDigest)) blockers.push(`bad-segment-digest:${s.segmentId}`);
    else {
      if (seenDigests.has(s.segmentDigest)) blockers.push(`duplicate-segment-digest:${s.segmentId}`);
      seenDigests.add(s.segmentDigest);
    }
    const segBytes = s.doorRefs.reduce((n, d) => n + (bytesByDoor.get(d) ?? 0), 0);
    if (s.declaredCount !== s.doorRefs.length) blockers.push(`declared-segment-count-mismatch:${s.segmentId}`);
    if (s.declaredBytes !== segBytes) blockers.push(`declared-segment-bytes-mismatch:${s.segmentId}`);
    if (s.declaredShare != null && totalBytes > 0) {
      if (Math.abs(segBytes / totalBytes - s.declaredShare) > config.shareTolerance) {
        blockers.push(`segment-share-mismatch:${s.segmentId}`);
      }
    }
    if (maxDoors !== null && s.doorRefs.length > maxDoors) blockers.push(`segment-over-door-cap:${s.segmentId}`);
    const oversize = maxBytes !== null && segBytes > maxBytes;
    if (oversize) {
      oversizeSingleCount += 1;
      if (s.doorRefs.length !== 1) blockers.push(`segment-over-byte-cap:${s.segmentId}`);
      else if (!s.oversizeSingle) blockers.push(`oversize-single-unmarked:${s.segmentId}`);
    } else if (s.oversizeSingle) {
      blockers.push(`oversize-single-false-mark:${s.segmentId}`);
    }
    for (const door of s.doorRefs) {
      const prev = assignedDoorSegment.get(door);
      if (prev !== undefined) blockers.push(`door-in-multiple-segments:${door}:${prev}:${s.segmentId}`);
      assignedDoorSegment.set(door, s.segmentId);
      if (universe !== null && !universe.has(door)) blockers.push(`segment-door-outside-universe:${s.segmentId}:${door}`);
    }
    if (capsValid) {
      const expected = expectedSegments[i] ?? [];
      if (expected.length !== s.doorRefs.length || expected.some((d, j) => d !== s.doorRefs[j])) {
        blockers.push(`segment-boundary-mismatch:${s.segmentId}`);
      }
    }
  });
  if (capsValid && expectedSegments.length !== c.segments.length) {
    blockers.push('segment-count-vs-greedy-mismatch');
  }

  // 拼接顺序须与序列逐门全等
  const concatenated = c.segments.flatMap((s) => s.doorRefs);
  const sequence = c.entries.map((e) => e.doorRef);
  if (concatenated.length !== sequence.length || concatenated.some((d, i) => d !== sequence[i])) {
    blockers.push('concatenation-order-mismatch');
  }

  if (c.declaredSegmentCount !== c.segments.length) blockers.push('declared-segment-count-mismatch');
  if (c.declaredSegmentedCount !== concatenated.length) blockers.push('declared-segmented-count-mismatch');
  if (c.declaredTotalBytes !== totalBytes) blockers.push('declared-total-bytes-mismatch');
  if (c.segments.length === 1 && c.entries.length > 0 && !c.singleSegment) {
    blockers.push('single-segment-unmarked');
  }
  if (c.segments.length > 1 && c.singleSegment) blockers.push('single-segment-false-mark');

  const segBytesList = c.segments.map((s) => s.doorRefs.reduce((n, d) => n + (bytesByDoor.get(d) ?? 0), 0));
  const tail = c.segments.length > 0 ? c.segments[c.segments.length - 1] : null;
  const tailCount = tail ? tail.doorRefs.length : null;
  const tailBytes = tail ? segBytesList[segBytesList.length - 1] : null;

  let minNonTailFillRatio: number | null = null;
  if (capsValid && c.segments.length > 1) {
    const fills: number[] = [];
    c.segments.slice(0, -1).forEach((s, i) => {
      if (s.oversizeSingle) return;
      const ratios: number[] = [];
      if (maxBytes !== null) ratios.push(segBytesList[i] / maxBytes);
      if (maxDoors !== null) ratios.push(s.doorRefs.length / maxDoors);
      const fill = Math.max(...ratios);
      fills.push(fill);
      if (c.minFillRatio != null && fill < c.minFillRatio) {
        blockers.push(`segment-underfilled:${s.segmentId}`);
      }
    });
    if (fills.length > 0) minNonTailFillRatio = Math.min(...fills);
  }

  const balanceRatio = segBytesList.length > 0 && Math.min(...segBytesList) > 0
    ? Math.max(...segBytesList) / Math.min(...segBytesList)
    : null;
  if (balanceRatio !== null && c.maxBalanceRatio != null && balanceRatio > c.maxBalanceRatio) {
    blockers.push('balance-ratio-excess');
  }

  if (!c.segmentedBy) blockers.push('missing-segmenter');
  else if (c.segmentedBy === c.preparedBy) blockers.push('self-segmenting');
  const segmentedAt = parseTime(c.segmentedAt);
  if (segmentedAt === null) blockers.push('missing-segmented-at');
  else if (segmentedAt > nowMs) blockers.push('segmented-in-future');
  if (!c.segmentingEvidenceRef) blockers.push('missing-segmenting-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-segmenting-verifier');
    else if (c.verifiedBy === c.preparedBy || c.verifiedBy === c.segmentedBy) blockers.push('verifier-not-independent');
  }

  const resegments = c.resegmentCount ?? 0;
  if (!Number.isInteger(resegments) || resegments < 0) blockers.push('bad-resegment-count');
  else {
    if (resegments > config.maxResegments) blockers.push('resegment-cap-exceeded');
    if (resegments > 0 && (!c.previousSegmentingRef || !c.resegmentCause)) blockers.push('resegment-missing-previous-or-cause');
  }

  const expiresAt = parseTime(c.segmentingExpiresAt);
  let dueSoon = false; let expired = false;
  if (expiresAt === null) blockers.push('missing-segmenting-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketSegmentingVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'segmenting-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'segmenting-ready';
  }
  if (expired && verdict === 'segmenting-expired') blockers.push('segmenting-expired');

  return {
    segmentingCaseId: c.segmentingCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    segmentCount: c.segments.length,
    segmentedCount: concatenated.length,
    totalBytes,
    tailCount,
    tailBytes,
    minNonTailFillRatio,
    balanceRatio,
    oversizeSingleCount,
  };
}

export function summarizeSendPacketSegmenting(
  cases: SendPacketSegmentingCase[],
  now: string,
  config: SendPacketSegmentingConfig = DEFAULT_SEND_PACKET_SEGMENTING_CONFIG,
): SendPacketSegmentingSummary {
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
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-segmenting');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'segmenting-ready') r.verdict = 'blocked';
    return r;
  });
  const segmentingClear = config.enabled && cases.length > 0
    ? results.filter((r) => r.verdict === 'segmenting-ready').map((r) => r.segmentingCaseId)
    : [];
  return {
    enabled: config.enabled,
    results,
    segmentingClear,
    passed: config.enabled && cases.length > 0 && results.every((r) => r.verdict === 'segmenting-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketSegmentingClear(
  cases: SendPacketSegmentingCase[],
  now: string,
  config: SendPacketSegmentingConfig = DEFAULT_SEND_PACKET_SEGMENTING_CONFIG,
): void {
  const s = summarizeSendPacketSegmenting(cases, now, config);
  if (!s.passed) throw new Error('send packet segmenting not clear');
}
