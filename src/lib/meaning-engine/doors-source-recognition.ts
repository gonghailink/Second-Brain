// 意义引擎源承认口径 · 真接线新功能片 (liudi-new-s2w148-1225, 2026-12-25)
//
// 管"承认认可机构的那一层承认本身还算不算数":与
// 认可分工——认可管认可决定、认可机构有没有承认
// 指针,本片管承认决定本身——承认方独不独立(不与
// 被承认的认可机构/源主同体)、互认协议在不在、同
// 行评审做没做、承认辖区覆没覆盖、复评跟没跟上、
// 有没有被暂停/撤销/缩小辖区;不拿自认/无协议/无
// 同行评审/过期/暂停的承认冒充有效承认,更不拿承
// 认齐全冒充源为真。协议与评审只登记指针,本片不
// 查外部登记簿、不冒充已核验机构资质。
// - 独立与协议先行:recognitionBodyId 与
//   accreditorId 或 sourceOwnerId 相同判
//   self-recognized 自认不采信;承认须 agreementRef
//   (互认协议)齐全,缺失判 no-agreement,不计入有
//   效承认。
// - 辖区必须注入:requiredJurisdictions 未注入判
//   insufficient-data 不垫判定;有效承认辖区并集缺
//   一逐类点名 jurisdiction-gap。
// - 逐件效力重算:active 须 decisionRef(承认决定)
//   与 equivalenceRef(等效性评估)齐全,缺一
//   invalid-recognition;同行评审 peerEvaluationRef
//   缺失判 peer-evaluation-missing 不计有效(没被同
//   行亲眼评过的承认不算数);附条件(conditionsRef)
//   有效承认判 conditional 不冒充无条件;suspended
//   须 suspensionRef、withdrawn 须 withdrawalRef、
//   jurisdiction-reduced 须 reductionRef,无依据
//   invalid,有依据的不计有效并逐件点名;
//   jurisdiction-reduced 的现行辖区以
//   reducedJurisdictions 为准(须为原辖区真子集,
//   否则直接抛),缩小后覆盖按缩小辖区算。
// - 时效与复评:expiresAt<=issuedAt 直接抛;已过期
//   不计有效逐件点名 expired,过期占比分母零恒
//   null、超 maxExpiredRatio(可配)判
//   expired-excess、未注入不判定;复评间隔
//   reevaluationIntervalMs 注入时,有效承认缺
//   lastReevaluationAt 或距 now 超间隔判
//   reevaluation-overdue,未注入不判定;续承认窗
//   renewalWindowMs 注入时临近到期判 renewal-due,
//   未注入不判定。
// - 摘要绑定:subjectDigest/observedSubjectDigest
//   须 64 位十六进制,坏形直接抛;实查与承认绑定
//   摘要不符判 compromised 优先一切——承认的是另
//   一件东西,承认作废。
// - 声明对账:declaredValidTotal/
//   declaredJurisdictionTotal 注入时逐数对版(有效
//   件数/有效辖区并集数),不等判 total-mismatch,
//   未注入恒 null。
// - issuedAt 未来直接抛;件数低于 minUnits(可配)
//   或空批判 insufficient-data。异源混入/重复
//   recognitionId/未知辖区/未知状态直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常但 fetchAllowed 恒 false、passed 恒
//   false、断言恒抛。
// - 本片只判读承认不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进承认账冒充实测。

export type SourceRecognitionJurisdiction =
  | 'domestic'
  | 'regional'
  | 'international'
  | 'sectoral'
  | 'bilateral'
  | 'multilateral';

export type SourceRecognitionStatus =
  | 'active'
  | 'suspended'
  | 'withdrawn'
  | 'jurisdiction-reduced';

export interface SourceRecognitionUnit {
  recognitionId: string;
  sourceId: string;
  /** 被承认的认可机构。 */
  accreditorId: string;
  /** 发承认的承认方(上级/同行互认体)。 */
  recognitionBodyId: string;
  /** 互认协议指针;只登记不查登记簿。 */
  agreementRef?: string;
  jurisdictions: SourceRecognitionJurisdiction[];
  /** jurisdiction-reduced 时的现行辖区,须为 jurisdictions 真子集。 */
  reducedJurisdictions?: SourceRecognitionJurisdiction[];
  claimedStatus: SourceRecognitionStatus;
  /** 承认绑定的被承认对象摘要。 */
  subjectDigest: string;
  observedSubjectDigest?: string;
  /** 承认决定指针。 */
  decisionRef?: string;
  /** 等效性评估指针。 */
  equivalenceRef?: string;
  /** 同行评审指针:同行亲眼评过的记录。 */
  peerEvaluationRef?: string;
  conditionsRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  reductionRef?: string;
  issuedAt: string;
  expiresAt: string;
  lastReevaluationAt?: string;
}

export interface SourceRecognitionInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceRecognitionUnit[];
  requiredJurisdictions?: SourceRecognitionJurisdiction[];
  declaredValidTotal?: number;
  declaredJurisdictionTotal?: number;
  now: string;
}

export interface SourceRecognitionConfig {
  reevaluationIntervalMs?: number;
  renewalWindowMs?: number;
  maxExpiredRatio?: number;
  minUnits?: number;
  enabled?: boolean;
}

export type SourceRecognitionVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'self-recognized'
  | 'no-agreement'
  | 'invalid-recognition'
  | 'peer-evaluation-missing'
  | 'suspended'
  | 'withdrawn'
  | 'jurisdiction-reduced'
  | 'jurisdiction-gap'
  | 'reevaluation-overdue'
  | 'expired-excess'
  | 'conditional'
  | 'renewal-due'
  | 'total-mismatch'
  | 'clean';

export interface SourceRecognitionFinding {
  recognitionId: string;
  accreditorId: string;
  recognitionBodyId: string;
  claimedStatus: SourceRecognitionStatus;
  countsAsValid: boolean;
  effectiveJurisdictions: SourceRecognitionJurisdiction[];
  issues: string[];
}

export interface SourceRecognitionReport {
  sourceId: string;
  verdict: SourceRecognitionVerdict;
  unitCount: number;
  validCount: number;
  expiredCount: number;
  selfRecognizedCount: number;
  noAgreementCount: number;
  invalidCount: number;
  peerEvaluationMissingCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  jurisdictionReducedCount: number;
  conditionalCount: number;
  reevaluationOverdueCount: number;
  renewalDueCount: number;
  expiredRatio: number | null;
  coveredJurisdictions: SourceRecognitionJurisdiction[];
  missingJurisdictions: SourceRecognitionJurisdiction[];
  findings: SourceRecognitionFinding[];
  declaredValidTotalMatches: boolean | null;
  declaredJurisdictionTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const JURISDICTIONS: SourceRecognitionJurisdiction[] = [
  'domestic',
  'regional',
  'international',
  'sectoral',
  'bilateral',
  'multilateral',
];
const STATUSES: SourceRecognitionStatus[] = [
  'active',
  'suspended',
  'withdrawn',
  'jurisdiction-reduced',
];

function checkJurisdictions(
  jurisdictions: SourceRecognitionJurisdiction[],
  id: string,
): void {
  if (jurisdictions.length === 0) throw new Error(`empty jurisdictions: ${id}`);
  for (const j of jurisdictions) {
    if (!JURISDICTIONS.includes(j)) throw new Error(`unknown jurisdiction: ${id}`);
  }
  if (new Set(jurisdictions).size !== jurisdictions.length) {
    throw new Error(`duplicate jurisdiction: ${id}`);
  }
}

export function assessSourceRecognition(
  input: SourceRecognitionInput,
  config: SourceRecognitionConfig = {},
): SourceRecognitionReport {
  if (
    config.maxExpiredRatio !== undefined &&
    !(config.maxExpiredRatio >= 0 && config.maxExpiredRatio <= 1)
  ) {
    throw new Error('maxExpiredRatio must be in [0,1]');
  }
  if (input.requiredJurisdictions !== undefined) {
    checkJurisdictions(input.requiredJurisdictions, 'requiredJurisdictions');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');

  const seenIds = new Set<string>();
  let compromised = false;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) {
      throw new Error(`foreign source unit: ${u.recognitionId}`);
    }
    if (seenIds.has(u.recognitionId)) {
      throw new Error(`duplicate recognitionId: ${u.recognitionId}`);
    }
    seenIds.add(u.recognitionId);
    if (!STATUSES.includes(u.claimedStatus)) {
      throw new Error(`unknown claimedStatus: ${u.recognitionId}`);
    }
    checkJurisdictions(u.jurisdictions, u.recognitionId);
    if (u.reducedJurisdictions !== undefined) {
      checkJurisdictions(u.reducedJurisdictions, u.recognitionId);
      for (const j of u.reducedJurisdictions) {
        if (!u.jurisdictions.includes(j)) {
          throw new Error(
            `reduced jurisdiction outside original jurisdictions: ${u.recognitionId}`,
          );
        }
      }
      if (u.reducedJurisdictions.length >= u.jurisdictions.length) {
        throw new Error(
          `reduced jurisdictions not smaller than original: ${u.recognitionId}`,
        );
      }
    }
    if (!DIGEST_RE.test(u.subjectDigest)) {
      throw new Error(`bad subject digest: ${u.recognitionId}`);
    }
    if (u.observedSubjectDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedSubjectDigest)) {
        throw new Error(`bad observed subject digest: ${u.recognitionId}`);
      }
      if (u.observedSubjectDigest.toLowerCase() !== u.subjectDigest.toLowerCase()) {
        compromised = true;
      }
    }
    const issued = Date.parse(u.issuedAt);
    const expires = Date.parse(u.expiresAt);
    if (!Number.isFinite(issued)) throw new Error(`bad issuedAt: ${u.recognitionId}`);
    if (!Number.isFinite(expires)) throw new Error(`bad expiresAt: ${u.recognitionId}`);
    if (issued > nowMs) throw new Error(`issuedAt in future: ${u.recognitionId}`);
    if (expires <= issued) {
      throw new Error(`expiresAt not after issuedAt: ${u.recognitionId}`);
    }
    if (u.lastReevaluationAt !== undefined) {
      const re = Date.parse(u.lastReevaluationAt);
      if (!Number.isFinite(re)) {
        throw new Error(`bad lastReevaluationAt: ${u.recognitionId}`);
      }
      if (re > nowMs) throw new Error(`lastReevaluationAt in future: ${u.recognitionId}`);
      if (re < issued) {
        throw new Error(`lastReevaluationAt before issuedAt: ${u.recognitionId}`);
      }
    }
  }

  let validCount = 0;
  let expiredCount = 0;
  let selfRecognizedCount = 0;
  let noAgreementCount = 0;
  let invalidCount = 0;
  let peerEvaluationMissingCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let jurisdictionReducedCount = 0;
  let conditionalCount = 0;
  let reevaluationOverdueCount = 0;
  let renewalDueCount = 0;
  const findings: SourceRecognitionFinding[] = [];
  const covered = new Set<SourceRecognitionJurisdiction>();

  for (const u of input.units) {
    const issues: string[] = [];
    const self =
      u.recognitionBodyId === u.accreditorId ||
      u.recognitionBodyId === input.sourceOwnerId;
    const hasAgreement = !!u.agreementRef;
    const expired = Date.parse(u.expiresAt) <= nowMs;

    let invalid = false;
    if (u.claimedStatus === 'active' || u.claimedStatus === 'jurisdiction-reduced') {
      if (!u.decisionRef || !u.equivalenceRef) invalid = true;
      if (
        u.claimedStatus === 'jurisdiction-reduced' &&
        (!u.reductionRef || !u.reducedJurisdictions)
      ) {
        invalid = true;
      }
    } else if (u.claimedStatus === 'suspended') {
      if (!u.suspensionRef) invalid = true;
    } else if (!u.withdrawalRef) {
      invalid = true;
    }
    const peerMissing =
      (u.claimedStatus === 'active' || u.claimedStatus === 'jurisdiction-reduced') &&
      !u.peerEvaluationRef;

    if (self) {
      issues.push('self-recognized');
      selfRecognizedCount += 1;
    }
    if (!hasAgreement) {
      issues.push('no-agreement');
      noAgreementCount += 1;
    }
    if (expired) {
      issues.push('expired');
      expiredCount += 1;
    }
    if (invalid) {
      issues.push('invalid-recognition');
      invalidCount += 1;
    }
    if (peerMissing) {
      issues.push('peer-evaluation-missing');
      peerEvaluationMissingCount += 1;
    }
    if (!invalid && u.claimedStatus === 'suspended') {
      issues.push('suspended');
      suspendedCount += 1;
    }
    if (!invalid && u.claimedStatus === 'withdrawn') {
      issues.push('withdrawn');
      withdrawnCount += 1;
    }
    if (!invalid && u.claimedStatus === 'jurisdiction-reduced') {
      issues.push('jurisdiction-reduced');
      jurisdictionReducedCount += 1;
    }

    const effectiveJurisdictions =
      u.claimedStatus === 'jurisdiction-reduced' && u.reducedJurisdictions
        ? u.reducedJurisdictions
        : u.jurisdictions;
    const counts =
      !self &&
      hasAgreement &&
      !expired &&
      !invalid &&
      !peerMissing &&
      (u.claimedStatus === 'active' || u.claimedStatus === 'jurisdiction-reduced');
    if (counts) {
      validCount += 1;
      for (const j of effectiveJurisdictions) covered.add(j);
      if (u.conditionsRef) {
        issues.push('conditional');
        conditionalCount += 1;
      }
      if (config.reevaluationIntervalMs !== undefined) {
        const overdue =
          u.lastReevaluationAt === undefined ||
          nowMs - Date.parse(u.lastReevaluationAt) > config.reevaluationIntervalMs;
        if (overdue) {
          issues.push('reevaluation-overdue');
          reevaluationOverdueCount += 1;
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
      recognitionId: u.recognitionId,
      accreditorId: u.accreditorId,
      recognitionBodyId: u.recognitionBodyId,
      claimedStatus: u.claimedStatus,
      countsAsValid: counts,
      effectiveJurisdictions,
      issues,
    });
  }

  const unitCount = input.units.length;
  const coveredJurisdictions = JURISDICTIONS.filter((j) => covered.has(j));
  const missingJurisdictions = (input.requiredJurisdictions ?? []).filter(
    (j) => !covered.has(j),
  );
  const expiredRatio = unitCount === 0 ? null : expiredCount / unitCount;
  const declaredValidTotalMatches =
    input.declaredValidTotal === undefined
      ? null
      : input.declaredValidTotal === validCount;
  const declaredJurisdictionTotalMatches =
    input.declaredJurisdictionTotal === undefined
      ? null
      : input.declaredJurisdictionTotal === coveredJurisdictions.length;

  const minUnits = config.minUnits ?? 1;
  const insufficient = unitCount < minUnits || input.requiredJurisdictions === undefined;
  const expiredExcess =
    config.maxExpiredRatio !== undefined &&
    expiredRatio !== null &&
    expiredRatio > config.maxExpiredRatio;

  let verdict: SourceRecognitionVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfRecognizedCount > 0) verdict = 'self-recognized';
  else if (noAgreementCount > 0) verdict = 'no-agreement';
  else if (invalidCount > 0) verdict = 'invalid-recognition';
  else if (peerEvaluationMissingCount > 0) verdict = 'peer-evaluation-missing';
  else if (suspendedCount > 0) verdict = 'suspended';
  else if (withdrawnCount > 0) verdict = 'withdrawn';
  else if (missingJurisdictions.length > 0) verdict = 'jurisdiction-gap';
  else if (jurisdictionReducedCount > 0) verdict = 'jurisdiction-reduced';
  else if (reevaluationOverdueCount > 0) verdict = 'reevaluation-overdue';
  else if (expiredExcess) verdict = 'expired-excess';
  else if (conditionalCount > 0) verdict = 'conditional';
  else if (renewalDueCount > 0) verdict = 'renewal-due';
  else if (
    declaredValidTotalMatches === false ||
    declaredJurisdictionTotalMatches === false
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
    selfRecognizedCount,
    noAgreementCount,
    invalidCount,
    peerEvaluationMissingCount,
    suspendedCount,
    withdrawnCount,
    jurisdictionReducedCount,
    conditionalCount,
    reevaluationOverdueCount,
    renewalDueCount,
    expiredRatio,
    coveredJurisdictions,
    missingJurisdictions,
    findings,
    declaredValidTotalMatches,
    declaredJurisdictionTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceRecognitionClean(report: SourceRecognitionReport): void {
  if (!report.passed) throw new Error(`source recognition not clean: ${report.verdict}`);
}
