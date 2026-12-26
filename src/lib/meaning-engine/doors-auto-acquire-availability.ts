// 数据源自动化获取可用性口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w193-1225)
//
// 与连续性片(continuity)/复原片(recovery)/健康分片(source-health-score)/
// 熔断片(source-circuit-breaker)/静默片(source-silence)的分工:连续性管
// 跨轮次进度有没有丢,复原管事故后凭什么判定能恢复,健康分管单源综合
// 评分,熔断管失败时开不开闸,静默管多久没动静;本片管可用性本身——
// 一段观察窗内管线到底可用了多少、不可用多少、不知道多少,错误预算
// 还剩多少。探活成功≠可用,没报错≠可用,计划维护≠不可用也不许拿
// 维护窗藏事故:未知时段必须如实单列,不许默认算可用垫高可用率。
// - 观察窗先行:窗起止声明注入,窗未走完判 immature 可用率恒 null
//   不提前报喜;窗长下限配置注入,太短判 insufficient-window 恒挡。
// - 时段三分类:每段观测须标 up/down/unknown 与起止时刻,段与段
//   不重叠、时刻只进不退、未来恒抛;重叠/倒退/窗外段逐件点名恒挡。
//   unknown 不进可用分子也不进不可用分子,单列 unknownMinutes;
//   unknown 占比超配置上限判 unknown-excess 恒挡,不许靠不知道过关。
// - 可用率口径写死:availability = up / (up + down),分母零恒 null;
//   覆盖率 coverage = (up+down+unknown) / 窗长,覆盖不足配置下限
//   判 coverage-insufficient 恒挡,没观测到的时段不默认可用。
// - 计划维护单列:maintenance 段须带批准引用+提前公告证据,无证据
//   维护段按 down 计并点名 unapproved-maintenance;维护占比超配置
//   上限点名 maintenance-excess,维护不进可用率分母但如实报分钟数。
// - 错误预算:SLO 目标配置注入(如 0.99),未注入恒 null 不垫判定;
//   预算分钟 = (1-SLO)×(up+down),已耗 = down,剩余/耗尽逐数报;
//   预算耗尽判 budget-exhausted 恒挡,燃烧率 burnRate = 实际不可用
//   率/(1-SLO),超配置倍数点名 fast-burn。
// - 探活证据:up 段须带探活证据引用(种类+时刻),无证据 up 按
//   unknown 降级并点名 unevidenced-up;探活间隔超配置上限的 up 段
//   逐件点名 probe-gap,不许一探活顶一整天可用。
// - 事故段登记:down 段须带成因登记(五类写死),无成因 down 单列
//   unexplainedDownMinutes,占比超配置上限恒挡;成因与段错配点名。
// - 核验完成分开:核验人不得是申请人/任一记录席;完成只许指挥官
//   批准且观测段数达 minSegments(注入),未注入/不足恒挡;有
//   unknown-excess/budget-exhausted/immature 恒不许完成。
// - 防双可用案:案号/幂等键全账唯一;同队列+种类+版本+窗同时只许
//   一笔未终态。凭证/令牌/密钥字段出现直接抛。断连源不计覆盖。
// - 覆盖不垫数:应观测目标队列清单调用方注入,无 completed 案的
//   队列逐项点名 uncovered,分母未注入/为空覆盖率恒 null;空账
//   恒不通过。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不
//   冒充密码学签名),改声明不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/记录/核验/完成/
//   驳回/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进可用性判定。

export const AUTO_ACQUIRE_AVAILABILITY_KINDS = [
  'parser', 'gate-shape', 'schedule', 'legal-gate', 'pipeline',
] as const;
export type AutoAcquireAvailabilityKind =
  (typeof AUTO_ACQUIRE_AVAILABILITY_KINDS)[number];

export const AVAILABILITY_SEGMENT_STATES = [
  'up', 'down', 'unknown', 'maintenance',
] as const;
export type AvailabilitySegmentState =
  (typeof AVAILABILITY_SEGMENT_STATES)[number];

export const AVAILABILITY_DOWN_CAUSES = [
  'upstream-outage', 'parser-failure', 'gate-blocked',
  'schedule-missed', 'internal-error',
] as const;
export type AvailabilityDownCause =
  (typeof AVAILABILITY_DOWN_CAUSES)[number];

export const AVAILABILITY_PROBE_KINDS = [
  'fetch-ok', 'catalog-readback', 'ledger-write', 'heartbeat',
] as const;
export type AvailabilityProbeKind =
  (typeof AVAILABILITY_PROBE_KINDS)[number];

export type AvailabilityVerdict =
  | 'available' | 'immature' | 'insufficient-window'
  | 'coverage-insufficient' | 'unknown-excess'
  | 'budget-exhausted' | 'below-slo' | 'compromised'
  | 'insufficient-data';

export interface AvailabilityConfig {
  enabled?: boolean;
  minWindowMinutes?: number;
  minCoverageRatio?: number;
  maxUnknownRatio?: number;
  maxMaintenanceRatio?: number;
  maxUnexplainedDownRatio?: number;
  sloTarget?: number;
  maxBurnRate?: number;
  maxProbeGapMinutes?: number;
  minSegments?: number;
}

export interface AvailabilitySegmentInput {
  segmentId: string;
  state: AvailabilitySegmentState;
  startAt: string;
  endAt: string;
  recordedBy: string;
  probeKind?: AvailabilityProbeKind;
  probeAt?: string;
  probeRef?: string;
  downCause?: AvailabilityDownCause;
  maintenanceApprovalRef?: string;
  maintenanceNoticeRef?: string;
}

export interface AvailabilityCaseInput {
  caseId: string;
  idempotencyKey: string;
  queueId: string;
  kind: AutoAcquireAvailabilityKind;
  version: string;
  windowStartAt: string;
  windowEndAt: string;
  applicant: string;
  declaredUpMinutes?: number;
  declaredDownMinutes?: number;
}

interface SegmentRecord extends AvailabilitySegmentInput {
  minutes: number;
  effectiveState: AvailabilitySegmentState;
  flags: string[];
}

interface CaseRecord {
  input: AvailabilityCaseInput;
  status: 'planned' | 'verified' | 'completed' | 'rejected' | 'aborted';
  segments: SegmentRecord[];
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

function headerFingerprint(input: AvailabilityCaseInput, prev: string): string {
  return fnv1a([
    prev, input.caseId, input.idempotencyKey, input.queueId, input.kind,
    input.version, input.windowStartAt, input.windowEndAt, input.applicant,
    String(input.declaredUpMinutes ?? ''), String(input.declaredDownMinutes ?? ''),
  ].join('|'));
}

export interface AvailabilityCaseReport {
  caseId: string;
  queueId: string;
  kind: AutoAcquireAvailabilityKind;
  status: CaseRecord['status'];
  verdict: AvailabilityVerdict;
  windowMinutes: number;
  upMinutes: number;
  downMinutes: number;
  unknownMinutes: number;
  maintenanceMinutes: number;
  unobservedMinutes: number;
  availability: number | null;
  coverageRatio: number | null;
  unknownRatio: number | null;
  sloTarget: number | null;
  errorBudgetMinutes: number | null;
  errorBudgetRemainingMinutes: number | null;
  burnRate: number | null;
  unexplainedDownMinutes: number;
  segmentCount: number;
  flags: string[];
  passed: boolean;
}

export interface AvailabilitySummary {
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

export class AutoAcquireAvailabilityLedger {
  private readonly config: AvailabilityConfig;
  private readonly cases = new Map<string, CaseRecord>();
  private readonly idempotency = new Set<string>();
  private lastFingerprint = 'genesis';

  constructor(config: AvailabilityConfig = {}) {
    if (config.sloTarget !== undefined &&
        !(config.sloTarget > 0 && config.sloTarget < 1)) {
      throw new Error('sloTarget must be in (0,1)');
    }
    for (const k of ['minCoverageRatio', 'maxUnknownRatio',
      'maxMaintenanceRatio', 'maxUnexplainedDownRatio'] as const) {
      const v = config[k];
      if (v !== undefined && !(v >= 0 && v <= 1)) {
        throw new Error(`${k} must be in [0,1]`);
      }
    }
    this.config = config;
  }

  private assertEnabled(op: string): void {
    if (!this.config.enabled) {
      throw new Error(`availability ledger disabled (fail-closed): ${op}`);
    }
  }

  plan(input: AvailabilityCaseInput): void {
    this.assertEnabled('plan');
    assertNoCredentials(input, 'plan');
    if (!AUTO_ACQUIRE_AVAILABILITY_KINDS.includes(input.kind)) {
      throw new Error(`bad kind: ${input.kind}`);
    }
    if (this.cases.has(input.caseId)) throw new Error(`duplicate case: ${input.caseId}`);
    if (this.idempotency.has(input.idempotencyKey)) {
      throw new Error(`duplicate idempotencyKey: ${input.idempotencyKey}`);
    }
    const ws = parseTime(input.windowStartAt, 'windowStartAt');
    const we = parseTime(input.windowEndAt, 'windowEndAt');
    if (we <= ws) throw new Error('windowEndAt must be after windowStartAt');
    for (const c of this.cases.values()) {
      if (c.input.queueId === input.queueId && c.input.kind === input.kind &&
          c.input.version === input.version &&
          c.input.windowStartAt === input.windowStartAt &&
          c.input.windowEndAt === input.windowEndAt &&
          (c.status === 'planned' || c.status === 'verified')) {
        throw new Error(`active availability case exists for ${input.queueId}/${input.kind}`);
      }
    }
    const prev = this.lastFingerprint;
    const fp = headerFingerprint(input, prev);
    this.cases.set(input.caseId, {
      input, status: 'planned', segments: [],
      fingerprint: fp, prevFingerprint: prev,
    });
    this.idempotency.add(input.idempotencyKey);
    this.lastFingerprint = fp;
  }

  record(caseId: string, seg: AvailabilitySegmentInput, nowIso: string): void {
    this.assertEnabled('record');
    assertNoCredentials(seg, 'record');
    const c = this.mustCase(caseId);
    if (c.status !== 'planned') throw new Error(`case not planned: ${caseId}`);
    if (!AVAILABILITY_SEGMENT_STATES.includes(seg.state)) {
      throw new Error(`bad state: ${seg.state}`);
    }
    if (c.segments.some((s) => s.segmentId === seg.segmentId)) {
      throw new Error(`duplicate segment: ${seg.segmentId}`);
    }
    const now = parseTime(nowIso, 'now');
    const start = parseTime(seg.startAt, 'startAt');
    const end = parseTime(seg.endAt, 'endAt');
    if (end <= start) throw new Error('segment endAt must be after startAt');
    if (end > now) throw new Error('segment in future');
    const ws = parseTime(c.input.windowStartAt, 'windowStartAt');
    const we = parseTime(c.input.windowEndAt, 'windowEndAt');
    if (start < ws || end > we) throw new Error('segment outside window');
    for (const s of c.segments) {
      const ss = parseTime(s.startAt, 'startAt');
      const se = parseTime(s.endAt, 'endAt');
      if (start < se && ss < end) throw new Error(`segment overlaps ${s.segmentId}`);
    }
    const minutes = (end - start) / 60000;
    const flags: string[] = [];
    let effective: AvailabilitySegmentState = seg.state;
    if (seg.state === 'up') {
      if (!seg.probeKind || !seg.probeAt || !seg.probeRef) {
        effective = 'unknown';
        flags.push('unevidenced-up');
      } else {
        if (!AVAILABILITY_PROBE_KINDS.includes(seg.probeKind)) {
          throw new Error(`bad probeKind: ${seg.probeKind}`);
        }
        const probeAt = parseTime(seg.probeAt, 'probeAt');
        if (probeAt < start || probeAt > end) {
          flags.push('probe-outside-segment');
          effective = 'unknown';
        } else if (this.config.maxProbeGapMinutes !== undefined &&
            minutes > this.config.maxProbeGapMinutes) {
          flags.push('probe-gap');
        }
      }
    }
    if (seg.state === 'down') {
      if (!seg.downCause) flags.push('unexplained-down');
      else if (!AVAILABILITY_DOWN_CAUSES.includes(seg.downCause)) {
        throw new Error(`bad downCause: ${seg.downCause}`);
      }
    }
    if (seg.state === 'maintenance') {
      if (!seg.maintenanceApprovalRef || !seg.maintenanceNoticeRef) {
        effective = 'down';
        flags.push('unapproved-maintenance');
        if (!seg.downCause) flags.push('unexplained-down');
      }
    }
    c.segments.push({ ...seg, minutes, effectiveState: effective, flags });
    c.segments.sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  }

  report(caseId: string, nowIso: string): AvailabilityCaseReport {
    const c = this.mustCase(caseId);
    const now = parseTime(nowIso, 'now');
    const ws = parseTime(c.input.windowStartAt, 'windowStartAt');
    const we = parseTime(c.input.windowEndAt, 'windowEndAt');
    const windowMinutes = (we - ws) / 60000;
    let up = 0, down = 0, unknown = 0, maint = 0, unexplained = 0;
    const flags = new Set<string>();
    for (const s of c.segments) {
      for (const f of s.flags) flags.add(f);
      if (s.effectiveState === 'up') up += s.minutes;
      else if (s.effectiveState === 'down') {
        down += s.minutes;
        if (s.flags.includes('unexplained-down')) unexplained += s.minutes;
      } else if (s.effectiveState === 'unknown') unknown += s.minutes;
      else maint += s.minutes;
    }
    const observed = up + down + unknown + maint;
    const unobserved = Math.max(0, windowMinutes - observed);
    const denom = up + down;
    const availability = denom > 0 ? up / denom : null;
    const coverageRatio = windowMinutes > 0 ? observed / windowMinutes : null;
    const unknownRatio = observed > 0 ? unknown / observed : null;
    const slo = this.config.sloTarget ?? null;
    const budget = slo !== null && denom > 0 ? (1 - slo) * denom : null;
    const remaining = budget !== null ? budget - down : null;
    const burn = slo !== null && denom > 0
      ? (down / denom) / (1 - slo) : null;
    if (burn !== null && this.config.maxBurnRate !== undefined &&
        burn > this.config.maxBurnRate) flags.add('fast-burn');
    if (maint > 0 && this.config.maxMaintenanceRatio !== undefined &&
        windowMinutes > 0 && maint / windowMinutes > this.config.maxMaintenanceRatio) {
      flags.add('maintenance-excess');
    }
    if (down > 0 && this.config.maxUnexplainedDownRatio !== undefined &&
        unexplained / down > this.config.maxUnexplainedDownRatio) {
      flags.add('unexplained-down-excess');
    }
    if (c.input.declaredUpMinutes !== undefined &&
        c.input.declaredUpMinutes !== up) flags.add('declared-up-mismatch');
    if (c.input.declaredDownMinutes !== undefined &&
        c.input.declaredDownMinutes !== down) flags.add('declared-down-mismatch');

    let verdict: AvailabilityVerdict;
    if (now < we) verdict = 'immature';
    else if (this.config.minWindowMinutes !== undefined &&
        windowMinutes < this.config.minWindowMinutes) verdict = 'insufficient-window';
    else if (c.segments.length === 0 || denom === 0) verdict = 'insufficient-data';
    else if (this.config.minCoverageRatio !== undefined &&
        (coverageRatio === null || coverageRatio < this.config.minCoverageRatio)) {
      verdict = 'coverage-insufficient';
    } else if (this.config.maxUnknownRatio !== undefined &&
        unknownRatio !== null && unknownRatio > this.config.maxUnknownRatio) {
      verdict = 'unknown-excess';
    } else if (remaining !== null && remaining < 0) verdict = 'budget-exhausted';
    else if (slo !== null && availability !== null && availability < slo) {
      verdict = 'below-slo';
    } else verdict = 'available';

    const passed = Boolean(this.config.enabled) &&
      verdict === 'available' &&
      !flags.has('declared-up-mismatch') &&
      !flags.has('declared-down-mismatch') &&
      !flags.has('unexplained-down-excess') &&
      !flags.has('maintenance-excess');
    return {
      caseId, queueId: c.input.queueId, kind: c.input.kind,
      status: c.status, verdict, windowMinutes,
      upMinutes: up, downMinutes: down, unknownMinutes: unknown,
      maintenanceMinutes: maint, unobservedMinutes: unobserved,
      availability: verdict === 'immature' ? null : availability,
      coverageRatio, unknownRatio, sloTarget: slo,
      errorBudgetMinutes: budget,
      errorBudgetRemainingMinutes: remaining,
      burnRate: burn, unexplainedDownMinutes: unexplained,
      segmentCount: c.segments.length,
      flags: [...flags].sort(), passed,
    };
  }

  verify(caseId: string, verifier: string, nowIso: string): void {
    this.assertEnabled('verify');
    const c = this.mustCase(caseId);
    if (c.status !== 'planned') throw new Error(`case not planned: ${caseId}`);
    if (verifier === c.input.applicant) throw new Error('verifier is applicant');
    if (c.segments.some((s) => s.recordedBy === verifier)) {
      throw new Error('verifier recorded a segment');
    }
    const r = this.report(caseId, nowIso);
    if (r.verdict !== 'available') {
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
    if (this.config.minSegments === undefined) {
      throw new Error('minSegments not injected');
    }
    if (c.segments.length < this.config.minSegments) {
      throw new Error('segments below minSegments');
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
    if (by === c.input.applicant) throw new Error('applicant cannot reject own case');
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

  summary(nowIso: string, targetQueues?: string[]): AvailabilitySummary {
    const verdictCounts: Record<string, number> = {};
    const tampered: string[] = [];
    let completed = 0;
    const completedQueues = new Set<string>();
    for (const c of this.cases.values()) {
      const r = this.report(c.input.caseId, nowIso);
      verdictCounts[r.verdict] = (verdictCounts[r.verdict] ?? 0) + 1;
      if (headerFingerprint(c.input, c.prevFingerprint) !== c.fingerprint) {
        tampered.push(c.input.caseId);
      }
      if (c.status === 'completed') {
        completed++;
        completedQueues.add(c.input.queueId);
      }
    }
    const uncovered = targetQueues
      ? targetQueues.filter((q) => !completedQueues.has(q)) : [];
    const coverageRate = targetQueues && targetQueues.length > 0
      ? (targetQueues.length - uncovered.length) / targetQueues.length : null;
    const passed = Boolean(this.config.enabled) && this.cases.size > 0 &&
      tampered.length === 0 && uncovered.length === 0 &&
      completed === this.cases.size;
    return {
      enabled: Boolean(this.config.enabled),
      caseCount: this.cases.size, completedCount: completed,
      verdictCounts, uncoveredQueues: uncovered, coverageRate,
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
