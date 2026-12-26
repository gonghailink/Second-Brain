// 意义引擎自动化容量口径 · 真接线新功能片 (liudi-new-s5w218-1225, 2026-12-25)
//
// 管"这套自动化管线到底能扛多少量、还剩多少余量":
// 与利用率片分工——利用率管已用占多少;配额管周期总量账;
// 速率管滚动窗跑多快;生产率管投入换产出;本片管容量本身:
// 理论容量不冒充有效容量,余量不许被平均数藏住瓶颈,
// 扩容需求算得出才报、算不出恒 null 不编造。
// - 理论容量:ratedCapacityPerHour 与 windowHours 必须注入,
//   缺一判 incomplete、theoreticalCapacity 恒 null;
//   theoretical = rated × windowHours。
// - 有效容量:availabilityFactor 与 efficiencyFactor 都注入
//   才算 effective = theoretical × 两因子(各须在 (0,1]);
//   任一未注入恒 null,不拿理论容量冒充能真扛的量;
//   因子越界直接抛。declaredEffectiveCapacity 注入逐数
//   对版,不符判 capacity-mismatch;有效未算出时声称不采信。
// - 负载与余量:loadUnits 注入才算 loadRatio=load/effective、
//   headroomUnits=effective-load、headroomRatio=headroom/
//   effective;load 超 effective 判 overloaded;未注入负载
//   三数恒 null。requiredHeadroomRatio 注入才判余量够不够,
//   跌破判 insufficient-headroom,未注入不判定。
// - 瓶颈车道:lanes 逐道 capacityUnits/loadUnits 重算
//   laneHeadroomRatio,任一道 load>capacity 判 lane-overloaded
//   逐道点名;瓶颈道 = 余量率最低道(并列取首道并点名并列数),
//   总余量好看不掩盖单道打满。无车道记录 bottleneck 恒 null。
// - 扩容:unitCapacityUnits 注入且有余量要求时,
//   additionalUnitsNeeded = ceil(max(0, load/(1-reserve)
//   - effective)/unitCapacity);未注入恒 null 不编造台数。
// - 饱和预测:demandGrowthRatePerPeriod 与 horizonPeriods
//   注入才算 futureLoad=load×(1+g)^horizon 与
//   periodsUntilSaturation(对数重算,g≤0 或已超载恒 null
//   不外推);futureLoad 超 effective 判 capacity-at-risk
//   只预警;未注入恒 null 不声称够用多久。
// - 运行须会员开关:membershipSwitchRef 缺失恒挡,开关只管
//   资格不扩容量。法律保留恒 held-legal。
// - 摘要变更 compromised 优先一切;无容量证据(无车道且
//   负载未注入)恒 unknown-no-evidence;覆盖分母未注入恒
//   null;重复车道/凭证字段/坏配置直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   runAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进容量账冒充实测。

export interface AutoAcquireCapacityLane {
  laneId: string;
  capacityUnits: number;
  loadUnits: number;
  evidenceRef: string;
}

export interface AutoAcquireCapacityCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  ratedCapacityPerHour?: number | null;
  windowHours?: number | null;
  availabilityFactor?: number | null;
  efficiencyFactor?: number | null;
  loadUnits?: number | null;
  lanes: AutoAcquireCapacityLane[];
  declaredEffectiveCapacity?: number | null;
  now: string;
}

export interface AutoAcquireCapacityConfig {
  requiredHeadroomRatio?: number;
  unitCapacityUnits?: number;
  demandGrowthRatePerPeriod?: number;
  horizonPeriods?: number;
  expectedJobs?: number;
  declaredFingerprint?: string;
}

export type AutoAcquireCapacityVerdict =
  | 'capacity-clear'
  | 'incomplete'
  | 'capacity-mismatch'
  | 'overloaded'
  | 'lane-overloaded'
  | 'insufficient-headroom'
  | 'capacity-at-risk'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireCapacityResult {
  jobId: string;
  verdict: AutoAcquireCapacityVerdict;
  laneRecords: number;
  theoreticalCapacity: number | null;
  effectiveCapacity: number | null;
  deratingRatio: number | null;
  loadRatio: number | null;
  headroomUnits: number | null;
  headroomRatio: number | null;
  bottleneckLaneId: string | null;
  bottleneckHeadroomRatio: number | null;
  bottleneckTieCount: number;
  overloadedLanes: string[];
  additionalUnitsNeeded: number | null;
  futureLoadUnits: number | null;
  periodsUntilSaturation: number | null;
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

export function evaluateAutoAcquireCapacity(
  c: AutoAcquireCapacityCase,
  config: AutoAcquireCapacityConfig = {},
  enabled = false,
): AutoAcquireCapacityResult {
  assertNoCredentialKeys(c, 'case');
  if (!DIGEST_RE.test(c.payloadDigest) || !DIGEST_RE.test(c.currentDigest)) {
    throw new Error('digest must be 64 hex chars');
  }
  if (c.ratedCapacityPerHour != null && !(c.ratedCapacityPerHour > 0)) {
    throw new Error('ratedCapacityPerHour must be > 0');
  }
  if (c.windowHours != null && !(c.windowHours > 0)) {
    throw new Error('windowHours must be > 0');
  }
  for (const [name, f] of [
    ['availabilityFactor', c.availabilityFactor],
    ['efficiencyFactor', c.efficiencyFactor],
  ] as const) {
    if (f != null && !(f > 0 && f <= 1)) throw new Error(`${name} must be in (0,1]`);
  }
  if (c.loadUnits != null && !(c.loadUnits >= 0)) throw new Error('loadUnits must be >= 0');
  const seen = new Set<string>();
  for (const l of c.lanes) {
    if (seen.has(l.laneId)) throw new Error(`duplicate laneId: ${l.laneId}`);
    seen.add(l.laneId);
    if (!l.evidenceRef) throw new Error(`lane missing evidenceRef: ${l.laneId}`);
    if (!(l.capacityUnits > 0)) throw new Error(`lane capacityUnits must be > 0: ${l.laneId}`);
    if (!(l.loadUnits >= 0)) throw new Error(`lane loadUnits must be >= 0: ${l.laneId}`);
  }
  for (const [k, v] of Object.entries(config)) {
    if (typeof v === 'number' && !(v >= 0)) throw new Error(`config ${k} must be >= 0`);
  }
  if (config.requiredHeadroomRatio !== undefined && config.requiredHeadroomRatio >= 1) {
    throw new Error('requiredHeadroomRatio must be < 1');
  }
  if (config.unitCapacityUnits !== undefined && !(config.unitCapacityUnits > 0)) {
    throw new Error('unitCapacityUnits must be > 0');
  }
  if (config.horizonPeriods !== undefined &&
      (!Number.isInteger(config.horizonPeriods) || config.horizonPeriods < 0)) {
    throw new Error('horizonPeriods must be non-negative integer');
  }

  const problems: string[] = [];
  const theoreticalCapacity =
    c.ratedCapacityPerHour != null && c.windowHours != null
      ? c.ratedCapacityPerHour * c.windowHours
      : null;
  const effectiveCapacity =
    theoreticalCapacity !== null && c.availabilityFactor != null && c.efficiencyFactor != null
      ? theoreticalCapacity * c.availabilityFactor * c.efficiencyFactor
      : null;
  const deratingRatio =
    theoreticalCapacity === null || effectiveCapacity === null
      ? null
      : effectiveCapacity / theoreticalCapacity;
  const load = c.loadUnits ?? null;
  const loadRatio =
    load === null || effectiveCapacity === null || effectiveCapacity === 0
      ? null
      : load / effectiveCapacity;
  const headroomUnits =
    load === null || effectiveCapacity === null ? null : effectiveCapacity - load;
  const headroomRatio =
    headroomUnits === null || effectiveCapacity === null || effectiveCapacity === 0
      ? null
      : headroomUnits / effectiveCapacity;

  let bottleneckLaneId: string | null = null;
  let bottleneckHeadroomRatio: number | null = null;
  let bottleneckTieCount = 0;
  const overloadedLanes: string[] = [];
  for (const l of c.lanes) {
    const ratio = (l.capacityUnits - l.loadUnits) / l.capacityUnits;
    if (l.loadUnits > l.capacityUnits) overloadedLanes.push(l.laneId);
    if (bottleneckHeadroomRatio === null || ratio < bottleneckHeadroomRatio - 1e-12) {
      bottleneckLaneId = l.laneId;
      bottleneckHeadroomRatio = ratio;
      bottleneckTieCount = 1;
    } else if (Math.abs(ratio - bottleneckHeadroomRatio) <= 1e-12) {
      bottleneckTieCount += 1;
    }
  }

  const reserve = config.requiredHeadroomRatio;
  const additionalUnitsNeeded =
    load === null || effectiveCapacity === null || reserve === undefined ||
    config.unitCapacityUnits === undefined
      ? null
      : Math.ceil(
          Math.max(0, load / (1 - reserve) - effectiveCapacity) / config.unitCapacityUnits,
        );
  const growth = config.demandGrowthRatePerPeriod;
  const horizon = config.horizonPeriods;
  const futureLoadUnits =
    load === null || growth === undefined || horizon === undefined
      ? null
      : load * Math.pow(1 + growth, horizon);
  const periodsUntilSaturation =
    load === null || effectiveCapacity === null || growth === undefined ||
    growth <= 0 || load <= 0 || load >= effectiveCapacity
      ? null
      : Math.log(effectiveCapacity / load) / Math.log(1 + growth);

  let verdict: AutoAcquireCapacityVerdict = 'capacity-clear';
  if (c.payloadDigest !== c.currentDigest) {
    verdict = 'compromised';
    problems.push('digest-changed');
  } else if (c.legalHold) {
    verdict = 'held-legal';
    problems.push('legal-hold');
  } else if (c.lanes.length === 0 && load === null) {
    verdict = 'unknown-no-evidence';
    problems.push('no-capacity-evidence');
  } else if (theoreticalCapacity === null || effectiveCapacity === null) {
    verdict = 'incomplete';
    problems.push(
      theoreticalCapacity === null
        ? 'rated-capacity-or-window-not-injected'
        : 'derating-factors-not-injected',
    );
  } else if (c.declaredEffectiveCapacity != null &&
      Math.abs(c.declaredEffectiveCapacity - effectiveCapacity) > 1e-9) {
    verdict = 'capacity-mismatch';
    problems.push(`declared ${c.declaredEffectiveCapacity} != recomputed ${effectiveCapacity}`);
  }
  const checks: Array<[boolean, AutoAcquireCapacityVerdict, string]> = [
    [load !== null && effectiveCapacity !== null && load > effectiveCapacity,
      'overloaded', `load ${load} > effective ${effectiveCapacity}`],
    [overloadedLanes.length > 0,
      'lane-overloaded', `overloaded lanes: ${overloadedLanes.join(',')}`],
    [headroomRatio !== null && reserve !== undefined && headroomRatio < reserve,
      'insufficient-headroom', `headroom ratio ${headroomRatio} < ${reserve}`],
    [futureLoadUnits !== null && effectiveCapacity !== null &&
      futureLoadUnits > effectiveCapacity,
      'capacity-at-risk', `future load ${futureLoadUnits} > effective ${effectiveCapacity}`],
  ];
  for (const [hit, v, msg] of checks) {
    if (verdict === 'capacity-clear' && hit) {
      verdict = v;
      problems.push(msg);
    }
  }
  if (verdict === 'capacity-clear' && !c.membershipSwitchRef) {
    verdict = 'membership-switch-missing';
    problems.push('membership-switch-missing');
  }

  return {
    jobId: c.jobId,
    verdict,
    laneRecords: c.lanes.length,
    theoreticalCapacity,
    effectiveCapacity,
    deratingRatio,
    loadRatio,
    headroomUnits,
    headroomRatio,
    bottleneckLaneId,
    bottleneckHeadroomRatio,
    bottleneckTieCount,
    overloadedLanes,
    additionalUnitsNeeded,
    futureLoadUnits,
    periodsUntilSaturation,
    problems,
    runAllowed: false,
    passed: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireCapacitySummary {
  jobs: number;
  coverageRatio: number | null;
  meanHeadroomRatio: number | null;
  fingerprint: string;
  fingerprintMatches: boolean | null;
  duplicateAssets: string[];
  results: AutoAcquireCapacityResult[];
  passed: false;
}

export function summarizeAutoAcquireCapacity(
  cases: AutoAcquireCapacityCase[],
  config: AutoAcquireCapacityConfig = {},
  enabled = false,
): AutoAcquireCapacitySummary {
  const results = cases.map((c) => evaluateAutoAcquireCapacity(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const ratios = results.map((r) => r.headroomRatio).filter((y): y is number => y !== null);
  const fingerprint = fnv1a(
    results.map((r) => `${r.jobId}:${r.verdict}:${r.effectiveCapacity}`).join('|'),
  );
  return {
    jobs: cases.length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    meanHeadroomRatio:
      ratios.length === 0 ? null : ratios.reduce((a, b) => a + b, 0) / ratios.length,
    fingerprint,
    fingerprintMatches:
      config.declaredFingerprint === undefined ? null : config.declaredFingerprint === fingerprint,
    duplicateAssets,
    results,
    passed: false,
  };
}

export function assertAutoAcquireCapacityClear(
  result: AutoAcquireCapacityResult,
  enabled = false,
): void {
  if (!enabled) throw new Error('auto-acquire capacity gate is disabled (default off)');
  if (result.verdict !== 'capacity-clear') throw new Error(`capacity not clear: ${result.verdict}`);
}
