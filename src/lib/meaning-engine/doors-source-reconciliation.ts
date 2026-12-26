// 意义引擎源对账口径 · 真接线新功能片 (liudi-new-s2w142-1225, 2026-12-25)
//
// 管"一个源的数与账本的数逐件对不对得上、差异怎样处置、
// 总账差多少":与去重分工——去重管两件是不是同一件,本片
// 管同一件在两边记的数一不一致;与连接分工——连接管记录
// 配不配得上,本片管配上之后金额/计数对不对平;与证据
// 分工——证据管指针在不在,本片管两边实数差不差。
// 不拿总数对平冒充逐件对平(正负相抵会藏差异),更不拿
// 对账干净冒充源本身为真。
// - 逐件重算对版:每件 keyDigest 唯一,sourceAmount 与
//   ledgerAmount 各可为 null(该边缺件)但不得双缺;
//   双有且差在 tolerance 内判 matched,超差判
//   amount-mismatch,单缺判 missing-in-ledger /
//   missing-in-source。声称 claimedStatus 与重算不符
//   逐件点名 claim-mismatch。tolerance 必须注入,
//   未注入判 insufficient-data 不垫判定——没容差的
//   "基本对平"是凭感觉放行;容差须 >=0。
// - 差异有账:非 matched 件无 investigateRef 逐件点名
//   unhandled-difference——对出差异装没看见恒挡;
//   有调查指针的差异如实计数不冒充已对平,verdict
//   仍报 differences-open,不下 clean。
// - 总账如实报:sourceTotal/ledgerTotal/差额/绝对差
//   合计/逐件差额绝对值合计分开报,正负相抵藏不住:
//   净差为零但逐件绝对差大于零照样 differences-open。
//   差异占比=逐件绝对差合计/两边总额较大者,分母零
//   恒 null;超 maxDifferenceRatio(可配)判
//   difference-excess,未注入不判定。
// - 声明对账:declaredSourceTotal/declaredLedgerTotal/
//   declaredMatchedTotal 注入时逐数对版,不等点名
//   total-mismatch,未注入恒 null。
// - 摘要实查:contentDigest 须 64 位十六进制,坏形
//   直接抛;observedContentDigest 不符判 compromised
//   优先一切。detectedAt 未来直接抛;最新判定距 now
//   超 staleMs(可配)判 stale。单位数低于 minUnits
//   (可配)或空批判 insufficient-data。异源混入/
//   重复 itemId/重复 keyDigest/非有限金额直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常但 fetchAllowed 恒 false、passed 恒
//   false、断言恒抛。
// - 本片只判读对账不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进对账账冒充实测。

export type SourceReconciliationStatus =
  | 'matched'
  | 'amount-mismatch'
  | 'missing-in-ledger'
  | 'missing-in-source';

export interface SourceReconciliationUnit {
  itemId: string;
  sourceId: string;
  keyDigest: string;
  contentDigest: string;
  observedContentDigest?: string;
  /** 源边金额/计数;null=源边缺件。 */
  sourceAmount: number | null;
  /** 账本边金额/计数;null=账本边缺件。 */
  ledgerAmount: number | null;
  claimedStatus: SourceReconciliationStatus;
  /** 非 matched 件必填调查指针。 */
  investigateRef?: string;
  detectedAt: string;
  evidenceRef: string;
}

export interface SourceReconciliationInput {
  sourceId: string;
  units: SourceReconciliationUnit[];
  /** 逐件容差;未注入不判定。 */
  tolerance?: number;
  declaredSourceTotal?: number;
  declaredLedgerTotal?: number;
  declaredMatchedTotal?: number;
  now: string;
}

export interface SourceReconciliationConfig {
  maxDifferenceRatio?: number;
  staleMs?: number;
  minUnits?: number;
  enabled?: boolean;
}

export type SourceReconciliationVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'claim-mismatch'
  | 'unhandled-difference'
  | 'differences-open'
  | 'difference-excess'
  | 'total-mismatch'
  | 'stale'
  | 'clean';

export interface SourceReconciliationFinding {
  itemId: string;
  recomputedStatus: SourceReconciliationStatus;
  difference: number | null;
  issues: string[];
}

export interface SourceReconciliationReport {
  sourceId: string;
  verdict: SourceReconciliationVerdict;
  unitCount: number;
  matchedCount: number;
  amountMismatchCount: number;
  missingInLedgerCount: number;
  missingInSourceCount: number;
  sourceTotal: number;
  ledgerTotal: number;
  netDifference: number;
  absoluteDifferenceTotal: number;
  differenceRatio: number | null;
  findings: SourceReconciliationFinding[];
  declaredSourceTotalMatches: boolean | null;
  declaredLedgerTotalMatches: boolean | null;
  declaredMatchedTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const STATUSES: SourceReconciliationStatus[] = [
  'matched',
  'amount-mismatch',
  'missing-in-ledger',
  'missing-in-source',
];

export function assessSourceReconciliation(
  input: SourceReconciliationInput,
  config: SourceReconciliationConfig = {},
): SourceReconciliationReport {
  if (input.tolerance !== undefined && !(input.tolerance >= 0)) {
    throw new Error('tolerance must be >= 0');
  }
  if (
    config.maxDifferenceRatio !== undefined &&
    !(config.maxDifferenceRatio >= 0 && config.maxDifferenceRatio <= 1)
  ) {
    throw new Error('maxDifferenceRatio must be in [0,1]');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  let compromised = false;
  let latestMs = -Infinity;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error(`foreign source unit: ${u.itemId}`);
    if (seenIds.has(u.itemId)) throw new Error(`duplicate itemId: ${u.itemId}`);
    seenIds.add(u.itemId);
    const key = u.keyDigest.toLowerCase();
    if (seenKeys.has(key)) throw new Error(`duplicate keyDigest: ${u.itemId}`);
    seenKeys.add(key);
    if (!DIGEST_RE.test(u.keyDigest) || !DIGEST_RE.test(u.contentDigest)) {
      throw new Error(`bad digest shape: ${u.itemId}`);
    }
    if (u.observedContentDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedContentDigest)) throw new Error(`bad observed digest: ${u.itemId}`);
      if (u.observedContentDigest.toLowerCase() !== u.contentDigest.toLowerCase()) compromised = true;
    }
    if (!STATUSES.includes(u.claimedStatus)) throw new Error(`unknown claimedStatus: ${u.itemId}`);
    if (u.sourceAmount === null && u.ledgerAmount === null) {
      throw new Error(`both sides missing: ${u.itemId}`);
    }
    for (const v of [u.sourceAmount, u.ledgerAmount]) {
      if (v !== null && !Number.isFinite(v)) throw new Error(`non-finite amount: ${u.itemId}`);
    }
    const t = Date.parse(u.detectedAt);
    if (!Number.isFinite(t)) throw new Error(`bad detectedAt: ${u.itemId}`);
    if (t > nowMs) throw new Error(`detectedAt in future: ${u.itemId}`);
    if (t > latestMs) latestMs = t;
  }

  const tolerance = input.tolerance ?? 0;
  let matchedCount = 0;
  let amountMismatchCount = 0;
  let missingInLedgerCount = 0;
  let missingInSourceCount = 0;
  let sourceTotal = 0;
  let ledgerTotal = 0;
  let absoluteDifferenceTotal = 0;
  let claimMismatch = false;
  let unhandled = false;
  const findings: SourceReconciliationFinding[] = [];

  for (const u of input.units) {
    let status: SourceReconciliationStatus;
    let difference: number | null = null;
    if (u.sourceAmount !== null) sourceTotal += u.sourceAmount;
    if (u.ledgerAmount !== null) ledgerTotal += u.ledgerAmount;
    if (u.sourceAmount === null) {
      status = 'missing-in-source';
      missingInSourceCount += 1;
      absoluteDifferenceTotal += Math.abs(u.ledgerAmount as number);
    } else if (u.ledgerAmount === null) {
      status = 'missing-in-ledger';
      missingInLedgerCount += 1;
      absoluteDifferenceTotal += Math.abs(u.sourceAmount);
    } else {
      difference = u.sourceAmount - u.ledgerAmount;
      absoluteDifferenceTotal += Math.abs(difference);
      if (Math.abs(difference) <= tolerance) {
        status = 'matched';
        matchedCount += 1;
      } else {
        status = 'amount-mismatch';
        amountMismatchCount += 1;
      }
    }
    const issues: string[] = [];
    if (u.claimedStatus !== status) {
      issues.push('claim-mismatch');
      claimMismatch = true;
    }
    if (status !== 'matched' && !u.investigateRef) {
      issues.push('unhandled-difference');
      unhandled = true;
    }
    findings.push({ itemId: u.itemId, recomputedStatus: status, difference, issues });
  }

  const unitCount = input.units.length;
  const netDifference = sourceTotal - ledgerTotal;
  const denominator = Math.max(Math.abs(sourceTotal), Math.abs(ledgerTotal));
  const differenceRatio = denominator === 0 ? null : absoluteDifferenceTotal / denominator;
  const declaredSourceTotalMatches =
    input.declaredSourceTotal === undefined ? null : input.declaredSourceTotal === sourceTotal;
  const declaredLedgerTotalMatches =
    input.declaredLedgerTotal === undefined ? null : input.declaredLedgerTotal === ledgerTotal;
  const declaredMatchedTotalMatches =
    input.declaredMatchedTotal === undefined ? null : input.declaredMatchedTotal === matchedCount;
  const minUnits = config.minUnits ?? 2;
  const insufficient = unitCount < minUnits || input.tolerance === undefined;
  const differencesOpen =
    amountMismatchCount + missingInLedgerCount + missingInSourceCount > 0;
  const excess =
    config.maxDifferenceRatio !== undefined &&
    differenceRatio !== null &&
    differenceRatio > config.maxDifferenceRatio;
  const stale =
    config.staleMs !== undefined && unitCount > 0 && nowMs - latestMs > config.staleMs;

  let verdict: SourceReconciliationVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (claimMismatch) verdict = 'claim-mismatch';
  else if (unhandled) verdict = 'unhandled-difference';
  else if (excess) verdict = 'difference-excess';
  else if (differencesOpen) verdict = 'differences-open';
  else if (
    declaredSourceTotalMatches === false ||
    declaredLedgerTotalMatches === false ||
    declaredMatchedTotalMatches === false
  ) {
    verdict = 'total-mismatch';
  } else if (stale) verdict = 'stale';

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    verdict,
    unitCount,
    matchedCount,
    amountMismatchCount,
    missingInLedgerCount,
    missingInSourceCount,
    sourceTotal,
    ledgerTotal,
    netDifference,
    absoluteDifferenceTotal,
    differenceRatio,
    findings,
    declaredSourceTotalMatches,
    declaredLedgerTotalMatches,
    declaredMatchedTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceReconciliationClean(report: SourceReconciliationReport): void {
  if (!report.passed) throw new Error(`source reconciliation not clean: ${report.verdict}`);
}
