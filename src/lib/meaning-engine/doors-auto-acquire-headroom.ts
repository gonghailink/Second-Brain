// 意义引擎自动化余量口径 · 真接线新功能片 (liudi-new-s5w219-1225, 2026-12-25)
//
// 管"还剩多少能跑、够不够突发与增长、余量被谁占":
// 与利用率片分工——利用率管容量时间用在哪,配额管周期总量,
// 预算管信封分配;本片管余量本身:总量/已用/预留/安全边际
// 四账分开,预留占余量不冒充可用,安全边际不许日常吃掉。
// - 总量 capacityUnits 必须注入且 >0,未注入判 incomplete
//   不垫判定;usedUnits/reservedUnits 分账登记,合计超总量
//   直接抛;grossHeadroom=总量-已用,netHeadroom=总量-已用
//   -预留,两数分开报,预留不藏进可用。
// - 安全边际 safetyMarginRatio 注入才算 requiredMarginUnits
//   与 marginShortfall,净余量跌破边际判 margin-breach;
//   未注入边际恒 null 不判定,不编造安全线。动边际须指挥官
//   批准引用并露出 margin-used,自批不采信照判 breach。
// - 突发 burstUnits 注入才判 burst-fits/burst-exceeds:
//   突发量装不进净余量恒挡点名,未注入恒 null 不声称够。
// - 增长 forecastGrowthUnits 与 horizon 注入才算
//   projectedHeadroom 与 runway 覆盖,预计耗尽判
//   headroom-exhausted-forecast 只预警;未注入恒 null
//   不外推。燃速 burnRatePerHour 注入才算 hoursToExhaustion,
//   燃速为零恒 null 不除零编造无限。
// - 分段余量 segments 逐段 capacity/used/reserved 重算段净
//   余量率,最紧段与最松段点名,段差超 maxSegmentSpread
//   (注入才判定)判 segment-imbalance;任一段净余量为负抛,
//   无段时段指标恒 null 不编造均衡。
// - 水位:netHeadroomRatio 低于 lowWatermarkRatio(注入才
//   判定)判 low-headroom,低于 criticalWatermarkRatio 判
//   critical-headroom 优先于 low;水位倒置(临界>=低)抛。
// - 声称对版:declaredNetHeadroom 注入逐数对版,不符判
//   headroom-mismatch;总量未注入时声称不采信。
// - 运行须会员开关:membershipSwitchRef 缺失恒挡,开关只管
//   资格不增余量。法律保留恒 held-legal。
// - 摘要变更 compromised 优先一切;无用量记录恒
//   unknown-no-evidence;覆盖分母未注入恒 null;
//   重复记录/凭证字段/坏配置直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   runAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进余量账冒充实测。

export interface AutoAcquireHeadroomSegment {
  segmentId: string;
  kind: 'worker' | 'machine' | 'compute' | 'network' | 'storage';
  capacityUnits: number;
  usedUnits: number;
  reservedUnits?: number;
  evidenceRef: string;
}

export interface AutoAcquireHeadroomCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  capacityUnits?: number | null;
  usedUnits?: number;
  reservedUnits?: number;
  burstUnits?: number | null;
  forecastGrowthUnits?: number | null;
  burnRatePerHour?: number | null;
  marginApprovalRef?: string;
  marginApprover?: string;
  segments?: AutoAcquireHeadroomSegment[];
  declaredNetHeadroom?: number | null;
  now: string;
}

export interface AutoAcquireHeadroomConfig {
  safetyMarginRatio?: number;
  lowWatermarkRatio?: number;
  criticalWatermarkRatio?: number;
  maxSegmentSpread?: number;
  minRunwayHours?: number;
  expectedJobs?: number;
  declaredFingerprint?: string;
}

export type AutoAcquireHeadroomVerdict =
  | 'headroom-healthy'
  | 'incomplete'
  | 'headroom-mismatch'
  | 'margin-breach'
  | 'burst-exceeds'
  | 'headroom-exhausted-forecast'
  | 'low-headroom'
  | 'critical-headroom'
  | 'segment-imbalance'
  | 'short-runway'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireHeadroomResult {
  jobId: string;
  verdict: AutoAcquireHeadroomVerdict;
  capacityUnits: number | null;
  usedUnits: number;
  reservedUnits: number;
  grossHeadroom: number | null;
  netHeadroom: number | null;
  netHeadroomRatio: number | null;
  requiredMarginUnits: number | null;
  marginShortfall: number | null;
  marginUsed: boolean;
  burstFits: boolean | null;
  projectedHeadroom: number | null;
  hoursToExhaustion: number | null;
  segmentCount: number;
  tightestSegment: string | null;
  tightestHeadroomRatio: number | null;
  loosestSegment: string | null;
  loosestHeadroomRatio: number | null;
  segmentSpread: number | null;
  runAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireHeadroomSummary {
  total: number;
  healthy: number;
  blocked: number;
  coverageRatio: number | null;
  fingerprint: string;
  fingerprintMatches: boolean | null;
  duplicateAssets: string[];
  results: AutoAcquireHeadroomResult[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const EPS = 1e-9;
const DIGEST_RE = /^[0-9a-f]{64}$/i;
const FORBIDDEN_KEYS = ['credential', 'secret', 'password', 'token', 'apiKey', 'privateKey'];

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function assertNoForbidden(value: unknown, path: string): void {
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoForbidden(v, `${path}[${i}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.some((f) => k.toLowerCase().includes(f.toLowerCase()))) {
        throw new Error(`forbidden field ${path}.${k}`);
      }
      assertNoForbidden(v, `${path}.${k}`);
    }
  }
}

function nonNeg(value: number | undefined, name: string): number {
  const v = value ?? 0;
  if (!Number.isFinite(v) || v < 0) throw new Error(`${name} must be finite >=0`);
  return v;
}

function ratioConfig(value: number | undefined, name: string): number | undefined {
  if (value === undefined) return undefined;
  if (!Number.isFinite(value) || value < 0 || value > 1) throw new Error(`${name} must be in [0,1]`);
  return value;
}

export function evaluateAutoAcquireHeadroom(
  input: AutoAcquireHeadroomCase,
  config: AutoAcquireHeadroomConfig = {},
  enabled = false,
): AutoAcquireHeadroomResult {
  assertNoForbidden(input, 'case');
  if (!input.jobId || !input.assetRef) throw new Error('jobId/assetRef required');
  if (!DIGEST_RE.test(input.payloadDigest) || !DIGEST_RE.test(input.currentDigest)) {
    throw new Error('digest must be 64 hex');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be ISO time');

  const safetyMarginRatio = ratioConfig(config.safetyMarginRatio, 'safetyMarginRatio');
  const lowWatermarkRatio = ratioConfig(config.lowWatermarkRatio, 'lowWatermarkRatio');
  const criticalWatermarkRatio = ratioConfig(config.criticalWatermarkRatio, 'criticalWatermarkRatio');
  const maxSegmentSpread = ratioConfig(config.maxSegmentSpread, 'maxSegmentSpread');
  if (
    lowWatermarkRatio !== undefined &&
    criticalWatermarkRatio !== undefined &&
    criticalWatermarkRatio >= lowWatermarkRatio
  ) {
    throw new Error('criticalWatermarkRatio must be < lowWatermarkRatio');
  }
  if (config.minRunwayHours !== undefined && (!Number.isFinite(config.minRunwayHours) || config.minRunwayHours < 0)) {
    throw new Error('minRunwayHours must be finite >=0');
  }

  const usedUnits = nonNeg(input.usedUnits, 'usedUnits');
  const reservedUnits = nonNeg(input.reservedUnits, 'reservedUnits');
  const hasUsageRecord = input.usedUnits !== undefined || input.reservedUnits !== undefined || (input.segments?.length ?? 0) > 0;

  let capacityUnits: number | null = null;
  if (input.capacityUnits !== undefined && input.capacityUnits !== null) {
    if (!Number.isFinite(input.capacityUnits) || input.capacityUnits <= 0) {
      throw new Error('capacityUnits must be finite >0 when injected');
    }
    capacityUnits = input.capacityUnits;
  }
  if (capacityUnits !== null && usedUnits + reservedUnits > capacityUnits + EPS) {
    throw new Error('used+reserved exceeds capacity');
  }

  const grossHeadroom = capacityUnits === null ? null : capacityUnits - usedUnits;
  const netHeadroom = capacityUnits === null ? null : capacityUnits - usedUnits - reservedUnits;
  const netHeadroomRatio = capacityUnits === null || netHeadroom === null ? null : netHeadroom / capacityUnits;

  const requiredMarginUnits =
    capacityUnits === null || safetyMarginRatio === undefined ? null : capacityUnits * safetyMarginRatio;
  const marginShortfall =
    requiredMarginUnits === null || netHeadroom === null ? null : Math.max(0, requiredMarginUnits - netHeadroom);
  const marginBreached = marginShortfall !== null && marginShortfall > EPS;
  const marginUsed = marginBreached && input.marginApprover === 'commander' && !!input.marginApprovalRef;

  let burstFits: boolean | null = null;
  if (input.burstUnits !== undefined && input.burstUnits !== null) {
    if (!Number.isFinite(input.burstUnits) || input.burstUnits < 0) throw new Error('burstUnits must be finite >=0');
    burstFits = netHeadroom === null ? null : input.burstUnits <= netHeadroom + EPS;
  }

  let projectedHeadroom: number | null = null;
  if (input.forecastGrowthUnits !== undefined && input.forecastGrowthUnits !== null) {
    if (!Number.isFinite(input.forecastGrowthUnits) || input.forecastGrowthUnits < 0) {
      throw new Error('forecastGrowthUnits must be finite >=0');
    }
    projectedHeadroom = netHeadroom === null ? null : netHeadroom - input.forecastGrowthUnits;
  }

  let hoursToExhaustion: number | null = null;
  if (input.burnRatePerHour !== undefined && input.burnRatePerHour !== null) {
    if (!Number.isFinite(input.burnRatePerHour) || input.burnRatePerHour < 0) {
      throw new Error('burnRatePerHour must be finite >=0');
    }
    hoursToExhaustion =
      netHeadroom === null || input.burnRatePerHour === 0 ? null : netHeadroom / input.burnRatePerHour;
  }

  const segments = input.segments ?? [];
  const seenSegments = new Set<string>();
  let tightestSegment: string | null = null;
  let tightestHeadroomRatio: number | null = null;
  let loosestSegment: string | null = null;
  let loosestHeadroomRatio: number | null = null;
  for (const seg of segments) {
    if (!seg.segmentId || !seg.evidenceRef) throw new Error('segmentId/evidenceRef required');
    if (seenSegments.has(seg.segmentId)) throw new Error(`duplicate segment ${seg.segmentId}`);
    seenSegments.add(seg.segmentId);
    if (!Number.isFinite(seg.capacityUnits) || seg.capacityUnits <= 0) throw new Error('segment capacity >0');
    const segUsed = nonNeg(seg.usedUnits, 'segment.usedUnits');
    const segReserved = nonNeg(seg.reservedUnits, 'segment.reservedUnits');
    if (segUsed + segReserved > seg.capacityUnits + EPS) throw new Error('segment used+reserved exceeds capacity');
    const segRatio = (seg.capacityUnits - segUsed - segReserved) / seg.capacityUnits;
    if (tightestHeadroomRatio === null || segRatio < tightestHeadroomRatio) {
      tightestHeadroomRatio = segRatio;
      tightestSegment = seg.segmentId;
    }
    if (loosestHeadroomRatio === null || segRatio > loosestHeadroomRatio) {
      loosestHeadroomRatio = segRatio;
      loosestSegment = seg.segmentId;
    }
  }
  const segmentSpread =
    tightestHeadroomRatio === null || loosestHeadroomRatio === null
      ? null
      : loosestHeadroomRatio - tightestHeadroomRatio;

  let verdict: AutoAcquireHeadroomVerdict;
  if (input.payloadDigest.toLowerCase() !== input.currentDigest.toLowerCase()) {
    verdict = 'compromised';
  } else if (input.legalHold) {
    verdict = 'held-legal';
  } else if (!hasUsageRecord) {
    verdict = 'unknown-no-evidence';
  } else if (capacityUnits === null) {
    verdict = 'incomplete';
  } else if (
    input.declaredNetHeadroom !== undefined &&
    input.declaredNetHeadroom !== null &&
    Math.abs(input.declaredNetHeadroom - (netHeadroom ?? 0)) > EPS
  ) {
    verdict = 'headroom-mismatch';
  } else if (!input.membershipSwitchRef) {
    verdict = 'membership-switch-missing';
  } else if (marginBreached && !marginUsed) {
    verdict = 'margin-breach';
  } else if (burstFits === false) {
    verdict = 'burst-exceeds';
  } else if (
    criticalWatermarkRatio !== undefined &&
    netHeadroomRatio !== null &&
    netHeadroomRatio < criticalWatermarkRatio - EPS
  ) {
    verdict = 'critical-headroom';
  } else if (lowWatermarkRatio !== undefined && netHeadroomRatio !== null && netHeadroomRatio < lowWatermarkRatio - EPS) {
    verdict = 'low-headroom';
  } else if (segmentSpread !== null && maxSegmentSpread !== undefined && segmentSpread > maxSegmentSpread + EPS) {
    verdict = 'segment-imbalance';
  } else if (
    config.minRunwayHours !== undefined &&
    hoursToExhaustion !== null &&
    hoursToExhaustion < config.minRunwayHours - EPS
  ) {
    verdict = 'short-runway';
  } else if (projectedHeadroom !== null && projectedHeadroom < -EPS) {
    verdict = 'headroom-exhausted-forecast';
  } else {
    verdict = 'headroom-healthy';
  }

  const healthy = verdict === 'headroom-healthy';
  return {
    jobId: input.jobId,
    verdict,
    capacityUnits,
    usedUnits,
    reservedUnits,
    grossHeadroom,
    netHeadroom,
    netHeadroomRatio,
    requiredMarginUnits,
    marginShortfall,
    marginUsed,
    burstFits,
    projectedHeadroom,
    hoursToExhaustion,
    segmentCount: segments.length,
    tightestSegment,
    tightestHeadroomRatio,
    loosestSegment,
    loosestHeadroomRatio,
    segmentSpread,
    runAllowed: enabled && healthy,
    passed: enabled && healthy,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertAutoAcquireHeadroomAllowed(
  input: AutoAcquireHeadroomCase,
  config: AutoAcquireHeadroomConfig = {},
  enabled = false,
): AutoAcquireHeadroomResult {
  const result = evaluateAutoAcquireHeadroom(input, config, enabled);
  if (!result.runAllowed) throw new Error(`headroom not allowed: ${result.verdict}`);
  return result;
}

export function summarizeAutoAcquireHeadroom(
  cases: AutoAcquireHeadroomCase[],
  config: AutoAcquireHeadroomConfig = {},
  enabled = false,
): AutoAcquireHeadroomSummary {
  if (cases.length === 0) throw new Error('empty batch not allowed');
  const seenJobs = new Set<string>();
  const assetCounts = new Map<string, number>();
  for (const c of cases) {
    if (seenJobs.has(c.jobId)) throw new Error(`duplicate job ${c.jobId}`);
    seenJobs.add(c.jobId);
    assetCounts.set(c.assetRef, (assetCounts.get(c.assetRef) ?? 0) + 1);
  }
  const duplicateAssets = [...assetCounts.entries()].filter(([, n]) => n > 1).map(([a]) => a).sort();
  const results = cases.map((c) => evaluateAutoAcquireHeadroom(c, config, enabled));
  const healthy = results.filter((r) => r.verdict === 'headroom-healthy').length;
  const fingerprint = fnv1a(results.map((r) => `${r.jobId}:${r.verdict}:${r.netHeadroom ?? 'null'}`).join('|'));
  const coverageRatio =
    config.expectedJobs === undefined || config.expectedJobs === 0 ? null : cases.length / config.expectedJobs;
  return {
    total: cases.length,
    healthy,
    blocked: cases.length - healthy,
    coverageRatio,
    fingerprint,
    fingerprintMatches: config.declaredFingerprint === undefined ? null : config.declaredFingerprint === fingerprint,
    duplicateAssets,
    results,
    passed: enabled && healthy === cases.length && duplicateAssets.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
