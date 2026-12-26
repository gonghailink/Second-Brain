// 意义引擎源溯源口径 · 真接线新功能片 (liudi-new-s2w152-1225, 2026-12-25)
//
// 管"量值溯源链本身还算不算数":与校准标准分工——校准
// 标准管标准件本身(保管独立/溯源指针在不在/不确定度),
// 本片管溯源链本身——登记方独不独立(不与源主/测量方
// 同体)、链环逐级齐不齐(工作级→参考级→国家级→SI
// 锚点缺一环即断链)、链顶锚点在不在、声称量逐项溯没
// 溯、逐环不确定度合成超没超、复核跟没跟上、覆盖量
// 够不够、有没有被暂停/撤销/缩小范围;不拿自登记/断
// 链/无锚/只溯一项/合成不确定度超限/过期/暂停的链冒
// 充有效溯源,更不拿链齐全冒充源为真。链环与锚点只登
// 记指针与数值,本片不查外部登记簿、不冒充已核验链环。
// - 独立与锚点先行:registrarId 与 sourceOwnerId 或
//   measurerId 任一相同判 self-registered 自登记不采
//   信;有效链须 anchorRef(SI 锚点指针)齐全,缺判
//   no-anchor,不计入有效溯源——链顶没锚住的链溯到
//   哪都不算数。
// - 链环逐级重算:requiredLevels 未注入判
//   insufficient-data 不垫判定;链环级别须为登记四级
//   (working/reference/national/si),未知级别/同级
//   重复环直接抛;缺任一必备级判 broken-chain 逐级
//   点名,不计有效——中间断一环,两头再齐也不算通。
// - 量必须注入:requiredQuantities 未注入判
//   insufficient-data 不垫判定;有效链量并集缺一逐类
//   点名 quantity-gap。逐件实溯量须为声称量子集,声
//   称了却没溯的量逐件点名 untraced-quantity,不计
//   有效——只溯一项不许声称全量溯源。
// - 合成不确定度重算:逐环 uncertainty 全给时合成
//   = sqrt(Σu_i^2);任一环未给合成恒 null 不垫判
//   定;上限 maxCombinedUncertainty 注入了超限判
//   uncertainty-excess 不计有效,未注入不判定。链长
//   上限 maxChainLength 注入了超长判 chain-too-long
//   不计有效(环越多衰减越大),未注入不判定。
// - 逐件效力重算:active 须 chainDefinitionRef 与
//   uncertaintyBudgetRef 齐全,缺一 invalid-chain;附
//   条件 conditionsRef 的有效链判 conditional 不冒充
//   无条件溯源;suspended 须 suspensionRef、
//   withdrawn 须 withdrawalRef、scope-reduced 须
//   reductionRef,无依据 invalid,有依据的不计有效并
//   逐件点名;scope-reduced 现行量以
//   reducedQuantities 为准(须为原量真子集,否则直
//   接抛),覆盖按缩小量算。
// - 时效与复核:expiresAt<=issuedAt 直接抛;已过期不
//   计有效逐件点名 expired,过期占比分母零恒 null、
//   超 maxExpiredRatio(可配)判 expired-excess、未注
//   入不判定;复核间隔 reviewIntervalMs 注入时,有效
//   链缺 lastReviewedAt 或距 now 超间隔判
//   review-overdue,未注入不判定;续链窗
//   renewalWindowMs 注入时临近到期判 renewal-due,
//   未注入不判定。
// - 摘要绑定:subjectDigest/observedSubjectDigest 须
//   64 位十六进制,坏形直接抛;实查与链绑定摘要不符
//   判 compromised 优先一切。
// - 声明对账:declaredValidTotal/declaredQuantityTotal
//   注入时逐数对版,不等判 total-mismatch,未注入恒
//   null。
// - issuedAt 未来直接抛;件数低于 minUnits(可配)或
//   空批判 insufficient-data。异源混入/重复
//   recordId/未知量/未知状态/未知链级直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判
//   读照常但 fetchAllowed 恒 false、passed 恒 false、
//   断言恒抛。
// - 本片只判读溯源链不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进溯源账冒充实测。

export type SourceTraceabilityQuantity =
  | 'length'
  | 'mass'
  | 'temperature'
  | 'pressure'
  | 'voltage'
  | 'time';

export type SourceTraceabilityLevel =
  | 'working'
  | 'reference'
  | 'national'
  | 'si';

export type SourceTraceabilityStatus =
  | 'active'
  | 'suspended'
  | 'withdrawn'
  | 'scope-reduced';

export interface SourceTraceabilityLink {
  level: SourceTraceabilityLevel;
  /** 该环标准/证书指针;只登记不查登记簿。 */
  ref: string;
  /** 该环不确定度;任一环未给合成恒 null。 */
  uncertainty?: number;
}

export interface SourceTraceabilityUnit {
  recordId: string;
  sourceId: string;
  /** 测量方,登记方不得与之同体。 */
  measurerId: string;
  /** 溯源链登记方。 */
  registrarId: string;
  /** SI 锚点指针;只登记不查登记簿。 */
  anchorRef?: string;
  /** 逐环链节,级别不得重复。 */
  links: SourceTraceabilityLink[];
  /** 声称覆盖的量。 */
  quantities: SourceTraceabilityQuantity[];
  /** 实际逐项溯过的量,须为 quantities 子集。 */
  tracedQuantities: SourceTraceabilityQuantity[];
  /** scope-reduced 时的现行量,须为 quantities 真子集。 */
  reducedQuantities?: SourceTraceabilityQuantity[];
  claimedStatus: SourceTraceabilityStatus;
  subjectDigest: string;
  observedSubjectDigest?: string;
  chainDefinitionRef?: string;
  uncertaintyBudgetRef?: string;
  conditionsRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  reductionRef?: string;
  issuedAt: string;
  expiresAt: string;
  lastReviewedAt?: string;
}

export interface SourceTraceabilityInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceTraceabilityUnit[];
  requiredQuantities?: SourceTraceabilityQuantity[];
  requiredLevels?: SourceTraceabilityLevel[];
  declaredValidTotal?: number;
  declaredQuantityTotal?: number;
  now: string;
}

export interface SourceTraceabilityConfig {
  reviewIntervalMs?: number;
  renewalWindowMs?: number;
  maxExpiredRatio?: number;
  /** 合成不确定度上限;未注入不判定。 */
  maxCombinedUncertainty?: number;
  /** 链长上限;未注入不判定。 */
  maxChainLength?: number;
  minUnits?: number;
  enabled?: boolean;
}

export type SourceTraceabilityVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'self-registered'
  | 'no-anchor'
  | 'broken-chain'
  | 'invalid-chain'
  | 'untraced-quantity'
  | 'uncertainty-excess'
  | 'chain-too-long'
  | 'suspended'
  | 'withdrawn'
  | 'quantity-gap'
  | 'scope-reduced'
  | 'review-overdue'
  | 'expired-excess'
  | 'conditional'
  | 'renewal-due'
  | 'total-mismatch'
  | 'clean';

export interface SourceTraceabilityFinding {
  recordId: string;
  registrarId: string;
  measurerId: string;
  claimedStatus: SourceTraceabilityStatus;
  countsAsValid: boolean;
  chainLength: number;
  presentLevels: SourceTraceabilityLevel[];
  missingLevels: SourceTraceabilityLevel[];
  effectiveQuantities: SourceTraceabilityQuantity[];
  untracedQuantities: SourceTraceabilityQuantity[];
  /** 合成不确定度;任一环未给恒 null。 */
  combinedUncertainty: number | null;
  issues: string[];
}

export interface SourceTraceabilityReport {
  sourceId: string;
  verdict: SourceTraceabilityVerdict;
  unitCount: number;
  validCount: number;
  expiredCount: number;
  selfRegisteredCount: number;
  noAnchorCount: number;
  brokenChainCount: number;
  invalidCount: number;
  untracedCount: number;
  uncertaintyExcessCount: number;
  chainTooLongCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  scopeReducedCount: number;
  conditionalCount: number;
  reviewOverdueCount: number;
  renewalDueCount: number;
  expiredRatio: number | null;
  coveredQuantities: SourceTraceabilityQuantity[];
  missingQuantities: SourceTraceabilityQuantity[];
  findings: SourceTraceabilityFinding[];
  declaredValidTotalMatches: boolean | null;
  declaredQuantityTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const QUANTITIES: SourceTraceabilityQuantity[] = [
  'length',
  'mass',
  'temperature',
  'pressure',
  'voltage',
  'time',
];
const LEVELS: SourceTraceabilityLevel[] = [
  'working',
  'reference',
  'national',
  'si',
];
const STATUSES: SourceTraceabilityStatus[] = [
  'active',
  'suspended',
  'withdrawn',
  'scope-reduced',
];

function checkQuantities(
  quantities: SourceTraceabilityQuantity[],
  id: string,
): void {
  if (quantities.length === 0) throw new Error(`empty quantities: ${id}`);
  for (const q of quantities) {
    if (!QUANTITIES.includes(q)) throw new Error(`unknown quantity: ${id}`);
  }
  if (new Set(quantities).size !== quantities.length) {
    throw new Error(`duplicate quantity: ${id}`);
  }
}

function checkLevels(levels: SourceTraceabilityLevel[], id: string): void {
  if (levels.length === 0) throw new Error(`empty levels: ${id}`);
  for (const l of levels) {
    if (!LEVELS.includes(l)) throw new Error(`unknown level: ${id}`);
  }
  if (new Set(levels).size !== levels.length) {
    throw new Error(`duplicate level: ${id}`);
  }
}

export function assessSourceTraceability(
  input: SourceTraceabilityInput,
  config: SourceTraceabilityConfig = {},
): SourceTraceabilityReport {
  if (
    config.maxExpiredRatio !== undefined &&
    !(config.maxExpiredRatio >= 0 && config.maxExpiredRatio <= 1)
  ) {
    throw new Error('maxExpiredRatio must be in [0,1]');
  }
  if (
    config.maxCombinedUncertainty !== undefined &&
    !(config.maxCombinedUncertainty >= 0)
  ) {
    throw new Error('maxCombinedUncertainty must be >= 0');
  }
  if (
    config.maxChainLength !== undefined &&
    !(
      Number.isInteger(config.maxChainLength) && config.maxChainLength >= 1
    )
  ) {
    throw new Error('maxChainLength must be a positive integer');
  }
  if (input.requiredQuantities !== undefined) {
    checkQuantities(input.requiredQuantities, 'requiredQuantities');
  }
  if (input.requiredLevels !== undefined) {
    checkLevels(input.requiredLevels, 'requiredLevels');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');

  const seenIds = new Set<string>();
  let compromised = false;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) {
      throw new Error(`foreign source unit: ${u.recordId}`);
    }
    if (seenIds.has(u.recordId)) {
      throw new Error(`duplicate recordId: ${u.recordId}`);
    }
    seenIds.add(u.recordId);
    if (!STATUSES.includes(u.claimedStatus)) {
      throw new Error(`unknown claimedStatus: ${u.recordId}`);
    }
    if (u.links.length === 0) {
      throw new Error(`empty links: ${u.recordId}`);
    }
    const seenLevels = new Set<SourceTraceabilityLevel>();
    for (const link of u.links) {
      if (!LEVELS.includes(link.level)) {
        throw new Error(`unknown link level: ${u.recordId}`);
      }
      if (seenLevels.has(link.level)) {
        throw new Error(`duplicate link level: ${u.recordId}`);
      }
      seenLevels.add(link.level);
      if (!link.ref) throw new Error(`link missing ref: ${u.recordId}`);
      if (
        link.uncertainty !== undefined &&
        !(Number.isFinite(link.uncertainty) && link.uncertainty >= 0)
      ) {
        throw new Error(`bad link uncertainty: ${u.recordId}`);
      }
    }
    checkQuantities(u.quantities, u.recordId);
    checkQuantities(u.tracedQuantities, u.recordId);
    for (const q of u.tracedQuantities) {
      if (!u.quantities.includes(q)) {
        throw new Error(
          `traced quantity outside claimed quantities: ${u.recordId}`,
        );
      }
    }
    if (u.reducedQuantities !== undefined) {
      checkQuantities(u.reducedQuantities, u.recordId);
      for (const q of u.reducedQuantities) {
        if (!u.quantities.includes(q)) {
          throw new Error(
            `reduced quantity outside original quantities: ${u.recordId}`,
          );
        }
      }
      if (u.reducedQuantities.length >= u.quantities.length) {
        throw new Error(
          `reduced quantities not smaller than original: ${u.recordId}`,
        );
      }
    }
    if (!DIGEST_RE.test(u.subjectDigest)) {
      throw new Error(`bad subject digest: ${u.recordId}`);
    }
    if (u.observedSubjectDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedSubjectDigest)) {
        throw new Error(`bad observed subject digest: ${u.recordId}`);
      }
      if (
        u.observedSubjectDigest.toLowerCase() !==
        u.subjectDigest.toLowerCase()
      ) {
        compromised = true;
      }
    }
    const issued = Date.parse(u.issuedAt);
    const expires = Date.parse(u.expiresAt);
    if (!Number.isFinite(issued)) {
      throw new Error(`bad issuedAt: ${u.recordId}`);
    }
    if (!Number.isFinite(expires)) {
      throw new Error(`bad expiresAt: ${u.recordId}`);
    }
    if (issued > nowMs) {
      throw new Error(`issuedAt in future: ${u.recordId}`);
    }
    if (expires <= issued) {
      throw new Error(`expiresAt not after issuedAt: ${u.recordId}`);
    }
    if (u.lastReviewedAt !== undefined) {
      const c = Date.parse(u.lastReviewedAt);
      if (!Number.isFinite(c)) {
        throw new Error(`bad lastReviewedAt: ${u.recordId}`);
      }
      if (c > nowMs) {
        throw new Error(`lastReviewedAt in future: ${u.recordId}`);
      }
      if (c < issued) {
        throw new Error(`lastReviewedAt before issuedAt: ${u.recordId}`);
      }
    }
  }

  let validCount = 0;
  let expiredCount = 0;
  let selfRegisteredCount = 0;
  let noAnchorCount = 0;
  let brokenChainCount = 0;
  let invalidCount = 0;
  let untracedCount = 0;
  let uncertaintyExcessCount = 0;
  let chainTooLongCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let scopeReducedCount = 0;
  let conditionalCount = 0;
  let reviewOverdueCount = 0;
  let renewalDueCount = 0;
  const findings: SourceTraceabilityFinding[] = [];
  const covered = new Set<SourceTraceabilityQuantity>();

  for (const u of input.units) {
    const issues: string[] = [];
    const self =
      u.registrarId === input.sourceOwnerId ||
      u.registrarId === u.measurerId;
    const hasAnchor = !!u.anchorRef;
    const expired = Date.parse(u.expiresAt) <= nowMs;
    const presentLevels = LEVELS.filter((l) =>
      u.links.some((link) => link.level === l),
    );
    const missingLevels = (input.requiredLevels ?? []).filter(
      (l) => !presentLevels.includes(l),
    );
    const effectiveQuantities =
      u.claimedStatus === 'scope-reduced' && u.reducedQuantities
        ? u.reducedQuantities
        : u.quantities;
    const untracedQuantities = effectiveQuantities.filter(
      (q) => !u.tracedQuantities.includes(q),
    );
    const combinedUncertainty = u.links.every(
      (link) => link.uncertainty !== undefined,
    )
      ? Math.sqrt(
          u.links.reduce(
            (sum, link) => sum + (link.uncertainty as number) ** 2,
            0,
          ),
        )
      : null;
    const live =
      u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced';
    const uncertaintyExcess =
      live &&
      config.maxCombinedUncertainty !== undefined &&
      combinedUncertainty !== null &&
      combinedUncertainty > config.maxCombinedUncertainty;
    const chainTooLong =
      live &&
      config.maxChainLength !== undefined &&
      u.links.length > config.maxChainLength;

    let invalid = false;
    if (live) {
      if (!u.chainDefinitionRef || !u.uncertaintyBudgetRef) invalid = true;
      if (
        u.claimedStatus === 'scope-reduced' &&
        (!u.reductionRef || !u.reducedQuantities)
      ) {
        invalid = true;
      }
    } else if (u.claimedStatus === 'suspended') {
      if (!u.suspensionRef) invalid = true;
    } else if (!u.withdrawalRef) {
      invalid = true;
    }

    if (self) {
      issues.push('self-registered');
      selfRegisteredCount += 1;
    }
    if (!hasAnchor) {
      issues.push('no-anchor');
      noAnchorCount += 1;
    }
    if (live && missingLevels.length > 0) {
      issues.push('broken-chain');
      brokenChainCount += 1;
    }
    if (expired) {
      issues.push('expired');
      expiredCount += 1;
    }
    if (invalid) {
      issues.push('invalid-chain');
      invalidCount += 1;
    }
    if (live && untracedQuantities.length > 0) {
      issues.push('untraced-quantity');
      untracedCount += 1;
    }
    if (uncertaintyExcess) {
      issues.push('uncertainty-excess');
      uncertaintyExcessCount += 1;
    }
    if (chainTooLong) {
      issues.push('chain-too-long');
      chainTooLongCount += 1;
    }
    if (!invalid && u.claimedStatus === 'suspended') {
      issues.push('suspended');
      suspendedCount += 1;
    }
    if (!invalid && u.claimedStatus === 'withdrawn') {
      issues.push('withdrawn');
      withdrawnCount += 1;
    }
    if (!invalid && u.claimedStatus === 'scope-reduced') {
      issues.push('scope-reduced');
      scopeReducedCount += 1;
    }

    const counts =
      !self &&
      hasAnchor &&
      missingLevels.length === 0 &&
      !expired &&
      !invalid &&
      untracedQuantities.length === 0 &&
      !uncertaintyExcess &&
      !chainTooLong &&
      live;
    if (counts) {
      validCount += 1;
      for (const q of effectiveQuantities) covered.add(q);
      if (u.conditionsRef) {
        issues.push('conditional');
        conditionalCount += 1;
      }
      if (config.reviewIntervalMs !== undefined) {
        const overdue =
          u.lastReviewedAt === undefined ||
          nowMs - Date.parse(u.lastReviewedAt) > config.reviewIntervalMs;
        if (overdue) {
          issues.push('review-overdue');
          reviewOverdueCount += 1;
        }
      }
      if (
        config.renewalWindowMs !== undefined &&
        Date.parse(u.expiresAt) - nowMs <= config.renewalWindowMs
      ) {
        issues.push('renewal-due');
        renewalDueCount += 1;
      }
    }
    findings.push({
      recordId: u.recordId,
      registrarId: u.registrarId,
      measurerId: u.measurerId,
      claimedStatus: u.claimedStatus,
      countsAsValid: counts,
      chainLength: u.links.length,
      presentLevels,
      missingLevels,
      effectiveQuantities,
      untracedQuantities,
      combinedUncertainty,
      issues,
    });
  }

  const unitCount = input.units.length;
  const coveredQuantities = QUANTITIES.filter((q) => covered.has(q));
  const missingQuantities = (input.requiredQuantities ?? []).filter(
    (q) => !covered.has(q),
  );
  const expiredRatio = unitCount === 0 ? null : expiredCount / unitCount;
  const declaredValidTotalMatches =
    input.declaredValidTotal === undefined
      ? null
      : input.declaredValidTotal === validCount;
  const declaredQuantityTotalMatches =
    input.declaredQuantityTotal === undefined
      ? null
      : input.declaredQuantityTotal === coveredQuantities.length;

  const minUnits = config.minUnits ?? 1;
  const insufficient =
    unitCount < minUnits ||
    input.requiredQuantities === undefined ||
    input.requiredLevels === undefined;
  const expiredExcess =
    config.maxExpiredRatio !== undefined &&
    expiredRatio !== null &&
    expiredRatio > config.maxExpiredRatio;

  let verdict: SourceTraceabilityVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfRegisteredCount > 0) verdict = 'self-registered';
  else if (noAnchorCount > 0) verdict = 'no-anchor';
  else if (brokenChainCount > 0) verdict = 'broken-chain';
  else if (invalidCount > 0) verdict = 'invalid-chain';
  else if (untracedCount > 0) verdict = 'untraced-quantity';
  else if (uncertaintyExcessCount > 0) verdict = 'uncertainty-excess';
  else if (chainTooLongCount > 0) verdict = 'chain-too-long';
  else if (suspendedCount > 0) verdict = 'suspended';
  else if (withdrawnCount > 0) verdict = 'withdrawn';
  else if (missingQuantities.length > 0) verdict = 'quantity-gap';
  else if (scopeReducedCount > 0) verdict = 'scope-reduced';
  else if (reviewOverdueCount > 0) verdict = 'review-overdue';
  else if (expiredExcess) verdict = 'expired-excess';
  else if (conditionalCount > 0) verdict = 'conditional';
  else if (renewalDueCount > 0) verdict = 'renewal-due';
  else if (
    declaredValidTotalMatches === false ||
    declaredQuantityTotalMatches === false
  ) {
    verdict = 'total-mismatch';
  }

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    verdict,
    unitCount,
    validCount,
    expiredCount,
    selfRegisteredCount,
    noAnchorCount,
    brokenChainCount,
    invalidCount,
    untracedCount,
    uncertaintyExcessCount,
    chainTooLongCount,
    suspendedCount,
    withdrawnCount,
    scopeReducedCount,
    conditionalCount,
    reviewOverdueCount,
    renewalDueCount,
    expiredRatio,
    coveredQuantities,
    missingQuantities,
    findings,
    declaredValidTotalMatches,
    declaredQuantityTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceTraceabilityClean(
  report: SourceTraceabilityReport,
): void {
  if (!report.passed) {
    throw new Error(`source traceability not clean: ${report.verdict}`);
  }
}
