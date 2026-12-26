// 数据源自动化获取真实性口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w197-1225)
//
// 与溯源片(source-provenance)/血缘片(source-lineage)/证据片(source-evidence)/
// 可用性片(auto-acquire-availability)/连续性片(auto-acquire-continuity)的分工:
// 溯源管单链七阶段出处,血缘管祖先图成不成立,证据管证据够不够,可
// 用性管观察窗可用多少,连续性管跨轮次进度有没有丢;本片管真实性本身
// ——自动化抓回来的这一批数据凭什么说是真的:是不是声称的那个源发的、
// 内容有没有被换过、时间对不对、有没有第三方交叉咬合、合成/假数据有
// 没有混进来冒充真数据。抓到了≠是真的,格式对≠是真的,官方域名≠内容
// 真,自报摘要≠实查摘要,假数据只作信号不入账(八维假数据推真数据)。
// - 来源身份先行:每批须登记声称源 sourceId+官方域 officialDomain+
//   抓取入口 entryKind(official-api/official-page/licensed-feed/
//   mirror/unknown),unknown 入口恒挡;实际抓取域 actualDomain 与
//   官方域不对版(非同域非登记子域)判 impersonation-suspect 恒挡,
//   镜像源须带授权引用,无授权镜像恒挡不许冒充官方直采。
// - 摘要实查:每样本须带内容摘要(64 位十六进制)+实查摘要,两者
//   不等判 compromised 优先一切;摘要形坏直接抛不进账;只有自报
//   没实查的样本单列 unverifiedDigest,不计真实分子。
// - 时间真实性:样本须带源发布时间 publishedAt+抓取时刻 fetchedAt,
//   fetchedAt 早于 publishedAt(未来数据)恒挡点名 future-dated;
//   发布时间距抓取超配置陈旧线判 stale 不冒充新鲜;无发布时间
//   单列 undated,占比超配置上限恒挡,不许靠没时间过关。
// - 三源交叉:真实判定须交叉咬合——同指标至少 minCorroborations
//   (配置注入,默认 2)个独立源同值/同向才算 corroborated,单源
//   自证判 single-source 恒挡;交叉源与主源同域/同上游不算独立,
//   逐件点名 not-independent;数值分歧超配置容差判 disputed 恒挡,
//   分歧不许平均抹平,逐对点名留账。
// - 合成与假数据:样本须标 originNature(official/derived/synthetic/
//   unknown),synthetic 混入真实批恒挡点名 synthetic-mixed,须单列
//   信号账不入真实分子;unknown 占比超配置上限恒挡;derived 须带
//   派生自引用+变换登记,无登记派生按 unknown 计。
// - 重放与重复:样本指纹(sampleId+摘要)全账唯一,同摘要换 sampleId
//   重放逐件点名 replay-suspect;同源同时刻同指标重复样本不双计
//   真实分子;批内样本数声明与实记对版,少记多记逐数点名。
// - 许可与合法门:每批须带 licenseRef+legalGateRef,缺一恒挡;
//   商用标记 commercialUse 与许可档位对版由调用方注入判定引用,
//   本片只记引用不自判许可内容,不冒充法务结论。
// - 核验完成分开:核验人不得是申请人/任一记录席;完成只许指挥官
//   批准且样本数达 minSamples(注入),未注入/不足恒挡;有
//   compromised/impersonation/disputed/synthetic-mixed 恒不许完成。
// - 防双真实案:案号/幂等键全账唯一;同队列+源+批次时刻同时只许
//   一笔未终态。凭证/令牌/密钥字段出现直接抛。断连源不计覆盖。
// - 覆盖不垫数:应核队列清单调用方注入,无 completed 案的队列逐项
//   点名 uncovered,分母未注入/为空覆盖率恒 null;空账恒不通过。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不
//   冒充密码学签名),改声明不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/记录/核验/完成/
//   驳回/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进真实性判定。

export const AUTHENTICITY_ENTRY_KINDS = [
  'official-api', 'official-page', 'licensed-feed', 'mirror', 'unknown',
] as const;
export type AuthenticityEntryKind =
  (typeof AUTHENTICITY_ENTRY_KINDS)[number];

export const AUTHENTICITY_ORIGIN_NATURES = [
  'official', 'derived', 'synthetic', 'unknown',
] as const;
export type AuthenticityOriginNature =
  (typeof AUTHENTICITY_ORIGIN_NATURES)[number];

export type AuthenticityVerdict =
  | 'authentic' | 'compromised' | 'impersonation-suspect'
  | 'single-source' | 'disputed' | 'synthetic-mixed'
  | 'stale' | 'insufficient-data' | 'unverified';

export interface AuthenticityConfig {
  enabled?: boolean;
  minCorroborations?: number;
  maxStaleHours?: number;
  maxUndatedRatio?: number;
  maxUnknownNatureRatio?: number;
  maxValueDivergenceRatio?: number;
  minSamples?: number;
}

export interface AuthenticitySampleInput {
  sampleId: string;
  metricId: string;
  value: number;
  contentDigest: string;
  verifiedDigest?: string;
  publishedAt?: string;
  fetchedAt: string;
  originNature: AuthenticityOriginNature;
  derivedFromRef?: string;
  transformRef?: string;
  corroborations?: Array<{
    sourceId: string;
    domain: string;
    upstreamId?: string;
    value: number;
    evidenceRef: string;
  }>;
  recordedBy: string;
}

export interface AuthenticityCaseInput {
  caseId: string;
  idempotencyKey: string;
  queueId: string;
  sourceId: string;
  officialDomain: string;
  actualDomain: string;
  entryKind: AuthenticityEntryKind;
  mirrorAuthorizationRef?: string;
  batchAt: string;
  licenseRef?: string;
  legalGateRef?: string;
  declaredSampleCount?: number;
  applicant: string;
}

interface SampleRecord extends AuthenticitySampleInput {
  flags: string[];
  authentic: boolean;
}

interface CaseRecord {
  input: AuthenticityCaseInput;
  status: 'planned' | 'verified' | 'completed' | 'rejected' | 'aborted';
  samples: SampleRecord[];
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

function headerFingerprint(input: AuthenticityCaseInput, prev: string): string {
  return fnv1a([
    prev, input.caseId, input.idempotencyKey, input.queueId, input.sourceId,
    input.officialDomain, input.actualDomain, input.entryKind,
    input.batchAt, input.applicant,
    String(input.declaredSampleCount ?? ''),
  ].join('|'));
}

function domainMatches(official: string, actual: string): boolean {
  const o = official.toLowerCase().replace(/^www\./, '');
  const a = actual.toLowerCase().replace(/^www\./, '');
  return a === o || a.endsWith(`.${o}`);
}

export interface AuthenticityCaseReport {
  caseId: string;
  queueId: string;
  sourceId: string;
  status: CaseRecord['status'];
  verdict: AuthenticityVerdict;
  sampleCount: number;
  authenticCount: number;
  authenticityRatio: number | null;
  unverifiedDigestCount: number;
  undatedCount: number;
  syntheticCount: number;
  unknownNatureCount: number;
  disputedCount: number;
  replaySuspectCount: number;
  flags: string[];
  passed: boolean;
}

export interface AuthenticitySummary {
  enabled: boolean;
  caseCount: number;
  completedCount: number;
  verdictCounts: Record<string, number>;
  uncoveredQueues: string[];
  coverageRate: number | null;
  tamperedCaseIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export class AutoAcquireAuthenticityLedger {
  private readonly config: AuthenticityConfig;
  private readonly cases = new Map<string, CaseRecord>();
  private readonly idempotency = new Set<string>();
  private readonly seenDigests = new Map<string, string>();
  private lastFingerprint = 'genesis';

  constructor(config: AuthenticityConfig = {}) {
    for (const k of ['maxUndatedRatio', 'maxUnknownNatureRatio',
      'maxValueDivergenceRatio'] as const) {
      const v = config[k];
      if (v !== undefined && !(v >= 0 && v <= 1)) {
        throw new Error(`${k} must be in [0,1]`);
      }
    }
    if (config.minCorroborations !== undefined &&
        !(config.minCorroborations >= 1)) {
      throw new Error('minCorroborations must be >= 1');
    }
    this.config = config;
  }

  private assertEnabled(op: string): void {
    if (!this.config.enabled) {
      throw new Error(`authenticity ledger disabled (fail-closed): ${op}`);
    }
  }

  plan(input: AuthenticityCaseInput): void {
    this.assertEnabled('plan');
    assertNoCredentials(input, 'plan');
    if (!AUTHENTICITY_ENTRY_KINDS.includes(input.entryKind)) {
      throw new Error(`bad entryKind: ${input.entryKind}`);
    }
    if (this.cases.has(input.caseId)) throw new Error(`duplicate case: ${input.caseId}`);
    if (this.idempotency.has(input.idempotencyKey)) {
      throw new Error(`duplicate idempotencyKey: ${input.idempotencyKey}`);
    }
    parseTime(input.batchAt, 'batchAt');
    for (const c of this.cases.values()) {
      if (c.input.queueId === input.queueId &&
          c.input.sourceId === input.sourceId &&
          c.input.batchAt === input.batchAt &&
          (c.status === 'planned' || c.status === 'verified')) {
        throw new Error(`active authenticity case exists for ${input.queueId}/${input.sourceId}`);
      }
    }
    const prev = this.lastFingerprint;
    const fp = headerFingerprint(input, prev);
    this.cases.set(input.caseId, {
      input, status: 'planned', samples: [],
      fingerprint: fp, prevFingerprint: prev,
    });
    this.idempotency.add(input.idempotencyKey);
    this.lastFingerprint = fp;
  }

  private getCase(caseId: string): CaseRecord {
    const c = this.cases.get(caseId);
    if (!c) throw new Error(`unknown case: ${caseId}`);
    return c;
  }

  recordSample(caseId: string, sample: AuthenticitySampleInput): void {
    this.assertEnabled('recordSample');
    assertNoCredentials(sample, 'recordSample');
    const c = this.getCase(caseId);
    if (c.status !== 'planned') throw new Error(`case not planned: ${caseId}`);
    if (!AUTHENTICITY_ORIGIN_NATURES.includes(sample.originNature)) {
      throw new Error(`bad originNature: ${sample.originNature}`);
    }
    if (!/^[0-9a-f]{64}$/i.test(sample.contentDigest)) {
      throw new Error(`bad contentDigest shape: ${sample.sampleId}`);
    }
    if (sample.verifiedDigest !== undefined &&
        !/^[0-9a-f]{64}$/i.test(sample.verifiedDigest)) {
      throw new Error(`bad verifiedDigest shape: ${sample.sampleId}`);
    }
    if (!Number.isFinite(sample.value)) {
      throw new Error(`bad value: ${sample.sampleId}`);
    }
    if (c.samples.some((s) => s.sampleId === sample.sampleId)) {
      throw new Error(`duplicate sample: ${sample.sampleId}`);
    }
    parseTime(sample.fetchedAt, 'fetchedAt');
    if (sample.publishedAt !== undefined) {
      parseTime(sample.publishedAt, 'publishedAt');
    }
    const flags: string[] = [];
    const digestKey = sample.contentDigest.toLowerCase();
    const prior = this.seenDigests.get(digestKey);
    if (prior !== undefined && prior !== sample.sampleId) {
      flags.push(`replay-suspect:${sample.sampleId}:of:${prior}`);
    } else {
      this.seenDigests.set(digestKey, sample.sampleId);
    }
    c.samples.push({ ...sample, flags, authentic: false });
  }

  private evaluate(c: CaseRecord): AuthenticityCaseReport {
    const cfg = this.config;
    const flags: string[] = [];
    const input = c.input;
    let impersonation = false;
    if (input.entryKind === 'unknown') {
      flags.push('unknown-entry'); impersonation = true;
    }
    if (!domainMatches(input.officialDomain, input.actualDomain)) {
      flags.push(`domain-mismatch:${input.actualDomain}!=${input.officialDomain}`);
      impersonation = true;
    }
    if (input.entryKind === 'mirror' && !input.mirrorAuthorizationRef) {
      flags.push('unauthorized-mirror'); impersonation = true;
    }
    if (!input.licenseRef) flags.push('missing-license-ref');
    if (!input.legalGateRef) flags.push('missing-legal-gate-ref');
    if (input.declaredSampleCount !== undefined &&
        input.declaredSampleCount !== c.samples.length) {
      flags.push(
        `sample-count-mismatch:declared=${input.declaredSampleCount}:actual=${c.samples.length}`);
    }

    let compromised = false;
    let disputed = 0;
    let synthetic = 0;
    let unknownNature = 0;
    let undated = 0;
    let unverifiedDigest = 0;
    let replay = 0;
    let stale = 0;
    let singleSource = 0;
    let authenticCount = 0;
    const seenMetricMoment = new Set<string>();

    for (const s of c.samples) {
      const sf: string[] = [...s.flags];
      let ok = true;
      if (s.flags.some((f) => f.startsWith('replay-suspect'))) {
        replay++; ok = false;
      }
      if (s.verifiedDigest === undefined) {
        unverifiedDigest++; sf.push(`unverified-digest:${s.sampleId}`); ok = false;
      } else if (s.verifiedDigest.toLowerCase() !==
                 s.contentDigest.toLowerCase()) {
        compromised = true; sf.push(`digest-mismatch:${s.sampleId}`); ok = false;
      }
      const fetched = parseTime(s.fetchedAt, 'fetchedAt');
      if (s.publishedAt === undefined) {
        undated++; sf.push(`undated:${s.sampleId}`); ok = false;
      } else {
        const published = parseTime(s.publishedAt, 'publishedAt');
        if (fetched < published) {
          sf.push(`future-dated:${s.sampleId}`); ok = false;
        } else if (cfg.maxStaleHours !== undefined &&
                   (fetched - published) / 3600000 > cfg.maxStaleHours) {
          stale++; sf.push(`stale:${s.sampleId}`); ok = false;
        }
      }
      let nature = s.originNature;
      if (nature === 'derived' && (!s.derivedFromRef || !s.transformRef)) {
        nature = 'unknown';
        sf.push(`unregistered-derived:${s.sampleId}`);
      }
      if (nature === 'synthetic') {
        synthetic++; sf.push(`synthetic-mixed:${s.sampleId}`); ok = false;
      } else if (nature === 'unknown') {
        unknownNature++; sf.push(`unknown-nature:${s.sampleId}`); ok = false;
      }
      const momentKey = `${s.metricId}|${s.publishedAt ?? s.fetchedAt}`;
      if (seenMetricMoment.has(momentKey)) {
        sf.push(`duplicate-metric-moment:${s.sampleId}`); ok = false;
      } else {
        seenMetricMoment.add(momentKey);
      }
      const minCorr = cfg.minCorroborations ?? 2;
      const independent = (s.corroborations ?? []).filter((x) => {
        const sameDomain = domainMatches(input.officialDomain, x.domain) ||
          domainMatches(x.domain, input.actualDomain);
        const sameUpstream = x.upstreamId !== undefined &&
          x.upstreamId === input.sourceId;
        if (sameDomain || sameUpstream || x.sourceId === input.sourceId) {
          sf.push(`not-independent:${s.sampleId}:${x.sourceId}`);
          return false;
        }
        return Boolean(x.evidenceRef);
      });
      if (independent.length < minCorr) {
        singleSource++;
        sf.push(`single-source:${s.sampleId}:${independent.length}<${minCorr}`);
        ok = false;
      }
      const tol = cfg.maxValueDivergenceRatio;
      for (const x of independent) {
        const base = Math.max(Math.abs(s.value), Math.abs(x.value), 1e-12);
        const divergence = Math.abs(s.value - x.value) / base;
        if (tol === undefined) {
          if (divergence > 0) {
            disputed++;
            sf.push(`disputed-no-tolerance:${s.sampleId}:${x.sourceId}`);
            ok = false;
          }
        } else if (divergence > tol) {
          disputed++;
          sf.push(`disputed:${s.sampleId}:${x.sourceId}:${divergence.toFixed(4)}`);
          ok = false;
        }
      }
      s.authentic = ok && !impersonation &&
        Boolean(input.licenseRef) && Boolean(input.legalGateRef);
      if (s.authentic) authenticCount++;
      flags.push(...sf);
    }

    const n = c.samples.length;
    if (n > 0 && cfg.maxUndatedRatio !== undefined &&
        undated / n > cfg.maxUndatedRatio) {
      flags.push(`undated-excess:${undated}/${n}`);
    }
    if (n > 0 && cfg.maxUnknownNatureRatio !== undefined &&
        unknownNature / n > cfg.maxUnknownNatureRatio) {
      flags.push(`unknown-nature-excess:${unknownNature}/${n}`);
    }

    let verdict: AuthenticityVerdict;
    if (compromised) verdict = 'compromised';
    else if (impersonation) verdict = 'impersonation-suspect';
    else if (synthetic > 0) verdict = 'synthetic-mixed';
    else if (disputed > 0) verdict = 'disputed';
    else if (n === 0) verdict = 'insufficient-data';
    else if (singleSource > 0) verdict = 'single-source';
    else if (stale > 0) verdict = 'stale';
    else if (authenticCount === n && flags.length === 0) verdict = 'authentic';
    else verdict = 'unverified';

    return {
      caseId: input.caseId,
      queueId: input.queueId,
      sourceId: input.sourceId,
      status: c.status,
      verdict,
      sampleCount: n,
      authenticCount,
      authenticityRatio: n === 0 ? null : authenticCount / n,
      unverifiedDigestCount: unverifiedDigest,
      undatedCount: undated,
      syntheticCount: synthetic,
      unknownNatureCount: unknownNature,
      disputedCount: disputed,
      replaySuspectCount: replay,
      flags,
      passed: Boolean(cfg.enabled) && c.status === 'completed' &&
        verdict === 'authentic',
    };
  }

  report(caseId: string): AuthenticityCaseReport {
    return this.evaluate(this.getCase(caseId));
  }

  verify(caseId: string, verifiedBy: string): void {
    this.assertEnabled('verify');
    const c = this.getCase(caseId);
    if (c.status !== 'planned') throw new Error(`case not planned: ${caseId}`);
    if (verifiedBy === c.input.applicant ||
        c.samples.some((s) => s.recordedBy === verifiedBy)) {
      throw new Error('verifier must be independent of applicant/recorders');
    }
    c.verifiedBy = verifiedBy;
    c.status = 'verified';
  }

  complete(caseId: string, completedBy: string): void {
    this.assertEnabled('complete');
    const c = this.getCase(caseId);
    if (c.status !== 'verified') throw new Error(`case not verified: ${caseId}`);
    if (completedBy !== 'commander') {
      throw new Error('only commander may complete authenticity case');
    }
    const min = this.config.minSamples;
    if (min === undefined) throw new Error('minSamples not injected');
    if (c.samples.length < min) {
      throw new Error(`samples ${c.samples.length} < minSamples ${min}`);
    }
    const r = this.evaluate(c);
    if (r.verdict !== 'authentic') {
      throw new Error(`cannot complete verdict=${r.verdict}`);
    }
    c.completedBy = completedBy;
    c.status = 'completed';
  }

  reject(caseId: string, _by: string): void {
    this.assertEnabled('reject');
    const c = this.getCase(caseId);
    if (c.status === 'completed') throw new Error('completed case cannot reject');
    c.status = 'rejected';
  }

  abort(caseId: string, _by: string): void {
    this.assertEnabled('abort');
    const c = this.getCase(caseId);
    if (c.status === 'completed') throw new Error('completed case cannot abort');
    c.status = 'aborted';
  }

  summary(expectedQueues?: string[]): AuthenticitySummary {
    const verdictCounts: Record<string, number> = {};
    const tamperedCaseIds: string[] = [];
    let completedCount = 0;
    const completedQueues = new Set<string>();
    for (const c of this.cases.values()) {
      const r = this.evaluate(c);
      verdictCounts[r.verdict] = (verdictCounts[r.verdict] ?? 0) + 1;
      if (headerFingerprint(c.input, c.prevFingerprint) !== c.fingerprint) {
        tamperedCaseIds.push(c.input.caseId);
      }
      if (c.status === 'completed') {
        completedCount++;
        completedQueues.add(c.input.queueId);
      }
    }
    const uncoveredQueues = (expectedQueues ?? [])
      .filter((q) => !completedQueues.has(q));
    const coverageRate = !expectedQueues || expectedQueues.length === 0
      ? null
      : (expectedQueues.length - uncoveredQueues.length) /
        expectedQueues.length;
    const passed = Boolean(this.config.enabled) &&
      this.cases.size > 0 &&
      tamperedCaseIds.length === 0 &&
      completedCount === this.cases.size &&
      uncoveredQueues.length === 0 &&
      coverageRate !== null;
    return {
      enabled: Boolean(this.config.enabled),
      caseCount: this.cases.size,
      completedCount,
      verdictCounts,
      uncoveredQueues,
      coverageRate,
      tamperedCaseIds,
      passed,
      delivered: false,
      accepted: false,
      price: null,
      chainClosed: false,
    };
  }

  assertPassed(expectedQueues?: string[]): void {
    const s = this.summary(expectedQueues);
    if (!s.passed) throw new Error('authenticity summary not passed');
  }
}
