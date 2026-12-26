// 数据源自动化获取连续性口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w192-1225)
//
// 与续跑片(resume)/交接片(handoff)/状态片(state)/快照片(snapshot)/
// 重放片(replay)的分工:续跑管断了怎么接着跑,交接管席位之间怎么交,
// 状态管现在在哪一态,快照管某一刻存了什么,重放管旧事件怎么再演一遍;
// 本片管连续性本身——管线跨轮次、跨席位、跨重启,进度有没有丢、
// 有没有重复、有没有跳步。跑着≠连续,重启后能跑≠没丢,补上了≠
// 原来没断:断档必须如实点名,不许拿补录冒充从未中断。
// - 序号逐一递增:检查点 seq 从声明 startSeq 起每步恰 +1,跳号判
//   gap-detected 恒挡并逐号点名缺失段;重复 seq/重复幂等键恒抛
//   不双计;倒退 seq 恒抛。断档补录须带 gapDeclarationRef+证据且
//   只许指挥官批准补录,补录后明标 backfilled,汇总照样点名
//   hadGap,不冒充连续无断。
// - 摘要链衔接:每检查点带 64 位 digest 与 prevDigest,prevDigest 须
//   等于上一检查点 digest(首个须等于声明 genesisDigest),不等判
//   compromised 优先一切恒挡;实查摘要与声明不符同样 compromised。
//   坏摘要形恒抛不进账。
// - 阶段序写死:检查点阶段 run-start→fetch→parse→catalog-readback→
//   ledger→ignite 一轮内只进不退,ignite 后须新一轮 run-start 才许
//   再 fetch;阶段倒退/跳过必备阶段逐件点名。必备阶段可配注入,
//   未注入不判定完整。
// - 换席交接连续:记录席变更须带 handoverRef+交出/接手双席登记,
//   无交接换席恒抛;接手席首个检查点 seq/digest 须与交出时末点
//   衔接,断链判 compromised。用户 AI 与用户同一权限不另开连续账。
// - 时序与陈旧:检查点时刻只进不退、未来恒抛;相邻间隔超
//   maxGapHours(配置注入)逐段点名 longGap;末检查点距判读时刻
//   超陈旧线判 stale 恒挡 passed。门未注入恒 null 不垫判定。
// - RPO/RTO 不垫数:事故时刻与末检查点差为实际 RPO,超 maxRpoMinutes
//   (注入)判 blocked 点名 rpo-exceeded;恢复时长超 maxRecoveryMinutes
//   点名 recovery-too-slow;两门未注入恒 null 不判定,不编达标。
// - 核验完成分开:核验人不得是申请人/任一记录席;完成只许指挥官
//   批准且检查点数达 minCheckpoints(注入),未注入/不足恒挡;
//   有未补断档/compromised/stale 恒不许完成。
// - 防双连续案:案号/幂等键全账唯一;同队列+种类+版本同时只许一笔
//   未终态。凭证/令牌/密钥字段出现直接抛。断连源不计覆盖。
// - 覆盖不垫数:应连续目标队列清单调用方注入,无 completed 案的
//   队列逐项点名 uncovered,分母未注入/为空覆盖率恒 null;空账
//   恒不通过。backfilled 完成不计无断覆盖,单列计数。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不
//   冒充密码学签名),改声明不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/记录/补录/核验/
//   完成/驳回/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进连续性判定。

export const AUTO_ACQUIRE_CONTINUITY_KINDS = [
  'parser', 'gate-shape', 'schedule', 'legal-gate', 'pipeline',
] as const;
export type AutoAcquireContinuityKind =
  (typeof AUTO_ACQUIRE_CONTINUITY_KINDS)[number];

export const AUTO_ACQUIRE_CONTINUITY_STAGES = [
  'run-start', 'fetch', 'parse', 'catalog-readback', 'ledger', 'ignite',
] as const;
export type AutoAcquireContinuityStage =
  (typeof AUTO_ACQUIRE_CONTINUITY_STAGES)[number];

export const AUTO_ACQUIRE_CONTINUITY_BLOCKS = [
  'gap-detected', 'compromised', 'stage-regression', 'missing-stage',
  'long-gap', 'stale', 'rpo-exceeded', 'recovery-too-slow',
  'gate-missing', 'insufficient-checkpoints',
] as const;
export type AutoAcquireContinuityBlock =
  (typeof AUTO_ACQUIRE_CONTINUITY_BLOCKS)[number];

export type AutoAcquireContinuityState =
  | 'planned' | 'recording' | 'verified' | 'completed'
  | 'blocked' | 'compromised' | 'rejected' | 'aborted';

const TERMINAL: AutoAcquireContinuityState[] = [
  'completed', 'rejected', 'aborted',
];
const SEATS = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface AutoAcquireContinuityInput {
  continuityId: string;
  idempotencyKey: string;
  kind: AutoAcquireContinuityKind;
  targetQueueRef: string;
  version: string;
  /** 首个检查点序号与创世摘要:从哪续、接谁的链没登记不许开账。 */
  startSeq: number;
  genesisDigest: string;
  /** 必备阶段:未注入(null)不判定完整,不垫。 */
  requiredStages: AutoAcquireContinuityStage[] | null;
  /** 门槛全配置注入:未注入恒 null 不垫判定。 */
  maxGapHours: number | null;
  staleAfterHours: number | null;
  maxRpoMinutes: number | null;
  maxRecoveryMinutes: number | null;
  minCheckpoints: number | null;
  declaredSourceCount: number;
  disconnectedSourceCount: number;
  requestedBy: string;
  plannedAt: string;
  windowStart: string;
  windowEnd: string;
  evidenceRef: string;
}

export interface ContinuityCheckpoint {
  seq: number;
  idempotencyKey: string;
  stage: AutoAcquireContinuityStage;
  digest: string;
  prevDigest: string;
  /** 实查摘要:与声明不符判 compromised;未实查 null。 */
  observedDigest: string | null;
  recordedBy: string;
  at: string;
  evidenceRef: string;
  /** 换席交接:记录席与上一检查点不同时必填。 */
  handoverRef: string | null;
  handedFrom: string | null;
  /** 断档补录:跳号时必填且须指挥官批准。 */
  gapDeclarationRef: string | null;
  gapApprovedBy: string | null;
}

interface ContinuityCase {
  input: AutoAcquireContinuityInput;
  state: AutoAcquireContinuityState;
  checkpoints: ContinuityCheckpoint[];
  blocks: AutoAcquireContinuityBlock[];
  missingSeqs: number[];
  longGaps: number[];
  hadGap: boolean;
  backfilled: boolean;
  incidentAt: string | null;
  recoveredAt: string | null;
  verifiedBy: string | null;
  completedBy: string | null;
  fingerprint: string;
  prevFingerprint: string;
}

export interface AutoAcquireContinuityBook {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cases: ContinuityCase[];
}

export function createAutoAcquireContinuityBook(
  enabled = false,
): AutoAcquireContinuityBook {
  return {
    enabled, delivered: false, accepted: false, price: null,
    chainClosed: false, cases: [],
  };
}

function assertEnabled(book: AutoAcquireContinuityBook): void {
  if (!book.enabled) throw new Error('auto-acquire continuity disabled');
}
function reqStr(v: unknown, name: string): string {
  if (typeof v !== 'string' || v.trim() === '') {
    throw new Error(`${name} required`);
  }
  return v;
}
function reqSeat(v: unknown, name: string): string {
  const s = reqStr(v, name);
  if (!SEATS.includes(s)) throw new Error(`${name} unknown seat ${s}`);
  return s;
}
function parseTime(v: string, name: string): number {
  const t = Date.parse(reqStr(v, name));
  if (Number.isNaN(t)) throw new Error(`${name} invalid time`);
  return t;
}
function optPositive(v: number | null, name: string): void {
  if (v !== null && (!Number.isFinite(v) || v <= 0)) {
    throw new Error(`${name} must be positive or null`);
  }
}
function rejectCredentialFields(obj: Record<string, unknown>): void {
  for (const k of Object.keys(obj)) {
    if (/credential|token|secret|password|api[-_]?key/i.test(k)) {
      throw new Error(`credential field forbidden: ${k}`);
    }
  }
}
function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
function headerText(input: AutoAcquireContinuityInput): string {
  return [
    input.continuityId, input.idempotencyKey, input.kind,
    input.targetQueueRef, input.version, String(input.startSeq),
    input.genesisDigest, input.requestedBy, input.plannedAt,
  ].join('|');
}
function findCase(
  book: AutoAcquireContinuityBook, id: string,
): ContinuityCase {
  const c = book.cases.find((x) => x.input.continuityId === id);
  if (!c) throw new Error(`continuity case not found: ${id}`);
  return c;
}
function addBlock(c: ContinuityCase, b: AutoAcquireContinuityBlock): void {
  if (!c.blocks.includes(b)) c.blocks.push(b);
}

export function planContinuity(
  book: AutoAcquireContinuityBook, input: AutoAcquireContinuityInput,
): void {
  assertEnabled(book);
  rejectCredentialFields(input as unknown as Record<string, unknown>);
  reqStr(input.continuityId, 'continuityId');
  reqStr(input.idempotencyKey, 'idempotencyKey');
  if (!AUTO_ACQUIRE_CONTINUITY_KINDS.includes(input.kind)) {
    throw new Error(`unknown kind ${input.kind}`);
  }
  reqStr(input.targetQueueRef, 'targetQueueRef');
  reqStr(input.version, 'version');
  if (!Number.isInteger(input.startSeq) || input.startSeq < 0) {
    throw new Error('startSeq must be non-negative integer');
  }
  if (!DIGEST_RE.test(input.genesisDigest)) {
    throw new Error('genesisDigest must be 64 hex');
  }
  if (input.requiredStages !== null) {
    if (input.requiredStages.length === 0) {
      throw new Error('requiredStages empty');
    }
    for (const s of input.requiredStages) {
      if (!AUTO_ACQUIRE_CONTINUITY_STAGES.includes(s)) {
        throw new Error(`unknown stage ${s}`);
      }
    }
    if (new Set(input.requiredStages).size !== input.requiredStages.length) {
      throw new Error('requiredStages duplicate');
    }
  }
  optPositive(input.maxGapHours, 'maxGapHours');
  optPositive(input.staleAfterHours, 'staleAfterHours');
  optPositive(input.maxRpoMinutes, 'maxRpoMinutes');
  optPositive(input.maxRecoveryMinutes, 'maxRecoveryMinutes');
  if (input.minCheckpoints !== null
    && (!Number.isInteger(input.minCheckpoints)
      || input.minCheckpoints <= 0)) {
    throw new Error('minCheckpoints must be positive integer or null');
  }
  if (!Number.isInteger(input.declaredSourceCount)
    || input.declaredSourceCount < 0
    || !Number.isInteger(input.disconnectedSourceCount)
    || input.disconnectedSourceCount < 0
    || input.disconnectedSourceCount > input.declaredSourceCount) {
    throw new Error('source counts invalid');
  }
  reqSeat(input.requestedBy, 'requestedBy');
  const planned = parseTime(input.plannedAt, 'plannedAt');
  const ws = parseTime(input.windowStart, 'windowStart');
  const we = parseTime(input.windowEnd, 'windowEnd');
  if (ws > we || planned > we) throw new Error('window invalid');
  reqStr(input.evidenceRef, 'evidenceRef');
  if (book.cases.some((c) => c.input.continuityId === input.continuityId)) {
    throw new Error('duplicate continuityId');
  }
  if (book.cases.some((c) => c.input.idempotencyKey === input.idempotencyKey)) {
    throw new Error('duplicate idempotencyKey');
  }
  if (book.cases.some((c) => !TERMINAL.includes(c.state)
    && c.input.targetQueueRef === input.targetQueueRef
    && c.input.kind === input.kind
    && c.input.version === input.version)) {
    throw new Error('active continuity case exists for queue+kind+version');
  }
  const prev = book.cases.length
    ? book.cases[book.cases.length - 1].fingerprint : 'genesis';
  book.cases.push({
    input: { ...input }, state: 'planned', checkpoints: [], blocks: [],
    missingSeqs: [], longGaps: [], hadGap: false, backfilled: false,
    incidentAt: null, recoveredAt: null, verifiedBy: null,
    completedBy: null,
    fingerprint: fingerprint(`${prev}|${headerText(input)}`),
    prevFingerprint: prev,
  });
}

export function recordCheckpoint(
  book: AutoAcquireContinuityBook, id: string, cp: ContinuityCheckpoint,
): void {
  assertEnabled(book);
  rejectCredentialFields(cp as unknown as Record<string, unknown>);
  const c = findCase(book, id);
  if (TERMINAL.includes(c.state) || c.state === 'verified'
    || c.state === 'compromised') {
    throw new Error(`cannot record in state ${c.state}`);
  }
  if (!Number.isInteger(cp.seq) || cp.seq < 0) {
    throw new Error('seq must be non-negative integer');
  }
  reqStr(cp.idempotencyKey, 'checkpoint idempotencyKey');
  if (!AUTO_ACQUIRE_CONTINUITY_STAGES.includes(cp.stage)) {
    throw new Error(`unknown stage ${cp.stage}`);
  }
  if (!DIGEST_RE.test(cp.digest) || !DIGEST_RE.test(cp.prevDigest)) {
    throw new Error('digest must be 64 hex');
  }
  if (cp.observedDigest !== null && !DIGEST_RE.test(cp.observedDigest)) {
    throw new Error('observedDigest must be 64 hex or null');
  }
  reqSeat(cp.recordedBy, 'recordedBy');
  const at = parseTime(cp.at, 'checkpoint at');
  if (at > Date.parse(c.input.windowEnd)) {
    throw new Error('checkpoint after windowEnd');
  }
  reqStr(cp.evidenceRef, 'checkpoint evidenceRef');
  if (c.checkpoints.some((x) => x.seq === cp.seq)) {
    throw new Error(`duplicate seq ${cp.seq}`);
  }
  if (c.checkpoints.some((x) => x.idempotencyKey === cp.idempotencyKey)) {
    throw new Error('duplicate checkpoint idempotencyKey');
  }
  const last = c.checkpoints[c.checkpoints.length - 1];
  const expectedSeq = last ? last.seq + 1 : c.input.startSeq;
  if (cp.seq < expectedSeq) throw new Error('seq regression');
  if (last && at < Date.parse(last.at)) {
    throw new Error('checkpoint time regression');
  }
  // 换席交接:记录席变更须交接登记齐。
  if (last && cp.recordedBy !== last.recordedBy) {
    if (!cp.handoverRef || cp.handedFrom !== last.recordedBy) {
      throw new Error('seat change requires handoverRef and handedFrom');
    }
  }
  // 阶段序:一轮内只进不退;ignite 后须 run-start 开新轮。
  if (last) {
    const li = AUTO_ACQUIRE_CONTINUITY_STAGES.indexOf(last.stage);
    const ci = AUTO_ACQUIRE_CONTINUITY_STAGES.indexOf(cp.stage);
    if (cp.stage !== 'run-start' && ci < li) {
      addBlock(c, 'stage-regression');
      c.state = 'blocked';
      throw new Error(`stage regression ${last.stage} -> ${cp.stage}`);
    }
  }
  // 断档:跳号须指挥官批准补录,否则判 gap 恒挡且不进账冒充连续。
  if (cp.seq > expectedSeq) {
    const missing: number[] = [];
    for (let s = expectedSeq; s < cp.seq; s++) missing.push(s);
    c.missingSeqs.push(...missing);
    c.hadGap = true;
    addBlock(c, 'gap-detected');
    if (!cp.gapDeclarationRef || cp.gapApprovedBy !== 'commander') {
      c.state = 'blocked';
      throw new Error(
        `gap detected missing seq ${missing.join(',')}: `
        + 'backfill requires gapDeclarationRef and commander approval',
      );
    }
    c.backfilled = true;
  }
  // 摘要链:prevDigest 须衔接上一 digest / 创世摘要。
  const expectedPrev = last ? last.digest : c.input.genesisDigest;
  c.checkpoints.push({ ...cp });
  if (cp.prevDigest !== expectedPrev
    || (cp.observedDigest !== null && cp.observedDigest !== cp.digest)) {
    addBlock(c, 'compromised');
    c.state = 'compromised';
    return;
  }
  if (last && c.input.maxGapHours !== null) {
    const gapH = (at - Date.parse(last.at)) / 3600000;
    if (gapH > c.input.maxGapHours) {
      c.longGaps.push(cp.seq);
      addBlock(c, 'long-gap');
    }
  }
  if (c.state === 'planned' || c.state === 'blocked') {
    c.state = c.blocks.includes('gap-detected') && !c.backfilled
      ? 'blocked' : 'recording';
  }
}

export function declareIncident(
  book: AutoAcquireContinuityBook, id: string,
  input: { incidentAt: string; recoveredAt: string; evidenceRef: string },
): void {
  assertEnabled(book);
  const c = findCase(book, id);
  if (TERMINAL.includes(c.state)) {
    throw new Error(`cannot declare incident in state ${c.state}`);
  }
  const incident = parseTime(input.incidentAt, 'incidentAt');
  const recovered = parseTime(input.recoveredAt, 'recoveredAt');
  if (recovered < incident) throw new Error('recoveredAt before incidentAt');
  reqStr(input.evidenceRef, 'incident evidenceRef');
  c.incidentAt = input.incidentAt;
  c.recoveredAt = input.recoveredAt;
  const last = c.checkpoints[c.checkpoints.length - 1];
  if (c.input.maxRpoMinutes === null
    || c.input.maxRecoveryMinutes === null) {
    addBlock(c, 'gate-missing');
    return;
  }
  if (!last) {
    addBlock(c, 'rpo-exceeded');
    return;
  }
  const rpoMin = (incident - Date.parse(last.at)) / 60000;
  if (rpoMin < 0 || rpoMin > c.input.maxRpoMinutes) {
    addBlock(c, 'rpo-exceeded');
  }
  const recMin = (recovered - incident) / 60000;
  if (recMin > c.input.maxRecoveryMinutes) {
    addBlock(c, 'recovery-too-slow');
  }
}

export function verifyContinuity(
  book: AutoAcquireContinuityBook, id: string,
  input: { verifiedBy: string; at: string; evidenceRef: string },
): void {
  assertEnabled(book);
  const c = findCase(book, id);
  if (c.state !== 'recording') {
    throw new Error(`cannot verify in state ${c.state}`);
  }
  reqSeat(input.verifiedBy, 'verifiedBy');
  parseTime(input.at, 'verified at');
  reqStr(input.evidenceRef, 'verify evidenceRef');
  if (input.verifiedBy === c.input.requestedBy
    || c.checkpoints.some((x) => x.recordedBy === input.verifiedBy)) {
    throw new Error('verifier must be independent');
  }
  if (c.input.minCheckpoints === null) {
    addBlock(c, 'gate-missing');
    c.state = 'blocked';
    return;
  }
  if (c.checkpoints.length < c.input.minCheckpoints) {
    addBlock(c, 'insufficient-checkpoints');
    c.state = 'blocked';
    return;
  }
  if (c.input.requiredStages !== null) {
    const seen = new Set(c.checkpoints.map((x) => x.stage));
    const missing = c.input.requiredStages.filter((s) => !seen.has(s));
    if (missing.length) {
      addBlock(c, 'missing-stage');
      c.state = 'blocked';
      return;
    }
  }
  c.verifiedBy = input.verifiedBy;
  c.state = 'verified';
}

export function completeContinuity(
  book: AutoAcquireContinuityBook, id: string,
  input: { approvedBy: string; at: string; evidenceRef: string },
): void {
  assertEnabled(book);
  const c = findCase(book, id);
  if (c.state !== 'verified') {
    throw new Error(`cannot complete in state ${c.state}`);
  }
  if (input.approvedBy !== 'commander') {
    throw new Error('complete approval only commander');
  }
  parseTime(input.at, 'completed at');
  reqStr(input.evidenceRef, 'complete evidenceRef');
  const hard: AutoAcquireContinuityBlock[] = [
    'compromised', 'rpo-exceeded', 'recovery-too-slow',
    'missing-stage', 'insufficient-checkpoints',
  ];
  if (hard.some((b) => c.blocks.includes(b))) {
    throw new Error(`blocked: ${c.blocks.join(',')}`);
  }
  c.completedBy = input.approvedBy;
  c.state = 'completed';
}

export function rejectContinuity(
  book: AutoAcquireContinuityBook, id: string,
  input: { rejectedBy: string; at: string; evidenceRef: string },
): void {
  assertEnabled(book);
  const c = findCase(book, id);
  if (TERMINAL.includes(c.state)) {
    throw new Error(`cannot reject in state ${c.state}`);
  }
  reqSeat(input.rejectedBy, 'rejectedBy');
  parseTime(input.at, 'rejected at');
  reqStr(input.evidenceRef, 'reject evidenceRef');
  c.state = 'rejected';
}

export function abortContinuity(
  book: AutoAcquireContinuityBook, id: string,
  input: { abortedBy: string; at: string; evidenceRef: string },
): void {
  assertEnabled(book);
  const c = findCase(book, id);
  if (TERMINAL.includes(c.state)) {
    throw new Error(`cannot abort in state ${c.state}`);
  }
  reqSeat(input.abortedBy, 'abortedBy');
  parseTime(input.at, 'aborted at');
  reqStr(input.evidenceRef, 'abort evidenceRef');
  c.state = 'aborted';
}

export interface AutoAcquireContinuitySummary {
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  totalCases: number;
  completed: number;
  completedBackfilled: number;
  recording: number;
  blocked: number;
  compromised: string[];
  hadGap: string[];
  missingSeqs: Record<string, number[]>;
  longGaps: Record<string, number[]>;
  stale: string[];
  tampered: string[];
  uncovered: string[] | null;
  coverageRate: number | null;
  blocksByCase: Record<string, AutoAcquireContinuityBlock[]>;
}

export function summarizeAutoAcquireContinuity(
  book: AutoAcquireContinuityBook, now: string,
  targetQueues?: string[] | null,
): AutoAcquireContinuitySummary {
  const nowMs = parseTime(now, 'now');
  const compromised: string[] = [];
  const hadGap: string[] = [];
  const stale: string[] = [];
  const tampered: string[] = [];
  const missingSeqs: Record<string, number[]> = {};
  const longGaps: Record<string, number[]> = {};
  const blocksByCase: Record<string, AutoAcquireContinuityBlock[]> = {};
  let prev = 'genesis';
  for (const c of book.cases) {
    const expect = fingerprint(`${prev}|${headerText(c.input)}`);
    if (expect !== c.fingerprint || c.prevFingerprint !== prev) {
      tampered.push(c.input.continuityId);
    }
    prev = c.fingerprint;
    if (c.state === 'compromised' || c.blocks.includes('compromised')) {
      compromised.push(c.input.continuityId);
    }
    if (c.hadGap) hadGap.push(c.input.continuityId);
    if (c.missingSeqs.length) {
      missingSeqs[c.input.continuityId] = [...c.missingSeqs];
    }
    if (c.longGaps.length) longGaps[c.input.continuityId] = [...c.longGaps];
    const last = c.checkpoints[c.checkpoints.length - 1];
    if (!TERMINAL.includes(c.state) && last
      && c.input.staleAfterHours !== null
      && (nowMs - Date.parse(last.at)) / 3600000 > c.input.staleAfterHours) {
      stale.push(c.input.continuityId);
      if (!c.blocks.includes('stale')) c.blocks.push('stale');
    }
    if (c.blocks.length) blocksByCase[c.input.continuityId] = [...c.blocks];
  }
  const completedCases = book.cases.filter((c) => c.state === 'completed');
  let uncovered: string[] | null = null;
  let coverageRate: number | null = null;
  if (targetQueues != null && targetQueues.length > 0) {
    const doneQueues = new Set(
      completedCases.filter((c) => !c.backfilled)
        .map((c) => c.input.targetQueueRef),
    );
    uncovered = targetQueues.filter((q) => !doneQueues.has(q));
    coverageRate = (targetQueues.length - uncovered.length)
      / targetQueues.length;
  }
  const passed = book.enabled && book.cases.length > 0
    && completedCases.length === book.cases.length
    && compromised.length === 0 && stale.length === 0
    && tampered.length === 0
    && (uncovered === null || uncovered.length === 0);
  return {
    passed, delivered: false, accepted: false, price: null,
    chainClosed: false,
    totalCases: book.cases.length,
    completed: completedCases.length,
    completedBackfilled: completedCases.filter((c) => c.backfilled).length,
    recording: book.cases.filter((c) => c.state === 'recording').length,
    blocked: book.cases.filter((c) => c.state === 'blocked').length,
    compromised, hadGap, missingSeqs, longGaps, stale, tampered,
    uncovered, coverageRate, blocksByCase,
  };
}

export function assertAutoAcquireContinuityPassed(
  book: AutoAcquireContinuityBook, now: string,
  targetQueues?: string[] | null,
): void {
  const s = summarizeAutoAcquireContinuity(book, now, targetQueues);
  if (!s.passed) throw new Error('auto-acquire continuity not passed');
}
