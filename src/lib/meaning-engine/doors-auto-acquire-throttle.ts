// 意义引擎自动化限流口径 · 真接线新功能片 (liudi-new-s5w210-1225, 2026-12-25)
//
// 管"自动化获取任务在窗口内许跑多少、超了怎样挡、谁能破例":
// 与退避片分工——退避管失败后隔多久再跑,本片管未失败也
// 不许把源方/总线打爆的准入限流:逐件事件重算应放应挡。
// - 三算法登记:token-bucket(连续补充+突发容量)/fixed-window
//   (纪元对齐窗)/sliding-window(回望窗),unknown 直接抛;
//   limitPerWindow/windowMs 未注入判 incomplete 不垫判定,
//   限流数值全可配不写死,不冒充定版配额。
// - 逐件重算对版:声称 admit 但重算应挡=over-admit 违规
//   逐件点名;声称 reject/queue 但本可放行=wasted-capacity
//   点名不藏;正确挡下判 throttled,不冒充故障也不冒充放行。
// - 突发有顶:token-bucket 容量 burstCapacity 未注入取
//   limitPerWindow,注入须 >=1;成本 costUnits 逐件计,
//   单件成本超容量恒挡 oversized-cost,不许拆账绕限。
// - 队列有顶:maxQueue/maxWaitMs 注入才判定,未注入恒 null
//   不垫;排队超长/等太久逐件点名,不无限排队假装在跑。
// - 破例唯指挥官:超限放行须 override 指挥官批准引用,
//   自批/他人批准不采信照判 over-admit;破例逐件计数露出,
//   法律保留 legalHold 恒 held-legal,批准也不许放行。
// - 放行须会员开关:membershipSwitchRef 缺失时 admit 逐件
//   点名 membership-switch-missing;开关只管资格不扩配额。
// - 公平分账(批量):单任务放行占比超 maxSharePerJob
//   (注入才判定)点名 unfair-share;覆盖分母未注入恒 null。
// - 摘要变更 compromised 优先一切;声明放行/挡下数与指纹
//   重算对版;事件须证据指针,乱序/未来/异任务/凭证字段抛;
//   无事件恒 unknown-no-evidence 不冒充未限流。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   throttleAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进限流冒充实测。

export type AutoAcquireThrottleStage = 'lake' | 'catalog' | 'send-judge' | 'user';

export const AUTO_ACQUIRE_THROTTLE_STAGES: readonly AutoAcquireThrottleStage[] = [
  'lake',
  'catalog',
  'send-judge',
  'user',
];

export type AutoAcquireThrottleAlgorithm = 'token-bucket' | 'fixed-window' | 'sliding-window';

export interface AutoAcquireThrottleEvent {
  jobId: string;
  stage: AutoAcquireThrottleStage;
  kind: 'admit' | 'reject' | 'queue';
  /** 本件消耗配额单位,默认 1;须正整数。 */
  costUnits?: number;
  /** queue 件声明的等待毫秒;maxWaitMs 注入时判定。 */
  waitedMs?: number;
  /** 超限破例批准;唯指挥官角色采信,法律保留仍恒挡。 */
  override?: { byRole: string; ref: string };
  evidenceRef: string;
  at: string;
}

export interface AutoAcquireThrottleCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  events: AutoAcquireThrottleEvent[];
  declaredAdmitted?: number;
  declaredBlocked?: number;
}

export interface AutoAcquireThrottleConfig {
  algorithm?: AutoAcquireThrottleAlgorithm;
  limitPerWindow?: number;
  windowMs?: number;
  burstCapacity?: number;
  maxQueue?: number;
  maxWaitMs?: number;
  maxSharePerJob?: number;
  expectedJobs?: number;
  declaredFingerprint?: string;
}

export type AutoAcquireThrottleVerdict =
  | 'within-limit'
  | 'throttled'
  | 'violation'
  | 'incomplete'
  | 'compromised'
  | 'held-legal'
  | 'unknown-no-evidence';

export interface AutoAcquireThrottleAssessment {
  enabled: boolean;
  jobId: string;
  verdict: AutoAcquireThrottleVerdict;
  throttleAllowed: boolean;
  passed: boolean;
  events: number;
  admitted: number;
  blocked: number;
  queued: number;
  admittedUnits: number;
  overAdmitCount: number;
  wastedCount: number;
  overrideCount: number;
  utilization: number | null;
  blockers: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireThrottleSummary {
  enabled: boolean;
  jobs: number;
  verdicts: Record<AutoAcquireThrottleVerdict, number>;
  admittedUnits: number;
  coverage: number | null;
  fingerprint: string;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const CREDENTIAL_KEY = /credential|secret|password|api[-_]?key|private[-_]?key/i;

function rejectCredentialKeys(value: unknown, path: string): void {
  if (!value || typeof value !== 'object') return;
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (CREDENTIAL_KEY.test(k)) throw new Error(`凭证字段恒挡: ${path}.${k}`);
    rejectCredentialKeys(v, `${path}.${k}`);
  }
}

function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function parseTime(at: string, nowMs: number): number {
  const ms = Date.parse(at);
  if (!Number.isFinite(ms)) throw new Error(`时刻不合法: ${at}`);
  if (ms > nowMs) throw new Error(`未来时刻恒挡: ${at}`);
  return ms;
}

function validateConfig(config: AutoAcquireThrottleConfig): void {
  const algo = config.algorithm ?? 'token-bucket';
  if (!['token-bucket', 'fixed-window', 'sliding-window'].includes(algo)) {
    throw new Error(`未知限流算法: ${String(config.algorithm)}`);
  }
  for (const [name, v] of Object.entries({
    limitPerWindow: config.limitPerWindow,
    windowMs: config.windowMs,
    burstCapacity: config.burstCapacity,
    maxQueue: config.maxQueue,
    maxWaitMs: config.maxWaitMs,
    expectedJobs: config.expectedJobs,
  })) {
    if (v !== undefined && (!Number.isFinite(v) || v <= 0)) throw new Error(`坏配置 ${name}: ${v}`);
  }
  if (config.maxSharePerJob !== undefined &&
      (!Number.isFinite(config.maxSharePerJob) || config.maxSharePerJob <= 0 || config.maxSharePerJob > 1)) {
    throw new Error(`坏配置 maxSharePerJob: ${config.maxSharePerJob}`);
  }
}

export function assessAutoAcquireThrottle(
  input: AutoAcquireThrottleCase,
  config: AutoAcquireThrottleConfig = {},
  enabled = false,
  now: string = new Date().toISOString(),
): AutoAcquireThrottleAssessment {
  rejectCredentialKeys(input, 'case');
  rejectCredentialKeys(config, 'config');
  validateConfig(config);
  if (!input.jobId || !input.assetRef) throw new Error('jobId/assetRef 必填');
  if (!/^[0-9a-f]{64}$/i.test(input.payloadDigest) || !/^[0-9a-f]{64}$/i.test(input.currentDigest)) {
    throw new Error('摘要须 64 位十六进制');
  }
  const nowMs = Date.parse(now);
  if (!Number.isFinite(nowMs)) throw new Error(`now 不合法: ${now}`);

  const blockers: string[] = [];
  let admitted = 0, blocked = 0, queued = 0, admittedUnits = 0;
  let overAdmitCount = 0, wastedCount = 0, overrideCount = 0;

  const finish = (verdict: AutoAcquireThrottleVerdict, utilization: number | null): AutoAcquireThrottleAssessment => {
    const ok = verdict === 'within-limit' || verdict === 'throttled';
    const hard = blockers.filter(b => !b.startsWith('override-used'));
    return {
      enabled, jobId: input.jobId, verdict,
      throttleAllowed: enabled && ok && hard.length === 0,
      passed: enabled && ok && hard.length === 0,
      events: input.events.length, admitted, blocked, queued, admittedUnits,
      overAdmitCount, wastedCount, overrideCount, utilization, blockers,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  };

  if (input.payloadDigest.toLowerCase() !== input.currentDigest.toLowerCase()) {
    blockers.push('compromised: 摘要变更,限流账不采信');
    return finish('compromised', null);
  }
  if (input.events.length === 0) {
    blockers.push('unknown-no-evidence: 无事件不冒充未限流');
    return finish('unknown-no-evidence', null);
  }

  // 事件校验:异任务/乱序/未来/坏成本/无证据直接抛
  let prevMs = -Infinity;
  const times: number[] = [];
  for (const e of input.events) {
    if (e.jobId !== input.jobId) throw new Error(`异任务事件: ${e.jobId}`);
    if (!AUTO_ACQUIRE_THROTTLE_STAGES.includes(e.stage)) throw new Error(`未知阶段: ${String(e.stage)}`);
    if (!['admit', 'reject', 'queue'].includes(e.kind)) throw new Error(`未知事件类: ${String(e.kind)}`);
    if (!e.evidenceRef) throw new Error('事件须证据指针');
    const cost = e.costUnits ?? 1;
    if (!Number.isInteger(cost) || cost <= 0) throw new Error(`costUnits 须正整数: ${cost}`);
    if (e.waitedMs !== undefined && (!Number.isFinite(e.waitedMs) || e.waitedMs < 0)) {
      throw new Error(`waitedMs 不合法: ${e.waitedMs}`);
    }
    const ms = parseTime(e.at, nowMs);
    if (ms < prevMs) throw new Error('事件乱序恒挡');
    prevMs = ms;
    times.push(ms);
  }

  if (config.limitPerWindow === undefined || config.windowMs === undefined) {
    blockers.push('incomplete: limitPerWindow/windowMs 未注入,不垫判定');
    for (const e of input.events) {
      if (e.kind === 'admit') { admitted++; admittedUnits += e.costUnits ?? 1; }
      else if (e.kind === 'reject') blocked++;
      else queued++;
    }
    return finish('incomplete', null);
  }

  const limit = config.limitPerWindow;
  const windowMs = config.windowMs;
  const capacity = config.burstCapacity ?? limit;
  const algo = config.algorithm ?? 'token-bucket';

  // 重算状态
  let bucket = capacity;               // token-bucket 当前令牌
  let lastMs = times[0];
  const admittedLog: { at: number; cost: number }[] = []; // sliding/fixed 用
  let queueDepth = 0;

  input.events.forEach((e, i) => {
    const ms = times[i];
    const cost = e.costUnits ?? 1;
    // 重算本件应否放行(不含破例/开关/法律)
    let shouldAdmit: boolean;
    if (algo === 'token-bucket') {
      bucket = Math.min(capacity, bucket + ((ms - lastMs) / windowMs) * limit);
      lastMs = ms;
      shouldAdmit = cost <= bucket;
    } else if (algo === 'fixed-window') {
      const win = Math.floor(ms / windowMs);
      const used = admittedLog.filter(a => Math.floor(a.at / windowMs) === win)
        .reduce((s, a) => s + a.cost, 0);
      shouldAdmit = used + cost <= limit;
    } else {
      const used = admittedLog.filter(a => a.at > ms - windowMs && a.at <= ms)
        .reduce((s, a) => s + a.cost, 0);
      shouldAdmit = used + cost <= limit;
    }
    if (cost > capacity && algo === 'token-bucket') {
      blockers.push(`oversized-cost: 第${i + 1}件成本${cost}超容量${capacity},恒挡不许拆账`);
      shouldAdmit = false;
    }

    const commanderOverride = e.override?.byRole === 'commander' && !!e.override.ref;
    if (e.kind === 'admit') {
      admitted++; admittedUnits += cost;
      if (algo === 'token-bucket') bucket = Math.max(0, bucket - cost);
      admittedLog.push({ at: ms, cost });
      if (queueDepth > 0) queueDepth--;
      if (input.legalHold) {
        blockers.push(`held-legal: 第${i + 1}件法律保留仍放行,批准也不许`);
        overAdmitCount++;
      } else if (!input.membershipSwitchRef) {
        blockers.push(`membership-switch-missing: 第${i + 1}件无会员开关放行`);
        overAdmitCount++;
      } else if (!shouldAdmit) {
        if (commanderOverride) {
          overrideCount++;
          blockers.push(`override-used: 第${i + 1}件指挥官破例超限放行,计数露出`);
        } else {
          overAdmitCount++;
          blockers.push(`over-admit: 第${i + 1}件超限放行${e.override ? '(非指挥官批准不采信)' : ''}`);
        }
      }
    } else if (e.kind === 'reject') {
      blocked++;
      if (shouldAdmit && !input.legalHold && input.membershipSwitchRef) {
        wastedCount++;
        blockers.push(`wasted-capacity: 第${i + 1}件本可放行却挡下`);
      }
    } else {
      queued++; queueDepth++;
      if (config.maxQueue !== undefined && queueDepth > config.maxQueue) {
        blockers.push(`queue-overflow: 第${i + 1}件排队深度${queueDepth}超上限${config.maxQueue}`);
      }
      if (config.maxWaitMs !== undefined && (e.waitedMs ?? 0) > config.maxWaitMs) {
        blockers.push(`queue-wait-exceeded: 第${i + 1}件等待${e.waitedMs}ms超上限${config.maxWaitMs}ms`);
      }
      if (shouldAdmit && !input.legalHold && input.membershipSwitchRef) {
        wastedCount++;
        blockers.push(`wasted-capacity: 第${i + 1}件本可放行却排队`);
      }
    }
  });

  if (input.declaredAdmitted !== undefined && input.declaredAdmitted !== admitted) {
    blockers.push(`declared-mismatch: 声明放行${input.declaredAdmitted}≠重算${admitted}`);
  }
  if (input.declaredBlocked !== undefined && input.declaredBlocked !== blocked) {
    blockers.push(`declared-mismatch: 声明挡下${input.declaredBlocked}≠重算${blocked}`);
  }

  const spanWindows = Math.max(1, Math.ceil((times[times.length - 1] - times[0] + 1) / windowMs));
  const utilization = admittedUnits / (limit * spanWindows);

  if (input.legalHold) return finish('held-legal', utilization);
  const hardBlockers = blockers.filter(b => !b.startsWith('override-used'));
  if (hardBlockers.length > 0) return finish('violation', utilization);
  return finish(blocked + queued > 0 ? 'throttled' : 'within-limit', utilization);
}

export function summarizeAutoAcquireThrottle(
  cases: AutoAcquireThrottleCase[],
  config: AutoAcquireThrottleConfig = {},
  enabled = false,
  now: string = new Date().toISOString(),
): AutoAcquireThrottleSummary {
  validateConfig(config);
  const verdicts: Record<AutoAcquireThrottleVerdict, number> = {
    'within-limit': 0, throttled: 0, violation: 0, incomplete: 0,
    compromised: 0, 'held-legal': 0, 'unknown-no-evidence': 0,
  };
  const blockers: string[] = [];
  const seenAssets = new Map<string, string>();
  let admittedUnits = 0;
  const perJob: { jobId: string; units: number }[] = [];

  for (const c of cases) {
    const prev = seenAssets.get(c.assetRef);
    if (prev) blockers.push(`duplicate-asset: ${c.assetRef} 同资产双案(${prev}/${c.jobId})`);
    seenAssets.set(c.assetRef, c.jobId);
    const a = assessAutoAcquireThrottle(c, config, enabled, now);
    verdicts[a.verdict]++;
    admittedUnits += a.admittedUnits;
    perJob.push({ jobId: c.jobId, units: a.admittedUnits });
    for (const b of a.blockers) blockers.push(`${c.jobId}: ${b}`);
  }

  if (config.maxSharePerJob !== undefined && admittedUnits > 0) {
    for (const j of perJob) {
      const share = j.units / admittedUnits;
      if (share > config.maxSharePerJob) {
        blockers.push(`unfair-share: ${j.jobId} 放行占比${share.toFixed(3)}超上限${config.maxSharePerJob}`);
      }
    }
  }

  const fingerprint = fnv1a(perJob.map(j => `${j.jobId}:${j.units}`).sort().join('|'));
  if (config.declaredFingerprint !== undefined && config.declaredFingerprint !== fingerprint) {
    blockers.push(`fingerprint-mismatch: 声明${config.declaredFingerprint}≠重算${fingerprint}`);
  }
  const coverage = config.expectedJobs === undefined ? null : cases.length / config.expectedJobs;
  const hardBlockers = blockers.filter(b => !b.includes('override-used'));
  return {
    enabled, jobs: cases.length, verdicts, admittedUnits, coverage, fingerprint, blockers,
    passed: enabled && cases.length > 0 && hardBlockers.length === 0 &&
      verdicts.violation === 0 && verdicts.compromised === 0 && verdicts.incomplete === 0,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireThrottleClear(
  input: AutoAcquireThrottleCase,
  config: AutoAcquireThrottleConfig = {},
  enabled = false,
  now: string = new Date().toISOString(),
): AutoAcquireThrottleAssessment {
  const a = assessAutoAcquireThrottle(input, config, enabled, now);
  if (!a.passed) {
    throw new Error(`限流未过(${a.verdict}): ${a.blockers.join('; ') || '默认关 fail-closed'}`);
  }
  return a;
}
