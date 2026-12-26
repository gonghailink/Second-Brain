// 意义引擎源保障口径 · 真接线新功能片 (liudi-new-s2w144-1225, 2026-12-25)
//
// 管"一个源声称的保障等级撑不撑得住":与审计分工——
// 审计管逐项检查过没过,本片管保障声称本身——等级
// 声称与实测有效率对不对版、保障期间覆没覆盖、
// 例外有没有被藏、保障过没过期;与健康分分工——
// 健康分管综合分,本片管等级声称不许超证据,不拿
// 高等级标签冒充保障成立,更不拿保障干净冒充源为真。
// - 独立先行:attestorId 与 sourceOwnerId 相同判
//   not-independent——自证自保不采信;例外接受人
//   与证明人或源主相同,例外不算已接受。
// - 覆盖有账:requiredDomains 必须注入,未注入判
//   insufficient-data 不垫判定;必保领域缺一逐类点名
//   判 coverage-gap。保障期间 periodStart/periodEnd
//   必须注入且 start<end,缺一判 insufficient-data;
//   testedAt 落在期间外逐件点名 out-of-period 并
//   重算 ineffective——期间外的证据撑不起本期保障。
// - 逐件重算对版:声称 not-applicable 须
//   justificationRef,无理由重算 ineffective 并点名
//   unjustified-na;缺 evidenceRef 或 observedDigest
//   为 null 重算 ineffective——没证据不算有效;
//   observed 与 expected 不等重算 ineffective,全等
//   才 effective。claimedStatus 与重算不符逐件
//   点名 claim-mismatch,漏报/误报失效分开计数。
// - 等级不许超证据:claimedLevel substantial/high
//   须注入 minEffectiveRatio,未注入判
//   insufficient-data 不垫判定;有效率=effective/
//   (effective+ineffective),分母零恒 null;有效率
//   跌破 minEffectiveRatio 判 level-overclaimed——
//   声称的等级证据撑不住。basic/none 不设比率门。
// - 例外有账:ineffective 无 exceptionRef 点名
//   unhandled-exception;有例外但未独立接受判
//   qualified(有保留保障),不冒充干净;critical/
//   high 失效单列计数,critical 失效判
//   critical-weakness。ineffective 占比超
//   maxIneffectiveRatio(可配)判 ineffective-excess,
//   未注入不判定。
// - 过期不算保障:attestationExpiresAt 必须注入,
//   未注入判 insufficient-data;now 过期判 expired
//   ——过期证明撑不起现行保障。最新 testedAt 距
//   now 超 staleMs(可配)判 stale。
// - 声明对账:declaredEffectiveTotal/
//   declaredIneffectiveTotal/declaredControlTotal
//   注入时逐数对版,不等点名 total-mismatch,
//   未注入恒 null。
// - 摘要实查:expected/observed/content 摘要须 64 位
//   十六进制,坏形直接抛;observedContentDigest 与
//   contentDigest 不符判 compromised 优先一切。
//   testedAt 未来直接抛。件数低于 minUnits(可配)
//   或空批判 insufficient-data。异源混入/重复
//   controlId/未知领域/未知严重度/未知声称/未知
//   等级直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常但 fetchAllowed 恒 false、passed 恒
//   false、断言恒抛。
// - 本片只判读保障不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进保障账冒充实测。

export type SourceAssuranceDomain =
  | 'availability'
  | 'integrity'
  | 'confidentiality'
  | 'provenance'
  | 'license'
  | 'freshness';

export type SourceAssuranceSeverity = 'critical' | 'high' | 'medium' | 'low';

export type SourceAssuranceStatus = 'effective' | 'ineffective' | 'not-applicable';

export type SourceAssuranceLevel = 'none' | 'basic' | 'substantial' | 'high';

export interface SourceAssuranceUnit {
  controlId: string;
  sourceId: string;
  domain: SourceAssuranceDomain;
  severity: SourceAssuranceSeverity;
  claimedStatus: SourceAssuranceStatus;
  /** effective/ineffective 件的证据指针;缺失重算 ineffective。 */
  evidenceRef?: string;
  /** not-applicable 件必填理由指针。 */
  justificationRef?: string;
  expectedDigest: string;
  /** 实查摘要;null=未实查到,重算 ineffective。 */
  observedDigest: string | null;
  contentDigest: string;
  observedContentDigest?: string;
  /** ineffective 件必填例外指针。 */
  exceptionRef?: string;
  /** 例外接受人;须独立于证明人与源主。 */
  exceptionAcceptedBy?: string;
  testedAt: string;
}

export interface SourceAssuranceInput {
  sourceId: string;
  attestorId: string;
  sourceOwnerId: string;
  claimedLevel: SourceAssuranceLevel;
  units: SourceAssuranceUnit[];
  /** 必保领域;未注入不判定。 */
  requiredDomains?: SourceAssuranceDomain[];
  /** 保障期间;缺一不判定。 */
  periodStart?: string;
  periodEnd?: string;
  /** 证明过期时刻;未注入不判定。 */
  attestationExpiresAt?: string;
  declaredEffectiveTotal?: number;
  declaredIneffectiveTotal?: number;
  declaredControlTotal?: number;
  now: string;
}

export interface SourceAssuranceConfig {
  /** substantial/high 声称的有效率下限;未注入不判定。 */
  minEffectiveRatio?: number;
  maxIneffectiveRatio?: number;
  staleMs?: number;
  minUnits?: number;
  enabled?: boolean;
}

export type SourceAssuranceVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'not-independent'
  | 'expired'
  | 'coverage-gap'
  | 'claim-mismatch'
  | 'critical-weakness'
  | 'level-overclaimed'
  | 'unhandled-exception'
  | 'ineffective-excess'
  | 'qualified'
  | 'total-mismatch'
  | 'stale'
  | 'assured';

export interface SourceAssuranceFinding {
  controlId: string;
  domain: SourceAssuranceDomain;
  severity: SourceAssuranceSeverity;
  recomputedStatus: SourceAssuranceStatus;
  issues: string[];
}

export interface SourceAssuranceReport {
  sourceId: string;
  verdict: SourceAssuranceVerdict;
  claimedLevel: SourceAssuranceLevel;
  independent: boolean;
  unitCount: number;
  effectiveCount: number;
  ineffectiveCount: number;
  notApplicableCount: number;
  criticalIneffectiveCount: number;
  highIneffectiveCount: number;
  missedIneffectiveCount: number;
  falseIneffectiveCount: number;
  effectiveRatio: number | null;
  ineffectiveRatio: number | null;
  missingDomains: SourceAssuranceDomain[];
  findings: SourceAssuranceFinding[];
  declaredEffectiveTotalMatches: boolean | null;
  declaredIneffectiveTotalMatches: boolean | null;
  declaredControlTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const DOMAINS: SourceAssuranceDomain[] = [
  'availability',
  'integrity',
  'confidentiality',
  'provenance',
  'license',
  'freshness',
];
const SEVERITIES: SourceAssuranceSeverity[] = ['critical', 'high', 'medium', 'low'];
const STATUSES: SourceAssuranceStatus[] = ['effective', 'ineffective', 'not-applicable'];
const LEVELS: SourceAssuranceLevel[] = ['none', 'basic', 'substantial', 'high'];

export function assessSourceAssurance(
  input: SourceAssuranceInput,
  config: SourceAssuranceConfig = {},
): SourceAssuranceReport {
  if (!LEVELS.includes(input.claimedLevel)) {
    throw new Error(`unknown claimedLevel: ${input.claimedLevel}`);
  }
  if (
    config.minEffectiveRatio !== undefined &&
    !(config.minEffectiveRatio >= 0 && config.minEffectiveRatio <= 1)
  ) {
    throw new Error('minEffectiveRatio must be in [0,1]');
  }
  if (
    config.maxIneffectiveRatio !== undefined &&
    !(config.maxIneffectiveRatio >= 0 && config.maxIneffectiveRatio <= 1)
  ) {
    throw new Error('maxIneffectiveRatio must be in [0,1]');
  }
  if (input.requiredDomains !== undefined) {
    for (const d of input.requiredDomains) {
      if (!DOMAINS.includes(d)) throw new Error(`unknown requiredDomain: ${d}`);
    }
    if (new Set(input.requiredDomains).size !== input.requiredDomains.length) {
      throw new Error('duplicate requiredDomain');
    }
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');
  const periodStartMs =
    input.periodStart === undefined ? undefined : Date.parse(input.periodStart);
  const periodEndMs =
    input.periodEnd === undefined ? undefined : Date.parse(input.periodEnd);
  if (periodStartMs !== undefined && !Number.isFinite(periodStartMs)) {
    throw new Error('periodStart must be a valid timestamp');
  }
  if (periodEndMs !== undefined && !Number.isFinite(periodEndMs)) {
    throw new Error('periodEnd must be a valid timestamp');
  }
  if (
    periodStartMs !== undefined &&
    periodEndMs !== undefined &&
    periodStartMs >= periodEndMs
  ) {
    throw new Error('periodStart must be before periodEnd');
  }
  const expiresMs =
    input.attestationExpiresAt === undefined
      ? undefined
      : Date.parse(input.attestationExpiresAt);
  if (expiresMs !== undefined && !Number.isFinite(expiresMs)) {
    throw new Error('attestationExpiresAt must be a valid timestamp');
  }

  const seenIds = new Set<string>();
  let compromised = false;
  let latestMs = -Infinity;
  const testedMs = new Map<string, number>();
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error(`foreign source unit: ${u.controlId}`);
    if (seenIds.has(u.controlId)) throw new Error(`duplicate controlId: ${u.controlId}`);
    seenIds.add(u.controlId);
    if (!DOMAINS.includes(u.domain)) throw new Error(`unknown domain: ${u.controlId}`);
    if (!SEVERITIES.includes(u.severity)) throw new Error(`unknown severity: ${u.controlId}`);
    if (!STATUSES.includes(u.claimedStatus)) {
      throw new Error(`unknown claimedStatus: ${u.controlId}`);
    }
    if (!DIGEST_RE.test(u.expectedDigest) || !DIGEST_RE.test(u.contentDigest)) {
      throw new Error(`bad digest shape: ${u.controlId}`);
    }
    if (u.observedDigest !== null && !DIGEST_RE.test(u.observedDigest)) {
      throw new Error(`bad observed digest: ${u.controlId}`);
    }
    if (u.observedContentDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedContentDigest)) {
        throw new Error(`bad observed content digest: ${u.controlId}`);
      }
      if (u.observedContentDigest.toLowerCase() !== u.contentDigest.toLowerCase()) {
        compromised = true;
      }
    }
    const t = Date.parse(u.testedAt);
    if (!Number.isFinite(t)) throw new Error(`bad testedAt: ${u.controlId}`);
    if (t > nowMs) throw new Error(`testedAt in future: ${u.controlId}`);
    testedMs.set(u.controlId, t);
    if (t > latestMs) latestMs = t;
  }

  const independent = input.attestorId !== input.sourceOwnerId;
  let effectiveCount = 0;
  let ineffectiveCount = 0;
  let notApplicableCount = 0;
  let criticalIneffectiveCount = 0;
  let highIneffectiveCount = 0;
  let missedIneffectiveCount = 0;
  let falseIneffectiveCount = 0;
  let claimMismatch = false;
  let unhandled = false;
  const presentDomains = new Set<SourceAssuranceDomain>();
  const findings: SourceAssuranceFinding[] = [];

  for (const u of input.units) {
    presentDomains.add(u.domain);
    const issues: string[] = [];
    const t = testedMs.get(u.controlId) as number;
    const outOfPeriod =
      (periodStartMs !== undefined && t < periodStartMs) ||
      (periodEndMs !== undefined && t > periodEndMs);
    let status: SourceAssuranceStatus;
    if (u.claimedStatus === 'not-applicable' && u.justificationRef && !outOfPeriod) {
      status = 'not-applicable';
      notApplicableCount += 1;
    } else if (
      u.claimedStatus !== 'not-applicable' &&
      u.evidenceRef &&
      u.observedDigest !== null &&
      u.observedDigest.toLowerCase() === u.expectedDigest.toLowerCase() &&
      !outOfPeriod
    ) {
      status = 'effective';
      effectiveCount += 1;
    } else {
      status = 'ineffective';
      ineffectiveCount += 1;
      if (u.severity === 'critical') criticalIneffectiveCount += 1;
      if (u.severity === 'high') highIneffectiveCount += 1;
      if (outOfPeriod) issues.push('out-of-period');
      else if (u.claimedStatus === 'not-applicable') issues.push('unjustified-na');
      else if (!u.evidenceRef || u.observedDigest === null) issues.push('missing-evidence');
      else issues.push('evidence-mismatch');
    }

    if (u.claimedStatus !== status) {
      issues.push('claim-mismatch');
      claimMismatch = true;
      if (status === 'ineffective' && u.claimedStatus !== 'ineffective') {
        missedIneffectiveCount += 1;
      }
      if (status !== 'ineffective' && u.claimedStatus === 'ineffective') {
        falseIneffectiveCount += 1;
      }
    }

    if (status === 'ineffective') {
      const accepted =
        u.exceptionRef !== undefined &&
        u.exceptionAcceptedBy !== undefined &&
        u.exceptionAcceptedBy !== input.attestorId &&
        u.exceptionAcceptedBy !== input.sourceOwnerId;
      if (!u.exceptionRef) {
        issues.push('unhandled-exception');
        unhandled = true;
      } else if (!accepted) {
        issues.push('exception-unaccepted');
      }
    }
    findings.push({
      controlId: u.controlId,
      domain: u.domain,
      severity: u.severity,
      recomputedStatus: status,
      issues,
    });
  }

  const unitCount = input.units.length;
  const judged = effectiveCount + ineffectiveCount;
  const effectiveRatio = judged === 0 ? null : effectiveCount / judged;
  const ineffectiveRatio = judged === 0 ? null : ineffectiveCount / judged;
  const missingDomains = (input.requiredDomains ?? []).filter(
    (d) => !presentDomains.has(d),
  );
  const declaredEffectiveTotalMatches =
    input.declaredEffectiveTotal === undefined
      ? null
      : input.declaredEffectiveTotal === effectiveCount;
  const declaredIneffectiveTotalMatches =
    input.declaredIneffectiveTotal === undefined
      ? null
      : input.declaredIneffectiveTotal === ineffectiveCount;
  const declaredControlTotalMatches =
    input.declaredControlTotal === undefined
      ? null
      : input.declaredControlTotal === unitCount;

  const minUnits = config.minUnits ?? 2;
  const levelNeedsGate =
    input.claimedLevel === 'substantial' || input.claimedLevel === 'high';
  const insufficient =
    unitCount < minUnits ||
    input.requiredDomains === undefined ||
    periodStartMs === undefined ||
    periodEndMs === undefined ||
    expiresMs === undefined ||
    (levelNeedsGate && config.minEffectiveRatio === undefined);
  const expired = expiresMs !== undefined && nowMs > expiresMs;
  const coverageGap = missingDomains.length > 0;
  const levelOverclaimed =
    levelNeedsGate &&
    config.minEffectiveRatio !== undefined &&
    effectiveRatio !== null &&
    effectiveRatio < config.minEffectiveRatio;
  const excess =
    config.maxIneffectiveRatio !== undefined &&
    ineffectiveRatio !== null &&
    ineffectiveRatio > config.maxIneffectiveRatio;
  const stale =
    config.staleMs !== undefined && unitCount > 0 && nowMs - latestMs > config.staleMs;

  let verdict: SourceAssuranceVerdict = 'assured';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (!independent) verdict = 'not-independent';
  else if (expired) verdict = 'expired';
  else if (coverageGap) verdict = 'coverage-gap';
  else if (claimMismatch) verdict = 'claim-mismatch';
  else if (criticalIneffectiveCount > 0) verdict = 'critical-weakness';
  else if (levelOverclaimed) verdict = 'level-overclaimed';
  else if (unhandled) verdict = 'unhandled-exception';
  else if (excess) verdict = 'ineffective-excess';
  else if (ineffectiveCount > 0) verdict = 'qualified';
  else if (
    declaredEffectiveTotalMatches === false ||
    declaredIneffectiveTotalMatches === false ||
    declaredControlTotalMatches === false
  ) {
    verdict = 'total-mismatch';
  } else if (stale) verdict = 'stale';

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    verdict,
    claimedLevel: input.claimedLevel,
    independent,
    unitCount,
    effectiveCount,
    ineffectiveCount,
    notApplicableCount,
    criticalIneffectiveCount,
    highIneffectiveCount,
    missedIneffectiveCount,
    falseIneffectiveCount,
    effectiveRatio,
    ineffectiveRatio,
    missingDomains,
    findings,
    declaredEffectiveTotalMatches,
    declaredIneffectiveTotalMatches,
    declaredControlTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'assured',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceAssurance(report: SourceAssuranceReport): void {
  if (!report.passed) throw new Error(`source assurance not assured: ${report.verdict}`);
}
