// 意义引擎释放包条带口径 · 真接线新功能片 (liudi-new-s3w138-1225, 2026-12-25)
//
// 建在释放包分片/分区/定序片之上:分片管整包拆成可独立
// 核验的片,分区管门确定性落哪一区,定序管序列怎么排,
// 本片管条带本身——已定序序列按条宽切成一条条、轮转落
// 入哪几道、道间平不平衡、尾条余多少,条完不等于已真发出:
// - 条带绑死包:每案须 stripingCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+doorCount+备包人+申请人+上游
//   go 引用+分片引用;摘要变恒挡须重条带,无分片引用恒挡
//   不许凭空条带。声称已发出/已送达直接抛。
// - 参数先行:道数 laneCount 与条宽 stripeWidth 必须注入
//   且为正整数,未注入/非正恒挡不垫判定;起始道 startLane
//   须在 [0,laneCount) 内。落道逐门重算:第 sequence 门属
//   第 floor(sequence/stripeWidth) 条,落道
//   (startLane+条号)%laneCount;sequence 须从 0 起连续唯一,
//   缺号/重号/负号逐件点名。道标签冒充权限恒挡——条带不
//   放行,权限走会员系统接总线接口;credential/raw-secret/
//   raw-user-data 标签恒挡。
// - 道结构逐件对账:道号从 0 起连续唯一、道 id 唯一、道摘
//   要 64 位且道间唯一、空道须明标、声明数/占比按门数分
//   母重算对版(容忍可配);单道须明标 singleLane,未明标恒
//   挡;道数与声明 laneCount 不符点名。声明道员与重算不
//   符/漏门/道外门/跨道重复门逐件点名;全集未注入恒挡。
// - 条数与尾条有账:条数=ceil(门数/条宽),尾条余数=门数-
//   (条数-1)*条宽,声明 stripeCount/tailStripeSize 重算对
//   版,未声明恒 null 不垫判定;尾条不满须明标 tailPartial,
//   满条却明标不满同样点名,不许藏尾巴。道间平衡:最大/
//   最小道差不得超条宽(轮转落道的数学上限),超了点名
//   lane-imbalance;倾斜比(含空道恒 null 不冒充均衡)、空
//   道占比、最大道占比如实报,上限配置注入、未注入恒 null
//   不垫判定,超限逐件点名。重条带移动有账:声明 movedCount
//   与上一条带落道对照重算对版,未给对照恒 null 不垫。
// - 来源分账:条带人不得是备包人,须时刻+证据不得未来;
//   high/critical 核带人独立。结果有效期必填,过期
//   striping-expired 恒挡须重条带,临近 dueSoon。重条带有
//   界:须上一条带引用+成因,次数封顶可配。partial 剩余如
//   实报整批恒不通过;幂等唯一、同包一笔未终态;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,空批不
//   通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读照
//   常、stripingClear 恒空、passed 恒 false、断言抛。
//   条带 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册条带案 0 个,真数未翻。
// 本片只判读释放包条带案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketStripingPriority = 'normal' | 'high' | 'critical';
export type SendPacketRestripeCause =
  | 'lane-count-change'
  | 'stripe-width-change'
  | 'content-change'
  | 'commander-order';

export interface SendPacketStripingConfig {
  enabled: boolean;
  maxEntries: number;
  maxLanes: number;
  maxRestripes: number;
  dueSoonHours: number;
  shareTolerance: number;
}

export const DEFAULT_SEND_PACKET_STRIPING_CONFIG: SendPacketStripingConfig = {
  enabled: false,
  maxEntries: 500,
  maxLanes: 128,
  maxRestripes: 3,
  dueSoonHours: 2,
  shareTolerance: 1e-9,
};

export const SEND_PACKET_STRIPING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:34:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  stripingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

/** 定序门落道重算:条号=floor(seq/条宽),道=(起始道+条号)%道数。 */
export function sendPacketStripeLane(sequence: number, stripeWidth: number, laneCount: number, startLane = 0): number {
  return (startLane + Math.floor(sequence / stripeWidth)) % laneCount;
}

export interface SendPacketStripeLane {
  laneId: string;
  /** 道号,从 0 起连续。 */
  index: number;
  doorRefs: string[];
  declaredCount: number;
  /** 声明占比=道员数/门数;未声明不判。 */
  declaredShare?: number | null;
  laneDigest?: string | null;
  /** 道标签;冒充权限/凭证恒挡。 */
  laneLabel?: string | null;
  /** 空道须明标,不许藏空道。 */
  emptyDeclared?: boolean;
}

export interface SendPacketStripingEntry {
  doorRef: string;
  /** 定序序号,从 0 起连续唯一。 */
  sequence: number;
}

export interface SendPacketStripingCase {
  stripingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  stripingDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  shardingRef?: string | null;
  priority: SendPacketStripingPriority;
  /** 道数;未注入/非正恒挡不垫判定。 */
  laneCount?: number | null;
  /** 条宽(每条门数);未注入/非正恒挡不垫判定。 */
  stripeWidth?: number | null;
  /** 起始道,默认 0,须在 [0,laneCount)。 */
  startLane?: number;
  lanes: SendPacketStripeLane[];
  entries: SendPacketStripingEntry[];
  expectedDoorRefs?: string[] | null;
  declaredStripedCount: number;
  singleLaneDeclared?: boolean;
  /** 声明条数/尾条余数;未声明恒 null 不垫判定。 */
  declaredStripeCount?: number | null;
  declaredTailStripeSize?: number | null;
  /** 尾条不满须明标;满条明标不满同样点名。 */
  tailPartialDeclared?: boolean;
  /** 倾斜/空道/最大道占比上限;未注入恒 null 不垫判定。 */
  maxSkewRatio?: number | null;
  maxEmptyShare?: number | null;
  maxLaneShare?: number | null;
  /** 重条带移动对照:上一条带 doorRef->道号;未给 moved 恒 null。 */
  previousAssignment?: Record<string, number> | null;
  declaredMovedCount?: number | null;
  stripedBy?: string | null;
  stripedAt?: string | null;
  stripingEvidenceRef?: string | null;
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  restripeCount?: number;
  previousStripingRef?: string | null;
  restripeCause?: SendPacketRestripeCause | null;
  stripingExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketStripingVerdict =
  | 'striping-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'striping-expired'
  | 'moot';

export interface SendPacketStripingResult {
  stripingCaseId: string;
  packetRef: string;
  verdict: SendPacketStripingVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  laneCount: number;
  stripedCount: number;
  /** 条数;参数未注入恒 null。 */
  stripeCount: number | null;
  /** 尾条门数;参数未注入或无门恒 null。 */
  tailStripeSize: number | null;
  emptyLaneCount: number;
  /** 空道占比(分母道数);无道恒 null。 */
  emptyShare: number | null;
  /** 最大道/最小道;含空道或无道恒 null 不冒充均衡。 */
  skewRatio: number | null;
  /** 最大道占比;无门恒 null。 */
  maxLaneShare: number | null;
  /** 最大道-最小道差;无道恒 null。 */
  laneSpread: number | null;
  /** 重条带移动门数;未给对照恒 null。 */
  movedCount: number | null;
}

export interface SendPacketStripingSummary {
  enabled: boolean;
  results: SendPacketStripingResult[];
  stripingClear: string[];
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

function validateConfig(c: SendPacketStripingConfig): void {
  if (!Number.isInteger(c.maxEntries) || c.maxEntries < 1) throw new Error('maxEntries must be a positive integer');
  if (!Number.isInteger(c.maxLanes) || c.maxLanes < 1) throw new Error('maxLanes must be a positive integer');
  if (!Number.isInteger(c.maxRestripes) || c.maxRestripes < 0) throw new Error('maxRestripes must be a non-negative integer');
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
  if (!(c.shareTolerance >= 0)) throw new Error('shareTolerance must be >= 0');
}

function judgeCase(c: SendPacketStripingCase, nowMs: number, config: SendPacketStripingConfig): SendPacketStripingResult {
  if (c.claimedSent || c.claimedDelivered) throw new Error(`striping case ${c.stripingCaseId} claims sent/delivered`);
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.stripingDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) blockers.push('digest-changed-restripe');
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (!c.shardingRef) blockers.push('missing-sharding-ref');
  if (c.scope === 'full' && c.stripingDoorCount !== c.doorCount) blockers.push('full-scope-door-mismatch');
  if (c.scope === 'partial') blockers.push('partial-scope');

  const laneCountOk = Number.isInteger(c.laneCount) && (c.laneCount as number) >= 1;
  const stripeWidthOk = Number.isInteger(c.stripeWidth) && (c.stripeWidth as number) >= 1;
  if (!laneCountOk) blockers.push('lane-count-not-injected');
  if (!stripeWidthOk) blockers.push('stripe-width-not-injected');
  const laneCount = laneCountOk ? (c.laneCount as number) : 0;
  const stripeWidth = stripeWidthOk ? (c.stripeWidth as number) : 0;
  const startLane = c.startLane ?? 0;
  if (laneCountOk && (!Number.isInteger(startLane) || startLane < 0 || startLane >= laneCount)) {
    blockers.push('bad-start-lane');
  }
  if (laneCount > config.maxLanes) blockers.push('too-many-lanes');
  if (laneCountOk && c.lanes.length !== laneCount) blockers.push('lane-count-mismatch');
  if (laneCount === 1 && !c.singleLaneDeclared) blockers.push('single-lane-undeclared');
  if (c.entries.length > config.maxEntries) blockers.push('too-many-entries');
  if (c.entries.length !== c.stripingDoorCount) blockers.push('entry-count-mismatch');
  if (c.declaredStripedCount !== c.stripingDoorCount) blockers.push('declared-striped-mismatch');

  // 道结构:道号连续唯一、道 id 唯一、摘要唯一、空道明标、声明数/占比对版
  const sorted = [...c.lanes].sort((a, b) => a.index - b.index);
  const seenIds = new Set<string>();
  const seenDigests = new Set<string>();
  sorted.forEach((lane, i) => {
    if (lane.index !== i) blockers.push(`lane-index-gap:${lane.laneId}`);
    if (seenIds.has(lane.laneId)) blockers.push(`duplicate-lane:${lane.laneId}`);
    seenIds.add(lane.laneId);
    if (!lane.laneDigest || !DIGEST_RE.test(lane.laneDigest)) blockers.push(`bad-lane-digest:${lane.laneId}`);
    else if (seenDigests.has(lane.laneDigest)) blockers.push(`duplicate-lane-digest:${lane.laneId}`);
    else seenDigests.add(lane.laneDigest);
    if (lane.laneLabel && FORBIDDEN_LABELS.includes(lane.laneLabel)) blockers.push(`forbidden-lane-label:${lane.laneId}`);
    if (lane.laneLabel && FORBIDDEN_VALUES.includes(lane.laneLabel)) blockers.push(`forbidden-lane-value:${lane.laneId}`);
    if (lane.doorRefs.length === 0 && !lane.emptyDeclared) blockers.push(`empty-lane-undeclared:${lane.laneId}`);
    if (lane.declaredCount !== lane.doorRefs.length) blockers.push(`declared-count-mismatch:${lane.laneId}`);
    if (lane.declaredShare !== undefined && lane.declaredShare !== null && c.stripingDoorCount > 0) {
      const actual = lane.doorRefs.length / c.stripingDoorCount;
      if (Math.abs(lane.declaredShare - actual) > config.shareTolerance) blockers.push(`declared-share-mismatch:${lane.laneId}`);
    }
    if (new Set(lane.doorRefs).size !== lane.doorRefs.length) blockers.push(`duplicate-door-in-lane:${lane.laneId}`);
  });

  // 序号连续唯一 + 逐门重算落道
  const seenSeq = new Set<number>();
  const expectedAssignment = new Map<string, number>();
  for (const e of c.entries) {
    if (!Number.isInteger(e.sequence) || e.sequence < 0) { blockers.push(`bad-sequence:${e.doorRef}`); continue; }
    if (seenSeq.has(e.sequence)) blockers.push(`duplicate-sequence:${e.doorRef}`);
    seenSeq.add(e.sequence);
    if (laneCountOk && stripeWidthOk && Number.isInteger(startLane) && startLane >= 0 && startLane < laneCount) {
      expectedAssignment.set(e.doorRef, sendPacketStripeLane(e.sequence, stripeWidth, laneCount, startLane));
    }
  }
  for (let s = 0; s < c.entries.length; s++) {
    if (!seenSeq.has(s)) blockers.push(`sequence-gap:${s}`);
  }

  // 声明落道对账:漏门/道外门/跨道重复/落错道
  const declaredAssignment = new Map<string, number>();
  for (const lane of c.lanes) {
    for (const ref of lane.doorRefs) {
      if (declaredAssignment.has(ref)) blockers.push(`duplicate-door-across-lanes:${ref}`);
      declaredAssignment.set(ref, lane.index);
    }
  }
  const entryRefs = new Set(c.entries.map((e) => e.doorRef));
  if (entryRefs.size !== c.entries.length) blockers.push('duplicate-entry-door');
  for (const ref of entryRefs) if (!declaredAssignment.has(ref)) blockers.push(`missing-door:${ref}`);
  for (const ref of declaredAssignment.keys()) if (!entryRefs.has(ref)) blockers.push(`door-outside-entries:${ref}`);
  for (const [ref, idx] of expectedAssignment) {
    const declared = declaredAssignment.get(ref);
    if (declared !== undefined && declared !== idx) blockers.push(`wrong-lane:${ref}`);
  }
  if (!c.expectedDoorRefs) blockers.push('missing-expected-doors');
  else {
    const expected = new Set(c.expectedDoorRefs);
    for (const ref of expected) if (!entryRefs.has(ref)) blockers.push(`expected-door-missing:${ref}`);
    for (const ref of entryRefs) if (!expected.has(ref)) blockers.push(`door-outside-expected:${ref}`);
  }

  // 条数与尾条
  let stripeCount: number | null = null;
  let tailStripeSize: number | null = null;
  if (stripeWidthOk) {
    stripeCount = c.stripingDoorCount === 0 ? 0 : Math.ceil(c.stripingDoorCount / stripeWidth);
    tailStripeSize = c.stripingDoorCount === 0 ? null : c.stripingDoorCount - (stripeCount - 1) * stripeWidth;
    if (c.declaredStripeCount !== undefined && c.declaredStripeCount !== null && c.declaredStripeCount !== stripeCount) {
      blockers.push('declared-stripe-count-mismatch');
    }
    if (c.declaredTailStripeSize !== undefined && c.declaredTailStripeSize !== null && c.declaredTailStripeSize !== tailStripeSize) {
      blockers.push('declared-tail-stripe-mismatch');
    }
    if (tailStripeSize !== null && tailStripeSize < stripeWidth && !c.tailPartialDeclared) {
      blockers.push('tail-partial-undeclared');
    }
    if (tailStripeSize !== null && tailStripeSize === stripeWidth && c.tailPartialDeclared) {
      blockers.push('tail-full-declared-partial');
    }
  } else {
    if (c.declaredStripeCount !== undefined && c.declaredStripeCount !== null) blockers.push('declared-stripe-without-width');
    if (c.declaredTailStripeSize !== undefined && c.declaredTailStripeSize !== null) blockers.push('declared-tail-without-width');
  }

  // 道间平衡与倾斜
  const counts = c.lanes.map((lane) => lane.doorRefs.length);
  const emptyLaneCount = counts.filter((n) => n === 0).length;
  const emptyShare = c.lanes.length > 0 ? emptyLaneCount / c.lanes.length : null;
  const maxCount = counts.length ? Math.max(...counts) : 0;
  const minCount = counts.length ? Math.min(...counts) : 0;
  const laneSpread = counts.length > 0 ? maxCount - minCount : null;
  const skewRatio = counts.length > 0 && minCount > 0 ? maxCount / minCount : null;
  const maxLaneShare = c.stripingDoorCount > 0 ? maxCount / c.stripingDoorCount : null;
  if (stripeWidthOk && laneSpread !== null && laneSpread > stripeWidth) blockers.push('lane-imbalance');
  if (c.maxSkewRatio !== undefined && c.maxSkewRatio !== null) {
    if (skewRatio === null) blockers.push('skew-unmeasurable-empty-lane');
    else if (skewRatio > c.maxSkewRatio) blockers.push('skew-excess');
  }
  if (c.maxEmptyShare !== undefined && c.maxEmptyShare !== null && emptyShare !== null && emptyShare > c.maxEmptyShare) {
    blockers.push('empty-share-excess');
  }
  if (c.maxLaneShare !== undefined && c.maxLaneShare !== null && maxLaneShare !== null && maxLaneShare > c.maxLaneShare) {
    blockers.push('max-lane-share-excess');
  }

  // 重条带移动对照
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
  if (!c.stripedBy) blockers.push('missing-striped-by');
  else if (c.stripedBy === c.preparedBy) blockers.push('self-striping');
  const stripedAt = parseTime(c.stripedAt);
  if (stripedAt === null) blockers.push('missing-striped-at');
  else if (stripedAt > nowMs) blockers.push('striped-at-future');
  if (!c.stripingEvidenceRef) blockers.push('missing-striping-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-independent-verify');
    else if (c.verifiedBy === c.stripedBy || c.verifiedBy === c.preparedBy) blockers.push('verify-not-independent');
  }

  // 重条带有界
  const restripes = c.restripeCount ?? 0;
  if (!Number.isInteger(restripes) || restripes < 0) blockers.push('bad-restripe-count');
  if (restripes > config.maxRestripes) blockers.push('restripe-cap-exceeded');
  if (restripes > 0 && (!c.previousStripingRef || !c.restripeCause)) blockers.push('restripe-without-previous-or-cause');

  const expiresAt = parseTime(c.stripingExpiresAt);
  let dueSoon = false; let expired = false;
  if (expiresAt === null) blockers.push('missing-striping-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketStripingVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'striping-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'striping-ready';
  }
  if (expired && verdict === 'striping-expired') blockers.push('striping-expired');

  return {
    stripingCaseId: c.stripingCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    laneCount: c.lanes.length,
    stripedCount: declaredAssignment.size,
    stripeCount,
    tailStripeSize,
    emptyLaneCount,
    emptyShare,
    skewRatio,
    maxLaneShare,
    laneSpread,
    movedCount,
  };
}

export function summarizeSendPacketStriping(
  cases: SendPacketStripingCase[],
  now: string,
  config: SendPacketStripingConfig = DEFAULT_SEND_PACKET_STRIPING_CONFIG,
): SendPacketStripingSummary {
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
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-striping');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'striping-ready') r.verdict = 'blocked';
    return r;
  });
  const stripingClear = config.enabled && cases.length > 0
    ? results.filter((r) => r.verdict === 'striping-ready').map((r) => r.stripingCaseId)
    : [];
  return {
    enabled: config.enabled,
    results,
    stripingClear,
    passed: config.enabled && cases.length > 0 && results.every((r) => r.verdict === 'striping-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketStripingClear(
  cases: SendPacketStripingCase[],
  now: string,
  config: SendPacketStripingConfig = DEFAULT_SEND_PACKET_STRIPING_CONFIG,
): void {
  const s = summarizeSendPacketStriping(cases, now, config);
  if (!s.passed) throw new Error('send packet striping not clear');
}
