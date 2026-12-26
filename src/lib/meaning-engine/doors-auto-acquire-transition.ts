// 数据源自动化获取过渡口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w179-1225)
//
// 与队列片(queue)/调度片(schedule)/续跑片(resume)/隔离片(quarantine)的
// 分工:队列管先后,调度管何时到期,续跑管中断后从哪续,隔离管问题源关停;
// 本片管自动化获取一轮从登记到终态的每一次状态过渡本身——许从哪到哪、
// 谁能推、带什么证据、能不能跳步、卡太久怎样点名。过渡合规≠已真跑通:
// - 状态图写死不自创:registered→queued→scheduled→fetching→parsing→
//   validating→cataloging→deviation-review→completed,任一非终态可进
//   failed/quarantined(按图),failed→queued 是重试、quarantined→queued
//   是放行、retired/completed 是终态。图外过渡、自过渡、终态再过渡一律抛,
//   不许跳过解析/校验/目录卡读回/偏差验收直达 completed。
// - 乐观并发防双推:每次过渡须声明 expectedFrom 且与当前状态全等,对不上
//   抛(说明已有别的席推过);幂等键全账唯一,重复键抛防同一步双记双发。
// - 时刻只进不退:过渡时刻不得早于上一过渡、不得在未来(以汇总时刻判),
//   证据引用与理由必填,无证据的过渡不登记、不拿口头状态当账。
// - 敏感过渡加门:进 fetching 须合法门放行证据(合法门优先,不借过渡绕门);
//   进 completed 须目录卡读回证据+偏差验收证据,且批准人不得是推动人;
//   quarantined→queued 放行只许指挥官带证据;进 retired 须指挥官批准证据;
//   failed→queued 重试有次数上限(可配,默认 3 只是口径起点)且未到
//   nextRetryAt 不许重试,不无限重试打爆源。
// - 卡住点名不自动判死:非终态停留超 maxDwellHours(可配,默认 24 只是
//   口径起点)在汇总逐项点名 stuck 并挡 passed,不自动推进、不自动放行,
//   须责任席处置另记过渡。
// - 覆盖对账:调用方注入应有轮次清单,未登记者逐项点名 uncovered,
//   分母未注入/为零覆盖率恒 null 不垫数;空账恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着登记/过渡直接抛,汇总只读
//   出数但 passed 恒 false,断言恒抛。本片纯内存口径模型,不真跑、不真抓、
//   不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   completed 只是本账内状态名,≠已送达≠闭环≠验收;220/221/222 为指挥官
//   报数,本席未独立核验,不进过渡判定。

export type AutoAcquireTransitionState =
  | 'registered' | 'queued' | 'scheduled' | 'fetching' | 'parsing'
  | 'validating' | 'cataloging' | 'deviation-review'
  | 'completed' | 'failed' | 'quarantined' | 'retired';

export const AUTO_ACQUIRE_TRANSITION_STATES: readonly AutoAcquireTransitionState[] = [
  'registered', 'queued', 'scheduled', 'fetching', 'parsing',
  'validating', 'cataloging', 'deviation-review',
  'completed', 'failed', 'quarantined', 'retired',
];

/** 允许过渡图:终态 completed/retired 无出边,重开/复活走另账不借本片。 */
export const AUTO_ACQUIRE_ALLOWED_TRANSITIONS: Readonly<
  Record<AutoAcquireTransitionState, readonly AutoAcquireTransitionState[]>
> = {
  registered: ['queued', 'quarantined', 'retired'],
  queued: ['scheduled', 'quarantined', 'retired'],
  scheduled: ['fetching', 'queued', 'quarantined'],
  fetching: ['parsing', 'failed', 'quarantined'],
  parsing: ['validating', 'failed', 'quarantined'],
  validating: ['cataloging', 'failed', 'quarantined'],
  cataloging: ['deviation-review', 'failed', 'quarantined'],
  'deviation-review': ['completed', 'failed', 'quarantined'],
  failed: ['queued', 'quarantined', 'retired'],
  quarantined: ['queued', 'retired'],
  completed: [],
  retired: [],
};

export interface AutoAcquireTransitionRunInput {
  runId: string;
  sourceId: string;
  owner: string;
  registeredAt: string;
  evidenceRef: string;
}

export interface AutoAcquireTransitionInput {
  runId: string;
  expectedFrom: AutoAcquireTransitionState;
  to: AutoAcquireTransitionState;
  actor: string;
  at: string;
  reason: string;
  evidenceRef: string;
  idempotencyKey: string;
  /** 进 fetching 必填:合法门放行证据。 */
  legalGateEvidenceRef?: string | null;
  /** 进 completed 必填:目录卡读回证据。 */
  catalogReadbackEvidenceRef?: string | null;
  /** 进 completed 必填:偏差验收证据。 */
  deviationEvidenceRef?: string | null;
  /** completed/retired 必填且不得等于 actor。 */
  approver?: string | null;
  approveEvidenceRef?: string | null;
  /** failed→queued 重试时,源方/退避给的最早重试时刻;未到不许重试。 */
  nextRetryAt?: string | null;
}

export interface AutoAcquireTransitionRecord {
  runId: string;
  from: AutoAcquireTransitionState;
  to: AutoAcquireTransitionState;
  actor: string;
  at: string;
  reason: string;
  evidenceRef: string;
  idempotencyKey: string;
}

export interface AutoAcquireTransitionOptions {
  enabled?: boolean;
  /** failed→queued 重试上限(可配,默认 3 只是口径起点)。 */
  maxRetries?: number;
  /** 非终态停留上限小时(可配,默认 24 只是口径起点)。 */
  maxDwellHours?: number;
}

export interface AutoAcquireTransitionSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  runCount: number;
  transitionCount: number;
  byState: Record<AutoAcquireTransitionState, number>;
  terminalCount: number;
  retryCount: number;
  /** 非终态停留超上限逐项点名,不自动判死。 */
  stuck: string[];
  /** 过渡时刻在汇总时刻之后逐项点名(未来账不采信)。 */
  futureTransitions: string[];
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  blockers: string[];
}

interface RunState {
  input: AutoAcquireTransitionRunInput;
  state: AutoAcquireTransitionState;
  lastAtMs: number;
  retries: number;
  history: AutoAcquireTransitionRecord[];
}

function reqText(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`auto-acquire-transition: ${field} 必填`);
  }
  return value;
}

function parseMs(value: string, field: string): number {
  const ms = Date.parse(reqText(value, field));
  if (!Number.isFinite(ms)) throw new Error(`auto-acquire-transition: ${field} 不是合法时刻`);
  return ms;
}

function isState(value: unknown): value is AutoAcquireTransitionState {
  return typeof value === 'string'
    && (AUTO_ACQUIRE_TRANSITION_STATES as readonly string[]).includes(value);
}

export class AutoAcquireTransitionLedger {
  private readonly enabled: boolean;
  private readonly maxRetries: number;
  private readonly maxDwellMs: number;
  private readonly runs = new Map<string, RunState>();
  private readonly idempotencyKeys = new Set<string>();

  constructor(options: AutoAcquireTransitionOptions = {}) {
    this.enabled = options.enabled === true;
    const maxRetries = options.maxRetries ?? 3;
    if (!Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new Error('auto-acquire-transition: maxRetries 须为非负整数');
    }
    this.maxRetries = maxRetries;
    const maxDwellHours = options.maxDwellHours ?? 24;
    if (!Number.isFinite(maxDwellHours) || maxDwellHours <= 0) {
      throw new Error('auto-acquire-transition: maxDwellHours 须为正数');
    }
    this.maxDwellMs = maxDwellHours * 3_600_000;
  }

  private assertEnabled(action: string): void {
    if (!this.enabled) {
      throw new Error(`auto-acquire-transition: 默认关,${action} 不执行(fail-closed)`);
    }
  }

  register(input: AutoAcquireTransitionRunInput): void {
    this.assertEnabled('登记');
    const runId = reqText(input?.runId, 'runId');
    reqText(input?.sourceId, 'sourceId');
    reqText(input?.owner, 'owner');
    reqText(input?.evidenceRef, 'evidenceRef');
    const atMs = parseMs(input.registeredAt, 'registeredAt');
    if (this.runs.has(runId)) {
      throw new Error(`auto-acquire-transition: run ${runId} 重复登记,不覆盖旧账`);
    }
    this.runs.set(runId, {
      input: { ...input },
      state: 'registered',
      lastAtMs: atMs,
      retries: 0,
      history: [],
    });
  }

  transition(input: AutoAcquireTransitionInput): AutoAcquireTransitionRecord {
    this.assertEnabled('过渡');
    const runId = reqText(input?.runId, 'runId');
    const run = this.runs.get(runId);
    if (!run) throw new Error(`auto-acquire-transition: run ${runId} 未登记`);
    if (!isState(input.expectedFrom)) {
      throw new Error(`auto-acquire-transition: expectedFrom 状态外不自创: ${String(input.expectedFrom)}`);
    }
    if (!isState(input.to)) {
      throw new Error(`auto-acquire-transition: to 状态外不自创: ${String(input.to)}`);
    }
    const actor = reqText(input.actor, 'actor');
    reqText(input.reason, 'reason');
    reqText(input.evidenceRef, 'evidenceRef');
    const key = reqText(input.idempotencyKey, 'idempotencyKey');
    if (this.idempotencyKeys.has(key)) {
      throw new Error(`auto-acquire-transition: 幂等键 ${key} 重复,同一步不双记`);
    }
    const atMs = parseMs(input.at, 'at');
    if (atMs < run.lastAtMs) {
      throw new Error(`auto-acquire-transition: run ${runId} 过渡时刻倒退`);
    }
    if (input.expectedFrom !== run.state) {
      throw new Error(
        `auto-acquire-transition: run ${runId} 当前 ${run.state},expectedFrom ${input.expectedFrom} 对不上,疑双推`,
      );
    }
    if (input.to === run.state) {
      throw new Error(`auto-acquire-transition: run ${runId} 自过渡不登记`);
    }
    const allowed = AUTO_ACQUIRE_ALLOWED_TRANSITIONS[run.state];
    if (!allowed.includes(input.to)) {
      throw new Error(
        `auto-acquire-transition: ${run.state}→${input.to} 图外过渡恒挡,不许跳步`,
      );
    }
    // 敏感过渡加门
    if (input.to === 'fetching') {
      reqText(input.legalGateEvidenceRef ?? '', 'legalGateEvidenceRef(进 fetching 须合法门放行证据)');
    }
    if (input.to === 'completed') {
      reqText(input.catalogReadbackEvidenceRef ?? '', 'catalogReadbackEvidenceRef(进 completed 须目录卡读回证据)');
      reqText(input.deviationEvidenceRef ?? '', 'deviationEvidenceRef(进 completed 须偏差验收证据)');
      const approver = reqText(input.approver ?? '', 'approver(进 completed 须批准人)');
      reqText(input.approveEvidenceRef ?? '', 'approveEvidenceRef');
      if (approver === actor) {
        throw new Error('auto-acquire-transition: completed 批准人不得是推动人,不自批');
      }
    }
    if (input.to === 'retired') {
      const approver = reqText(input.approver ?? '', 'approver(进 retired 须指挥官批准)');
      reqText(input.approveEvidenceRef ?? '', 'approveEvidenceRef');
      if (approver !== 'commander') {
        throw new Error('auto-acquire-transition: retired 只许指挥官批准');
      }
    }
    if (run.state === 'quarantined' && input.to === 'queued' && actor !== 'commander') {
      throw new Error('auto-acquire-transition: quarantined 放行只许指挥官');
    }
    if (run.state === 'failed' && input.to === 'queued') {
      if (run.retries >= this.maxRetries) {
        throw new Error(
          `auto-acquire-transition: run ${runId} 重试已达上限 ${this.maxRetries},须指挥官裁定另账`,
        );
      }
      if (input.nextRetryAt != null) {
        const retryMs = parseMs(input.nextRetryAt, 'nextRetryAt');
        if (atMs < retryMs) {
          throw new Error(`auto-acquire-transition: run ${runId} 未到 nextRetryAt 不许重试`);
        }
      }
    }
    const record: AutoAcquireTransitionRecord = {
      runId,
      from: run.state,
      to: input.to,
      actor,
      at: input.at,
      reason: input.reason,
      evidenceRef: input.evidenceRef,
      idempotencyKey: key,
    };
    this.idempotencyKeys.add(key);
    if (run.state === 'failed' && input.to === 'queued') run.retries += 1;
    run.state = input.to;
    run.lastAtMs = atMs;
    run.history.push(record);
    return { ...record };
  }

  stateOf(runId: string): AutoAcquireTransitionState {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`auto-acquire-transition: run ${runId} 未登记`);
    return run.state;
  }

  historyOf(runId: string): AutoAcquireTransitionRecord[] {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`auto-acquire-transition: run ${runId} 未登记`);
    return run.history.map((r) => ({ ...r }));
  }

  summary(now: string, expectedRunIds?: readonly string[] | null): AutoAcquireTransitionSummary {
    const nowMs = parseMs(now, 'now');
    const byState = Object.fromEntries(
      AUTO_ACQUIRE_TRANSITION_STATES.map((s) => [s, 0]),
    ) as Record<AutoAcquireTransitionState, number>;
    const stuck: string[] = [];
    const futureTransitions: string[] = [];
    let transitionCount = 0;
    let retryCount = 0;
    for (const [runId, run] of this.runs) {
      byState[run.state] += 1;
      transitionCount += run.history.length;
      retryCount += run.retries;
      const terminal = run.state === 'completed' || run.state === 'retired';
      if (!terminal && nowMs - run.lastAtMs > this.maxDwellMs) stuck.push(runId);
      if (run.lastAtMs > nowMs) futureTransitions.push(runId);
    }
    stuck.sort();
    futureTransitions.sort();
    let uncovered: string[] = [];
    let coverageRate: number | null = null;
    if (expectedRunIds != null && expectedRunIds.length > 0) {
      const expected = [...new Set(expectedRunIds.map((id) => reqText(id, 'expectedRunIds[]')))];
      uncovered = expected.filter((id) => !this.runs.has(id)).sort();
      coverageRate = (expected.length - uncovered.length) / expected.length;
    }
    const blockers: string[] = [];
    if (!this.enabled) blockers.push('默认关(fail-closed)');
    if (this.runs.size === 0) blockers.push('空账恒不通过');
    if (stuck.length > 0) blockers.push(`停留超上限未处置: ${stuck.join(',')}`);
    if (futureTransitions.length > 0) blockers.push(`未来过渡不采信: ${futureTransitions.join(',')}`);
    if (uncovered.length > 0) blockers.push(`应有轮次未登记: ${uncovered.join(',')}`);
    return {
      enabled: this.enabled,
      delivered: false,
      accepted: false,
      price: null,
      chainClosed: false,
      runCount: this.runs.size,
      transitionCount,
      byState,
      terminalCount: byState.completed + byState.retired,
      retryCount,
      stuck,
      futureTransitions,
      uncovered,
      coverageRate,
      passed: blockers.length === 0,
      blockers,
    };
  }

  assertPassed(now: string, expectedRunIds?: readonly string[] | null): AutoAcquireTransitionSummary {
    const s = this.summary(now, expectedRunIds);
    if (!s.passed) {
      throw new Error(`auto-acquire-transition: 不通过: ${s.blockers.join('; ')}`);
    }
    return s;
  }
}
