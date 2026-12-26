// 数据源自动化获取检查点口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w169-1225)
//
// 与调度片(schedule)/队列片(queue)/农场回执片(farm-run-receipt)/
// 观察期片(observation)的分工:调度管何时到期,队列管谁先谁后,回执管
// 一轮跑完的账,观察期管修好后观察多久;本片管长跑中途的检查点本身——
// 跑到哪、断了从哪续、这个续跑点可不可信。记了检查点≠能续跑:
// - 水位只进不退:每轮(run)检查点序号严格递增、processedCount 不得
//   倒退、游标+已处理数与上一笔全同的「无进展检查点」直接抛;总数
//   未知恒 null 不垫数,已处理超已知总数直接抛,总数中途改数如实计数。
// - 指纹链相扣:每笔指纹含上一笔指纹与全字段(FNV-1a 轻哈希,明标
//   不冒充密码学签名);改旧账核验/汇总即点名 tampered,不拿改过的
//   检查点续跑。
// - 核验后才许续:recorded 只是记下,须非记录人带证据核验才 verified;
//   新核验顶替旧核验(旧的 superseded 留痕);续跑只认最新 verified,
//   其后还有未核验的更新检查点时,重放量(replayCount)如实报——
//   从旧点续跑会重处理多少件,不藏着假装无损。
// - 缺口不跳过:序号跳号逐号点名 missingSequences,缺口未解释前续跑
//   恒挡;解释须证据+非责任席批准,解释了也留痕计数,不抹账。
// - 过期不续:最新 verified 距今超 maxAgeHours(可配,默认 24 只是
//   口径起点)判 stale 恒挡续跑,须重新核验/新检查点,不拿陈旧水位
//   当现状;无 verified 时明标 startOverRequired,不垫假续跑点。
// - 回滚须裁定:退回旧检查点须指挥官批准+理由+证据,被退掉的检查点
//   标 rolled-back 留痕不删,序号永不复用(续记从历史最大序号+1),
//   已完成轮次回滚须清完成标记重走。
// - 完成独立:completeRun 须最新检查点已核验、无未核验更新笔、已知
//   总数时已处理须全等总数、完成人不得是末笔记录人、须证据。
// - 覆盖对账:调用方注入应有轮次清单,未登记者逐项点名 uncovered,
//   分母未注入/为零覆盖率恒 null;空账恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着登记/核验/解释/回滚/
//   完成直接抛,续跑判定与汇总只读出数但 resumable/passed 恒 false。
//   本片纯内存口径模型,不真跑、不真续跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进检查点判定。

export type AutoAcquireRunCheckpointState = 'recorded' | 'verified' | 'superseded' | 'rolled-back';

export interface AutoAcquireRunCheckpointInput {
  runId: string;
  sourceId: string;
  queueRef: string;
  owner: string;
  sequence: number;
  /** 不透明游标(源方分页/偏移等);本片不解析游标内容。 */
  cursor: string;
  processedCount: number;
  /** 总数未知恒 null,不垫数。 */
  totalCount: number | null;
  createdBy: string;
  createdAt: string;
  evidenceRef: string;
}

export interface AutoAcquireRunCheckpoint extends AutoAcquireRunCheckpointInput {
  state: AutoAcquireRunCheckpointState;
  prevFingerprint: string | null;
  fingerprint: string;
  verifiedBy: string | null;
  verifiedAt: string | null;
  verifyEvidenceRef: string | null;
}

export interface AutoAcquireRunEntry {
  runId: string;
  sourceId: string;
  queueRef: string;
  owner: string;
  checkpoints: AutoAcquireRunCheckpoint[];
  /** 当前水位头序号(回滚后指向目标笔;新笔序号仍从历史最大+1)。 */
  headSequence: number;
  gapExplanations: { missing: number[]; approvedBy: string; reason: string; evidenceRef: string; at: string }[];
  rollbacks: { toSequence: number; approvedBy: string; reason: string; evidenceRef: string; at: string }[];
  totalRevisions: number;
  completedBy: string | null;
  completedAt: string | null;
  completeEvidenceRef: string | null;
}

export interface AutoAcquireCheckpointBook {
  enabled: boolean;
  runs: Map<string, AutoAcquireRunEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireResumeDecision {
  runId: string;
  resumable: boolean;
  /** 可续跑时的续跑点;不可续恒 null,不垫假点。 */
  resumeFrom: { sequence: number; cursor: string; processedCount: number } | null;
  /** 无 verified 检查点须从头重跑时明标。 */
  startOverRequired: boolean;
  /** 从续跑点重跑会重处理的件数(未核验更新笔的水位差);无则 0。 */
  replayCount: number;
  reasons: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireCheckpointSummary {
  totalRuns: number;
  totalCheckpoints: number;
  byState: Record<AutoAcquireRunCheckpointState, number>;
  /** 未核验检查点逐笔点名。 */
  pendingVerification: { runId: string; sequence: number }[];
  /** 序号缺口未解释逐轮点名。 */
  gaps: { runId: string; missing: number[] }[];
  /** 指纹对不上(被改过)逐笔点名。 */
  tampered: { runId: string; sequence: number }[];
  /** 未完成且最新 verified 过期/无 verified 的轮次逐项点名。 */
  staleOrUnverified: string[];
  completedRuns: string[];
  rollbackCount: number;
  gapExplanationCount: number;
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (!v || Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}
function need(v: string, field: string): string {
  if (!v || !v.trim()) throw new Error(`missing ${field}`);
  return v;
}
function fingerprintOf(c: AutoAcquireRunCheckpointInput, prev: string | null): string {
  const raw = [c.runId, c.sourceId, c.queueRef, c.owner, c.sequence, c.cursor,
    c.processedCount, c.totalCount ?? 'null', c.createdBy, c.createdAt,
    c.evidenceRef, prev ?? 'genesis'].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function createAutoAcquireCheckpointBook(enabled = false): AutoAcquireCheckpointBook {
  return { enabled, runs: new Map(), delivered: false, accepted: false, price: null, chainClosed: false };
}
function assertEnabled(book: AutoAcquireCheckpointBook): void {
  if (!book.enabled) throw new Error('auto-acquire checkpoint disabled (default off)');
}
function getRun(book: AutoAcquireCheckpointBook, runId: string): AutoAcquireRunEntry {
  const r = book.runs.get(runId);
  if (!r) throw new Error(`unknown run ${runId}`);
  return r;
}
function head(r: AutoAcquireRunEntry): AutoAcquireRunCheckpoint {
  const c = r.checkpoints.find((x) => x.sequence === r.headSequence);
  if (!c) throw new Error(`run ${r.runId} head checkpoint missing`);
  return c;
}
function missingSequences(r: AutoAcquireRunEntry): number[] {
  const present = new Set(r.checkpoints.map((c) => c.sequence));
  const explained = new Set(r.gapExplanations.flatMap((g) => g.missing));
  const max = Math.max(...r.checkpoints.map((c) => c.sequence));
  const missing: number[] = [];
  for (let s = 1; s <= max; s++) if (!present.has(s) && !explained.has(s)) missing.push(s);
  return missing;
}

export function recordRunCheckpoint(
  book: AutoAcquireCheckpointBook, input: AutoAcquireRunCheckpointInput,
): AutoAcquireRunCheckpoint {
  assertEnabled(book);
  need(input.runId, 'runId'); need(input.sourceId, 'sourceId'); need(input.queueRef, 'queueRef');
  need(input.owner, 'owner'); need(input.cursor, 'cursor');
  need(input.createdBy, 'createdBy'); need(input.evidenceRef, 'evidenceRef');
  if (!Number.isInteger(input.sequence) || input.sequence < 1) throw new Error('bad sequence');
  if (!Number.isInteger(input.processedCount) || input.processedCount < 0) throw new Error('bad processedCount');
  if (input.totalCount !== null && (!Number.isInteger(input.totalCount) || input.totalCount < 0)) {
    throw new Error('bad totalCount');
  }
  if (input.totalCount !== null && input.processedCount > input.totalCount) {
    throw new Error('processedCount exceeds totalCount');
  }
  const createdMs = parseTime(input.createdAt, 'createdAt');
  let run = book.runs.get(input.runId);
  if (!run) {
    run = {
      runId: input.runId, sourceId: input.sourceId, queueRef: input.queueRef, owner: input.owner,
      checkpoints: [], headSequence: 0, gapExplanations: [], rollbacks: [], totalRevisions: 0,
      completedBy: null, completedAt: null, completeEvidenceRef: null,
    };
    book.runs.set(input.runId, run);
  } else {
    if (run.completedAt) throw new Error(`run ${input.runId} already completed (rollback first)`);
    if (input.sourceId !== run.sourceId || input.queueRef !== run.queueRef || input.owner !== run.owner) {
      throw new Error('checkpoint run identity mismatch (sourceId/queueRef/owner)');
    }
    const maxSeq = Math.max(...run.checkpoints.map((c) => c.sequence));
    if (input.sequence <= maxSeq) throw new Error('sequence must exceed historical max (never reuse)');
    const h = head(run);
    if (input.processedCount < h.processedCount) throw new Error('processedCount goes backwards');
    if (input.cursor === h.cursor && input.processedCount === h.processedCount) {
      throw new Error('no-progress checkpoint (same cursor and processedCount)');
    }
    if (createdMs < parseTime(h.createdAt, 'headCreatedAt')) throw new Error('checkpoint time goes backwards');
    if (input.totalCount !== h.totalCount) run.totalRevisions++;
  }
  const prev = run.checkpoints.length ? head(run).fingerprint : null;
  const entry: AutoAcquireRunCheckpoint = {
    ...input, state: 'recorded', prevFingerprint: prev,
    fingerprint: fingerprintOf(input, prev),
    verifiedBy: null, verifiedAt: null, verifyEvidenceRef: null,
  };
  run.checkpoints.push(entry);
  run.headSequence = input.sequence;
  return entry;
}

export function verifyRunCheckpoint(
  book: AutoAcquireCheckpointBook, runId: string, sequence: number,
  verifiedBy: string, at: string, evidenceRef: string,
): AutoAcquireRunCheckpoint {
  assertEnabled(book);
  const run = getRun(book, runId);
  need(verifiedBy, 'verifiedBy'); need(evidenceRef, 'verifyEvidenceRef');
  const c = run.checkpoints.find((x) => x.sequence === sequence);
  if (!c) throw new Error(`unknown checkpoint ${runId}#${sequence}`);
  if (c.state !== 'recorded') throw new Error(`checkpoint ${runId}#${sequence} not recorded (${c.state})`);
  if (verifiedBy === c.createdBy) throw new Error('creator cannot verify own checkpoint');
  if (parseTime(at, 'verifiedAt') < parseTime(c.createdAt, 'createdAt')) {
    throw new Error('verifiedAt before createdAt');
  }
  if (fingerprintOf(c, c.prevFingerprint) !== c.fingerprint) {
    throw new Error(`checkpoint ${runId}#${sequence} fingerprint mismatch (tampered)`);
  }
  for (const x of run.checkpoints) if (x.state === 'verified') x.state = 'superseded';
  c.state = 'verified'; c.verifiedBy = verifiedBy; c.verifiedAt = at; c.verifyEvidenceRef = evidenceRef;
  return c;
}

/** 缺口解释:须证据+非责任席批准;解释留痕,不抹缺口账。 */
export function explainCheckpointGap(
  book: AutoAcquireCheckpointBook, runId: string,
  approvedBy: string, reason: string, evidenceRef: string, at: string,
): AutoAcquireRunEntry {
  assertEnabled(book);
  const run = getRun(book, runId);
  need(approvedBy, 'approvedBy'); need(reason, 'reason'); need(evidenceRef, 'evidenceRef');
  parseTime(at, 'explainAt');
  if (approvedBy === run.owner) throw new Error('owner cannot approve own gap explanation');
  const missing = missingSequences(run);
  if (missing.length === 0) throw new Error(`run ${runId} has no unexplained gap`);
  run.gapExplanations.push({ missing, approvedBy, reason, evidenceRef, at });
  return run;
}

/** 回滚:须指挥官批准+理由+证据;被退笔标 rolled-back 留痕,序号不复用。 */
export function rollbackRunCheckpoint(
  book: AutoAcquireCheckpointBook, runId: string, toSequence: number,
  approvedBy: string, reason: string, evidenceRef: string, at: string,
): AutoAcquireRunEntry {
  assertEnabled(book);
  const run = getRun(book, runId);
  need(reason, 'reason'); need(evidenceRef, 'evidenceRef');
  parseTime(at, 'rollbackAt');
  if (approvedBy !== 'commander') throw new Error('rollback requires commander approval');
  const target = run.checkpoints.find((x) => x.sequence === toSequence);
  if (!target) throw new Error(`unknown checkpoint ${runId}#${toSequence}`);
  if (target.state !== 'verified' && target.state !== 'superseded') {
    throw new Error(`rollback target must be verified/superseded (${target.state})`);
  }
  if (toSequence >= run.headSequence) throw new Error('rollback target must be before head');
  for (const x of run.checkpoints) {
    if (x.sequence > toSequence && x.state !== 'rolled-back') x.state = 'rolled-back';
  }
  target.state = 'verified';
  run.headSequence = toSequence;
  run.completedBy = null; run.completedAt = null; run.completeEvidenceRef = null;
  run.rollbacks.push({ toSequence, approvedBy, reason, evidenceRef, at });
  return run;
}

export function completeRun(
  book: AutoAcquireCheckpointBook, runId: string,
  by: string, at: string, evidenceRef: string,
): AutoAcquireRunEntry {
  assertEnabled(book);
  const run = getRun(book, runId);
  need(by, 'completedBy'); need(evidenceRef, 'completeEvidenceRef');
  parseTime(at, 'completedAt');
  if (run.completedAt) throw new Error(`run ${runId} already completed`);
  const h = head(run);
  if (h.state !== 'verified') throw new Error('head checkpoint not verified');
  if (run.checkpoints.some((c) => c.state === 'recorded')) {
    throw new Error('unverified checkpoint newer than verified head');
  }
  if (missingSequences(run).length > 0) throw new Error('unexplained sequence gap');
  if (h.totalCount !== null && h.processedCount !== h.totalCount) {
    throw new Error(`processed ${h.processedCount} of total ${h.totalCount}, not complete`);
  }
  if (by === h.createdBy) throw new Error('head creator cannot complete own run');
  run.completedBy = by; run.completedAt = at; run.completeEvidenceRef = evidenceRef;
  return run;
}

export function resumeDecision(
  book: AutoAcquireCheckpointBook, runId: string, now: string, maxAgeHours = 24,
): AutoAcquireResumeDecision {
  const nowMs = parseTime(now, 'now');
  if (!(maxAgeHours > 0)) throw new Error('bad maxAgeHours');
  const base = { runId, delivered: false as const, accepted: false as const, price: null, chainClosed: false as const };
  const run = book.runs.get(runId);
  if (!run) {
    return { ...base, resumable: false, resumeFrom: null, startOverRequired: true, replayCount: 0, reasons: ['unknown-run'] };
  }
  const reasons: string[] = [];
  if (!book.enabled) reasons.push('disabled');
  if (run.completedAt) reasons.push('run-completed');
  const verified = run.checkpoints.find((c) => c.state === 'verified');
  if (!verified) reasons.push('no-verified-checkpoint');
  const missing = missingSequences(run);
  if (missing.length > 0) reasons.push(`unexplained-gap-${missing.join('.')}`);
  let replayCount = 0;
  if (verified) {
    if (fingerprintOf(verified, verified.prevFingerprint) !== verified.fingerprint) {
      reasons.push('verified-checkpoint-tampered');
    }
    if (nowMs - parseTime(verified.createdAt, 'createdAt') > maxAgeHours * 3600000) {
      reasons.push('verified-checkpoint-stale');
    }
    const h = head(run);
    if (h.sequence > verified.sequence) replayCount = h.processedCount - verified.processedCount;
  }
  const resumable = reasons.length === 0 && !!verified;
  return {
    ...base, resumable,
    resumeFrom: resumable && verified
      ? { sequence: verified.sequence, cursor: verified.cursor, processedCount: verified.processedCount }
      : null,
    startOverRequired: !verified && !run.completedAt,
    replayCount, reasons,
  };
}

export function summarizeCheckpoints(
  book: AutoAcquireCheckpointBook, now: string, expectedRunIds?: string[], maxAgeHours = 24,
): AutoAcquireCheckpointSummary {
  const nowMs = parseTime(now, 'now');
  if (!(maxAgeHours > 0)) throw new Error('bad maxAgeHours');
  const byState: Record<AutoAcquireRunCheckpointState, number> = {
    recorded: 0, verified: 0, superseded: 0, 'rolled-back': 0,
  };
  const pendingVerification: AutoAcquireCheckpointSummary['pendingVerification'] = [];
  const gaps: AutoAcquireCheckpointSummary['gaps'] = [];
  const tampered: AutoAcquireCheckpointSummary['tampered'] = [];
  const staleOrUnverified: string[] = [];
  const completedRuns: string[] = [];
  let totalCheckpoints = 0; let rollbackCount = 0; let gapExplanationCount = 0;
  for (const run of book.runs.values()) {
    totalCheckpoints += run.checkpoints.length;
    rollbackCount += run.rollbacks.length;
    gapExplanationCount += run.gapExplanations.length;
    for (const c of run.checkpoints) {
      byState[c.state]++;
      if (c.state === 'recorded') pendingVerification.push({ runId: run.runId, sequence: c.sequence });
      if (fingerprintOf(c, c.prevFingerprint) !== c.fingerprint) {
        tampered.push({ runId: run.runId, sequence: c.sequence });
      }
    }
    const missing = missingSequences(run);
    if (missing.length > 0) gaps.push({ runId: run.runId, missing });
    if (run.completedAt) { completedRuns.push(run.runId); continue; }
    const verified = run.checkpoints.find((c) => c.state === 'verified');
    if (!verified || nowMs - parseTime(verified.createdAt, 'createdAt') > maxAgeHours * 3600000) {
      staleOrUnverified.push(run.runId);
    }
  }
  let uncovered: string[] = [];
  let coverageRate: number | null = null;
  if (expectedRunIds !== undefined) {
    uncovered = expectedRunIds.filter((id) => !book.runs.has(id));
    coverageRate = expectedRunIds.length === 0
      ? null : (expectedRunIds.length - uncovered.length) / expectedRunIds.length;
  }
  const totalRuns = book.runs.size;
  const passed = book.enabled && totalRuns > 0 && pendingVerification.length === 0
    && gaps.length === 0 && tampered.length === 0 && staleOrUnverified.length === 0
    && uncovered.length === 0;
  return {
    totalRuns, totalCheckpoints, byState, pendingVerification, gaps, tampered,
    staleOrUnverified, completedRuns, rollbackCount, gapExplanationCount,
    uncovered, coverageRate, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertCheckpointsPassed(
  book: AutoAcquireCheckpointBook, now: string, expectedRunIds?: string[], maxAgeHours = 24,
): AutoAcquireCheckpointSummary {
  const s = summarizeCheckpoints(book, now, expectedRunIds, maxAgeHours);
  if (!s.passed) {
    throw new Error(`checkpoints not passed: runs=${s.totalRuns} pending=${s.pendingVerification.length} gaps=${s.gaps.length} tampered=${s.tampered.length} staleOrUnverified=${s.staleOrUnverified.length} uncovered=${s.uncovered.length}`);
  }
  return s;
}
