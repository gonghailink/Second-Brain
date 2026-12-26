// 意义引擎释放包就绪口径 · 真接线新功能片 (liudi-new-s3w117-1225, 2026-12-25)
//
// 建在释放包清障/解除/批准片之上:清障管八障碍面逐项查清,
// 解除管多笔挡因逐笔清账,批准管指挥官放行决定,本片管
// 就绪本身——各上游结论汇到一处做 go/no-go 总判,单面
// 就绪不冒充整包就绪,就绪也不等于已真发出:
// - 就绪绑死包:每案须 readinessCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人;摘要坏逐件
//   点名恒挡。判读后包摘要变了(currentDigest 与就绪摘要不
//   全等)恒挡须重判,不拿旧就绪罩新包。声称已发出/已送达
//   直接抛:就绪只决定能不能进发送窗,不等于已真发出。
// - 八维必备逐项登记:packet-sealed/clearance-clear/
//   release-clear/commander-approval/send-window/
//   downstream-accepting/membership-gate/budget-available,
//   维外抛;声明维数须与逐项数全等,缺维逐维点名,同维
//   重复逐件点名不双计。状态只认 ready/not-ready/pending/
//   waived:not-ready 恒挡,pending 明标待备,没备不冒充备好。
//   每维须上游结论引用+核查时刻+证据,引用缺失不采信;
//   核查人不得是备包人,自备自查不采信,时刻不得在未来。
// - 豁免有界:waived 只许指挥官带理由+证据;packet-sealed/
//   clearance-clear/membership-gate 三维不可豁免,豁免不
//   采信仍挡——包没封、障碍没清、会员门没开,不许一纸
//   豁免判就绪。
// - 窗口与时效:发送窗 [windowOpensAt, windowClosesAt] 必填
//   且开<关,未到 awaiting-window、已过 window-expired 恒挡,
//   窗口不自动顺延。任一维核查超有效期(可配)判 stale 恒挡
//   须重备,就绪到期取最早核查+有效期与窗关二者较小值,
//   临近到期列 dueSoon;过期不自动续,重备走新核查。
// - 范围分账:full 就绪门数须等于 doorCount,partial 须小于,
//   未就绪门数如实报 remainingDoorCount 但整批恒不通过,
//   部分就绪不冒充整包可发。
// - 独立核验先于 go 决定:核验人不得是申请人/备包人/任一
//   核查人,不得早于最后核查;go 决定只许指挥官带理由+
//   证据、不得早于核验,有效期可配过期须重验,临近到期
//   列 dueSoon。生效未到 awaiting-effective。
// - 异议未消解恒挡;包取代/召回 moot;空批恒不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,readinessClear 恒空、passed 恒 false、断言抛。
//   就绪 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本就绪模型内在册就绪案 0 个,真数未翻。
// 本片只判读释放包就绪案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketReadinessDimension =
  | 'packet-sealed'
  | 'clearance-clear'
  | 'release-clear'
  | 'commander-approval'
  | 'send-window'
  | 'downstream-accepting'
  | 'membership-gate'
  | 'budget-available';
export type SendPacketReadinessStatus = 'ready' | 'not-ready' | 'pending' | 'waived';

export interface SendPacketReadinessConfig {
  /** 释放包就绪开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 维度核查有效期小时数,可配;超期 stale 须重备。 */
  checkValidityHours: number;
  /** go 决定有效期小时数,可配;过期须重验。 */
  goValidityHours: number;
  /** 临近就绪到期提醒小时数,可配。 */
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_READINESS_CONFIG: SendPacketReadinessConfig = {
  enabled: false,
  checkValidityHours: 12,
  goValidityHours: 24,
  dueSoonHours: 2,
};

/** 释放包就绪快照(2026-12-25 17:56 CST):208 门 ready,在册就绪案 0 个,真数未翻。 */
export const SEND_PACKET_READINESS_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:56:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  readinessClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketReadinessDimensionCheck {
  /** 就绪维度;只认登记八维,案内不得重复。 */
  dimension: SendPacketReadinessDimension;
  /** 维度状态;只认 ready/not-ready/pending/waived。 */
  status: SendPacketReadinessStatus;
  /** 上游结论引用;ready/not-ready 必填,缺失不采信。 */
  upstreamRef?: string | null;
  /** 核查人;不得是备包人,自备自查不采信。 */
  checkedBy?: string | null;
  /** 核查时刻 ISO;不得在未来,超有效期 stale。 */
  checkedAt?: string | null;
  /** 核查证据指针;ready/not-ready 必填。 */
  evidenceRef?: string | null;
  /** 豁免人;waived 只许 commander。 */
  waivedBy?: string | null;
  /** 豁免理由;waived 必填。 */
  waiveReason?: string | null;
  /** 豁免证据指针;waived 必填。 */
  waiveEvidenceRef?: string | null;
}

export interface SendPacketReadinessCase {
  /** 就绪案号;必填,批内不得重复。 */
  readinessCaseId: string;
  /** 释放包引用;必填,同包只许一笔未终态就绪案。 */
  packetRef: string;
  /** 判读时包摘要 sha256(64 位十六进制);就绪绑死此摘要。 */
  packetDigest?: string | null;
  /** 当前包摘要;与就绪摘要不全等恒挡须重判。 */
  currentDigest?: string | null;
  /** 包内门数;必填正整数。 */
  doorCount: number;
  /** 就绪范围;full 全包就绪,partial 部分就绪整批不通过。 */
  scope: 'full' | 'partial';
  /** 就绪门数;full 须等于 doorCount,partial 须小于。 */
  readyDoorCount: number;
  /** 备包人;必填,不得自查。 */
  preparedBy: string;
  /** 申请人;必填。 */
  requestedBy: string;
  /** 发送窗开启时刻 ISO;必填,未到 awaiting-window。 */
  windowOpensAt?: string | null;
  /** 发送窗关闭时刻 ISO;必填且晚于开启,已过 window-expired。 */
  windowClosesAt?: string | null;
  /** 声明维度总数;须与逐项维度数全等,少报恒挡。 */
  declaredDimensionCount: number;
  /** 逐项维度;八维必备逐项登记。 */
  dimensions: SendPacketReadinessDimensionCheck[];
  /** 核验人;不得是申请人/备包人/任一核查人。 */
  verifiedBy?: string | null;
  /** 核验时刻 ISO;不得早于最后核查、不得在未来。 */
  verifiedAt?: string | null;
  /** 核验证据指针;必填。 */
  verifyEvidenceRef?: string | null;
  /** go 决定人;只许 commander。 */
  goDecidedBy?: string | null;
  /** go 决定时刻 ISO;不得早于核验、不得在未来。 */
  goDecidedAt?: string | null;
  /** go 决定理由;必填。 */
  goReason?: string | null;
  /** go 决定证据指针;必填。 */
  goEvidenceRef?: string | null;
  /** 生效时刻 ISO;未到 awaiting-effective。 */
  effectiveAt?: string | null;
  /** 未消解异议引用;有则恒挡。 */
  openObjectionRef?: string | null;
  /** 取代/召回标记;moot 恒挡走新案。 */
  supersededOrRecalled?: boolean;
  /** 声称已发出;true 直接抛。 */
  claimedSent?: boolean;
  /** 声称已送达;true 直接抛。 */
  claimedDelivered?: boolean;
}

export type SendPacketReadinessVerdict =
  | 'ready'
  | 'not-ready'
  | 'awaiting-window'
  | 'window-expired'
  | 'awaiting-effective'
  | 'moot';

export interface SendPacketReadinessCaseResult {
  readinessCaseId: string;
  packetRef: string;
  verdict: SendPacketReadinessVerdict;
  blockers: string[];
  missingDimensions: SendPacketReadinessDimension[];
  remainingDoorCount: number;
  readinessExpiresAt: string | null;
  dueSoon: boolean;
}

export interface SendPacketReadinessSummary {
  enabled: boolean;
  totalCases: number;
  readyCases: number;
  readinessClear: string[];
  results: SendPacketReadinessCaseResult[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIMENSIONS: SendPacketReadinessDimension[] = [
  'packet-sealed',
  'clearance-clear',
  'release-clear',
  'commander-approval',
  'send-window',
  'downstream-accepting',
  'membership-gate',
  'budget-available',
];
const NON_WAIVABLE: SendPacketReadinessDimension[] = [
  'packet-sealed',
  'clearance-clear',
  'membership-gate',
];
const STATUSES: SendPacketReadinessStatus[] = ['ready', 'not-ready', 'pending', 'waived'];
const DIGEST_RE = /^[0-9a-f]{64}$/i;
const HOUR_MS = 3600_000;

function parseTime(value: string | null | undefined, label: string): number | null {
  if (value == null || value === '') return null;
  const t = Date.parse(value);
  if (Number.isNaN(t)) throw new Error(`send-packet-readiness: bad time ${label}=${value}`);
  return t;
}

function validateConfig(config: SendPacketReadinessConfig): void {
  for (const [k, v] of Object.entries(config)) {
    if (k === 'enabled') {
      if (typeof v !== 'boolean') throw new Error('send-packet-readiness: enabled must be boolean');
    } else if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) {
      throw new Error(`send-packet-readiness: bad config ${k}=${v}`);
    }
  }
}

export function summarizeSendPacketReadiness(
  cases: SendPacketReadinessCase[],
  nowIso: string,
  config: SendPacketReadinessConfig = DEFAULT_SEND_PACKET_READINESS_CONFIG,
): SendPacketReadinessSummary {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  if (now == null) throw new Error('send-packet-readiness: now required');
  if (!Array.isArray(cases)) throw new Error('send-packet-readiness: cases must be array');

  const seenCaseIds = new Set<string>();
  const seenPackets = new Set<string>();
  const results: SendPacketReadinessCaseResult[] = [];

  for (const c of cases) {
    if (!c || typeof c !== 'object') throw new Error('send-packet-readiness: bad case');
    if (!c.readinessCaseId || !c.packetRef || !c.preparedBy || !c.requestedBy) {
      throw new Error('send-packet-readiness: case identity fields required');
    }
    if (seenCaseIds.has(c.readinessCaseId)) {
      throw new Error(`send-packet-readiness: duplicate case ${c.readinessCaseId}`);
    }
    seenCaseIds.add(c.readinessCaseId);
    if (seenPackets.has(c.packetRef)) {
      throw new Error(`send-packet-readiness: duplicate packet ${c.packetRef}`);
    }
    seenPackets.add(c.packetRef);
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error('send-packet-readiness: readiness is not sent/delivered');
    }
    if (!Number.isInteger(c.doorCount) || c.doorCount <= 0) {
      throw new Error(`send-packet-readiness: bad doorCount ${c.doorCount}`);
    }
    if (c.scope !== 'full' && c.scope !== 'partial') {
      throw new Error(`send-packet-readiness: bad scope ${c.scope}`);
    }
    if (!Number.isInteger(c.readyDoorCount) || c.readyDoorCount < 0 || c.readyDoorCount > c.doorCount) {
      throw new Error(`send-packet-readiness: bad readyDoorCount ${c.readyDoorCount}`);
    }
    if (!Array.isArray(c.dimensions)) throw new Error('send-packet-readiness: dimensions must be array');
    if (!Number.isInteger(c.declaredDimensionCount) || c.declaredDimensionCount < 0) {
      throw new Error('send-packet-readiness: bad declaredDimensionCount');
    }

    const blockers: string[] = [];
    const remainingDoorCount = c.doorCount - c.readyDoorCount;
    if (c.scope === 'full' && c.readyDoorCount !== c.doorCount) blockers.push('scope-full-door-mismatch');
    if (c.scope === 'partial') {
      if (c.readyDoorCount >= c.doorCount) blockers.push('scope-partial-door-mismatch');
      blockers.push('partial-not-ready');
    }

    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
    if (!c.currentDigest || !DIGEST_RE.test(c.currentDigest)) blockers.push('bad-current-digest');
    else if (c.packetDigest && c.currentDigest.toLowerCase() !== c.packetDigest.toLowerCase()) {
      blockers.push('digest-changed-recheck');
    }

    if (c.declaredDimensionCount !== c.dimensions.length) blockers.push('declared-dimension-mismatch');
    const seenDims = new Set<string>();
    let lastCheckedAt: number | null = null;
    let earliestCheckedAt: number | null = null;
    const checkers = new Set<string>();
    for (const d of c.dimensions) {
      if (!DIMENSIONS.includes(d.dimension)) {
        throw new Error(`send-packet-readiness: unknown dimension ${d.dimension}`);
      }
      if (!STATUSES.includes(d.status)) {
        throw new Error(`send-packet-readiness: unknown status ${d.status}`);
      }
      if (seenDims.has(d.dimension)) blockers.push(`duplicate-dimension:${d.dimension}`);
      seenDims.add(d.dimension);
      if (d.status === 'waived') {
        if (NON_WAIVABLE.includes(d.dimension)) blockers.push(`non-waivable:${d.dimension}`);
        if (d.waivedBy !== 'commander' || !d.waiveReason || !d.waiveEvidenceRef) {
          blockers.push(`bad-waiver:${d.dimension}`);
        }
        continue;
      }
      if (d.status === 'pending') {
        blockers.push(`pending:${d.dimension}`);
        continue;
      }
      if (d.status === 'not-ready') blockers.push(`not-ready:${d.dimension}`);
      if (!d.upstreamRef) blockers.push(`missing-upstream-ref:${d.dimension}`);
      if (!d.evidenceRef) blockers.push(`missing-evidence:${d.dimension}`);
      if (!d.checkedBy) blockers.push(`missing-checker:${d.dimension}`);
      else {
        checkers.add(d.checkedBy);
        if (d.checkedBy === c.preparedBy) blockers.push(`self-check:${d.dimension}`);
      }
      const checkedAt = parseTime(d.checkedAt, `${d.dimension}.checkedAt`);
      if (checkedAt == null) blockers.push(`missing-checked-at:${d.dimension}`);
      else {
        if (checkedAt > now) blockers.push(`future-check:${d.dimension}`);
        if (now - checkedAt > config.checkValidityHours * HOUR_MS) blockers.push(`stale:${d.dimension}`);
        lastCheckedAt = lastCheckedAt == null ? checkedAt : Math.max(lastCheckedAt, checkedAt);
        earliestCheckedAt = earliestCheckedAt == null ? checkedAt : Math.min(earliestCheckedAt, checkedAt);
      }
    }
    const missingDimensions = DIMENSIONS.filter((d) => !seenDims.has(d));
    for (const d of missingDimensions) blockers.push(`missing-dimension:${d}`);

    const opensAt = parseTime(c.windowOpensAt, 'windowOpensAt');
    const closesAt = parseTime(c.windowClosesAt, 'windowClosesAt');
    let windowVerdict: SendPacketReadinessVerdict | null = null;
    if (opensAt == null || closesAt == null) blockers.push('missing-window');
    else if (closesAt <= opensAt) blockers.push('bad-window');
    else if (now < opensAt) windowVerdict = 'awaiting-window';
    else if (now > closesAt) windowVerdict = 'window-expired';

    const verifiedAt = parseTime(c.verifiedAt, 'verifiedAt');
    if (!c.verifiedBy || verifiedAt == null || !c.verifyEvidenceRef) blockers.push('missing-verification');
    else {
      if (c.verifiedBy === c.requestedBy || c.verifiedBy === c.preparedBy || checkers.has(c.verifiedBy)) {
        blockers.push('verifier-not-independent');
      }
      if (verifiedAt > now) blockers.push('future-verification');
      if (lastCheckedAt != null && verifiedAt < lastCheckedAt) blockers.push('verification-before-checks');
    }

    const goAt = parseTime(c.goDecidedAt, 'goDecidedAt');
    if (!c.goDecidedBy || goAt == null || !c.goReason || !c.goEvidenceRef) blockers.push('missing-go-decision');
    else {
      if (c.goDecidedBy !== 'commander') blockers.push('go-not-commander');
      if (goAt > now) blockers.push('future-go-decision');
      if (verifiedAt != null && goAt < verifiedAt) blockers.push('go-before-verification');
      if (now - goAt > config.goValidityHours * HOUR_MS) blockers.push('go-expired');
    }

    const effectiveAt = parseTime(c.effectiveAt, 'effectiveAt');
    if (c.openObjectionRef) blockers.push('open-objection');

    let readinessExpiresAt: string | null = null;
    let dueSoon = false;
    const expiryCandidates: number[] = [];
    if (earliestCheckedAt != null) expiryCandidates.push(earliestCheckedAt + config.checkValidityHours * HOUR_MS);
    if (closesAt != null) expiryCandidates.push(closesAt);
    if (goAt != null) expiryCandidates.push(goAt + config.goValidityHours * HOUR_MS);
    if (expiryCandidates.length > 0) {
      const expiry = Math.min(...expiryCandidates);
      readinessExpiresAt = new Date(expiry).toISOString();
      dueSoon = expiry >= now && expiry - now <= config.dueSoonHours * HOUR_MS;
    }

    let verdict: SendPacketReadinessVerdict;
    if (c.supersededOrRecalled) {
      verdict = 'moot';
      blockers.push('superseded-or-recalled');
    } else if (windowVerdict) {
      verdict = windowVerdict;
      blockers.push(windowVerdict);
    } else if (effectiveAt != null && now < effectiveAt) {
      verdict = 'awaiting-effective';
      blockers.push('awaiting-effective');
    } else {
      verdict = blockers.length === 0 ? 'ready' : 'not-ready';
    }

    results.push({
      readinessCaseId: c.readinessCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      missingDimensions,
      remainingDoorCount,
      readinessExpiresAt,
      dueSoon,
    });
  }

  const readyResults = results.filter((r) => r.verdict === 'ready');
  const passed = config.enabled && results.length > 0 && readyResults.length === results.length;
  return {
    enabled: config.enabled,
    totalCases: results.length,
    readyCases: readyResults.length,
    readinessClear: config.enabled ? readyResults.map((r) => r.readinessCaseId) : [],
    results,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketReadinessClear(
  cases: SendPacketReadinessCase[],
  nowIso: string,
  config: SendPacketReadinessConfig = DEFAULT_SEND_PACKET_READINESS_CONFIG,
): SendPacketReadinessSummary {
  const summary = summarizeSendPacketReadiness(cases, nowIso, config);
  if (!summary.passed) {
    throw new Error('send-packet-readiness: not clear (default-off or blockers present)');
  }
  return summary;
}
