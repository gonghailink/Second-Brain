// 数据源自动化获取续跑口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w170-1225)
//
// 与检查点片(checkpoint)/调度片(schedule)/队列片(queue)的分工:检查点管
// 续跑点可不可信,调度管何时到期,队列管谁先谁后;本片管中断之后真正
// 续跑这一段的治理——谁批准、从哪续、旧执行者会不会双跑、失败几次停。
// 判定可续≠已续跑成功:
// - 中断先登记:runId/源/责任席/检查点序号/游标/已处理数/中断原因六类
//   (crash/deploy/rate-limit/legal-gate/manual-pause/unknown)/时刻/证据
//   缺一不登记;同 run 重复登记抛,不拿新登记覆盖旧中断账。
// - 从登记点续,不许跳:每次续跑计划的游标+已处理数须与中断登记全等,
//   跳过未处理件或倒退重放都抛;幂等键全账唯一,重复键抛防双发。
// - 批准分级:计划人不得自批;unknown 须指挥官批准+根因指针,manual-pause
//   须指挥官批准,legal-gate 须指挥官批准+合法门放行证据——合法门没放行
//   不许借续跑绕门;rate-limit 未到 retryAfterAt 不许计划续跑。
// - 陈旧检查点不续:中断距计划超 maxCheckpointAgeHours(可配,默认 24
//   只是口径起点)恒挡,除非指挥官带证据特批;不拿陈旧水位当现状。
// - 租约+栅栏防双跑:每次计划生成递增 fencingToken,启动/进展/成功/失败
//   都须带当前 token,旧执行者拿旧 token 一律抛;启动设租约(可配,默认
//   30 分钟),进展续租,租约过期未进展在汇总逐项点名 staleRunning,
//   不自动判死、不自动放行新跑(须新计划新 token)。
// - 接管须批准:启动人不是责任席时须指挥官接管批准+证据,不许陌生席
//   抢跑;进展已处理数只进不退,游标与件数全同的无进展上报抛。
// - 失败退避有上限:失败记类别+可重试性,下次可计划时刻按指数退避
//   (基数/封顶可配)如实报,未到不许计划;不可重试或次数达上限
//   (登记时可配,默认 3)判 exhausted 逐项点名,须指挥官裁定另账,
//   不无限重试打爆源。放弃续跑须指挥官+理由+证据,留痕不算成功。
// - 成功独立确认:已知总数时最终已处理须全等总数,确认人不得是启动人,
//   须证据;成功≠送达≠闭环≠验收。
// - 覆盖对账:调用方注入应有中断轮次清单,未登记者逐项点名 uncovered,
//   分母未注入/为零覆盖率恒 null;空账恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着登记/计划/批准/启动/进展/
//   成功/失败/放弃直接抛,汇总只读出数但 passed 恒 false。
//   本片纯内存口径模型,不真跑、不真续跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进续跑判定。

export type AutoAcquireInterruptReason =
  | 'crash' | 'deploy' | 'rate-limit' | 'legal-gate' | 'manual-pause' | 'unknown';

export type AutoAcquireResumeAttemptState =
  | 'planned' | 'approved' | 'running' | 'succeeded' | 'failed';

export type AutoAcquireResumeRunState =
  | 'interrupted' | 'planned' | 'approved' | 'running'
  | 'succeeded' | 'failed' | 'exhausted' | 'abandoned';

export interface AutoAcquireResumeRunInput {
  runId: string;
  sourceId: string;
  owner: string;
  checkpointSequence: number;
  cursor: string;
  processedCount: number;
  totalCount: number | null;
  interruptReason: AutoAcquireInterruptReason;
  interruptedAt: string;
  evidenceRef: string;
  /** rate-limit 中断时源方给的重试时刻;其余原因为 null。 */
  retryAfterAt: string | null;
  /** 续跑次数上限(可配,默认 3 只是口径起点)。 */
  maxAttempts?: number;
}

export interface AutoAcquireResumeAttempt {
  attemptNo: number;
  idempotencyKey: string;
  fencingToken: number;
  state: AutoAcquireResumeAttemptState;
  plannedBy: string;
  plannedAt: string;
  planEvidenceRef: string;
  approvedBy: string | null;
  approvedAt: string | null;
  approveEvidenceRef: string | null;
  startedBy: string | null;
  startedAt: string | null;
  leaseExpiresAt: string | null;
  lastProgressAt: string | null;
  lastCursor: string;
  lastProcessedCount: number;
  finishedAt: string | null;
  finishEvidenceRef: string | null;
  failureReason: string | null;
  retryable: boolean | null;
  nextEligibleAt: string | null;
}

export interface AutoAcquireResumeRun extends Omit<AutoAcquireResumeRunInput, 'maxAttempts'> {
  maxAttempts: number;
  state: AutoAcquireResumeRunState;
  attempts: AutoAcquireResumeAttempt[];
  nextFencingToken: number;
  abandonedBy: string | null;
  abandonedAt: string | null;
  abandonReason: string | null;
}

export interface AutoAcquireResumeBook {
  enabled: boolean;
  runs: Map<string, AutoAcquireResumeRun>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireResumeSummary {
  totalRuns: number;
  totalAttempts: number;
  byState: Record<AutoAcquireResumeRunState, number>;
  byInterruptReason: Record<AutoAcquireInterruptReason, number>;
  /** 待批准逐项点名。 */
  pendingApproval: { runId: string; attemptNo: number }[];
  /** 租约过期仍 running 逐项点名(不自动判死)。 */
  staleRunning: { runId: string; attemptNo: number; leaseExpiresAt: string }[];
  /** 退避未到/不可重试等待裁定逐项点名。 */
  awaitingRetry: { runId: string; nextEligibleAt: string | null }[];
  exhausted: string[];
  abandoned: string[];
  succeeded: string[];
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const REASONS: AutoAcquireInterruptReason[] = [
  'crash', 'deploy', 'rate-limit', 'legal-gate', 'manual-pause', 'unknown',
];

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (!v || Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}
function need(v: string, field: string): string {
  if (!v || !v.trim()) throw new Error(`missing ${field}`);
  return v;
}
function assertEnabled(book: AutoAcquireResumeBook): void {
  if (!book.enabled) throw new Error('auto-acquire resume disabled (default off)');
}
function getRun(book: AutoAcquireResumeBook, runId: string): AutoAcquireResumeRun {
  const r = book.runs.get(runId);
  if (!r) throw new Error(`unknown run ${runId}`);
  return r;
}
function getAttempt(run: AutoAcquireResumeRun, attemptNo: number): AutoAcquireResumeAttempt {
  const a = run.attempts.find((x) => x.attemptNo === attemptNo);
  if (!a) throw new Error(`unknown attempt ${run.runId}#${attemptNo}`);
  return a;
}
function assertCurrentToken(run: AutoAcquireResumeRun, a: AutoAcquireResumeAttempt, token: number): void {
  if (token !== a.fencingToken || token !== run.nextFencingToken - 1) {
    throw new Error(`stale fencing token for ${run.runId}#${a.attemptNo} (old executor fenced out)`);
  }
}

export function createAutoAcquireResumeBook(enabled = false): AutoAcquireResumeBook {
  return { enabled, runs: new Map(), delivered: false, accepted: false, price: null, chainClosed: false };
}

export function registerInterruptedRun(
  book: AutoAcquireResumeBook, input: AutoAcquireResumeRunInput,
): AutoAcquireResumeRun {
  assertEnabled(book);
  need(input.runId, 'runId'); need(input.sourceId, 'sourceId'); need(input.owner, 'owner');
  need(input.cursor, 'cursor'); need(input.evidenceRef, 'evidenceRef');
  if (!REASONS.includes(input.interruptReason)) throw new Error(`bad interruptReason ${input.interruptReason}`);
  if (!Number.isInteger(input.checkpointSequence) || input.checkpointSequence < 1) {
    throw new Error('bad checkpointSequence');
  }
  if (!Number.isInteger(input.processedCount) || input.processedCount < 0) throw new Error('bad processedCount');
  if (input.totalCount !== null && (!Number.isInteger(input.totalCount) || input.totalCount < 0)) {
    throw new Error('bad totalCount');
  }
  if (input.totalCount !== null && input.processedCount > input.totalCount) {
    throw new Error('processedCount exceeds totalCount');
  }
  const maxAttempts = input.maxAttempts ?? 3;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) throw new Error('bad maxAttempts');
  const interruptedMs = parseTime(input.interruptedAt, 'interruptedAt');
  if (input.retryAfterAt !== null) {
    if (parseTime(input.retryAfterAt, 'retryAfterAt') < interruptedMs) {
      throw new Error('retryAfterAt before interruptedAt');
    }
  }
  if (book.runs.has(input.runId)) throw new Error(`run ${input.runId} already registered`);
  const run: AutoAcquireResumeRun = {
    ...input, maxAttempts, state: 'interrupted', attempts: [], nextFencingToken: 1,
    abandonedBy: null, abandonedAt: null, abandonReason: null,
  };
  book.runs.set(input.runId, run);
  return run;
}

export interface PlanResumeOptions {
  maxCheckpointAgeHours?: number;
  staleOverrideApprovedBy?: string;
  staleOverrideEvidenceRef?: string;
}

export function planResume(
  book: AutoAcquireResumeBook, runId: string,
  input: { cursor: string; processedCount: number; idempotencyKey: string },
  plannedBy: string, at: string, evidenceRef: string, opts: PlanResumeOptions = {},
): AutoAcquireResumeAttempt {
  assertEnabled(book);
  const run = getRun(book, runId);
  need(plannedBy, 'plannedBy'); need(evidenceRef, 'planEvidenceRef');
  need(input.idempotencyKey, 'idempotencyKey');
  const atMs = parseTime(at, 'plannedAt');
  if (run.state === 'succeeded' || run.state === 'abandoned') {
    throw new Error(`run ${runId} already ${run.state}`);
  }
  if (run.state === 'exhausted') throw new Error(`run ${runId} exhausted (commander ruling required)`);
  if (run.attempts.some((a) => a.state === 'planned' || a.state === 'approved' || a.state === 'running')) {
    throw new Error(`run ${runId} already has an active attempt`);
  }
  if (run.attempts.length >= run.maxAttempts) throw new Error(`run ${runId} attempt limit reached`);
  if (input.cursor !== run.cursor || input.processedCount !== run.processedCount) {
    throw new Error('resume point must equal registered checkpoint (no skipping, no replay)');
  }
  for (const r of book.runs.values()) {
    if (r.attempts.some((a) => a.idempotencyKey === input.idempotencyKey)) {
      throw new Error(`duplicate idempotencyKey ${input.idempotencyKey}`);
    }
  }
  if (atMs < parseTime(run.interruptedAt, 'interruptedAt')) throw new Error('plannedAt before interruptedAt');
  if (run.retryAfterAt !== null && atMs < parseTime(run.retryAfterAt, 'retryAfterAt')) {
    throw new Error(`rate-limit retryAfterAt not reached (${run.retryAfterAt})`);
  }
  const lastFailed = [...run.attempts].reverse().find((a) => a.state === 'failed');
  if (lastFailed?.nextEligibleAt && atMs < parseTime(lastFailed.nextEligibleAt, 'nextEligibleAt')) {
    throw new Error(`backoff not elapsed until ${lastFailed.nextEligibleAt}`);
  }
  const maxAgeHours = opts.maxCheckpointAgeHours ?? 24;
  if (!(maxAgeHours > 0)) throw new Error('bad maxCheckpointAgeHours');
  if (atMs - parseTime(run.interruptedAt, 'interruptedAt') > maxAgeHours * 3600000) {
    if (opts.staleOverrideApprovedBy !== 'commander' || !opts.staleOverrideEvidenceRef?.trim()) {
      throw new Error('checkpoint stale (commander override with evidence required)');
    }
  }
  const attempt: AutoAcquireResumeAttempt = {
    attemptNo: run.attempts.length + 1,
    idempotencyKey: input.idempotencyKey,
    fencingToken: run.nextFencingToken++,
    state: 'planned', plannedBy, plannedAt: at, planEvidenceRef: evidenceRef,
    approvedBy: null, approvedAt: null, approveEvidenceRef: null,
    startedBy: null, startedAt: null, leaseExpiresAt: null,
    lastProgressAt: null, lastCursor: run.cursor, lastProcessedCount: run.processedCount,
    finishedAt: null, finishEvidenceRef: null,
    failureReason: null, retryable: null, nextEligibleAt: null,
  };
  run.attempts.push(attempt);
  run.state = 'planned';
  return attempt;
}

export interface ApproveResumeOptions {
  rootCauseRef?: string;
  legalClearanceRef?: string;
}

export function approveResume(
  book: AutoAcquireResumeBook, runId: string, attemptNo: number,
  approvedBy: string, at: string, evidenceRef: string, opts: ApproveResumeOptions = {},
): AutoAcquireResumeAttempt {
  assertEnabled(book);
  const run = getRun(book, runId);
  const a = getAttempt(run, attemptNo);
  need(approvedBy, 'approvedBy'); need(evidenceRef, 'approveEvidenceRef');
  if (a.state !== 'planned') throw new Error(`attempt ${runId}#${attemptNo} not planned (${a.state})`);
  if (approvedBy === a.plannedBy) throw new Error('planner cannot approve own resume');
  if (parseTime(at, 'approvedAt') < parseTime(a.plannedAt, 'plannedAt')) {
    throw new Error('approvedAt before plannedAt');
  }
  if (run.interruptReason === 'unknown') {
    if (approvedBy !== 'commander') throw new Error('unknown interrupt requires commander approval');
    need(opts.rootCauseRef ?? '', 'rootCauseRef');
  }
  if (run.interruptReason === 'manual-pause' && approvedBy !== 'commander') {
    throw new Error('manual-pause resume requires commander approval');
  }
  if (run.interruptReason === 'legal-gate') {
    if (approvedBy !== 'commander') throw new Error('legal-gate resume requires commander approval');
    need(opts.legalClearanceRef ?? '', 'legalClearanceRef');
  }
  a.state = 'approved'; a.approvedBy = approvedBy; a.approvedAt = at; a.approveEvidenceRef = evidenceRef;
  run.state = 'approved';
  return a;
}

export interface StartResumeOptions {
  leaseMinutes?: number;
  takeoverApprovedBy?: string;
  takeoverEvidenceRef?: string;
}

export function startResume(
  book: AutoAcquireResumeBook, runId: string, attemptNo: number, fencingToken: number,
  startedBy: string, at: string, evidenceRef: string, opts: StartResumeOptions = {},
): AutoAcquireResumeAttempt {
  assertEnabled(book);
  const run = getRun(book, runId);
  const a = getAttempt(run, attemptNo);
  need(startedBy, 'startedBy'); need(evidenceRef, 'startEvidenceRef');
  const atMs = parseTime(at, 'startedAt');
  if (a.state !== 'approved') throw new Error(`attempt ${runId}#${attemptNo} not approved (${a.state})`);
  assertCurrentToken(run, a, fencingToken);
  if (atMs < parseTime(a.approvedAt!, 'approvedAt')) throw new Error('startedAt before approvedAt');
  if (startedBy !== run.owner) {
    if (opts.takeoverApprovedBy !== 'commander' || !opts.takeoverEvidenceRef?.trim()) {
      throw new Error('takeover by non-owner requires commander approval with evidence');
    }
  }
  const leaseMinutes = opts.leaseMinutes ?? 30;
  if (!(leaseMinutes > 0)) throw new Error('bad leaseMinutes');
  a.state = 'running'; a.startedBy = startedBy; a.startedAt = at;
  a.leaseExpiresAt = new Date(atMs + leaseMinutes * 60000).toISOString();
  a.lastProgressAt = at;
  run.state = 'running';
  return a;
}

export function recordResumeProgress(
  book: AutoAcquireResumeBook, runId: string, attemptNo: number, fencingToken: number,
  cursor: string, processedCount: number, at: string, evidenceRef: string,
  leaseMinutes = 30,
): AutoAcquireResumeAttempt {
  assertEnabled(book);
  const run = getRun(book, runId);
  const a = getAttempt(run, attemptNo);
  need(cursor, 'cursor'); need(evidenceRef, 'progressEvidenceRef');
  const atMs = parseTime(at, 'progressAt');
  if (a.state !== 'running') throw new Error(`attempt ${runId}#${attemptNo} not running (${a.state})`);
  assertCurrentToken(run, a, fencingToken);
  if (!Number.isInteger(processedCount) || processedCount < 0) throw new Error('bad processedCount');
  if (run.totalCount !== null && processedCount > run.totalCount) {
    throw new Error('processedCount exceeds totalCount');
  }
  if (processedCount < a.lastProcessedCount) throw new Error('processedCount goes backwards');
  if (cursor === a.lastCursor && processedCount === a.lastProcessedCount) {
    throw new Error('no-progress report (same cursor and processedCount)');
  }
  if (atMs < parseTime(a.lastProgressAt!, 'lastProgressAt')) throw new Error('progress time goes backwards');
  if (!(leaseMinutes > 0)) throw new Error('bad leaseMinutes');
  a.lastCursor = cursor; a.lastProcessedCount = processedCount; a.lastProgressAt = at;
  a.leaseExpiresAt = new Date(atMs + leaseMinutes * 60000).toISOString();
  return a;
}

export function succeedResume(
  book: AutoAcquireResumeBook, runId: string, attemptNo: number, fencingToken: number,
  finalProcessedCount: number, confirmedBy: string, at: string, evidenceRef: string,
): AutoAcquireResumeAttempt {
  assertEnabled(book);
  const run = getRun(book, runId);
  const a = getAttempt(run, attemptNo);
  need(confirmedBy, 'confirmedBy'); need(evidenceRef, 'succeedEvidenceRef');
  parseTime(at, 'finishedAt');
  if (a.state !== 'running') throw new Error(`attempt ${runId}#${attemptNo} not running (${a.state})`);
  assertCurrentToken(run, a, fencingToken);
  if (!Number.isInteger(finalProcessedCount) || finalProcessedCount < a.lastProcessedCount) {
    throw new Error('finalProcessedCount goes backwards');
  }
  if (run.totalCount !== null && finalProcessedCount !== run.totalCount) {
    throw new Error(`processed ${finalProcessedCount} of total ${run.totalCount}, not complete`);
  }
  if (confirmedBy === a.startedBy) throw new Error('starter cannot confirm own resume success');
  a.state = 'succeeded'; a.lastProcessedCount = finalProcessedCount;
  a.finishedAt = at; a.finishEvidenceRef = evidenceRef;
  run.state = 'succeeded';
  return a;
}

export interface FailResumeOptions {
  baseBackoffMinutes?: number;
  maxBackoffMinutes?: number;
}

export function failResume(
  book: AutoAcquireResumeBook, runId: string, attemptNo: number, fencingToken: number,
  failureReason: string, retryable: boolean, at: string, evidenceRef: string,
  opts: FailResumeOptions = {},
): AutoAcquireResumeAttempt {
  assertEnabled(book);
  const run = getRun(book, runId);
  const a = getAttempt(run, attemptNo);
  need(failureReason, 'failureReason'); need(evidenceRef, 'failEvidenceRef');
  const atMs = parseTime(at, 'finishedAt');
  if (a.state !== 'running') throw new Error(`attempt ${runId}#${attemptNo} not running (${a.state})`);
  assertCurrentToken(run, a, fencingToken);
  const base = opts.baseBackoffMinutes ?? 5;
  const cap = opts.maxBackoffMinutes ?? 60;
  if (!(base > 0) || !(cap >= base)) throw new Error('bad backoff config');
  a.state = 'failed'; a.failureReason = failureReason; a.retryable = retryable;
  a.finishedAt = at; a.finishEvidenceRef = evidenceRef;
  if (!retryable || run.attempts.length >= run.maxAttempts) {
    a.nextEligibleAt = null;
    run.state = 'exhausted';
  } else {
    const backoff = Math.min(cap, base * 2 ** (a.attemptNo - 1));
    a.nextEligibleAt = new Date(atMs + backoff * 60000).toISOString();
    run.state = 'failed';
  }
  return a;
}

/** 放弃续跑:须指挥官+理由+证据;留痕,不算成功。 */
export function abandonResume(
  book: AutoAcquireResumeBook, runId: string,
  by: string, reason: string, at: string, evidenceRef: string,
): AutoAcquireResumeRun {
  assertEnabled(book);
  const run = getRun(book, runId);
  need(reason, 'reason'); need(evidenceRef, 'abandonEvidenceRef');
  parseTime(at, 'abandonedAt');
  if (by !== 'commander') throw new Error('abandon requires commander');
  if (run.state === 'succeeded' || run.state === 'abandoned') {
    throw new Error(`run ${runId} already ${run.state}`);
  }
  if (run.attempts.some((a) => a.state === 'running')) {
    throw new Error(`run ${runId} has a running attempt (fence it out first)`);
  }
  run.state = 'abandoned'; run.abandonedBy = by; run.abandonedAt = at; run.abandonReason = reason;
  return run;
}

export function summarizeResume(
  book: AutoAcquireResumeBook, now: string, expectedRunIds?: string[],
): AutoAcquireResumeSummary {
  const nowMs = parseTime(now, 'now');
  const byState: Record<AutoAcquireResumeRunState, number> = {
    interrupted: 0, planned: 0, approved: 0, running: 0,
    succeeded: 0, failed: 0, exhausted: 0, abandoned: 0,
  };
  const byInterruptReason: Record<AutoAcquireInterruptReason, number> = {
    crash: 0, deploy: 0, 'rate-limit': 0, 'legal-gate': 0, 'manual-pause': 0, unknown: 0,
  };
  const pendingApproval: AutoAcquireResumeSummary['pendingApproval'] = [];
  const staleRunning: AutoAcquireResumeSummary['staleRunning'] = [];
  const awaitingRetry: AutoAcquireResumeSummary['awaitingRetry'] = [];
  const exhausted: string[] = [];
  const abandoned: string[] = [];
  const succeeded: string[] = [];
  let totalAttempts = 0;
  for (const run of book.runs.values()) {
    byState[run.state]++;
    byInterruptReason[run.interruptReason]++;
    totalAttempts += run.attempts.length;
    for (const a of run.attempts) {
      if (a.state === 'planned') pendingApproval.push({ runId: run.runId, attemptNo: a.attemptNo });
      if (a.state === 'running' && a.leaseExpiresAt && nowMs > parseTime(a.leaseExpiresAt, 'leaseExpiresAt')) {
        staleRunning.push({ runId: run.runId, attemptNo: a.attemptNo, leaseExpiresAt: a.leaseExpiresAt });
      }
    }
    if (run.state === 'failed') {
      const last = run.attempts[run.attempts.length - 1];
      awaitingRetry.push({ runId: run.runId, nextEligibleAt: last?.nextEligibleAt ?? null });
    }
    if (run.state === 'exhausted') exhausted.push(run.runId);
    if (run.state === 'abandoned') abandoned.push(run.runId);
    if (run.state === 'succeeded') succeeded.push(run.runId);
  }
  let uncovered: string[] = [];
  let coverageRate: number | null = null;
  if (expectedRunIds !== undefined) {
    uncovered = expectedRunIds.filter((id) => !book.runs.has(id));
    coverageRate = expectedRunIds.length === 0
      ? null : (expectedRunIds.length - uncovered.length) / expectedRunIds.length;
  }
  const totalRuns = book.runs.size;
  const passed = book.enabled && totalRuns > 0
    && succeeded.length === totalRuns && uncovered.length === 0;
  return {
    totalRuns, totalAttempts, byState, byInterruptReason, pendingApproval,
    staleRunning, awaitingRetry, exhausted, abandoned, succeeded,
    uncovered, coverageRate, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertResumePassed(
  book: AutoAcquireResumeBook, now: string, expectedRunIds?: string[],
): AutoAcquireResumeSummary {
  const s = summarizeResume(book, now, expectedRunIds);
  if (!s.passed) {
    throw new Error(`resume not passed: runs=${s.totalRuns} succeeded=${s.succeeded.length} pendingApproval=${s.pendingApproval.length} staleRunning=${s.staleRunning.length} exhausted=${s.exhausted.length} abandoned=${s.abandoned.length} uncovered=${s.uncovered.length}`);
  }
  return s;
}
