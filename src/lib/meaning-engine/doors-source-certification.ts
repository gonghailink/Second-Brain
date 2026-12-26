// 意义引擎源认证口径 · 真接线新功能片 (liudi-new-s2w146-1225, 2026-12-25)
//
// 管"一个源的正式认证还算不算数":与证明分工——
// 证明管谁对声明背书、够不够人数,本片管认证机构
// 发的证书本身——机构独不独立、有没有认可、范围
// 覆没覆盖、等级够不够、过没过期、监督审核跟没
// 跟上、有没有被暂停/撤销;与审计分工——审计管
// 逐项检查,本片管证书效力,不拿一张过期/自发/
// 无认可的证书冒充已认证,更不拿认证齐全冒充源
// 为真。证书与认可只登记指针,本片不查外部登记
// 簿、不冒充已核验机构资质。
// - 独立与认可先行:certifierId 与 sourceOwnerId
//   相同判 self-certified 自发自认不采信;认证机构
//   须 accreditationRef 且认可未过期
//   (accreditationExpiresAt>now),缺一判
//   unaccredited,不计入有效认证。
// - 范围与等级:requiredScopes 与 requiredLevel
//   必须注入,任一未注入判 insufficient-data 不垫
//   判定;有效证书范围并集缺一逐类点名
//   scope-gap;等级 basic<standard<advanced,
//   有效证书最高等级低于 requiredLevel 判
//   level-short,无有效证书最高等级恒 null。
// - 逐张效力重算:active 须 certificateRef 与
//   evidenceRef 齐全,缺一 invalid-certificate;
//   附条件(conditionsRef)有效证书判 conditional
//   不冒充无条件认证;suspended 须 suspensionRef、
//   withdrawn 须 withdrawalRef,无依据 invalid,
//   有依据的暂停/撤销不计有效并逐张点名。
// - 时效与监督:expiresAt<=issuedAt 直接抛;已过期
//   不计有效逐张点名 expired,过期占比分母零恒
//   null、超 maxExpiredRatio(可配)判
//   expired-excess、未注入不判定;监督间隔
//   surveillanceIntervalMs 注入时,有效证书缺
//   lastSurveillanceAt 或距 now 超间隔判
//   surveillance-overdue,未注入不判定;续证窗
//   renewalWindowMs 注入时,有效证书临近到期判
//   renewal-due,未注入不判定。
// - 摘要绑定:subjectDigest/observedSubjectDigest
//   须 64 位十六进制,坏形直接抛;实查与证书绑定
//   摘要不符判 compromised 优先一切——认证的是
//   另一件东西,证书作废。
// - 声明对账:declaredValidTotal/declaredScopeTotal
//   注入时逐数对版(有效张数/有效范围并集数),
//   不等判 total-mismatch,未注入恒 null。
// - issuedAt 未来直接抛;件数低于 minUnits(可配)
//   或空批判 insufficient-data。异源混入/重复
//   certificateId/未知范围/未知等级/未知状态直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常但 fetchAllowed 恒 false、passed 恒
//   false、断言恒抛。
// - 本片只判读认证不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进认证账冒充实测。

export type SourceCertificationScope =
  | 'identity'
  | 'ownership'
  | 'license'
  | 'freshness'
  | 'integrity'
  | 'completeness';

export type SourceCertificationLevel = 'basic' | 'standard' | 'advanced';

export type SourceCertificationStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceCertificationUnit {
  certificateId: string;
  sourceId: string;
  certifierId: string;
  /** 认证机构认可指针;只登记不查登记簿。 */
  accreditationRef?: string;
  accreditationExpiresAt?: string;
  scopes: SourceCertificationScope[];
  level: SourceCertificationLevel;
  claimedStatus: SourceCertificationStatus;
  /** 证书绑定的被认证对象摘要。 */
  subjectDigest: string;
  observedSubjectDigest?: string;
  certificateRef?: string;
  evidenceRef?: string;
  /** 附条件认证的条件说明指针。 */
  conditionsRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
  lastSurveillanceAt?: string;
}

export interface SourceCertificationInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceCertificationUnit[];
  /** 必覆盖范围;未注入不判定。 */
  requiredScopes?: SourceCertificationScope[];
  declaredValidTotal?: number;
  declaredScopeTotal?: number;
  now: string;
}

export interface SourceCertificationConfig {
  /** 要求的最低等级;未注入不判定。 */
  requiredLevel?: SourceCertificationLevel;
  surveillanceIntervalMs?: number;
  renewalWindowMs?: number;
  maxExpiredRatio?: number;
  minUnits?: number;
  enabled?: boolean;
}

export type SourceCertificationVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'self-certified'
  | 'unaccredited'
  | 'invalid-certificate'
  | 'suspended'
  | 'withdrawn'
  | 'scope-gap'
  | 'level-short'
  | 'surveillance-overdue'
  | 'expired-excess'
  | 'conditional'
  | 'renewal-due'
  | 'total-mismatch'
  | 'clean';

export interface SourceCertificationFinding {
  certificateId: string;
  certifierId: string;
  level: SourceCertificationLevel;
  claimedStatus: SourceCertificationStatus;
  /** 重算后是否为有效认证。 */
  countsAsValid: boolean;
  issues: string[];
}

export interface SourceCertificationReport {
  sourceId: string;
  verdict: SourceCertificationVerdict;
  unitCount: number;
  validCount: number;
  expiredCount: number;
  selfCertifiedCount: number;
  unaccreditedCount: number;
  invalidCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  conditionalCount: number;
  surveillanceOverdueCount: number;
  renewalDueCount: number;
  expiredRatio: number | null;
  coveredScopes: SourceCertificationScope[];
  missingScopes: SourceCertificationScope[];
  highestValidLevel: SourceCertificationLevel | null;
  findings: SourceCertificationFinding[];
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
const SCOPES: SourceCertificationScope[] = [
  'identity',
  'ownership',
  'license',
  'freshness',
  'integrity',
  'completeness',
];
const LEVELS: SourceCertificationLevel[] = ['basic', 'standard', 'advanced'];
const STATUSES: SourceCertificationStatus[] = ['active', 'suspended', 'withdrawn'];
const LEVEL_RANK: Record<SourceCertificationLevel, number> = {
  basic: 1,
  standard: 2,
  advanced: 3,
};

export function assessSourceCertification(
  input: SourceCertificationInput,
  config: SourceCertificationConfig = {},
): SourceCertificationReport {
  if (config.requiredLevel !== undefined && !LEVELS.includes(config.requiredLevel)) {
    throw new Error(`unknown requiredLevel: ${config.requiredLevel}`);
  }
  if (
    config.maxExpiredRatio !== undefined &&
    !(config.maxExpiredRatio >= 0 && config.maxExpiredRatio <= 1)
  ) {
    throw new Error('maxExpiredRatio must be in [0,1]');
  }
  if (input.requiredScopes !== undefined) {
    for (const s of input.requiredScopes) {
      if (!SCOPES.includes(s)) throw new Error(`unknown requiredScope: ${s}`);
    }
    if (new Set(input.requiredScopes).size !== input.requiredScopes.length) {
      throw new Error('duplicate requiredScope');
    }
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');

  const seenIds = new Set<string>();
  let compromised = false;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error(`foreign source unit: ${u.certificateId}`);
    if (seenIds.has(u.certificateId)) throw new Error(`duplicate certificateId: ${u.certificateId}`);
    seenIds.add(u.certificateId);
    if (!LEVELS.includes(u.level)) throw new Error(`unknown level: ${u.certificateId}`);
    if (!STATUSES.includes(u.claimedStatus)) {
      throw new Error(`unknown claimedStatus: ${u.certificateId}`);
    }
    if (u.scopes.length === 0) throw new Error(`empty scopes: ${u.certificateId}`);
    for (const s of u.scopes) {
      if (!SCOPES.includes(s)) throw new Error(`unknown scope: ${u.certificateId}`);
    }
    if (new Set(u.scopes).size !== u.scopes.length) {
      throw new Error(`duplicate scope: ${u.certificateId}`);
    }
    if (!DIGEST_RE.test(u.subjectDigest)) throw new Error(`bad subject digest: ${u.certificateId}`);
    if (u.observedSubjectDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedSubjectDigest)) {
        throw new Error(`bad observed subject digest: ${u.certificateId}`);
      }
      if (u.observedSubjectDigest.toLowerCase() !== u.subjectDigest.toLowerCase()) {
        compromised = true;
      }
    }
    const issued = Date.parse(u.issuedAt);
    const expires = Date.parse(u.expiresAt);
    if (!Number.isFinite(issued)) throw new Error(`bad issuedAt: ${u.certificateId}`);
    if (!Number.isFinite(expires)) throw new Error(`bad expiresAt: ${u.certificateId}`);
    if (issued > nowMs) throw new Error(`issuedAt in future: ${u.certificateId}`);
    if (expires <= issued) throw new Error(`expiresAt not after issuedAt: ${u.certificateId}`);
    if (
      u.accreditationExpiresAt !== undefined &&
      !Number.isFinite(Date.parse(u.accreditationExpiresAt))
    ) {
      throw new Error(`bad accreditationExpiresAt: ${u.certificateId}`);
    }
    if (u.lastSurveillanceAt !== undefined) {
      const surv = Date.parse(u.lastSurveillanceAt);
      if (!Number.isFinite(surv)) throw new Error(`bad lastSurveillanceAt: ${u.certificateId}`);
      if (surv > nowMs) throw new Error(`lastSurveillanceAt in future: ${u.certificateId}`);
      if (surv < issued) throw new Error(`lastSurveillanceAt before issuedAt: ${u.certificateId}`);
    }
  }

  let validCount = 0;
  let expiredCount = 0;
  let selfCertifiedCount = 0;
  let unaccreditedCount = 0;
  let invalidCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let conditionalCount = 0;
  let surveillanceOverdueCount = 0;
  let renewalDueCount = 0;
  const findings: SourceCertificationFinding[] = [];
  const covered = new Set<SourceCertificationScope>();
  let highestValidLevel: SourceCertificationLevel | null = null;

  for (const u of input.units) {
    const issues: string[] = [];
    const self = u.certifierId === input.sourceOwnerId;
    const accredited =
      !!u.accreditationRef &&
      u.accreditationExpiresAt !== undefined &&
      Date.parse(u.accreditationExpiresAt) > nowMs;
    const expired = Date.parse(u.expiresAt) <= nowMs;

    let invalid = false;
    if (u.claimedStatus === 'active') {
      if (!u.certificateRef || !u.evidenceRef) invalid = true;
    } else if (u.claimedStatus === 'suspended') {
      if (!u.suspensionRef) invalid = true;
    } else if (!u.withdrawalRef) {
      invalid = true;
    }

    if (self) {
      issues.push('self-certified');
      selfCertifiedCount += 1;
    }
    if (!accredited) {
      issues.push('unaccredited');
      unaccreditedCount += 1;
    }
    if (expired) {
      issues.push('expired');
      expiredCount += 1;
    }
    if (invalid) {
      issues.push('invalid-certificate');
      invalidCount += 1;
    }
    if (!invalid && u.claimedStatus === 'suspended') {
      issues.push('suspended');
      suspendedCount += 1;
    }
    if (!invalid && u.claimedStatus === 'withdrawn') {
      issues.push('withdrawn');
      withdrawnCount += 1;
    }

    const counts =
      !self && accredited && !expired && !invalid && u.claimedStatus === 'active';
    if (counts) {
      validCount += 1;
      for (const s of u.scopes) covered.add(s);
      if (
        highestValidLevel === null ||
        LEVEL_RANK[u.level] > LEVEL_RANK[highestValidLevel]
      ) {
        highestValidLevel = u.level;
      }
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
      certificateId: u.certificateId,
      certifierId: u.certifierId,
      level: u.level,
      claimedStatus: u.claimedStatus,
      countsAsValid: counts,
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
  const insufficient =
    unitCount < minUnits ||
    input.requiredScopes === undefined ||
    config.requiredLevel === undefined;
  const levelShort =
    config.requiredLevel !== undefined &&
    (highestValidLevel === null ||
      LEVEL_RANK[highestValidLevel] < LEVEL_RANK[config.requiredLevel]);
  const expiredExcess =
    config.maxExpiredRatio !== undefined &&
    expiredRatio !== null &&
    expiredRatio > config.maxExpiredRatio;

  let verdict: SourceCertificationVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfCertifiedCount > 0) verdict = 'self-certified';
  else if (unaccreditedCount > 0) verdict = 'unaccredited';
  else if (invalidCount > 0) verdict = 'invalid-certificate';
  else if (suspendedCount > 0) verdict = 'suspended';
  else if (withdrawnCount > 0) verdict = 'withdrawn';
  else if (missingScopes.length > 0) verdict = 'scope-gap';
  else if (levelShort) verdict = 'level-short';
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
    selfCertifiedCount,
    unaccreditedCount,
    invalidCount,
    suspendedCount,
    withdrawnCount,
    conditionalCount,
    surveillanceOverdueCount,
    renewalDueCount,
    expiredRatio,
    coveredScopes,
    missingScopes,
    highestValidLevel,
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

export function assertSourceCertificationClean(report: SourceCertificationReport): void {
  if (!report.passed) throw new Error(`source certification not clean: ${report.verdict}`);
}
