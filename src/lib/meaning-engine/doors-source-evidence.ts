// 意义引擎源证据口径 · 真接线新功能片 (liudi-new-s2w119-1225, 2026-12-25)
//
// 管"支撑一扇源的证据本身成不成立":与置信/校准片分工——
// 置信管历史成功率下界,校准管概率对不对版,本片管证据台账:
// 每件证据从哪来、摘要对不对得上、谁采集谁核验、还新不新、
// 覆盖了哪些声明。证据件数多不算数:同摘要重复件不双计,
// 弱证据(转述/手记)再多也不冒充一手证据,自采自核不算
// 独立核验,过期/撤销/被替代的证据不进有效账。
// - 种类八类登记:official-response/raw-payload/catalog-card/
//   license-text 为一手,probe-log/screenshot 为佐证,
//   third-party-record/manual-note 为弱证据;种类外抛。
// - 每件须 evidenceId+capturedAt+collectorId+64 位摘要;
//   摘要形坏逐件点名不进有效账,声明摘要与实查摘要不符判
//   篡改 compromised 优先一切——对不上的证据不采信。
// - 来源链:parentEvidenceId 须指向账内更早的证据,自指抛,
//   孤儿父引用逐件点名;originRef 缺失逐件点名不冒充出处。
// - 状态账:active 才进有效账;superseded 须有替代件、revoked
//   须有撤销理由、retainUntil 到期即过期不进有效账,三者
//   如实分账不静默消失,也不拿旧证据撑今天的结论。
// - 独立核验:verifierId 与 collectorId 相同为自核不计数并
//   点名,核验早于采集/在未来不采信;核验覆盖按有效证据算。
// - 覆盖分母不垫数:requiredClaimRefs 未注入声明覆盖率恒
//   null 并挡 sufficient,不拿"没说要覆盖什么"冒充全覆盖。
// - 判定分开:篡改 compromised > 有效件不足 insufficient-data
//   > 无一手 weak-only > 一手太旧 stale > 任一门槛未满 thin
//   > 全过 sufficient。门槛全可配不写死,坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读证据不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进证据账。

export type SourceEvidenceKind =
  | 'official-response'
  | 'raw-payload'
  | 'catalog-card'
  | 'license-text'
  | 'probe-log'
  | 'screenshot'
  | 'third-party-record'
  | 'manual-note';

export type SourceEvidenceStatus = 'active' | 'superseded' | 'revoked';

export interface SourceEvidenceItem {
  evidenceId: string;
  sourceId: string;
  kind: SourceEvidenceKind;
  /** 声明的 64 位十六进制摘要。 */
  digest: string;
  /** 实查摘要;与声明不符判篡改。 */
  observedDigest?: string | null;
  capturedAt: string;
  collectorId: string;
  /** 出处引用;缺失逐件点名。 */
  originRef?: string | null;
  /** 本件支撑的声明引用。 */
  claimRefs?: string[];
  /** 来源链父证据,须指向账内更早的证据。 */
  parentEvidenceId?: string | null;
  verifierId?: string | null;
  verifiedAt?: string | null;
  status?: SourceEvidenceStatus;
  supersededById?: string | null;
  revocationReason?: string | null;
  /** 留存截止;到期不进有效账。 */
  retainUntil?: string | null;
}

export interface SourceEvidenceInput {
  sourceId: string;
  evidence: SourceEvidenceItem[];
  /** 应覆盖的声明清单;未注入覆盖率恒 null。 */
  requiredClaimRefs?: string[] | null;
  remediationPlanRef?: string | null;
  now: string;
}

export interface SourceEvidenceConfig {
  minActiveEvidence?: number;
  minPrimaryEvidence?: number;
  minDistinctKinds?: number;
  minIndependentCollectors?: number;
  minVerificationCoverage?: number;
  minClaimCoverage?: number;
  maxLatestPrimaryAgeMs?: number;
}

export type SourceEvidenceVerdict =
  | 'sufficient'
  | 'thin'
  | 'weak-only'
  | 'stale'
  | 'compromised'
  | 'insufficient-data';

export interface SourceEvidenceSummary {
  enabled: boolean;
  sourceId: string;
  verdict: SourceEvidenceVerdict;
  fetchAllowed: boolean;
  totalCount: number;
  /** 有效证据数:活跃/未过期/摘要形好/未篡改/同摘要只计一。 */
  activeCount: number;
  primaryCount: number;
  supportingCount: number;
  weakCount: number;
  distinctKindCount: number;
  independentCollectorCount: number;
  selfCollectedCount: number;
  verifiedCount: number;
  /** 核验覆盖;无有效证据恒 0。 */
  verificationCoverage: number;
  selfVerificationCount: number;
  duplicateDigestCount: number;
  badDigestCount: number;
  tamperedCount: number;
  missingOriginCount: number;
  orphanParentCount: number;
  supersededCount: number;
  revokedCount: number;
  expiredCount: number;
  /** 声明覆盖率;分母未注入恒 null 不垫。 */
  claimCoverage: number | null;
  missingClaimRefs: string[];
  latestPrimaryAgeMs: number | null;
  stale: boolean;
  requiresCommanderReview: boolean;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceEvidenceBatchSummary {
  enabled: boolean;
  total: number;
  sufficientKeys: string[];
  thinKeys: string[];
  weakOnlyKeys: string[];
  staleKeys: string[];
  compromisedKeys: string[];
  insufficientDataKeys: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DIGEST_RE = /^[0-9a-f]{64}$/i;

export const SOURCE_EVIDENCE_PRIMARY_KINDS: readonly SourceEvidenceKind[] = [
  'official-response',
  'raw-payload',
  'catalog-card',
  'license-text',
];
export const SOURCE_EVIDENCE_SUPPORTING_KINDS: readonly SourceEvidenceKind[] = [
  'probe-log',
  'screenshot',
];
export const SOURCE_EVIDENCE_WEAK_KINDS: readonly SourceEvidenceKind[] = [
  'third-party-record',
  'manual-note',
];

export const SOURCE_EVIDENCE_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: [
    'sufficient',
    'thin',
    'weak-only',
    'stale',
    'compromised',
    'insufficient-data',
  ],
  primaryKinds: SOURCE_EVIDENCE_PRIMARY_KINDS,
  supportingKinds: SOURCE_EVIDENCE_SUPPORTING_KINDS,
  weakKinds: SOURCE_EVIDENCE_WEAK_KINDS,
  statuses: ['active', 'superseded', 'revoked'],
  duplicateDigestNotDoubleCounted: true,
  weakEvidenceNotPrimary: true,
  selfVerificationNotIndependent: true,
  tamperedOverridesAll: true,
  expiredRevokedSupersededExcluded: true,
  claimCoverageDenominatorNotPadded: true,
  defaultMinActiveEvidence: 3,
  defaultMinPrimaryEvidence: 2,
  defaultMinDistinctKinds: 2,
  defaultMinIndependentCollectors: 2,
  defaultMinVerificationCoverage: 0.8,
  defaultMinClaimCoverage: 1,
  defaultMaxLatestPrimaryAgeMs: 7 * DAY_MS,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-evidence: invalid ${name} ${value}`);
  }
  return value;
}
function unitInterval(value: number, name: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`source-evidence: invalid ${name} ${value}`);
  }
  return value;
}
function nonEmpty(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`source-evidence: ${name} is required`);
  }
  return value;
}
function parseTime(value: string, name: string): number {
  const ms = Date.parse(nonEmpty(value, name));
  if (!Number.isFinite(ms)) {
    throw new Error(`source-evidence: invalid ${name} ${value}`);
  }
  return ms;
}

export function evaluateSourceEvidence(
  input: SourceEvidenceInput,
  config: SourceEvidenceConfig = {},
  enabled = false,
): SourceEvidenceSummary {
  const minActive = positiveInt(
    config.minActiveEvidence ?? SOURCE_EVIDENCE_SNAPSHOT.defaultMinActiveEvidence,
    'minActiveEvidence',
  );
  const minPrimary = positiveInt(
    config.minPrimaryEvidence ?? SOURCE_EVIDENCE_SNAPSHOT.defaultMinPrimaryEvidence,
    'minPrimaryEvidence',
  );
  const minKinds = positiveInt(
    config.minDistinctKinds ?? SOURCE_EVIDENCE_SNAPSHOT.defaultMinDistinctKinds,
    'minDistinctKinds',
  );
  const minCollectors = positiveInt(
    config.minIndependentCollectors ??
      SOURCE_EVIDENCE_SNAPSHOT.defaultMinIndependentCollectors,
    'minIndependentCollectors',
  );
  const minVerification = unitInterval(
    config.minVerificationCoverage ??
      SOURCE_EVIDENCE_SNAPSHOT.defaultMinVerificationCoverage,
    'minVerificationCoverage',
  );
  const minClaim = unitInterval(
    config.minClaimCoverage ?? SOURCE_EVIDENCE_SNAPSHOT.defaultMinClaimCoverage,
    'minClaimCoverage',
  );
  const maxPrimaryAgeMs = positiveInt(
    config.maxLatestPrimaryAgeMs ??
      SOURCE_EVIDENCE_SNAPSHOT.defaultMaxLatestPrimaryAgeMs,
    'maxLatestPrimaryAgeMs',
  );

  const sourceId = nonEmpty(input.sourceId, 'sourceId');
  const nowMs = parseTime(input.now, 'now');
  if (!Array.isArray(input.evidence)) {
    throw new Error('source-evidence: evidence must be an array');
  }
  const allKinds = new Set<string>([
    ...SOURCE_EVIDENCE_PRIMARY_KINDS,
    ...SOURCE_EVIDENCE_SUPPORTING_KINDS,
    ...SOURCE_EVIDENCE_WEAK_KINDS,
  ]);

  const blockers: string[] = [];
  if (!enabled) blockers.push('disabled-fail-closed');
  const addBlocker = (b: string) => {
    if (!blockers.includes(b)) blockers.push(b);
  };

  const seenIds = new Set<string>();
  const seenDigests = new Set<string>();
  const kinds = new Set<string>();
  const collectors = new Set<string>();
  const coveredClaims = new Set<string>();
  let previousMs = -Infinity;
  let activeCount = 0;
  let primaryCount = 0;
  let supportingCount = 0;
  let weakCount = 0;
  let selfCollectedCount = 0;
  let verifiedCount = 0;
  let selfVerificationCount = 0;
  let duplicateDigestCount = 0;
  let badDigestCount = 0;
  let tamperedCount = 0;
  let missingOriginCount = 0;
  let orphanParentCount = 0;
  let supersededCount = 0;
  let revokedCount = 0;
  let expiredCount = 0;
  let latestPrimaryMs: number | null = null;

  for (const item of input.evidence) {
    const evidenceId = nonEmpty(item.evidenceId, 'evidenceId');
    if (seenIds.has(evidenceId)) {
      throw new Error(`source-evidence: duplicate evidenceId ${evidenceId}`);
    }
    if (item.sourceId !== sourceId) {
      throw new Error(
        `source-evidence: evidence ${evidenceId} sourceId ${item.sourceId} is not ${sourceId}`,
      );
    }
    if (!allKinds.has(item.kind)) {
      throw new Error(
        `source-evidence: evidence ${evidenceId} kind not registered: ${item.kind}`,
      );
    }
    const status = item.status ?? 'active';
    if (status !== 'active' && status !== 'superseded' && status !== 'revoked') {
      throw new Error(
        `source-evidence: evidence ${evidenceId} status not registered: ${status}`,
      );
    }
    const capturedMs = parseTime(item.capturedAt, 'capturedAt');
    if (capturedMs > nowMs) {
      throw new Error(`source-evidence: evidence ${evidenceId} captured in the future`);
    }
    if (capturedMs < previousMs) {
      throw new Error(`source-evidence: evidence ${evidenceId} out of order`);
    }
    previousMs = capturedMs;
    const collectorId = nonEmpty(item.collectorId, 'collectorId');
    if (item.parentEvidenceId === evidenceId) {
      throw new Error(`source-evidence: evidence ${evidenceId} parent is itself`);
    }
    if (
      typeof item.parentEvidenceId === 'string' &&
      item.parentEvidenceId.trim() !== '' &&
      !seenIds.has(item.parentEvidenceId)
    ) {
      orphanParentCount += 1;
      addBlocker('orphan-parent-reference');
    }
    seenIds.add(evidenceId);

    if (status === 'superseded') {
      supersededCount += 1;
      if (!item.supersededById) addBlocker('superseded-without-successor');
      continue;
    }
    if (status === 'revoked') {
      revokedCount += 1;
      if (!item.revocationReason) addBlocker('revoked-without-reason');
      continue;
    }
    if (item.retainUntil) {
      const retainMs = parseTime(item.retainUntil, 'retainUntil');
      if (retainMs <= nowMs) {
        expiredCount += 1;
        continue;
      }
    }
    const digest = typeof item.digest === 'string' ? item.digest.trim() : '';
    if (!DIGEST_RE.test(digest)) {
      badDigestCount += 1;
      addBlocker('bad-digest-format');
      continue;
    }
    if (
      typeof item.observedDigest === 'string' &&
      item.observedDigest.trim() !== '' &&
      item.observedDigest.trim().toLowerCase() !== digest.toLowerCase()
    ) {
      tamperedCount += 1;
      addBlocker('tampered-digest-mismatch');
      continue;
    }
    const digestKey = digest.toLowerCase();
    if (seenDigests.has(digestKey)) {
      duplicateDigestCount += 1;
      addBlocker('duplicate-digest-not-double-counted');
      continue;
    }
    seenDigests.add(digestKey);

    activeCount += 1;
    kinds.add(item.kind);
    if (SOURCE_EVIDENCE_PRIMARY_KINDS.includes(item.kind)) {
      primaryCount += 1;
      latestPrimaryMs =
        latestPrimaryMs === null ? capturedMs : Math.max(latestPrimaryMs, capturedMs);
    } else if (SOURCE_EVIDENCE_SUPPORTING_KINDS.includes(item.kind)) {
      supportingCount += 1;
    } else {
      weakCount += 1;
    }
    if (collectorId === sourceId) {
      selfCollectedCount += 1;
      addBlocker('self-collected-not-independent');
    } else {
      collectors.add(collectorId);
    }
    if (typeof item.originRef !== 'string' || item.originRef.trim() === '') {
      missingOriginCount += 1;
      addBlocker('missing-origin-reference');
    }
    for (const claim of item.claimRefs ?? []) {
      if (typeof claim === 'string' && claim.trim() !== '') {
        coveredClaims.add(claim);
      }
    }
    if (typeof item.verifierId === 'string' && item.verifierId.trim() !== '') {
      if (item.verifierId === collectorId) {
        selfVerificationCount += 1;
        addBlocker('self-verification-not-independent');
      } else if (!item.verifiedAt) {
        addBlocker('verification-without-time');
      } else {
        const verifiedMs = parseTime(item.verifiedAt, 'verifiedAt');
        if (verifiedMs < capturedMs || verifiedMs > nowMs) {
          addBlocker('verification-time-inconsistent');
        } else {
          verifiedCount += 1;
        }
      }
    }
  }

  const verificationCoverage =
    activeCount > 0 ? verifiedCount / activeCount : 0;
  const required = input.requiredClaimRefs ?? null;
  let claimCoverage: number | null = null;
  let missingClaimRefs: string[] = [];
  if (required === null || required.length === 0) {
    addBlocker('claim-coverage-unknown');
  } else {
    const requiredSet = [...new Set(required)];
    missingClaimRefs = requiredSet.filter((c) => !coveredClaims.has(c));
    claimCoverage =
      (requiredSet.length - missingClaimRefs.length) / requiredSet.length;
    if (claimCoverage < minClaim) addBlocker('claim-coverage-below-threshold');
  }

  const latestPrimaryAgeMs =
    latestPrimaryMs === null ? null : nowMs - latestPrimaryMs;
  const stale =
    latestPrimaryAgeMs !== null && latestPrimaryAgeMs > maxPrimaryAgeMs;
  if (stale) addBlocker('stale-primary-evidence');
  if (activeCount < minActive) addBlocker('too-few-active-evidence');
  if (primaryCount < minPrimary) addBlocker('too-few-primary-evidence');
  if (kinds.size < minKinds) addBlocker('too-few-distinct-kinds');
  if (collectors.size < minCollectors) {
    addBlocker('insufficient-independent-collectors');
  }
  if (verificationCoverage < minVerification) {
    addBlocker('verification-coverage-below-threshold');
  }

  let verdict: SourceEvidenceVerdict;
  if (tamperedCount > 0) verdict = 'compromised';
  else if (activeCount < minActive) verdict = 'insufficient-data';
  else if (primaryCount === 0) verdict = 'weak-only';
  else if (stale) verdict = 'stale';
  else if (
    primaryCount < minPrimary ||
    kinds.size < minKinds ||
    collectors.size < minCollectors ||
    verificationCoverage < minVerification ||
    claimCoverage === null ||
    claimCoverage < minClaim ||
    missingOriginCount > 0 ||
    duplicateDigestCount > 0 ||
    badDigestCount > 0 ||
    orphanParentCount > 0 ||
    selfCollectedCount > 0
  ) {
    verdict = 'thin';
  } else {
    verdict = 'sufficient';
  }

  const requiresCommanderReview =
    verdict === 'compromised' || verdict === 'stale' || verdict === 'weak-only';
  if (requiresCommanderReview && !input.remediationPlanRef) {
    addBlocker('missing-remediation-plan');
  }

  const passed =
    enabled &&
    verdict === 'sufficient' &&
    blockers.filter((b) => b !== 'disabled-fail-closed').length === 0;
  return {
    enabled,
    sourceId,
    verdict,
    fetchAllowed: passed,
    totalCount: input.evidence.length,
    activeCount,
    primaryCount,
    supportingCount,
    weakCount,
    distinctKindCount: kinds.size,
    independentCollectorCount: collectors.size,
    selfCollectedCount,
    verifiedCount,
    verificationCoverage,
    selfVerificationCount,
    duplicateDigestCount,
    badDigestCount,
    tamperedCount,
    missingOriginCount,
    orphanParentCount,
    supersededCount,
    revokedCount,
    expiredCount,
    claimCoverage,
    missingClaimRefs,
    latestPrimaryAgeMs,
    stale,
    requiresCommanderReview,
    blockers,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceEvidenceSufficient(
  summary: SourceEvidenceSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-evidence: disabled fail-closed, sufficiency not asserted');
  }
  if (!summary.passed) {
    throw new Error(
      `source-evidence: ${summary.sourceId} evidence not sufficient (${summary.verdict}): ${summary.blockers.join(', ')}`,
    );
  }
}

export function summarizeSourceEvidences(
  summaries: SourceEvidenceSummary[],
  enabled = false,
): SourceEvidenceBatchSummary {
  const pick = (v: SourceEvidenceVerdict) =>
    summaries.filter((s) => s.verdict === v).map((s) => s.sourceId);
  return {
    enabled,
    total: summaries.length,
    sufficientKeys: pick('sufficient'),
    thinKeys: pick('thin'),
    weakOnlyKeys: pick('weak-only'),
    staleKeys: pick('stale'),
    compromisedKeys: pick('compromised'),
    insufficientDataKeys: pick('insufficient-data'),
    passed:
      enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
