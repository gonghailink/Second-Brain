// 意义引擎源认可口径 · 真接线新功能片 (liudi-new-s2w147-1225, 2026-12-25)
//
// 管"给认证机构发认可的认可本身还算不算数":与
// 认证分工——认证管证书效力、机构有没有认可指针,
// 本片管认可决定本身——认可机构独不独立(不与被
// 认可的认证机构/源主同体)、认可机构自身有没有
// 上级承认(承认指针未过期)、认可范围覆没覆盖、
// 见证评审做没做、监督跟没跟上、有没有被暂停/
// 撤销/缩小范围;不拿自认/无承认/过期/暂停的认可
// 冒充有效认可,更不拿认可齐全冒充源为真。认可与
// 承认只登记指针,本片不查外部登记簿、不冒充已核
// 验机构资质。
// - 独立与承认先行:accreditorId 与 certifierId 或
//   sourceOwnerId 相同判 self-accredited 自认不采
//   信;认可机构须 recognitionRef 且承认未过期
//   (recognitionExpiresAt>now),缺一判
//   unrecognized,不计入有效认可。
// - 范围必须注入:requiredScopes 未注入判
//   insufficient-data 不垫判定;有效认可范围并集缺
//   一逐类点名 scope-gap。
// - 逐件效力重算:active 须 accreditationRef 与
//   assessmentRef(评审报告)齐全,缺一
//   invalid-accreditation;见证评审
//   witnessAssessmentRef 缺失判 witness-missing
//   不计有效(没亲眼看过认证机构干活的认可不算
//   数);附条件(conditionsRef)有效认可判
//   conditional 不冒充无条件;suspended 须
//   suspensionRef、withdrawn 须 withdrawalRef、
//   scope-reduced 须 reductionRef,无依据 invalid,
//   有依据的不计有效并逐件点名;scope-reduced 的
//   现行范围以 reducedScopes 为准(须为原范围子集,
//   否则直接抛),缩小后覆盖按缩小范围算。
// - 时效与监督:expiresAt<=issuedAt 直接抛;已过期
//   不计有效逐件点名 expired,过期占比分母零恒
//   null、超 maxExpiredRatio(可配)判
//   expired-excess、未注入不判定;监督间隔
//   surveillanceIntervalMs 注入时,有效认可缺
//   lastSurveillanceAt 或距 now 超间隔判
//   surveillance-overdue,未注入不判定;续认可窗
//   renewalWindowMs 注入时临近到期判 renewal-due,
//   未注入不判定。
// - 摘要绑定:subjectDigest/observedSubjectDigest
//   须 64 位十六进制,坏形直接抛;实查与认可绑定
//   摘要不符判 compromised 优先一切——认可的是另
//   一件东西,认可作废。
// - 声明对账:declaredValidTotal/declaredScopeTotal
//   注入时逐数对版(有效件数/有效范围并集数),
//   不等判 total-mismatch,未注入恒 null。
// - issuedAt 未来直接抛;件数低于 minUnits(可配)
//   或空批判 insufficient-data。异源混入/重复
//   accreditationId/未知范围/未知状态直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常但 fetchAllowed 恒 false、passed 恒
//   false、断言恒抛。
// - 本片只判读认可不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进认可账冒充实测。

export type SourceAccreditationScope =
  | 'identity'
  | 'ownership'
  | 'license'
  | 'freshness'
  | 'integrity'
  | 'completeness';

export type SourceAccreditationStatus =
  | 'active'
  | 'suspended'
  | 'withdrawn'
  | 'scope-reduced';

export interface SourceAccreditationUnit {
  accreditationId: string;
  sourceId: string;
  /** 被认可的认证机构。 */
  certifierId: string;
  /** 发认可的认可机构。 */
  accreditorId: string;
  /** 认可机构的上级承认指针;只登记不查登记簿。 */
  recognitionRef?: string;
  recognitionExpiresAt?: string;
  scopes: SourceAccreditationScope[];
  /** scope-reduced 时的现行范围,须为 scopes 子集。 */
  reducedScopes?: SourceAccreditationScope[];
  claimedStatus: SourceAccreditationStatus;
  /** 认可绑定的被认可对象摘要。 */
  subjectDigest: string;
  observedSubjectDigest?: string;
  accreditationRef?: string;
  /** 评审报告指针。 */
  assessmentRef?: string;
  /** 见证评审指针:亲眼看认证机构干活的记录。 */
  witnessAssessmentRef?: string;
  conditionsRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  reductionRef?: string;
  issuedAt: string;
  expiresAt: string;
  lastSurveillanceAt?: string;
}

export interface SourceAccreditationInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceAccreditationUnit[];
  requiredScopes?: SourceAccreditationScope[];
  declaredValidTotal?: number;
  declaredScopeTotal?: number;
  now: string;
}

export interface SourceAccreditationConfig {
  surveillanceIntervalMs?: number;
  renewalWindowMs?: number;
  maxExpiredRatio?: number;
  minUnits?: number;
  enabled?: boolean;
}

export type SourceAccreditationVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'self-accredited'
  | 'unrecognized'
  | 'invalid-accreditation'
  | 'witness-missing'
  | 'suspended'
  | 'withdrawn'
  | 'scope-reduced'
  | 'scope-gap'
  | 'surveillance-overdue'
  | 'expired-excess'
  | 'conditional'
  | 'renewal-due'
  | 'total-mismatch'
  | 'clean';

export interface SourceAccreditationFinding {
  accreditationId: string;
  certifierId: string;
  accreditorId: string;
  claimedStatus: SourceAccreditationStatus;
  countsAsValid: boolean;
  effectiveScopes: SourceAccreditationScope[];
  issues: string[];
}

export interface SourceAccreditationReport {
  sourceId: string;
  verdict: SourceAccreditationVerdict;
  unitCount: number;
  validCount: number;
  expiredCount: number;
  selfAccreditedCount: number;
  unrecognizedCount: number;
  invalidCount: number;
  witnessMissingCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  scopeReducedCount: number;
  conditionalCount: number;
  surveillanceOverdueCount: number;
  renewalDueCount: number;
  expiredRatio: number | null;
  coveredScopes: SourceAccreditationScope[];
  missingScopes: SourceAccreditationScope[];
  findings: SourceAccreditationFinding[];
  declaredValidTotalMatches: boolean | null;
  declaredScopeTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const SCOPES: SourceAccreditationScope[] = [
  'identity',
  'ownership',
  'license',
  'freshness',
  'integrity',
  'completeness',
];
const STATUSES: SourceAccreditationStatus[] = [
  'active',
  'suspended',
  'withdrawn',
  'scope-reduced',
];

function checkScopes(scopes: SourceAccreditationScope[], id: string): void {
  if (scopes.length === 0) throw new Error(`empty scopes: ${id}`);
  for (const s of scopes) {
    if (!SCOPES.includes(s)) throw new Error(`unknown scope: ${id}`);
  }
  if (new Set(scopes).size !== scopes.length) throw new Error(`duplicate scope: ${id}`);
}

export function assessSourceAccreditation(
  input: SourceAccreditationInput,
  config: SourceAccreditationConfig = {},
): SourceAccreditationReport {
  if (
    config.maxExpiredRatio !== undefined &&
    !(config.maxExpiredRatio >= 0 && config.maxExpiredRatio <= 1)
  ) {
    throw new Error('maxExpiredRatio must be in [0,1]');
  }
  if (input.requiredScopes !== undefined) {
    checkScopes(input.requiredScopes, 'requiredScopes');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');

  const seenIds = new Set<string>();
  let compromised = false;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error(`foreign source unit: ${u.accreditationId}`);
    if (seenIds.has(u.accreditationId)) {
      throw new Error(`duplicate accreditationId: ${u.accreditationId}`);
    }
    seenIds.add(u.accreditationId);
    if (!STATUSES.includes(u.claimedStatus)) {
      throw new Error(`unknown claimedStatus: ${u.accreditationId}`);
    }
    checkScopes(u.scopes, u.accreditationId);
    if (u.reducedScopes !== undefined) {
      checkScopes(u.reducedScopes, u.accreditationId);
      for (const s of u.reducedScopes) {
        if (!u.scopes.includes(s)) {
          throw new Error(`reduced scope outside original scopes: ${u.accreditationId}`);
        }
      }
      if (u.reducedScopes.length >= u.scopes.length) {
        throw new Error(`reduced scopes not smaller than original: ${u.accreditationId}`);
      }
    }
    if (!DIGEST_RE.test(u.subjectDigest)) {
      throw new Error(`bad subject digest: ${u.accreditationId}`);
    }
    if (u.observedSubjectDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedSubjectDigest)) {
        throw new Error(`bad observed subject digest: ${u.accreditationId}`);
      }
      if (u.observedSubjectDigest.toLowerCase() !== u.subjectDigest.toLowerCase()) {
        compromised = true;
      }
    }
    const issued = Date.parse(u.issuedAt);
    const expires = Date.parse(u.expiresAt);
    if (!Number.isFinite(issued)) throw new Error(`bad issuedAt: ${u.accreditationId}`);
    if (!Number.isFinite(expires)) throw new Error(`bad expiresAt: ${u.accreditationId}`);
    if (issued > nowMs) throw new Error(`issuedAt in future: ${u.accreditationId}`);
    if (expires <= issued) throw new Error(`expiresAt not after issuedAt: ${u.accreditationId}`);
    if (
      u.recognitionExpiresAt !== undefined &&
      !Number.isFinite(Date.parse(u.recognitionExpiresAt))
    ) {
      throw new Error(`bad recognitionExpiresAt: ${u.accreditationId}`);
    }
    if (u.lastSurveillanceAt !== undefined) {
      const surv = Date.parse(u.lastSurveillanceAt);
      if (!Number.isFinite(surv)) throw new Error(`bad lastSurveillanceAt: ${u.accreditationId}`);
      if (surv > nowMs) throw new Error(`lastSurveillanceAt in future: ${u.accreditationId}`);
      if (surv < issued) throw new Error(`lastSurveillanceAt before issuedAt: ${u.accreditationId}`);
    }
  }

  let validCount = 0;
  let expiredCount = 0;
  let selfAccreditedCount = 0;
  let unrecognizedCount = 0;
  let invalidCount = 0;
  let witnessMissingCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let scopeReducedCount = 0;
  let conditionalCount = 0;
  let surveillanceOverdueCount = 0;
  let renewalDueCount = 0;
  const findings: SourceAccreditationFinding[] = [];
  const covered = new Set<SourceAccreditationScope>();

  for (const u of input.units) {
    const issues: string[] = [];
    const self = u.accreditorId === u.certifierId || u.accreditorId === input.sourceOwnerId;
    const recognized =
      !!u.recognitionRef &&
      u.recognitionExpiresAt !== undefined &&
      Date.parse(u.recognitionExpiresAt) > nowMs;
    const expired = Date.parse(u.expiresAt) <= nowMs;

    let invalid = false;
    if (u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced') {
      if (!u.accreditationRef || !u.assessmentRef) invalid = true;
      if (u.claimedStatus === 'scope-reduced' && (!u.reductionRef || !u.reducedScopes)) {
        invalid = true;
      }
    } else if (u.claimedStatus === 'suspended') {
      if (!u.suspensionRef) invalid = true;
    } else if (!u.withdrawalRef) {
      invalid = true;
    }
    const witnessMissing =
      (u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced') &&
      !u.witnessAssessmentRef;

    if (self) {
      issues.push('self-accredited');
      selfAccreditedCount += 1;
    }
    if (!recognized) {
      issues.push('unrecognized');
      unrecognizedCount += 1;
    }
    if (expired) {
      issues.push('expired');
      expiredCount += 1;
    }
    if (invalid) {
      issues.push('invalid-accreditation');
      invalidCount += 1;
    }
    if (witnessMissing) {
      issues.push('witness-missing');
      witnessMissingCount += 1;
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

    const effectiveScopes =
      u.claimedStatus === 'scope-reduced' && u.reducedScopes ? u.reducedScopes : u.scopes;
    const counts =
      !self &&
      recognized &&
      !expired &&
      !invalid &&
      !witnessMissing &&
      (u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced');
    if (counts) {
      validCount += 1;
      for (const s of effectiveScopes) covered.add(s);
      if (u.conditionsRef) {
        issues.push('conditional');
        conditionalCount += 1;
      }
      if (config.surveillanceIntervalMs !== undefined) {
        const overdue =
          u.lastSurveillanceAt === undefined ||
          nowMs - Date.parse(u.lastSurveillanceAt) > config.surveillanceIntervalMs;
        if (overdue) {
          issues.push('surveillance-overdue');
          surveillanceOverdueCount += 1;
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
      accreditationId: u.accreditationId,
      certifierId: u.certifierId,
      accreditorId: u.accreditorId,
      claimedStatus: u.claimedStatus,
      countsAsValid: counts,
      effectiveScopes,
      issues,
    });
  }

  const unitCount = input.units.length;
  const coveredScopes = SCOPES.filter((s) => covered.has(s));
  const missingScopes = (input.requiredScopes ?? []).filter((s) => !covered.has(s));
  const expiredRatio = unitCount === 0 ? null : expiredCount / unitCount;
  const declaredValidTotalMatches =
    input.declaredValidTotal === undefined ? null : input.declaredValidTotal === validCount;
  const declaredScopeTotalMatches =
    input.declaredScopeTotal === undefined
      ? null
      : input.declaredScopeTotal === coveredScopes.length;

  const minUnits = config.minUnits ?? 1;
  const insufficient = unitCount < minUnits || input.requiredScopes === undefined;
  const expiredExcess =
    config.maxExpiredRatio !== undefined &&
    expiredRatio !== null &&
    expiredRatio > config.maxExpiredRatio;

  let verdict: SourceAccreditationVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfAccreditedCount > 0) verdict = 'self-accredited';
  else if (unrecognizedCount > 0) verdict = 'unrecognized';
  else if (invalidCount > 0) verdict = 'invalid-accreditation';
  else if (witnessMissingCount > 0) verdict = 'witness-missing';
  else if (suspendedCount > 0) verdict = 'suspended';
  else if (withdrawnCount > 0) verdict = 'withdrawn';
  else if (missingScopes.length > 0) verdict = 'scope-gap';
  else if (scopeReducedCount > 0) verdict = 'scope-reduced';
  else if (surveillanceOverdueCount > 0) verdict = 'surveillance-overdue';
  else if (expiredExcess) verdict = 'expired-excess';
  else if (conditionalCount > 0) verdict = 'conditional';
  else if (renewalDueCount > 0) verdict = 'renewal-due';
  else if (declaredValidTotalMatches === false || declaredScopeTotalMatches === false) {
    verdict = 'total-mismatch';
  }

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    verdict,
    unitCount,
    validCount,
    expiredCount,
    selfAccreditedCount,
    unrecognizedCount,
    invalidCount,
    witnessMissingCount,
    suspendedCount,
    withdrawnCount,
    scopeReducedCount,
    conditionalCount,
    surveillanceOverdueCount,
    renewalDueCount,
    expiredRatio,
    coveredScopes,
    missingScopes,
    findings,
    declaredValidTotalMatches,
    declaredScopeTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceAccreditationClean(report: SourceAccreditationReport): void {
  if (!report.passed) throw new Error(`source accreditation not clean: ${report.verdict}`);
}
