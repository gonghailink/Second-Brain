// 意义引擎自动化生产率口径 · 真接线新功能片 (liudi-new-s5w216-1225, 2026-12-25)
//
// 管"投入多少人力/机器/算力,换回多少合格产出":
// 与效率片分工——效率管每次尝试产出/成功率/吞吐;
// 成本管花多少成本单位;本片管多要素投入的生产率:
// 毛产出不冒充合格产出,返工单列,闲置不藏,
// 异质投入无权重不许硬加成一个数冒充全要素。
// - 合格产出:acceptedOutput 必须注入,未注入生产率恒 null
//   判 incomplete,不拿 grossOutput 冒充;accepted>gross 抛;
//   qualityYield=accepted/gross,gross 零恒 null;
//   reworkItems 单列,reworkRatio=rework/gross 超
//   maxReworkRatio(注入才判定)判 rework-waste。
// - 分要素生产率:laborProductivity=accepted/laborHours、
//   machineProductivity=accepted/machineHours、
//   computeProductivity=accepted/computeUnits,投入未注入或
//   为零对应项恒 null 不除零编造;门槛注入才逐项判定
//   low-labor-productivity 等,未注入不判定。
// - 全要素:inputWeights(labor/machine/compute)全注入且
//   三投入齐全才算 weightedInput 与 totalFactorProductivity
//   =accepted/weightedInput;任一缺失恒 null,权重负数抛,
//   不拿未加权硬加冒充全要素。
// - 利用率:availableHours 与 productiveHours 注入才算
//   utilization 与 idleRatio=1-utilization,productive>
//   available 抛;低于 minUtilization(注入才判定)判
//   low-utilization;未注入恒 null 不编造忙碌。
// - 基线:baselineTotalFactor 注入才算 tfpIndex 与
//   tfpGrowth,低于 minTfpIndex(注入才判定)判
//   below-baseline;未注入恒 null 不声称进步。
// - 声称对版:declaredTotalFactor 注入逐数对版,不符判
//   productivity-mismatch;全要素未算出时声称不采信。
// - 投入结构:laborShare/machineShare/computeShare 按加权
//   投入占比,无权重恒 null;单要素占比超 maxInputShare
//   (注入才判定)判 input-concentration 点名该要素。
// - 运行须会员开关:membershipSwitchRef 缺失恒挡,开关只管
//   资格不提生产率。法律保留恒 held-legal。
// - 摘要变更 compromised 优先一切;无投入记录恒
//   unknown-no-evidence;覆盖分母未注入恒 null;
//   重复记录/凭证字段/坏配置直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   runAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进生产率账冒充实测。

export interface AutoAcquireProductivityInput {
  inputId: string;
  kind: 'labor' | 'machine' | 'compute';
  units: number;
  evidenceRef: string;
  at: string;
}

export interface AutoAcquireProductivityCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  inputs: AutoAcquireProductivityInput[];
  grossOutput: number;
  acceptedOutput?: number | null;
  reworkItems?: number;
  availableHours?: number | null;
  productiveHours?: number | null;
  declaredTotalFactor?: number | null;
  now: string;
}

export interface AutoAcquireProductivityConfig {
  minLaborProductivity?: number;
  minMachineProductivity?: number;
  minComputeProductivity?: number;
  minUtilization?: number;
  maxReworkRatio?: number;
  maxInputShare?: number;
  baselineTotalFactor?: number;
  minTfpIndex?: number;
  inputWeights?: { labor: number; machine: number; compute: number };
  expectedJobs?: number;
  declaredFingerprint?: string;
}

export type AutoAcquireProductivityVerdict =
  | 'productive'
  | 'incomplete'
  | 'productivity-mismatch'
  | 'low-labor-productivity'
  | 'low-machine-productivity'
  | 'low-compute-productivity'
  | 'low-utilization'
  | 'rework-waste'
  | 'input-concentration'
  | 'below-baseline'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireProductivityResult {
  jobId: string;
  verdict: AutoAcquireProductivityVerdict;
  inputRecords: number;
  laborHours: number;
  machineHours: number;
  computeUnits: number;
  qualityYield: number | null;
  reworkRatio: number | null;
  laborProductivity: number | null;
  machineProductivity: number | null;
  computeProductivity: number | null;
  weightedInput: number | null;
  totalFactorProductivity: number | null;
  laborShare: number | null;
  machineShare: number | null;
  computeShare: number | null;
  utilization: number | null;
  idleRatio: number | null;
  tfpIndex: number | null;
  tfpGrowth: number | null;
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

export function evaluateAutoAcquireProductivity(
  c: AutoAcquireProductivityCase,
  config: AutoAcquireProductivityConfig = {},
  enabled = false,
): AutoAcquireProductivityResult {
  assertNoCredentialKeys(c, 'case');
  if (!DIGEST_RE.test(c.payloadDigest) || !DIGEST_RE.test(c.currentDigest)) {
    throw new Error('digest must be 64 hex chars');
  }
  if (!Number.isInteger(c.grossOutput) || c.grossOutput < 0) {
    throw new Error('grossOutput must be non-negative integer');
  }
  if (c.acceptedOutput != null) {
    if (!Number.isInteger(c.acceptedOutput) || c.acceptedOutput < 0) {
      throw new Error('acceptedOutput must be non-negative integer');
    }
    if (c.acceptedOutput > c.grossOutput) {
      throw new Error('acceptedOutput must not exceed grossOutput');
    }
  }
  const rework = c.reworkItems ?? 0;
  if (!Number.isInteger(rework) || rework < 0 || rework > c.grossOutput) {
    throw new Error('reworkItems must be integer within grossOutput');
  }
  if (c.availableHours != null && !(c.availableHours > 0)) {
    throw new Error('availableHours must be > 0');
  }
  if (c.productiveHours != null && !(c.productiveHours >= 0)) {
    throw new Error('productiveHours must be >= 0');
  }
  if (c.availableHours != null && c.productiveHours != null &&
      c.productiveHours > c.availableHours) {
    throw new Error('productiveHours must not exceed availableHours');
  }
  const seen = new Set<string>();
  let labor = 0, machine = 0, compute = 0;
  for (const i of c.inputs) {
    if (seen.has(i.inputId)) throw new Error(`duplicate inputId: ${i.inputId}`);
    seen.add(i.inputId);
    if (!i.evidenceRef) throw new Error(`input missing evidenceRef: ${i.inputId}`);
    if (!(i.units > 0)) throw new Error(`input units must be > 0: ${i.inputId}`);
    if (Date.parse(i.at) > Date.parse(c.now)) throw new Error(`future input: ${i.inputId}`);
    if (i.kind === 'labor') labor += i.units;
    else if (i.kind === 'machine') machine += i.units;
    else if (i.kind === 'compute') compute += i.units;
    else throw new Error(`unknown input kind: ${i.kind}`);
  }
  for (const [k, v] of Object.entries(config)) {
    if (typeof v === 'number' && !(v >= 0)) throw new Error(`config ${k} must be >= 0`);
  }
  if (config.inputWeights) {
    const w = config.inputWeights;
    if (!(w.labor >= 0 && w.machine >= 0 && w.compute >= 0)) {
      throw new Error('inputWeights must be >= 0');
    }
    if (w.labor + w.machine + w.compute === 0) throw new Error('inputWeights must not all be zero');
  }

  const problems: string[] = [];
  const accepted = c.acceptedOutput ?? null;
  const qualityYield = accepted === null || c.grossOutput === 0 ? null : accepted / c.grossOutput;
  const reworkRatio = c.grossOutput === 0 ? null : rework / c.grossOutput;
  const laborProductivity = accepted === null || labor === 0 ? null : accepted / labor;
  const machineProductivity = accepted === null || machine === 0 ? null : accepted / machine;
  const computeProductivity = accepted === null || compute === 0 ? null : accepted / compute;
  const w = config.inputWeights;
  const weightedInput =
    w && labor > 0 && machine > 0 && compute > 0
      ? w.labor * labor + w.machine * machine + w.compute * compute
      : null;
  const totalFactorProductivity =
    accepted === null || weightedInput === null || weightedInput === 0
      ? null
      : accepted / weightedInput;
  const laborShare = weightedInput && w ? (w.labor * labor) / weightedInput : null;
  const machineShare = weightedInput && w ? (w.machine * machine) / weightedInput : null;
  const computeShare = weightedInput && w ? (w.compute * compute) / weightedInput : null;
  const utilization =
    c.availableHours != null && c.productiveHours != null
      ? c.productiveHours / c.availableHours
      : null;
  const idleRatio = utilization === null ? null : 1 - utilization;
  const tfpIndex =
    totalFactorProductivity === null || !config.baselineTotalFactor
      ? null
      : totalFactorProductivity / config.baselineTotalFactor;
  const tfpGrowth = tfpIndex === null ? null : tfpIndex - 1;

  let verdict: AutoAcquireProductivityVerdict = 'productive';
  if (c.payloadDigest !== c.currentDigest) {
    verdict = 'compromised';
    problems.push('digest-changed');
  } else if (c.legalHold) {
    verdict = 'held-legal';
    problems.push('legal-hold');
  } else if (c.inputs.length === 0) {
    verdict = 'unknown-no-evidence';
    problems.push('no-inputs');
  } else if (accepted === null) {
    verdict = 'incomplete';
    problems.push('accepted-output-not-injected');
  } else if (c.declaredTotalFactor != null &&
      (totalFactorProductivity === null ||
        Math.abs(c.declaredTotalFactor - totalFactorProductivity) > 1e-9)) {
    verdict = 'productivity-mismatch';
    problems.push(`declared ${c.declaredTotalFactor} != recomputed ${totalFactorProductivity}`);
  }
  const checks: Array<[boolean, AutoAcquireProductivityVerdict, string]> = [
    [reworkRatio !== null && config.maxReworkRatio !== undefined && reworkRatio > config.maxReworkRatio,
      'rework-waste', `rework ratio ${reworkRatio} > ${config.maxReworkRatio}`],
    [laborProductivity !== null && config.minLaborProductivity !== undefined &&
      laborProductivity < config.minLaborProductivity,
      'low-labor-productivity', `labor productivity ${laborProductivity} < ${config.minLaborProductivity}`],
    [machineProductivity !== null && config.minMachineProductivity !== undefined &&
      machineProductivity < config.minMachineProductivity,
      'low-machine-productivity', `machine productivity ${machineProductivity} < ${config.minMachineProductivity}`],
    [computeProductivity !== null && config.minComputeProductivity !== undefined &&
      computeProductivity < config.minComputeProductivity,
      'low-compute-productivity', `compute productivity ${computeProductivity} < ${config.minComputeProductivity}`],
    [utilization !== null && config.minUtilization !== undefined && utilization < config.minUtilization,
      'low-utilization', `utilization ${utilization} < ${config.minUtilization}`],
    [tfpIndex !== null && config.minTfpIndex !== undefined && tfpIndex < config.minTfpIndex,
      'below-baseline', `tfp index ${tfpIndex} < ${config.minTfpIndex}`],
  ];
  for (const [hit, v, msg] of checks) {
    if (verdict === 'productive' && hit) {
      verdict = v;
      problems.push(msg);
    }
  }
  if (verdict === 'productive' && config.maxInputShare !== undefined) {
    const shares: Array<[string, number | null]> = [
      ['labor', laborShare], ['machine', machineShare], ['compute', computeShare],
    ];
    for (const [name, share] of shares) {
      if (share !== null && share > config.maxInputShare) {
        verdict = 'input-concentration';
        problems.push(`${name} share ${share} > ${config.maxInputShare}`);
        break;
      }
    }
  }
  if (verdict === 'productive' && !c.membershipSwitchRef) {
    verdict = 'membership-switch-missing';
    problems.push('membership-switch-missing');
  }

  return {
    jobId: c.jobId,
    verdict,
    inputRecords: c.inputs.length,
    laborHours: labor,
    machineHours: machine,
    computeUnits: compute,
    qualityYield,
    reworkRatio,
    laborProductivity,
    machineProductivity,
    computeProductivity,
    weightedInput,
    totalFactorProductivity,
    laborShare,
    machineShare,
    computeShare,
    utilization,
    idleRatio,
    tfpIndex,
    tfpGrowth,
    problems,
    runAllowed: false,
    passed: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireProductivitySummary {
  jobs: number;
  coverageRatio: number | null;
  meanTotalFactor: number | null;
  fingerprint: string;
  fingerprintMatches: boolean | null;
  duplicateAssets: string[];
  results: AutoAcquireProductivityResult[];
  passed: false;
}

export function summarizeAutoAcquireProductivity(
  cases: AutoAcquireProductivityCase[],
  config: AutoAcquireProductivityConfig = {},
  enabled = false,
): AutoAcquireProductivitySummary {
  const results = cases.map((c) => evaluateAutoAcquireProductivity(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const tfps = results.map((r) => r.totalFactorProductivity).filter((y): y is number => y !== null);
  const fingerprint = fnv1a(
    results.map((r) => `${r.jobId}:${r.verdict}:${r.totalFactorProductivity}`).join('|'),
  );
  return {
    jobs: cases.length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    meanTotalFactor: tfps.length === 0 ? null : tfps.reduce((a, b) => a + b, 0) / tfps.length,
    fingerprint,
    fingerprintMatches:
      config.declaredFingerprint === undefined ? null : config.declaredFingerprint === fingerprint,
    duplicateAssets,
    results,
    passed: false,
  };
}

export function assertAutoAcquireProductivityClear(
  result: AutoAcquireProductivityResult,
  enabled = false,
): void {
  if (!enabled) throw new Error('auto-acquire productivity gate is disabled (default off)');
  if (result.verdict !== 'productive') throw new Error(`productivity not clear: ${result.verdict}`);
}
