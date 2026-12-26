// 意义引擎源证明口径 · 真接线新功能片 (liudi-new-s2w145-1225, 2026-12-25)
//
// 管"谁对一个源的什么声明作了证明、证明还有效吗、
// 够不够人数":与审计分工——审计管逐项检查过没过,
// 本片管证明人对声明的背书本身;与证据分工——证据
// 管指针在不在,本片管背书绑没绑住被证明对象、
// 有没有过期/撤销/否认;与保证分工——保证管综合
// 信心,本片管逐份证明有效性与法定人数,不拿一份
// 自证冒充独立证明,更不拿证明齐全冒充源为真。
// 签名只登记 signatureRef 指针,本片不验密码学签名,
// 不冒充已验签;真验签须另案注入核验结果。
// - 独立先行:attesterId 与 sourceOwnerId 相同判
//   self-attested——自证不采信、不计入法定人数;
//   同一证明人对同一声明重复证明逐件点名
//   duplicate-attestation,人数按 distinct 证明人算,
//   一人多份不凑人数。
// - 覆盖与人数:requiredClaimTypes 与
//   minAttestersPerClaim 必须注入,任一未注入判
//   insufficient-data 不垫判定;必证声明缺一逐类点名
//   missing-claim;每类有效独立证明人数不足
//   minAttestersPerClaim 逐类点名 quorum-short。
// - 逐份有效性重算:attested 须 evidenceRef 与
//   signatureRef 齐全,缺一判 invalid-attestation;
//   qualified 须 qualificationRef,无附条件说明同样
//   invalid,有效附条件证明判 qualified 不冒充
//   无条件通过;denied 须 disputeRef,无否认依据
//   invalid,有效否认判 disputed 优先于人数判定——
//   有人正式否认时不许拿多数背书盖过去。
// - 时效有账:expiresAt<=issuedAt 直接抛;已过期
//   (expiresAt<=now)证明不计人数、逐件点名 expired;
//   revokedAt<=now 已撤销不计人数、点名 revoked,
//   撤销须 revocationRef,无撤销依据的撤销声称
//   invalid;revokedAt 在未来点名 revocation-pending
//   且仍有效,不提前作废。过期占比=过期/总份数,
//   分母零恒 null,超 maxExpiredRatio(可配)判
//   expired-excess,未注入不判定。
// - 摘要绑定:subjectDigest/observedSubjectDigest 须
//   64 位十六进制,坏形直接抛;实查被证明对象摘要
//   与证明绑定的 subjectDigest 不符判 compromised
//   优先一切——证明的是另一件东西,背书作废。
// - 声明对账:declaredValidTotal/declaredAttesterTotal
//   注入时逐数对版(有效份数/distinct 有效独立证明
//   人数),不等判 total-mismatch,未注入恒 null。
// - issuedAt 未来直接抛;最新证明距 now 超 staleMs
//   (可配)判 stale。件数低于 minUnits(可配)或空批
//   判 insufficient-data。异源混入/重复
//   attestationId/未知声明类型/未知声称状态直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常但 fetchAllowed 恒 false、passed 恒
//   false、断言恒抛。
// - 本片只判读证明不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进证明账冒充实测。

export type SourceAttestationClaimType =
  | 'identity'
  | 'ownership'
  | 'license'
  | 'freshness'
  | 'integrity'
  | 'completeness';

export type SourceAttestationStatus = 'attested' | 'qualified' | 'denied';

export interface SourceAttestationUnit {
  attestationId: string;
  sourceId: string;
  attesterId: string;
  claimType: SourceAttestationClaimType;
  claimedStatus: SourceAttestationStatus;
  /** 被证明对象的摘要;证明绑死这一件。 */
  subjectDigest: string;
  /** 实查被证明对象摘要;不符判 compromised。 */
  observedSubjectDigest?: string;
  /** attested/qualified 必填证据指针。 */
  evidenceRef?: string;
  /** 签名指针;只登记不验签,不冒充已验签。 */
  signatureRef?: string;
  /** qualified 必填附条件说明指针。 */
  qualificationRef?: string;
  /** denied 必填否认依据指针。 */
  disputeRef?: string;
  issuedAt: string;
  expiresAt: string;
  revokedAt?: string;
  /** 撤销必填依据指针。 */
  revocationRef?: string;
}

export interface SourceAttestationInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceAttestationUnit[];
  /** 必证声明类型;未注入不判定。 */
  requiredClaimTypes?: SourceAttestationClaimType[];
  declaredValidTotal?: number;
  declaredAttesterTotal?: number;
  now: string;
}

export interface SourceAttestationConfig {
  /** 每类声明所需 distinct 独立证明人数;未注入不判定。 */
  minAttestersPerClaim?: number;
  maxExpiredRatio?: number;
  staleMs?: number;
  minUnits?: number;
  enabled?: boolean;
}

export type SourceAttestationVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'disputed'
  | 'self-attested'
  | 'duplicate-attestation'
  | 'invalid-attestation'
  | 'missing-claim'
  | 'quorum-short'
  | 'expired-excess'
  | 'qualified'
  | 'total-mismatch'
  | 'stale'
  | 'clean';

export interface SourceAttestationFinding {
  attestationId: string;
  attesterId: string;
  claimType: SourceAttestationClaimType;
  claimedStatus: SourceAttestationStatus;
  /** 重算后是否有效且计入法定人数。 */
  countsTowardQuorum: boolean;
  issues: string[];
}

export interface SourceAttestationReport {
  sourceId: string;
  verdict: SourceAttestationVerdict;
  unitCount: number;
  validCount: number;
  expiredCount: number;
  revokedCount: number;
  selfAttestedCount: number;
  duplicateCount: number;
  invalidCount: number;
  deniedCount: number;
  qualifiedCount: number;
  /** distinct 有效独立证明人总数。 */
  attesterCount: number;
  expiredRatio: number | null;
  missingClaimTypes: SourceAttestationClaimType[];
  /** 每类声明的有效独立证明人数。 */
  quorumByClaim: Partial<Record<SourceAttestationClaimType, number>>;
  shortClaimTypes: SourceAttestationClaimType[];
  findings: SourceAttestationFinding[];
  declaredValidTotalMatches: boolean | null;
  declaredAttesterTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const CLAIM_TYPES: SourceAttestationClaimType[] = [
  'identity',
  'ownership',
  'license',
  'freshness',
  'integrity',
  'completeness',
];
const STATUSES: SourceAttestationStatus[] = ['attested', 'qualified', 'denied'];

export function assessSourceAttestation(
  input: SourceAttestationInput,
  config: SourceAttestationConfig = {},
): SourceAttestationReport {
  if (
    config.minAttestersPerClaim !== undefined &&
    (!Number.isInteger(config.minAttestersPerClaim) || config.minAttestersPerClaim < 1)
  ) {
    throw new Error('minAttestersPerClaim must be a positive integer');
  }
  if (
    config.maxExpiredRatio !== undefined &&
    !(config.maxExpiredRatio >= 0 && config.maxExpiredRatio <= 1)
  ) {
    throw new Error('maxExpiredRatio must be in [0,1]');
  }
  if (input.requiredClaimTypes !== undefined) {
    for (const c of input.requiredClaimTypes) {
      if (!CLAIM_TYPES.includes(c)) throw new Error(`unknown requiredClaimType: ${c}`);
    }
    if (new Set(input.requiredClaimTypes).size !== input.requiredClaimTypes.length) {
      throw new Error('duplicate requiredClaimType');
    }
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');

  const seenIds = new Set<string>();
  let compromised = false;
  let latestMs = -Infinity;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error(`foreign source unit: ${u.attestationId}`);
    if (seenIds.has(u.attestationId)) throw new Error(`duplicate attestationId: ${u.attestationId}`);
    seenIds.add(u.attestationId);
    if (!CLAIM_TYPES.includes(u.claimType)) throw new Error(`unknown claimType: ${u.attestationId}`);
    if (!STATUSES.includes(u.claimedStatus)) throw new Error(`unknown claimedStatus: ${u.attestationId}`);
    if (!DIGEST_RE.test(u.subjectDigest)) throw new Error(`bad subject digest: ${u.attestationId}`);
    if (u.observedSubjectDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedSubjectDigest)) {
        throw new Error(`bad observed subject digest: ${u.attestationId}`);
      }
      if (u.observedSubjectDigest.toLowerCase() !== u.subjectDigest.toLowerCase()) {
        compromised = true;
      }
    }
    const issued = Date.parse(u.issuedAt);
    const expires = Date.parse(u.expiresAt);
    if (!Number.isFinite(issued)) throw new Error(`bad issuedAt: ${u.attestationId}`);
    if (!Number.isFinite(expires)) throw new Error(`bad expiresAt: ${u.attestationId}`);
    if (issued > nowMs) throw new Error(`issuedAt in future: ${u.attestationId}`);
    if (expires <= issued) throw new Error(`expiresAt not after issuedAt: ${u.attestationId}`);
    if (u.revokedAt !== undefined && !Number.isFinite(Date.parse(u.revokedAt))) {
      throw new Error(`bad revokedAt: ${u.attestationId}`);
    }
    if (issued > latestMs) latestMs = issued;
  }

  let validCount = 0;
  let expiredCount = 0;
  let revokedCount = 0;
  let selfAttestedCount = 0;
  let duplicateCount = 0;
  let invalidCount = 0;
  let deniedCount = 0;
  let qualifiedCount = 0;
  const findings: SourceAttestationFinding[] = [];
  const quorumSets = new Map<SourceAttestationClaimType, Set<string>>();
  const seenAttesterClaim = new Set<string>();
  const presentClaimTypes = new Set<SourceAttestationClaimType>();

  for (const u of input.units) {
    presentClaimTypes.add(u.claimType);
    const issues: string[] = [];
    const self = u.attesterId === input.sourceOwnerId;
    const dupKey = `${u.attesterId}\u0000${u.claimType}`;
    const duplicate = seenAttesterClaim.has(dupKey);
    seenAttesterClaim.add(dupKey);
    const expired = Date.parse(u.expiresAt) <= nowMs;
    const revoked = u.revokedAt !== undefined && Date.parse(u.revokedAt) <= nowMs;
    const revocationPending = u.revokedAt !== undefined && Date.parse(u.revokedAt) > nowMs;

    let invalid = false;
    if (u.claimedStatus === 'denied') {
      if (!u.disputeRef) invalid = true;
    } else {
      if (!u.evidenceRef || !u.signatureRef) invalid = true;
      if (u.claimedStatus === 'qualified' && !u.qualificationRef) invalid = true;
    }
    if (revoked && !u.revocationRef) invalid = true;

    if (self) {
      issues.push('self-attested');
      selfAttestedCount += 1;
    }
    if (duplicate) {
      issues.push('duplicate-attestation');
      duplicateCount += 1;
    }
    if (expired) {
      issues.push('expired');
      expiredCount += 1;
    }
    if (revoked) {
      issues.push('revoked');
      revokedCount += 1;
    }
    if (revocationPending) issues.push('revocation-pending');
    if (invalid) {
      issues.push('invalid-attestation');
      invalidCount += 1;
    }

    const effective = !expired && !revoked && !invalid;
    if (effective && u.claimedStatus === 'denied') {
      issues.push('disputed');
      deniedCount += 1;
    }
    if (effective && u.claimedStatus === 'qualified') {
      issues.push('qualified');
      qualifiedCount += 1;
    }

    const counts =
      effective && !self && !duplicate && u.claimedStatus === 'attested';
    if (counts) {
      validCount += 1;
      let set = quorumSets.get(u.claimType);
      if (!set) {
        set = new Set<string>();
        quorumSets.set(u.claimType, set);
      }
      set.add(u.attesterId);
    }
    findings.push({
      attestationId: u.attestationId,
      attesterId: u.attesterId,
      claimType: u.claimType,
      claimedStatus: u.claimedStatus,
      countsTowardQuorum: counts,
      issues,
    });
  }

  const unitCount = input.units.length;
  const quorumByClaim: Partial<Record<SourceAttestationClaimType, number>> = {};
  const allAttesters = new Set<string>();
  for (const [claim, set] of quorumSets) {
    quorumByClaim[claim] = set.size;
    for (const a of set) allAttesters.add(a);
  }
  const attesterCount = allAttesters.size;
  const expiredRatio = unitCount === 0 ? null : expiredCount / unitCount;
  const missingClaimTypes = (input.requiredClaimTypes ?? []).filter(
    (c) => !presentClaimTypes.has(c),
  );
  const shortClaimTypes =
    config.minAttestersPerClaim === undefined
      ? []
      : (input.requiredClaimTypes ?? []).filter(
          (c) => (quorumByClaim[c] ?? 0) < (config.minAttestersPerClaim as number),
        );
  const declaredValidTotalMatches =
    input.declaredValidTotal === undefined ? null : input.declaredValidTotal === validCount;
  const declaredAttesterTotalMatches =
    input.declaredAttesterTotal === undefined
      ? null
      : input.declaredAttesterTotal === attesterCount;

  const minUnits = config.minUnits ?? 2;
  const insufficient =
    unitCount < minUnits ||
    input.requiredClaimTypes === undefined ||
    config.minAttestersPerClaim === undefined;
  const expiredExcess =
    config.maxExpiredRatio !== undefined &&
    expiredRatio !== null &&
    expiredRatio > config.maxExpiredRatio;
  const stale =
    config.staleMs !== undefined && unitCount > 0 && nowMs - latestMs > config.staleMs;

  let verdict: SourceAttestationVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (deniedCount > 0) verdict = 'disputed';
  else if (selfAttestedCount > 0) verdict = 'self-attested';
  else if (duplicateCount > 0) verdict = 'duplicate-attestation';
  else if (invalidCount > 0) verdict = 'invalid-attestation';
  else if (missingClaimTypes.length > 0) verdict = 'missing-claim';
  else if (shortClaimTypes.length > 0) verdict = 'quorum-short';
  else if (expiredExcess) verdict = 'expired-excess';
  else if (qualifiedCount > 0) verdict = 'qualified';
  else if (declaredValidTotalMatches === false || declaredAttesterTotalMatches === false) {
    verdict = 'total-mismatch';
  } else if (stale) verdict = 'stale';

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    verdict,
    unitCount,
    validCount,
    expiredCount,
    revokedCount,
    selfAttestedCount,
    duplicateCount,
    invalidCount,
    deniedCount,
    qualifiedCount,
    attesterCount,
    expiredRatio,
    missingClaimTypes,
    quorumByClaim,
    shortClaimTypes,
    findings,
    declaredValidTotalMatches,
    declaredAttesterTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceAttestationClean(report: SourceAttestationReport): void {
  if (!report.passed) throw new Error(`source attestation not clean: ${report.verdict}`);
}
