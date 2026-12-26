// 意义引擎源审计口径 · 真接线新功能片 (liudi-new-s2w143-1225, 2026-12-25)
//
// 管"一个源被审计时范围够不够、审计人独不独立、每项
// 检查判得对不对、发现怎样处置":与对账分工——对账管
// 两边实数差不差,本片管检查项本身过没过、谁查的、
// 查了多少;与证据分工——证据管指针在不在,本片管
// 证据对不对版、缺证据算不算过;与健康分分工——
// 健康分管综合分,本片管逐项判定与发现账,不拿
// 平均分冒充审计通过,更不拿审计干净冒充源为真。
// - 独立先行:auditorId 与 sourceOwnerId 相同判
//   not-independent——自审自过不采信;整改核验人
//   与审计人或源主相同,整改不算已核验。
// - 覆盖有账:requiredCategories 必须注入,未注入判
//   insufficient-data 不垫判定;必查类别缺一逐类点名
//   判 coverage-gap。抽样覆盖=审计件数/populationSize,
//   population 未注入恒 null;minCoverage 注入却无
//   population 同判 insufficient-data,跌破判
//   coverage-gap。sample 大于 population 直接抛。
// - 逐项重算对版:声称 not-applicable 须 justificationRef,
//   无理由重算 fail 并点名 unjustified-na;缺 evidenceRef
//   或 observedDigest 为 null 重算 fail——没证据不算过;
//   observed 与 expected 不等重算 fail,全等才 pass。
//   claimedResult 与重算不符逐件点名 claim-mismatch,
//   漏报/误报失败分开计数不混报。
// - 发现有账:fail 无 remediationRef 点名
//   unhandled-finding;有整改但未独立核验判
//   findings-open,不冒充已闭环;critical/high 失败
//   单列计数,critical 失败判 critical-finding;
//   fail 过 dueAt 且未核验整改判 overdue-finding。
//   失败占比=fail/(pass+fail),分母零恒 null,超
//   maxFailRatio(可配)判 fail-excess,未注入不判定。
// - 声明对账:declaredPassTotal/declaredFailTotal/
//   declaredCheckTotal 注入时逐数对版,不等点名
//   total-mismatch,未注入恒 null。
// - 摘要实查:expected/observed/content 摘要须 64 位
//   十六进制,坏形直接抛;observedContentDigest 与
//   contentDigest 不符判 compromised 优先一切。
//   auditedAt 未来直接抛;最新审计距 now 超 staleMs
//   (可配)判 stale。件数低于 minUnits(可配)或空批
//   判 insufficient-data。异源混入/重复 checkId/
//   未知类别/未知严重度/未知声称直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常但 fetchAllowed 恒 false、passed 恒
//   false、断言恒抛。
// - 本片只判读审计不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进审计账冒充实测。

export type SourceAuditCategory =
  | 'provenance'
  | 'license'
  | 'freshness'
  | 'quality'
  | 'security'
  | 'completeness';

export type SourceAuditSeverity = 'critical' | 'high' | 'medium' | 'low';

export type SourceAuditResult = 'pass' | 'fail' | 'not-applicable';

export interface SourceAuditUnit {
  checkId: string;
  sourceId: string;
  category: SourceAuditCategory;
  severity: SourceAuditSeverity;
  claimedResult: SourceAuditResult;
  /** pass/fail 件的证据指针;缺失重算 fail。 */
  evidenceRef?: string;
  /** not-applicable 件必填理由指针。 */
  justificationRef?: string;
  expectedDigest: string;
  /** 实查摘要;null=未实查到,重算 fail。 */
  observedDigest: string | null;
  contentDigest: string;
  observedContentDigest?: string;
  /** fail 件必填整改指针。 */
  remediationRef?: string;
  /** 整改核验人;须独立于审计人与源主。 */
  remediationVerifiedBy?: string;
  /** fail 件整改期限;过期未核验判 overdue。 */
  dueAt?: string;
  auditedAt: string;
}

export interface SourceAuditInput {
  sourceId: string;
  auditorId: string;
  sourceOwnerId: string;
  units: SourceAuditUnit[];
  /** 必查类别;未注入不判定。 */
  requiredCategories?: SourceAuditCategory[];
  /** 审计总体规模;未注入覆盖率恒 null。 */
  populationSize?: number;
  declaredPassTotal?: number;
  declaredFailTotal?: number;
  declaredCheckTotal?: number;
  now: string;
}

export interface SourceAuditConfig {
  maxFailRatio?: number;
  minCoverage?: number;
  staleMs?: number;
  minUnits?: number;
  enabled?: boolean;
}

export type SourceAuditVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'not-independent'
  | 'coverage-gap'
  | 'claim-mismatch'
  | 'critical-finding'
  | 'overdue-finding'
  | 'unhandled-finding'
  | 'fail-excess'
  | 'findings-open'
  | 'total-mismatch'
  | 'stale'
  | 'clean';

export interface SourceAuditFinding {
  checkId: string;
  category: SourceAuditCategory;
  severity: SourceAuditSeverity;
  recomputedResult: SourceAuditResult;
  issues: string[];
}

export interface SourceAuditReport {
  sourceId: string;
  verdict: SourceAuditVerdict;
  independent: boolean;
  unitCount: number;
  passCount: number;
  failCount: number;
  notApplicableCount: number;
  criticalFailCount: number;
  highFailCount: number;
  missedFailCount: number;
  falseFailCount: number;
  failRatio: number | null;
  coverageRatio: number | null;
  missingCategories: SourceAuditCategory[];
  findings: SourceAuditFinding[];
  declaredPassTotalMatches: boolean | null;
  declaredFailTotalMatches: boolean | null;
  declaredCheckTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const CATEGORIES: SourceAuditCategory[] = [
  'provenance',
  'license',
  'freshness',
  'quality',
  'security',
  'completeness',
];
const SEVERITIES: SourceAuditSeverity[] = ['critical', 'high', 'medium', 'low'];
const RESULTS: SourceAuditResult[] = ['pass', 'fail', 'not-applicable'];

export function assessSourceAudit(
  input: SourceAuditInput,
  config: SourceAuditConfig = {},
): SourceAuditReport {
  if (
    config.maxFailRatio !== undefined &&
    !(config.maxFailRatio >= 0 && config.maxFailRatio <= 1)
  ) {
    throw new Error('maxFailRatio must be in [0,1]');
  }
  if (
    config.minCoverage !== undefined &&
    !(config.minCoverage >= 0 && config.minCoverage <= 1)
  ) {
    throw new Error('minCoverage must be in [0,1]');
  }
  if (
    input.populationSize !== undefined &&
    (!Number.isInteger(input.populationSize) || input.populationSize < 0)
  ) {
    throw new Error('populationSize must be a non-negative integer');
  }
  if (
    input.populationSize !== undefined &&
    input.units.length > input.populationSize
  ) {
    throw new Error('sample larger than population');
  }
  if (input.requiredCategories !== undefined) {
    for (const c of input.requiredCategories) {
      if (!CATEGORIES.includes(c)) throw new Error(`unknown requiredCategory: ${c}`);
    }
    if (new Set(input.requiredCategories).size !== input.requiredCategories.length) {
      throw new Error('duplicate requiredCategory');
    }
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');

  const seenIds = new Set<string>();
  let compromised = false;
  let latestMs = -Infinity;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error(`foreign source unit: ${u.checkId}`);
    if (seenIds.has(u.checkId)) throw new Error(`duplicate checkId: ${u.checkId}`);
    seenIds.add(u.checkId);
    if (!CATEGORIES.includes(u.category)) throw new Error(`unknown category: ${u.checkId}`);
    if (!SEVERITIES.includes(u.severity)) throw new Error(`unknown severity: ${u.checkId}`);
    if (!RESULTS.includes(u.claimedResult)) throw new Error(`unknown claimedResult: ${u.checkId}`);
    if (!DIGEST_RE.test(u.expectedDigest) || !DIGEST_RE.test(u.contentDigest)) {
      throw new Error(`bad digest shape: ${u.checkId}`);
    }
    if (u.observedDigest !== null && !DIGEST_RE.test(u.observedDigest)) {
      throw new Error(`bad observed digest: ${u.checkId}`);
    }
    if (u.observedContentDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedContentDigest)) {
        throw new Error(`bad observed content digest: ${u.checkId}`);
      }
      if (u.observedContentDigest.toLowerCase() !== u.contentDigest.toLowerCase()) {
        compromised = true;
      }
    }
    const t = Date.parse(u.auditedAt);
    if (!Number.isFinite(t)) throw new Error(`bad auditedAt: ${u.checkId}`);
    if (t > nowMs) throw new Error(`auditedAt in future: ${u.checkId}`);
    if (t > latestMs) latestMs = t;
    if (u.dueAt !== undefined && !Number.isFinite(Date.parse(u.dueAt))) {
      throw new Error(`bad dueAt: ${u.checkId}`);
    }
  }

  const independent = input.auditorId !== input.sourceOwnerId;
  let passCount = 0;
  let failCount = 0;
  let notApplicableCount = 0;
  let criticalFailCount = 0;
  let highFailCount = 0;
  let missedFailCount = 0;
  let falseFailCount = 0;
  let claimMismatch = false;
  let unhandled = false;
  let overdue = false;
  const presentCategories = new Set<SourceAuditCategory>();
  const findings: SourceAuditFinding[] = [];

  for (const u of input.units) {
    presentCategories.add(u.category);
    const issues: string[] = [];
    let result: SourceAuditResult;
    if (u.claimedResult === 'not-applicable' && u.justificationRef) {
      result = 'not-applicable';
      notApplicableCount += 1;
    } else if (
      u.claimedResult !== 'not-applicable' &&
      u.evidenceRef &&
      u.observedDigest !== null &&
      u.observedDigest.toLowerCase() === u.expectedDigest.toLowerCase()
    ) {
      result = 'pass';
      passCount += 1;
    } else {
      result = 'fail';
      failCount += 1;
      if (u.severity === 'critical') criticalFailCount += 1;
      if (u.severity === 'high') highFailCount += 1;
      if (u.claimedResult === 'not-applicable') issues.push('unjustified-na');
      else if (!u.evidenceRef || u.observedDigest === null) issues.push('missing-evidence');
      else issues.push('evidence-mismatch');
    }

    if (u.claimedResult !== result) {
      issues.push('claim-mismatch');
      claimMismatch = true;
      if (result === 'fail' && u.claimedResult !== 'fail') missedFailCount += 1;
      if (result !== 'fail' && u.claimedResult === 'fail') falseFailCount += 1;
    }

    if (result === 'fail') {
      const verified =
        u.remediationRef !== undefined &&
        u.remediationVerifiedBy !== undefined &&
        u.remediationVerifiedBy !== input.auditorId &&
        u.remediationVerifiedBy !== input.sourceOwnerId;
      if (!u.remediationRef) {
        issues.push('unhandled-finding');
        unhandled = true;
      } else if (!verified) {
        issues.push('remediation-unverified');
      }
      if (u.dueAt !== undefined && Date.parse(u.dueAt) < nowMs && !verified) {
        issues.push('overdue-finding');
        overdue = true;
      }
    }
    findings.push({
      checkId: u.checkId,
      category: u.category,
      severity: u.severity,
      recomputedResult: result,
      issues,
    });
  }

  const unitCount = input.units.length;
  const judged = passCount + failCount;
  const failRatio = judged === 0 ? null : failCount / judged;
  const coverageRatio =
    input.populationSize === undefined || input.populationSize === 0
      ? null
      : unitCount / input.populationSize;
  const missingCategories = (input.requiredCategories ?? []).filter(
    (c) => !presentCategories.has(c),
  );
  const declaredPassTotalMatches =
    input.declaredPassTotal === undefined ? null : input.declaredPassTotal === passCount;
  const declaredFailTotalMatches =
    input.declaredFailTotal === undefined ? null : input.declaredFailTotal === failCount;
  const declaredCheckTotalMatches =
    input.declaredCheckTotal === undefined ? null : input.declaredCheckTotal === unitCount;

  const minUnits = config.minUnits ?? 2;
  const insufficient =
    unitCount < minUnits ||
    input.requiredCategories === undefined ||
    (config.minCoverage !== undefined && input.populationSize === undefined);
  const coverageGap =
    missingCategories.length > 0 ||
    (config.minCoverage !== undefined &&
      coverageRatio !== null &&
      coverageRatio < config.minCoverage);
  const excess =
    config.maxFailRatio !== undefined &&
    failRatio !== null &&
    failRatio > config.maxFailRatio;
  const stale =
    config.staleMs !== undefined && unitCount > 0 && nowMs - latestMs > config.staleMs;

  let verdict: SourceAuditVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (!independent) verdict = 'not-independent';
  else if (coverageGap) verdict = 'coverage-gap';
  else if (claimMismatch) verdict = 'claim-mismatch';
  else if (criticalFailCount > 0) verdict = 'critical-finding';
  else if (overdue) verdict = 'overdue-finding';
  else if (unhandled) verdict = 'unhandled-finding';
  else if (excess) verdict = 'fail-excess';
  else if (failCount > 0) verdict = 'findings-open';
  else if (
    declaredPassTotalMatches === false ||
    declaredFailTotalMatches === false ||
    declaredCheckTotalMatches === false
  ) {
    verdict = 'total-mismatch';
  } else if (stale) verdict = 'stale';

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    verdict,
    independent,
    unitCount,
    passCount,
    failCount,
    notApplicableCount,
    criticalFailCount,
    highFailCount,
    missedFailCount,
    falseFailCount,
    failRatio,
    coverageRatio,
    missingCategories,
    findings,
    declaredPassTotalMatches,
    declaredFailTotalMatches,
    declaredCheckTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceAuditClean(report: SourceAuditReport): void {
  if (!report.passed) throw new Error(`source audit not clean: ${report.verdict}`);
}
