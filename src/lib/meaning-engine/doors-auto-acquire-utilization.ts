// 意义引擎自动化利用率口径 · 真接线新功能片 (liudi-new-s5w217-1225, 2026-12-25)
//
// 管"可用容量到底用在哪、闲在哪、卡在哪":
// 与生产率片分工——生产率管投入换合格产出,效率管尝试产出;
// 本片管容量时间账:忙碌不冒充有效,维护/阻塞/换型分账,
// 未交代时间单列露出,不许把闲置藏进"在跑"。
// - 时间账:availableHours 必须注入且 >0,未注入判 incomplete
//   不垫判定;productive/setup/maintenance/blocked/idle 五类
//   逐类登记,合计超可用直接抛;未交代 = 可用-五类合计单列,
//   占比超 maxUnaccountedRatio(注入才判定)判 unaccounted-time。
// - 有效利用率 effectiveUtilization=productive/available;
//   毛忙碌 grossBusyRatio=(productive+setup+maintenance)/available
//   与有效分开报,忙不冒充有效;idle/blocked/maintenance/setup
//   占比分开,门槛注入才逐项判定 low-effective-utilization /
//   idle-excess / blocked-excess / maintenance-excess /
//   setup-excess,未注入不判定。有效利用率超 maxEffectiveUtilization
//   (注入才判定)判 over-utilization——跑满无余量也是风险。
// - 资源段:segments 逐段 capacityHours/usedHours 重算段利用率,
//   used>capacity 抛;瓶颈段(最高)与最闲段(最低)点名,段差超
//   maxSegmentSpread(注入才判定)判 segment-imbalance;
//   无段时段指标恒 null 不编造均衡。
// - OEE 式综合:availabilityRate/performanceRate/qualityRate
//   三率全注入才算 oee=三率乘积,任一缺失恒 null,不拿单率
//   冒充综合;率越界 [0,1] 抛;低于 minOee(注入才判定)判 low-oee。
// - 基线:baselineEffectiveUtilization 注入才算 utilizationIndex
//   与 utilizationDelta,低于 minUtilizationIndex(注入才判定)
//   判 below-baseline;未注入恒 null 不声称进步。
// - 声称对版:declaredEffectiveUtilization 注入逐数对版,不符
//   判 utilization-mismatch;可用未注入时声称不采信。
// - 运行须会员开关:membershipSwitchRef 缺失恒挡,开关只管
//   资格不提利用率。法律保留恒 held-legal。
// - 摘要变更 compromised 优先一切;无时间记录恒
//   unknown-no-evidence;覆盖分母未注入恒 null;
//   重复记录/凭证字段/坏配置直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   runAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进利用率账冒充实测。

export interface AutoAcquireUtilizationSegment {
  segmentId: string;
  kind: 'worker' | 'machine' | 'compute' | 'network';
  capacityHours: number;
  usedHours: number;
  evidenceRef: string;
}

export interface AutoAcquireUtilizationCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  availableHours?: number | null;
  productiveHours?: number;
  setupHours?: number;
  maintenanceHours?: number;
  blockedHours?: number;
  idleHours?: number;
  segments?: AutoAcquireUtilizationSegment[];
  availabilityRate?: number | null;
  performanceRate?: number | null;
  qualityRate?: number | null;
  declaredEffectiveUtilization?: number | null;
  now: string;
}

export interface AutoAcquireUtilizationConfig {
  minEffectiveUtilization?: number;
  maxEffectiveUtilization?: number;
  maxIdleRatio?: number;
  maxBlockedRatio?: number;
  maxMaintenanceRatio?: number;
  maxSetupRatio?: number;
  maxUnaccountedRatio?: number;
  maxSegmentSpread?: number;
  minOee?: number;
  baselineEffectiveUtilization?: number;
  minUtilizationIndex?: number;
  expectedJobs?: number;
  declaredFingerprint?: string;
}

export type AutoAcquireUtilizationVerdict =
  | 'well-utilized'
  | 'incomplete'
  | 'utilization-mismatch'
  | 'low-effective-utilization'
  | 'over-utilization'
  | 'idle-excess'
  | 'blocked-excess'
  | 'maintenance-excess'
  | 'setup-excess'
  | 'unaccounted-time'
  | 'segment-imbalance'
  | 'low-oee'
  | 'below-baseline'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireUtilizationResult {
  jobId: string;
  verdict: AutoAcquireUtilizationVerdict;
  availableHours: number | null;
  accountedHours: number;
  unaccountedHours: number | null;
  unaccountedRatio: number | null;
  effectiveUtilization: number | null;
  grossBusyRatio: number | null;
  idleRatio: number | null;
  blockedRatio: number | null;
  maintenanceRatio: number | null;
  setupRatio: number | null;
  segmentCount: number;
  bottleneckSegment: string | null;
  bottleneckUtilization: number | null;
  slackSegment: string | null;
  slackUtilization: number | null;
  segmentSpread: number | null;
  oee: number | null;
  utilizationIndex: number | null;
  utilizationDelta: number | null;
  problems: string[];
  runAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const CREDENTIAL_KEYS = ['credential', 'token', 'secret', 'password', 'apiKey', 'rawSecret'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

function assertNoCredentialKeys(obj: unknown, path: string): void {
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (CREDENTIAL_KEYS.includes(k)) throw new Error(`credential field forbidden: ${path}.${k}`);
      assertNoCredentialKeys(v, `${path}.${k}`);
    }
  }
}

function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function evaluateAutoAcquireUtilization(
  c: AutoAcquireUtilizationCase,
  config: AutoAcquireUtilizationConfig = {},
  enabled = false,
): AutoAcquireUtilizationResult {
  assertNoCredentialKeys(c, 'case');
  if (!DIGEST_RE.test(c.payloadDigest) || !DIGEST_RE.test(c.currentDigest)) {
    throw new Error('digest must be 64 hex chars');
  }
  if (c.availableHours != null && !(c.availableHours > 0)) {
    throw new Error('availableHours must be > 0');
  }
  const buckets = {
    productive: c.productiveHours ?? 0,
    setup: c.setupHours ?? 0,
    maintenance: c.maintenanceHours ?? 0,
    blocked: c.blockedHours ?? 0,
    idle: c.idleHours ?? 0,
  };
  for (const [k, v] of Object.entries(buckets)) {
    if (!(v >= 0) || !Number.isFinite(v)) throw new Error(`${k}Hours must be >= 0`);
  }
  const accounted =
    buckets.productive + buckets.setup + buckets.maintenance + buckets.blocked + buckets.idle;
  if (c.availableHours != null && accounted > c.availableHours + 1e-9) {
    throw new Error('accounted hours must not exceed availableHours');
  }
  for (const [k, v] of Object.entries({
    availabilityRate: c.availabilityRate,
    performanceRate: c.performanceRate,
    qualityRate: c.qualityRate,
  })) {
    if (v != null && !(v >= 0 && v <= 1)) throw new Error(`${k} must be within [0,1]`);
  }
  const segments = c.segments ?? [];
  const seen = new Set<string>();
  const segUtils: Array<{ id: string; util: number }> = [];
  for (const s of segments) {
    if (seen.has(s.segmentId)) throw new Error(`duplicate segmentId: ${s.segmentId}`);
    seen.add(s.segmentId);
    if (!s.evidenceRef) throw new Error(`segment missing evidenceRef: ${s.segmentId}`);
    if (!(s.capacityHours > 0)) throw new Error(`segment capacityHours must be > 0: ${s.segmentId}`);
    if (!(s.usedHours >= 0)) throw new Error(`segment usedHours must be >= 0: ${s.segmentId}`);
    if (s.usedHours > s.capacityHours) {
      throw new Error(`segment usedHours exceeds capacityHours: ${s.segmentId}`);
    }
    segUtils.push({ id: s.segmentId, util: s.usedHours / s.capacityHours });
  }
  for (const [k, v] of Object.entries(config)) {
    if (typeof v === 'number' && !(v >= 0)) throw new Error(`config ${k} must be >= 0`);
  }

  const problems: string[] = [];
  const avail = c.availableHours ?? null;
  const ratio = (h: number) => (avail === null ? null : h / avail);
  const effectiveUtilization = ratio(buckets.productive);
  const grossBusyRatio = ratio(buckets.productive + buckets.setup + buckets.maintenance);
  const idleRatio = ratio(buckets.idle);
  const blockedRatio = ratio(buckets.blocked);
  const maintenanceRatio = ratio(buckets.maintenance);
  const setupRatio = ratio(buckets.setup);
  const unaccountedHours = avail === null ? null : avail - accounted;
  const unaccountedRatio = unaccountedHours === null || avail === null ? null : unaccountedHours / avail;
  const sorted = [...segUtils].sort((a, b) => b.util - a.util);
  const bottleneck = sorted[0] ?? null;
  const slack = sorted.length ? sorted[sorted.length - 1] : null;
  const segmentSpread =
    bottleneck && slack ? bottleneck.util - slack.util : null;
  const oee =
    c.availabilityRate != null && c.performanceRate != null && c.qualityRate != null
      ? c.availabilityRate * c.performanceRate * c.qualityRate
      : null;
  const utilizationIndex =
    effectiveUtilization === null || !config.baselineEffectiveUtilization
      ? null
      : effectiveUtilization / config.baselineEffectiveUtilization;
  const utilizationDelta =
    effectiveUtilization === null || !config.baselineEffectiveUtilization
      ? null
      : effectiveUtilization - config.baselineEffectiveUtilization;

  let verdict: AutoAcquireUtilizationVerdict = 'well-utilized';
  if (c.payloadDigest !== c.currentDigest) {
    verdict = 'compromised';
    problems.push('digest-changed');
  } else if (c.legalHold) {
    verdict = 'held-legal';
    problems.push('legal-hold');
  } else if (avail === null && accounted === 0 && segments.length === 0) {
    verdict = 'unknown-no-evidence';
    problems.push('no-time-records');
  } else if (avail === null) {
    verdict = 'incomplete';
    problems.push('available-hours-not-injected');
  } else if (c.declaredEffectiveUtilization != null &&
      (effectiveUtilization === null ||
        Math.abs(c.declaredEffectiveUtilization - effectiveUtilization) > 1e-9)) {
    verdict = 'utilization-mismatch';
    problems.push(`declared ${c.declaredEffectiveUtilization} != recomputed ${effectiveUtilization}`);
  }
  const checks: Array<[boolean, AutoAcquireUtilizationVerdict, string]> = [
    [unaccountedRatio !== null && config.maxUnaccountedRatio !== undefined &&
      unaccountedRatio > config.maxUnaccountedRatio,
      'unaccounted-time', `unaccounted ratio ${unaccountedRatio} > ${config.maxUnaccountedRatio}`],
    [effectiveUtilization !== null && config.minEffectiveUtilization !== undefined &&
      effectiveUtilization < config.minEffectiveUtilization,
      'low-effective-utilization',
      `effective utilization ${effectiveUtilization} < ${config.minEffectiveUtilization}`],
    [effectiveUtilization !== null && config.maxEffectiveUtilization !== undefined &&
      effectiveUtilization > config.maxEffectiveUtilization,
      'over-utilization',
      `effective utilization ${effectiveUtilization} > ${config.maxEffectiveUtilization}`],
    [idleRatio !== null && config.maxIdleRatio !== undefined && idleRatio > config.maxIdleRatio,
      'idle-excess', `idle ratio ${idleRatio} > ${config.maxIdleRatio}`],
    [blockedRatio !== null && config.maxBlockedRatio !== undefined &&
      blockedRatio > config.maxBlockedRatio,
      'blocked-excess', `blocked ratio ${blockedRatio} > ${config.maxBlockedRatio}`],
    [maintenanceRatio !== null && config.maxMaintenanceRatio !== undefined &&
      maintenanceRatio > config.maxMaintenanceRatio,
      'maintenance-excess', `maintenance ratio ${maintenanceRatio} > ${config.maxMaintenanceRatio}`],
    [setupRatio !== null && config.maxSetupRatio !== undefined && setupRatio > config.maxSetupRatio,
      'setup-excess', `setup ratio ${setupRatio} > ${config.maxSetupRatio}`],
    [segmentSpread !== null && config.maxSegmentSpread !== undefined &&
      segmentSpread > config.maxSegmentSpread,
      'segment-imbalance',
      `segment spread ${segmentSpread} > ${config.maxSegmentSpread} (${bottleneck?.id} vs ${slack?.id})`],
    [oee !== null && config.minOee !== undefined && oee < config.minOee,
      'low-oee', `oee ${oee} < ${config.minOee}`],
    [utilizationIndex !== null && config.minUtilizationIndex !== undefined &&
      utilizationIndex < config.minUtilizationIndex,
      'below-baseline', `utilization index ${utilizationIndex} < ${config.minUtilizationIndex}`],
  ];
  for (const [hit, v, msg] of checks) {
    if (verdict === 'well-utilized' && hit) {
      verdict = v;
      problems.push(msg);
    }
  }
  if (verdict === 'well-utilized' && !c.membershipSwitchRef) {
    verdict = 'membership-switch-missing';
    problems.push('membership-switch-missing');
  }

  return {
    jobId: c.jobId,
    verdict,
    availableHours: avail,
    accountedHours: accounted,
    unaccountedHours,
    unaccountedRatio,
    effectiveUtilization,
    grossBusyRatio,
    idleRatio,
    blockedRatio,
    maintenanceRatio,
    setupRatio,
    segmentCount: segments.length,
    bottleneckSegment: bottleneck?.id ?? null,
    bottleneckUtilization: bottleneck?.util ?? null,
    slackSegment: slack?.id ?? null,
    slackUtilization: slack?.util ?? null,
    segmentSpread,
    oee,
    utilizationIndex,
    utilizationDelta,
    problems,
    runAllowed: false,
    passed: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireUtilizationSummary {
  jobs: number;
  coverageRatio: number | null;
  meanEffectiveUtilization: number | null;
  fingerprint: string;
  fingerprintMatches: boolean | null;
  duplicateAssets: string[];
  results: AutoAcquireUtilizationResult[];
  passed: false;
}

export function summarizeAutoAcquireUtilization(
  cases: AutoAcquireUtilizationCase[],
  config: AutoAcquireUtilizationConfig = {},
  enabled = false,
): AutoAcquireUtilizationSummary {
  const results = cases.map((c) => evaluateAutoAcquireUtilization(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const utils = results
    .map((r) => r.effectiveUtilization)
    .filter((y): y is number => y !== null);
  const fingerprint = fnv1a(
    results.map((r) => `${r.jobId}:${r.verdict}:${r.effectiveUtilization}`).join('|'),
  );
  return {
    jobs: cases.length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    meanEffectiveUtilization:
      utils.length === 0 ? null : utils.reduce((a, b) => a + b, 0) / utils.length,
    fingerprint,
    fingerprintMatches:
      config.declaredFingerprint === undefined ? null : config.declaredFingerprint === fingerprint,
    duplicateAssets,
    results,
    passed: false,
  };
}

export function assertAutoAcquireUtilizationClear(
  result: AutoAcquireUtilizationResult,
  enabled = false,
): void {
  if (!enabled) throw new Error('auto-acquire utilization gate is disabled (default off)');
  if (result.verdict !== 'well-utilized') throw new Error(`utilization not clear: ${result.verdict}`);
}
