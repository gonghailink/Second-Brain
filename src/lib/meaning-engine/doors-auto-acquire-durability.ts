// 数据源自动化获取耐久口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w195-1225)
//
// 与可用性片(availability)/连续性片(continuity)/复原片(recovery)/
// 快照片(snapshot)/备份类口径的分工:可用性管观察窗内可用多少,连续性管
// 跨轮次进度有没有丢,复原管事故后凭什么判定能恢复,快照管某一刻存了
// 什么;本片管耐久本身——已获取的数据与目录卡放久了还在不在、校验对不
// 对、副本够不够、腐坏了修没修、保留期到没到。存进去≠耐久,有一份≠
// 耐久,没巡检≠没腐坏:未巡检时段与未核副本必须如实单列,不许默认完好。
// - 保留期先行:资产登记时刻与目标保留天数配置注入,保留期未走完判
//   immature 耐久率恒 null 不提前报喜;目标未注入恒 null 不垫判定,
//   判 retention-target-missing 恒挡完成。
// - 巡检点登记:每次巡检须标时刻、副本数、完好/腐坏/缺失计数、
//   介质与位置清单、证据引用;时刻只进不退、未来恒抛;计数对不平
//   (完好+腐坏+缺失≠副本数)逐件点名恒挡,不许凑数。
// - 副本下限:最新巡检副本数低于配置下限判 replica-insufficient;
//   同位置多副本不算多样,不同位置数低于配置下限判
//   diversity-insufficient,同介质同位置一起坏的风险如实挡。
// - 腐坏与修复:腐坏/缺失未修复恒挡 durable;修复须带修复证据引用
//   且修复后须有一次新巡检全完好才算修好,口头修好不算;腐坏率
//   (历史腐坏+缺失)/历史巡检副本总数超配置上限判 corruption-excess。
// - 校验摘要:巡检须带实查摘要(64位)与登记摘要比对,不符判
//   compromised 优先恒挡;无实查摘要的巡检按未核单列 unverified,
//   不进完好分子,占比超配置上限恒挡。
// - 巡检间隔:相邻巡检间隔超配置上限逐段点名 scrub-gap,末次巡检
//   距今超陈旧线判 stale 恒挡;长期没人看不许默认耐久。
// - 耐久率口径写死:durability = 已核完好副本巡检次 / 已核副本巡检次,
//   分母零恒 null;未核不进分子也不进分母单列。声明副本数/完好数
//   与最新巡检对不平逐件点名 mismatch 恒挡 passed。
// - 核验完成分开:核验人不得是申请人/任一巡检席;完成只许指挥官
//   批准且巡检点数达 minCheckpoints(注入),未注入/不足恒挡;有
//   compromised/immature/未修复腐坏恒不许完成。
// - 防双耐久案:案号/幂等键全账唯一;同资产+种类+版本同时只许一笔
//   未终态。凭证/令牌/密钥字段出现直接抛。断连源不计覆盖。
// - 覆盖不垫数:应耐久目标资产清单调用方注入,无 completed 案的
//   资产逐项点名 uncovered,分母未注入/为空覆盖率恒 null;空账
//   恒不通过。
// - 指纹链:登记时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不
//   冒充密码学签名),改声明不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着登记/巡检/修复/核验/
//   完成/驳回/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进耐久判定。

export const AUTO_ACQUIRE_DURABILITY_KINDS = [
  'queue', 'manifest', 'catalog-card', 'ledger', 'lake-object',
] as const;
export type AutoAcquireDurabilityKind =
  (typeof AUTO_ACQUIRE_DURABILITY_KINDS)[number];

export const DURABILITY_MEDIA = [
  'd1', 'r2', 'github-lake', 'local-disk', 'netdisk',
] as const;
export type DurabilityMedia = (typeof DURABILITY_MEDIA)[number];

export type DurabilityVerdict =
  | 'durable' | 'immature' | 'retention-target-missing'
  | 'insufficient-data' | 'replica-insufficient'
  | 'diversity-insufficient' | 'corruption-unrepaired'
  | 'corruption-excess' | 'unverified-excess' | 'scrub-gap'
  | 'stale' | 'compromised';

export interface DurabilityConfig {
  enabled?: boolean;
  retentionDays?: number;
  minReplicas?: number;
  minDistinctLocations?: number;
  maxCorruptionRatio?: number;
  maxUnverifiedRatio?: number;
  maxScrubGapDays?: number;
  maxStaleDays?: number;
  minCheckpoints?: number;
}

export interface DurabilityScrubInput {
  scrubId: string;
  observedAt: string;
  recordedBy: string;
  replicaCount: number;
  intactCount: number;
  corruptCount: number;
  missingCount: number;
  locations: string[];
  media: DurabilityMedia[];
  observedDigest?: string;
  evidenceRef?: string;
}

export interface DurabilityRepairInput {
  repairId: string;
  repairedAt: string;
  repairedBy: string;
  evidenceRef: string;
  note?: string;
}

export interface DurabilityCaseInput {
  caseId: string;
  idempotencyKey: string;
  assetId: string;
  queueId: string;
  kind: AutoAcquireDurabilityKind;
  version: string;
  registeredAt: string;
  registeredDigest: string;
  applicant: string;
  declaredReplicaCount?: number;
  declaredIntactCount?: number;
}

interface ScrubRecord extends DurabilityScrubInput {
  verified: boolean;
  digestMatch: boolean | null;
  flags: string[];
}

interface CaseRecord {
  input: DurabilityCaseInput;
  status: 'planned' | 'verified' | 'completed' | 'rejected' | 'aborted';
  scrubs: ScrubRecord[];
  repairs: DurabilityRepairInput[];
  fingerprint: string;
  prevFingerprint: string;
  verifiedBy?: string;
  completedBy?: string;
}

const CREDENTIAL_KEYS = [
  'credential', 'credentials', 'token', 'secret', 'password',
  'apiKey', 'api_key', 'privateKey', 'accessKey',
];

function assertNoCredentials(obj: unknown, where: string): void {
  if (obj === null || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (CREDENTIAL_KEYS.includes(k)) {
      throw new Error(`credential field forbidden in ${where}: ${k}`);
    }
    if (v !== null && typeof v === 'object') assertNoCredentials(v, where);
  }
}

function parseTime(s: string, field: string): number {
  const t = Date.parse(s);
  if (!Number.isFinite(t)) throw new Error(`bad time ${field}: ${s}`);
  return t;
}

function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function headerFingerprint(input: DurabilityCaseInput, prev: string): string {
  return fnv1a([
    prev, input.caseId, input.idempotencyKey, input.assetId, input.queueId,
    input.kind, input.version, input.registeredAt, input.registeredDigest,
    input.applicant, String(input.declaredReplicaCount ?? ''),
    String(input.declaredIntactCount ?? ''),
  ].join('|'));
}

const DAY_MS = 86400000;

export interface DurabilityCaseReport {
  caseId: string;
  assetId: string;
  queueId: string;
  kind: AutoAcquireDurabilityKind;
  status: CaseRecord['status'];
  verdict: DurabilityVerdict;
  ageDays: number;
  retentionDays: number | null;
  scrubCount: number;
  latestReplicaCount: number | null;
  latestIntactCount: number | null;
  latestCorruptCount: number | null;
  latestMissingCount: number | null;
  distinctLocations: number;
  distinctMedia: number;
  durability: number | null;
  corruptionRatio: number | null;
  unverifiedRatio: number | null;
  unrepairedCorruption: boolean;
  flags: string[];
  passed: boolean;
}

export interface DurabilitySummary {
  enabled: boolean;
  caseCount: number;
  completedCount: number;
  verdictCounts: Record<string, number>;
  uncoveredAssets: string[];
  coverageRate: number | null;
  tamperedCaseIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export class AutoAcquireDurabilityLedger {
  private readonly config: DurabilityConfig;
  private readonly cases = new Map<string, CaseRecord>();
  private readonly idempotency = new Set<string>();
  private lastFingerprint = 'genesis';

  constructor(config: DurabilityConfig = {}) {
    for (const k of ['maxCorruptionRatio', 'maxUnverifiedRatio'] as const) {
      const v = config[k];
      if (v !== undefined && !(v >= 0 && v <= 1)) {
        throw new Error(`${k} must be in [0,1]`);
      }
    }
    for (const k of ['retentionDays', 'minReplicas',
      'minDistinctLocations', 'maxScrubGapDays', 'maxStaleDays',
      'minCheckpoints'] as const) {
      const v = config[k];
      if (v !== undefined && !(v > 0)) throw new Error(`${k} must be > 0`);
    }
    this.config = config;
  }

  private assertEnabled(op: string): void {
    if (!this.config.enabled) {
      throw new Error(`durability ledger disabled (fail-closed): ${op}`);
    }
  }

  plan(input: DurabilityCaseInput): void {
    this.assertEnabled('plan');
    assertNoCredentials(input, 'plan');
    if (!AUTO_ACQUIRE_DURABILITY_KINDS.includes(input.kind)) {
      throw new Error(`bad kind: ${input.kind}`);
    }
    if (!/^[0-9a-f]{64}$/.test(input.registeredDigest)) {
      throw new Error('registeredDigest must be 64 hex chars');
    }
    if (this.cases.has(input.caseId)) {
      throw new Error(`duplicate case: ${input.caseId}`);
    }
    if (this.idempotency.has(input.idempotencyKey)) {
      throw new Error(`duplicate idempotencyKey: ${input.idempotencyKey}`);
    }
    parseTime(input.registeredAt, 'registeredAt');
    for (const c of this.cases.values()) {
      if (c.input.assetId === input.assetId &&
          c.input.kind === input.kind &&
          c.input.version === input.version &&
          (c.status === 'planned' || c.status === 'verified')) {
        throw new Error(`active durability case exists for ${input.assetId}`);
      }
    }
    const prev = this.lastFingerprint;
    const fp = headerFingerprint(input, prev);
    this.cases.set(input.caseId, {
      input, status: 'planned', scrubs: [], repairs: [],
      fingerprint: fp, prevFingerprint: prev,
    });
    this.idempotency.add(input.idempotencyKey);
    this.lastFingerprint = fp;
  }

  scrub(caseId: string, input: DurabilityScrubInput, nowIso: string): void {
    this.assertEnabled('scrub');
    assertNoCredentials(input, 'scrub');
    const c = this.mustCase(caseId);
    if (c.status !== 'planned') throw new Error(`case not planned: ${caseId}`);
    if (c.scrubs.some((s) => s.scrubId === input.scrubId)) {
      throw new Error(`duplicate scrub: ${input.scrubId}`);
    }
    const now = parseTime(nowIso, 'now');
    const observed = parseTime(input.observedAt, 'observedAt');
    if (observed > now) throw new Error('scrub in future');
    if (observed < parseTime(c.input.registeredAt, 'registeredAt')) {
      throw new Error('scrub before registration');
    }
    const last = c.scrubs[c.scrubs.length - 1];
    if (last && observed <= parseTime(last.observedAt, 'observedAt')) {
      throw new Error('scrub time must move forward');
    }
    for (const [k, v] of [['replicaCount', input.replicaCount],
      ['intactCount', input.intactCount],
      ['corruptCount', input.corruptCount],
      ['missingCount', input.missingCount]] as const) {
      if (!Number.isInteger(v) || v < 0) {
        throw new Error(`${k} must be a non-negative integer`);
      }
    }
    if (input.intactCount + input.corruptCount + input.missingCount !==
        input.replicaCount) {
      throw new Error('scrub counts do not add up to replicaCount');
    }
    if (input.locations.length === 0) {
      throw new Error('scrub locations must not be empty');
    }
    for (const m of input.media) {
      if (!DURABILITY_MEDIA.includes(m)) throw new Error(`bad media: ${m}`);
    }
    if (input.media.length === 0) throw new Error('scrub media must not be empty');
    const flags: string[] = [];
    let digestMatch: boolean | null = null;
    if (input.observedDigest !== undefined) {
      if (!/^[0-9a-f]{64}$/.test(input.observedDigest)) {
        throw new Error('observedDigest must be 64 hex chars');
      }
      digestMatch = input.observedDigest === c.input.registeredDigest;
      if (!digestMatch) flags.push('digest-mismatch');
    } else {
      flags.push('unverified-scrub');
    }
    if (!input.evidenceRef) flags.push('unevidenced-scrub');
    const verified = digestMatch === true && Boolean(input.evidenceRef);
    c.scrubs.push({ ...input, verified, digestMatch, flags });
  }

  repair(caseId: string, input: DurabilityRepairInput, nowIso: string): void {
    this.assertEnabled('repair');
    assertNoCredentials(input, 'repair');
    const c = this.mustCase(caseId);
    if (c.status !== 'planned') throw new Error(`case not planned: ${caseId}`);
    if (c.repairs.some((r) => r.repairId === input.repairId)) {
      throw new Error(`duplicate repair: ${input.repairId}`);
    }
    if (!input.evidenceRef) throw new Error('repair needs evidenceRef');
    const now = parseTime(nowIso, 'now');
    const repaired = parseTime(input.repairedAt, 'repairedAt');
    if (repaired > now) throw new Error('repair in future');
    const bad = [...c.scrubs].reverse().find(
      (s) => s.corruptCount + s.missingCount > 0);
    if (!bad) throw new Error('no corruption to repair');
    if (repaired < parseTime(bad.observedAt, 'observedAt')) {
      throw new Error('repair before corruption was observed');
    }
    c.repairs.push(input);
  }

  report(caseId: string, nowIso: string): DurabilityCaseReport {
    const c = this.mustCase(caseId);
    const now = parseTime(nowIso, 'now');
    const registered = parseTime(c.input.registeredAt, 'registeredAt');
    const ageDays = Math.max(0, (now - registered) / DAY_MS);
    const retention = this.config.retentionDays ?? null;
    const latest = c.scrubs[c.scrubs.length - 1] ?? null;
    const flags = new Set<string>();
    let verifiedIntact = 0, verifiedTotal = 0;
    let corruptTotal = 0, replicaTotal = 0, unverified = 0;
    let prevObserved: number | null = null;
    for (const s of c.scrubs) {
      for (const f of s.flags) flags.add(f);
      corruptTotal += s.corruptCount + s.missingCount;
      replicaTotal += s.replicaCount;
      if (s.verified) {
        verifiedIntact += s.intactCount;
        verifiedTotal += s.replicaCount;
      } else {
        unverified++;
      }
      const observed = parseTime(s.observedAt, 'observedAt');
      if (prevObserved !== null &&
          this.config.maxScrubGapDays !== undefined &&
          (observed - prevObserved) / DAY_MS > this.config.maxScrubGapDays) {
        flags.add('scrub-gap');
      }
      prevObserved = observed;
    }
    const durability = verifiedTotal > 0
      ? verifiedIntact / verifiedTotal : null;
    const corruptionRatio = replicaTotal > 0
      ? corruptTotal / replicaTotal : null;
    const unverifiedRatio = c.scrubs.length > 0
      ? unverified / c.scrubs.length : null;
    // 未修复腐坏:最新巡检仍有腐坏/缺失,或腐坏后无修复+全完好复巡
    let unrepaired = false;
    if (latest && latest.corruptCount + latest.missingCount > 0) {
      unrepaired = true;
    } else {
      const lastBadIdx = c.scrubs.map(
        (s, i) => (s.corruptCount + s.missingCount > 0 ? i : -1))
        .filter((i) => i >= 0).pop();
      if (lastBadIdx !== undefined) {
        const badAt = parseTime(c.scrubs[lastBadIdx].observedAt, 'observedAt');
        const repairedAfter = c.repairs.some(
          (r) => parseTime(r.repairedAt, 'repairedAt') >= badAt);
        const cleanAfter = c.scrubs.slice(lastBadIdx + 1).some(
          (s) => s.verified && s.corruptCount + s.missingCount === 0 &&
            s.intactCount === s.replicaCount);
        unrepaired = !(repairedAfter && cleanAfter);
        if (!repairedAfter) flags.add('corruption-without-repair');
        if (repairedAfter && !cleanAfter) flags.add('repair-without-rescrub');
      }
    }
    if (unrepaired) flags.add('corruption-unrepaired');
    const distinctLocations = latest
      ? new Set(latest.locations).size : 0;
    const distinctMedia = latest ? new Set(latest.media).size : 0;
    if (latest && c.input.declaredReplicaCount !== undefined &&
        c.input.declaredReplicaCount !== latest.replicaCount) {
      flags.add('declared-replica-mismatch');
    }
    if (latest && c.input.declaredIntactCount !== undefined &&
        c.input.declaredIntactCount !== latest.intactCount) {
      flags.add('declared-intact-mismatch');
    }
    const stale = latest !== null &&
      this.config.maxStaleDays !== undefined &&
      (now - parseTime(latest.observedAt, 'observedAt')) / DAY_MS >
        this.config.maxStaleDays;
    if (stale) flags.add('stale-scrub');

    let verdict: DurabilityVerdict;
    if (flags.has('digest-mismatch')) verdict = 'compromised';
    else if (retention === null) verdict = 'retention-target-missing';
    else if (ageDays < retention) verdict = 'immature';
    else if (!latest || verifiedTotal === 0) verdict = 'insufficient-data';
    else if (unrepaired) verdict = 'corruption-unrepaired';
    else if (this.config.minReplicas !== undefined &&
        latest.replicaCount < this.config.minReplicas) {
      verdict = 'replica-insufficient';
    } else if (this.config.minDistinctLocations !== undefined &&
        distinctLocations < this.config.minDistinctLocations) {
      verdict = 'diversity-insufficient';
    } else if (this.config.maxCorruptionRatio !== undefined &&
        corruptionRatio !== null &&
        corruptionRatio > this.config.maxCorruptionRatio) {
      verdict = 'corruption-excess';
    } else if (this.config.maxUnverifiedRatio !== undefined &&
        unverifiedRatio !== null &&
        unverifiedRatio > this.config.maxUnverifiedRatio) {
      verdict = 'unverified-excess';
    } else if (flags.has('scrub-gap')) verdict = 'scrub-gap';
    else if (stale) verdict = 'stale';
    else verdict = 'durable';

    const passed = Boolean(this.config.enabled) &&
      verdict === 'durable' &&
      !flags.has('declared-replica-mismatch') &&
      !flags.has('declared-intact-mismatch');
    return {
      caseId, assetId: c.input.assetId, queueId: c.input.queueId,
      kind: c.input.kind, status: c.status, verdict, ageDays,
      retentionDays: retention, scrubCount: c.scrubs.length,
      latestReplicaCount: latest?.replicaCount ?? null,
      latestIntactCount: latest?.intactCount ?? null,
      latestCorruptCount: latest?.corruptCount ?? null,
      latestMissingCount: latest?.missingCount ?? null,
      distinctLocations, distinctMedia,
      durability: verdict === 'immature' ? null : durability,
      corruptionRatio, unverifiedRatio,
      unrepairedCorruption: unrepaired,
      flags: [...flags].sort(), passed,
    };
  }

  verify(caseId: string, verifier: string, nowIso: string): void {
    this.assertEnabled('verify');
    const c = this.mustCase(caseId);
    if (c.status !== 'planned') throw new Error(`case not planned: ${caseId}`);
    if (verifier === c.input.applicant) throw new Error('verifier is applicant');
    if (c.scrubs.some((s) => s.recordedBy === verifier)) {
      throw new Error('verifier recorded a scrub');
    }
    const r = this.report(caseId, nowIso);
    if (r.verdict !== 'durable') {
      throw new Error(`cannot verify verdict ${r.verdict}`);
    }
    c.status = 'verified';
    c.verifiedBy = verifier;
  }

  complete(caseId: string, approver: string, nowIso: string): void {
    this.assertEnabled('complete');
    const c = this.mustCase(caseId);
    if (c.status !== 'verified') throw new Error(`case not verified: ${caseId}`);
    if (approver !== 'commander') throw new Error('only commander completes');
    if (this.config.minCheckpoints === undefined) {
      throw new Error('minCheckpoints not injected');
    }
    if (c.scrubs.length < this.config.minCheckpoints) {
      throw new Error('scrubs below minCheckpoints');
    }
    const r = this.report(caseId, nowIso);
    if (!r.passed) throw new Error(`cannot complete verdict ${r.verdict}`);
    c.status = 'completed';
    c.completedBy = approver;
  }

  reject(caseId: string, by: string): void {
    this.assertEnabled('reject');
    const c = this.mustCase(caseId);
    if (c.status === 'completed') throw new Error('completed case cannot reject');
    if (by === c.input.applicant) {
      throw new Error('applicant cannot reject own case');
    }
    c.status = 'rejected';
  }

  abort(caseId: string, by: string): void {
    this.assertEnabled('abort');
    const c = this.mustCase(caseId);
    if (c.status === 'completed') throw new Error('completed case cannot abort');
    if (by !== c.input.applicant && by !== 'commander') {
      throw new Error('only applicant or commander aborts');
    }
    c.status = 'aborted';
  }

  summary(nowIso: string, targetAssets?: string[]): DurabilitySummary {
    const verdictCounts: Record<string, number> = {};
    const tampered: string[] = [];
    let completed = 0;
    const completedAssets = new Set<string>();
    for (const c of this.cases.values()) {
      const r = this.report(c.input.caseId, nowIso);
      verdictCounts[r.verdict] = (verdictCounts[r.verdict] ?? 0) + 1;
      if (headerFingerprint(c.input, c.prevFingerprint) !== c.fingerprint) {
        tampered.push(c.input.caseId);
      }
      if (c.status === 'completed') {
        completed++;
        completedAssets.add(c.input.assetId);
      }
    }
    const uncovered = targetAssets
      ? targetAssets.filter((a) => !completedAssets.has(a)) : [];
    const coverageRate = targetAssets && targetAssets.length > 0
      ? (targetAssets.length - uncovered.length) / targetAssets.length : null;
    const passed = Boolean(this.config.enabled) && this.cases.size > 0 &&
      tampered.length === 0 && uncovered.length === 0 &&
      completed === this.cases.size;
    return {
      enabled: Boolean(this.config.enabled),
      caseCount: this.cases.size, completedCount: completed,
      verdictCounts, uncoveredAssets: uncovered, coverageRate,
      tamperedCaseIds: tampered, passed,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }

  private mustCase(caseId: string): CaseRecord {
    const c = this.cases.get(caseId);
    if (!c) throw new Error(`unknown case: ${caseId}`);
    return c;
  }
}
