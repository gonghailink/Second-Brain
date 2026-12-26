// 数据源自动化获取完整性口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w196-1225)
//
// 与连续性片(continuity)/恢复片(restore)/复原片(recovery)/快照片
// (snapshot)/证据片(evidence)的分工:连续性管跨轮次进度丢没丢,恢复管
// 快照怎么装回,复原管事故后凭什么判定能恢复,快照管某一刻存了什么,
// 证据管逐片字节与校验值钉没钉;本片管完整性本身——清单声明的一批
// 条目,实查时是不是一件不少、一件不多、内容没被改、没被截断。
// 条数对上≠完整,总字节对上≠完整,根摘要对上但逐件没查≠完整:
// 缺件、多件、改件、截断必须逐件点名,不许拿总数冒充逐件核验。
// - 清单先行:计划时登记 manifestRef、期望根摘要、期望条数与期望
//   总字节,没清单不许开账;清单时刻必填,清单太旧(门配置注入)
//   判 stale-manifest 恒挡,门未注入恒 null 不垫判定。
// - 逐件实查:每条目登记期望摘要/期望字节与实查摘要/实查字节;
//   不在场或实查为空判 missing-entry 逐件点名;不在清单内的条目
//   判 extra-entry 逐件点名(默认不许,配置明示才放行但照样点名);
//   摘要不符判 digest-mismatch,字节不符判 size-mismatch,实查
//   字节少于期望另判 truncated,四类分开不混报。
// - 总数对账:在场条数与期望条数不符判 count-mismatch,实查总字节
//   与期望总字节不符判 size-mismatch 入汇总;总数对上不能洗掉逐件
//   缺陷,逐件全对但总数不对同样恒挡。
// - 根摘要对账:核验时须交实查根摘要,与期望根摘要不符判
//   root-mismatch 恒挡;未交实查根摘要判 gate-missing,不垫通过。
//   根摘要是调用方按其清单算法算的,本片只对账不自算冒充。
// - 重复不双计:条目号/幂等键案内唯一,重复登记恒抛;同一条目
//   不许换个号再报一遍凑条数,凑数在总数对账处同样露馅。
// - 样本下限:最少实查条数 minEntries 配置注入,未注入判
//   gate-missing,实查不足判 insufficient-entries;空案恒不通过,
//   一件没查不许判完整。
// - 核验完成分开:核验人不得是申请人/任一登记席;完成只许指挥官
//   批准且无任何 block;有缺件/多件/改件/截断/根不符恒不许完成,
//   豁免不在本片内——要放行先修清单或重抓,不改判定凑过。
// - 防双完整案:案号/幂等键全账唯一;同队列+种类+版本同时只许
//   一笔未终态。凭证/令牌/密钥字段出现直接抛。断连源不计覆盖。
// - 覆盖不垫数:应核验目标队列清单调用方注入,无 completed 案的
//   队列逐项点名 uncovered,分母未注入/为空覆盖率恒 null。
// - 指纹链:计划时对表头算指纹并链上一笔(FNV-1a 轻哈希,明标不
//   冒充密码学签名),改声明不改指纹汇总点名 tampered 恒挡 passed。
// - 默认关 fail-closed:enabled 默认 false,关着计划/登记/核验/
//   完成/驳回/中止直接抛,汇总只读但 passed 恒 false。
//   本片纯内存口径模型,不真跑、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进完整性判定。

export const AUTO_ACQUIRE_INTEGRITY_KINDS = [
  'parser', 'gate-shape', 'schedule', 'legal-gate', 'pipeline',
] as const;
export type AutoAcquireIntegrityKind =
  (typeof AUTO_ACQUIRE_INTEGRITY_KINDS)[number];

export const AUTO_ACQUIRE_INTEGRITY_BLOCKS = [
  'missing-entry', 'extra-entry', 'digest-mismatch', 'size-mismatch',
  'truncated', 'count-mismatch', 'root-mismatch', 'stale-manifest',
  'gate-missing', 'insufficient-entries',
] as const;
export type AutoAcquireIntegrityBlock =
  (typeof AUTO_ACQUIRE_INTEGRITY_BLOCKS)[number];

export type AutoAcquireIntegrityState =
  | 'planned' | 'collecting' | 'verified' | 'completed'
  | 'blocked' | 'rejected' | 'aborted';

const TERMINAL: AutoAcquireIntegrityState[] = [
  'completed', 'rejected', 'aborted',
];
const SEATS = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface AutoAcquireIntegrityInput {
  integrityId: string;
  idempotencyKey: string;
  kind: AutoAcquireIntegrityKind;
  targetQueueRef: string;
  version: string;
  /** 清单先行:没清单、没期望根摘要不许开账。 */
  manifestRef: string;
  manifestAt: string;
  expectedRootDigest: string;
  expectedEntryCount: number;
  expectedTotalBytes: number;
  /** 门槛全配置注入:未注入恒 null 不垫判定。 */
  minEntries: number | null;
  maxManifestAgeHours: number | null;
  /** 清单外条目默认不许;配置明示才放行,放行也逐件点名。 */
  extraEntriesAllowed: boolean;
  declaredSourceCount: number;
  disconnectedSourceCount: number;
  requestedBy: string;
  plannedAt: string;
  windowStart: string;
  windowEnd: string;
  evidenceRef: string;
}

export interface IntegrityEntry {
  entryId: string;
  idempotencyKey: string;
  /** 是否在清单内:false 即清单外多件。 */
  inManifest: boolean;
  expectedDigest: string;
  /** 实查摘要:未实查/不在场为 null,判 missing-entry。 */
  observedDigest: string | null;
  expectedBytes: number;
  observedBytes: number | null;
  present: boolean;
  recordedBy: string;
  at: string;
  evidenceRef: string;
}

interface IntegrityCase {
  input: AutoAcquireIntegrityInput;
  state: AutoAcquireIntegrityState;
  entries: IntegrityEntry[];
  blocks: AutoAcquireIntegrityBlock[];
  missingEntryIds: string[];
  extraEntryIds: string[];
  digestMismatchIds: string[];
  sizeMismatchIds: string[];
  truncatedIds: string[];
  observedRootDigest: string | null;
  verifiedBy: string | null;
  completedBy: string | null;
  fingerprint: string;
  prevFingerprint: string;
}

export interface AutoAcquireIntegrityBook {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  cases: IntegrityCase[];
}

export function createAutoAcquireIntegrityBook(
  enabled = false,
): AutoAcquireIntegrityBook {
  return {
    enabled, delivered: false, accepted: false, price: null,
    chainClosed: false, cases: [],
  };
}

function assertEnabled(book: AutoAcquireIntegrityBook): void {
  if (!book.enabled) throw new Error('auto-acquire integrity disabled');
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
function headerText(input: AutoAcquireIntegrityInput): string {
  return [
    input.integrityId, input.idempotencyKey, input.kind,
    input.targetQueueRef, input.version, input.manifestRef,
    input.expectedRootDigest, String(input.expectedEntryCount),
    String(input.expectedTotalBytes), input.requestedBy,
    input.plannedAt,
  ].join('|');
}
function findCase(
  book: AutoAcquireIntegrityBook, id: string,
): IntegrityCase {
  const c = book.cases.find((x) => x.input.integrityId === id);
  if (!c) throw new Error(`integrity case not found: ${id}`);
  return c;
}
function addBlock(c: IntegrityCase, b: AutoAcquireIntegrityBlock): void {
  if (!c.blocks.includes(b)) c.blocks.push(b);
}

export function planIntegrity(
  book: AutoAcquireIntegrityBook, input: AutoAcquireIntegrityInput,
): void {
  assertEnabled(book);
  rejectCredentialFields(input as unknown as Record<string, unknown>);
  reqStr(input.integrityId, 'integrityId');
  reqStr(input.idempotencyKey, 'idempotencyKey');
  if (!AUTO_ACQUIRE_INTEGRITY_KINDS.includes(input.kind)) {
    throw new Error(`unknown kind ${input.kind}`);
  }
  reqStr(input.targetQueueRef, 'targetQueueRef');
  reqStr(input.version, 'version');
  reqStr(input.manifestRef, 'manifestRef');
  if (!DIGEST_RE.test(input.expectedRootDigest)) {
    throw new Error('expectedRootDigest must be 64 hex');
  }
  if (!Number.isInteger(input.expectedEntryCount)
    || input.expectedEntryCount <= 0) {
    throw new Error('expectedEntryCount must be positive integer');
  }
  if (!Number.isInteger(input.expectedTotalBytes)
    || input.expectedTotalBytes < 0) {
    throw new Error('expectedTotalBytes must be non-negative integer');
  }
  if (input.minEntries !== null
    && (!Number.isInteger(input.minEntries) || input.minEntries <= 0)) {
    throw new Error('minEntries must be positive integer or null');
  }
  optPositive(input.maxManifestAgeHours, 'maxManifestAgeHours');
  if (typeof input.extraEntriesAllowed !== 'boolean') {
    throw new Error('extraEntriesAllowed must be boolean');
  }
  if (!Number.isInteger(input.declaredSourceCount)
    || input.declaredSourceCount < 0
    || !Number.isInteger(input.disconnectedSourceCount)
    || input.disconnectedSourceCount < 0
    || input.disconnectedSourceCount > input.declaredSourceCount) {
    throw new Error('source counts invalid');
  }
  reqSeat(input.requestedBy, 'requestedBy');
  reqStr(input.evidenceRef, 'evidenceRef');
  const planned = parseTime(input.plannedAt, 'plannedAt');
  const manifestAt = parseTime(input.manifestAt, 'manifestAt');
  if (manifestAt > planned) {
    throw new Error('manifestAt after plannedAt');
  }
  const ws = parseTime(input.windowStart, 'windowStart');
  const we = parseTime(input.windowEnd, 'windowEnd');
  if (we <= ws) throw new Error('windowEnd must be after windowStart');
  if (book.cases.some((c) => c.input.integrityId === input.integrityId)) {
    throw new Error(`duplicate integrityId ${input.integrityId}`);
  }
  if (book.cases.some(
    (c) => c.input.idempotencyKey === input.idempotencyKey)) {
    throw new Error(`duplicate idempotencyKey ${input.idempotencyKey}`);
  }
  const clash = book.cases.some((c) => !TERMINAL.includes(c.state)
    && c.input.targetQueueRef === input.targetQueueRef
    && c.input.kind === input.kind
    && c.input.version === input.version);
  if (clash) throw new Error('open integrity case exists for queue/kind/version');
  const prev = book.cases.length
    ? book.cases[book.cases.length - 1].fingerprint : 'genesis';
  book.cases.push({
    input, state: 'planned', entries: [], blocks: [],
    missingEntryIds: [], extraEntryIds: [], digestMismatchIds: [],
    sizeMismatchIds: [], truncatedIds: [], observedRootDigest: null,
    verifiedBy: null, completedBy: null,
    fingerprint: fingerprint(`${prev}|${headerText(input)}`),
    prevFingerprint: prev,
  });
}

export function recordIntegrityEntry(
  book: AutoAcquireIntegrityBook, integrityId: string,
  entry: IntegrityEntry,
): void {
  assertEnabled(book);
  rejectCredentialFields(entry as unknown as Record<string, unknown>);
  const c = findCase(book, integrityId);
  if (TERMINAL.includes(c.state) || c.state === 'verified'
    || c.state === 'blocked') {
    throw new Error(`cannot record entry in state ${c.state}`);
  }
  reqStr(entry.entryId, 'entryId');
  reqStr(entry.idempotencyKey, 'idempotencyKey');
  if (typeof entry.inManifest !== 'boolean'
    || typeof entry.present !== 'boolean') {
    throw new Error('inManifest/present must be boolean');
  }
  if (!DIGEST_RE.test(entry.expectedDigest)) {
    throw new Error('expectedDigest must be 64 hex');
  }
  if (entry.observedDigest !== null
    && !DIGEST_RE.test(entry.observedDigest)) {
    throw new Error('observedDigest must be 64 hex or null');
  }
  if (!Number.isInteger(entry.expectedBytes) || entry.expectedBytes < 0) {
    throw new Error('expectedBytes must be non-negative integer');
  }
  if (entry.observedBytes !== null
    && (!Number.isInteger(entry.observedBytes)
      || entry.observedBytes < 0)) {
    throw new Error('observedBytes must be non-negative integer or null');
  }
  if (!entry.present
    && (entry.observedDigest !== null || entry.observedBytes !== null)) {
    throw new Error('absent entry must have null observed digest/bytes');
  }
  reqSeat(entry.recordedBy, 'recordedBy');
  reqStr(entry.evidenceRef, 'evidenceRef');
  const at = parseTime(entry.at, 'at');
  if (at < parseTime(c.input.windowStart, 'windowStart')
    || at > parseTime(c.input.windowEnd, 'windowEnd')) {
    throw new Error('entry at outside window');
  }
  const last = c.entries[c.entries.length - 1];
  if (last && at < parseTime(last.at, 'at')) {
    throw new Error('entry time regression');
  }
  if (c.entries.some((e) => e.entryId === entry.entryId)) {
    throw new Error(`duplicate entryId ${entry.entryId}`);
  }
  if (c.entries.some((e) => e.idempotencyKey === entry.idempotencyKey)) {
    throw new Error(`duplicate entry idempotencyKey ${entry.idempotencyKey}`);
  }
  c.entries.push(entry);
  c.state = 'collecting';
}

export interface VerifyIntegrityOptions {
  verifiedBy: string;
  at: string;
  /** 实查根摘要:未交(null)判 gate-missing,不垫通过。 */
  observedRootDigest: string | null;
  evidenceRef: string;
}

export function verifyIntegrity(
  book: AutoAcquireIntegrityBook, integrityId: string,
  opts: VerifyIntegrityOptions,
): void {
  assertEnabled(book);
  rejectCredentialFields(opts as unknown as Record<string, unknown>);
  const c = findCase(book, integrityId);
  if (TERMINAL.includes(c.state)) {
    throw new Error(`cannot verify in state ${c.state}`);
  }
  reqSeat(opts.verifiedBy, 'verifiedBy');
  reqStr(opts.evidenceRef, 'evidenceRef');
  if (opts.verifiedBy === c.input.requestedBy
    || c.entries.some((e) => e.recordedBy === opts.verifiedBy)) {
    throw new Error('verifier must be independent');
  }
  if (opts.observedRootDigest !== null
    && !DIGEST_RE.test(opts.observedRootDigest)) {
    throw new Error('observedRootDigest must be 64 hex or null');
  }
  const at = parseTime(opts.at, 'at');
  if (at < parseTime(c.input.plannedAt, 'plannedAt')) {
    throw new Error('verify before plannedAt');
  }
  c.blocks = [];
  c.missingEntryIds = [];
  c.extraEntryIds = [];
  c.digestMismatchIds = [];
  c.sizeMismatchIds = [];
  c.truncatedIds = [];
  let presentCount = 0;
  let observedTotalBytes = 0;
  for (const e of c.entries) {
    if (!e.inManifest) {
      c.extraEntryIds.push(e.entryId);
      if (!c.input.extraEntriesAllowed) addBlock(c, 'extra-entry');
    }
    if (!e.present || e.observedDigest === null
      || e.observedBytes === null) {
      if (e.inManifest) {
        c.missingEntryIds.push(e.entryId);
        addBlock(c, 'missing-entry');
      }
      continue;
    }
    if (e.inManifest) {
      presentCount += 1;
      observedTotalBytes += e.observedBytes;
    }
    if (e.observedDigest !== e.expectedDigest) {
      c.digestMismatchIds.push(e.entryId);
      addBlock(c, 'digest-mismatch');
    }
    if (e.observedBytes !== e.expectedBytes) {
      c.sizeMismatchIds.push(e.entryId);
      addBlock(c, 'size-mismatch');
      if (e.observedBytes < e.expectedBytes) {
        c.truncatedIds.push(e.entryId);
        addBlock(c, 'truncated');
      }
    }
  }
  if (presentCount !== c.input.expectedEntryCount) {
    addBlock(c, 'count-mismatch');
  }
  if (observedTotalBytes !== c.input.expectedTotalBytes) {
    addBlock(c, 'size-mismatch');
  }
  c.observedRootDigest = opts.observedRootDigest;
  if (opts.observedRootDigest === null) {
    addBlock(c, 'gate-missing');
  } else if (opts.observedRootDigest !== c.input.expectedRootDigest) {
    addBlock(c, 'root-mismatch');
  }
  if (c.input.minEntries === null) {
    addBlock(c, 'gate-missing');
  } else if (c.entries.length < c.input.minEntries) {
    addBlock(c, 'insufficient-entries');
  }
  if (c.input.maxManifestAgeHours === null) {
    addBlock(c, 'gate-missing');
  } else {
    const ageHours = (at - parseTime(c.input.manifestAt, 'manifestAt'))
      / 3600000;
    if (ageHours > c.input.maxManifestAgeHours) {
      addBlock(c, 'stale-manifest');
    }
  }
  c.verifiedBy = opts.verifiedBy;
  c.state = c.blocks.length ? 'blocked' : 'verified';
}

export function completeIntegrity(
  book: AutoAcquireIntegrityBook, integrityId: string,
  completedBy: string, at: string,
): void {
  assertEnabled(book);
  const c = findCase(book, integrityId);
  reqSeat(completedBy, 'completedBy');
  parseTime(at, 'at');
  if (completedBy !== 'commander') {
    throw new Error('only commander can complete integrity');
  }
  if (c.state !== 'verified' || c.blocks.length) {
    throw new Error(`cannot complete in state ${c.state}`);
  }
  c.completedBy = completedBy;
  c.state = 'completed';
}

export function rejectIntegrity(
  book: AutoAcquireIntegrityBook, integrityId: string,
  rejectedBy: string, at: string,
): void {
  assertEnabled(book);
  const c = findCase(book, integrityId);
  reqSeat(rejectedBy, 'rejectedBy');
  parseTime(at, 'at');
  if (TERMINAL.includes(c.state)) {
    throw new Error(`cannot reject in state ${c.state}`);
  }
  c.state = 'rejected';
}

export function abortIntegrity(
  book: AutoAcquireIntegrityBook, integrityId: string,
  abortedBy: string, at: string,
): void {
  assertEnabled(book);
  const c = findCase(book, integrityId);
  reqSeat(abortedBy, 'abortedBy');
  parseTime(at, 'at');
  if (TERMINAL.includes(c.state)) {
    throw new Error(`cannot abort in state ${c.state}`);
  }
  c.state = 'aborted';
}

export interface AutoAcquireIntegritySummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  totalCases: number;
  byState: Record<string, number>;
  blockedCaseIds: string[];
  missingEntryIds: string[];
  extraEntryIds: string[];
  digestMismatchIds: string[];
  truncatedIds: string[];
  tamperedCaseIds: string[];
  uncoveredQueues: string[] | null;
  coverageRate: number | null;
  passed: boolean;
}

export function summarizeAutoAcquireIntegrity(
  book: AutoAcquireIntegrityBook,
  targetQueues: string[] | null = null,
): AutoAcquireIntegritySummary {
  const byState: Record<string, number> = {};
  const blockedCaseIds: string[] = [];
  const missingEntryIds: string[] = [];
  const extraEntryIds: string[] = [];
  const digestMismatchIds: string[] = [];
  const truncatedIds: string[] = [];
  const tamperedCaseIds: string[] = [];
  let prev = 'genesis';
  for (const c of book.cases) {
    byState[c.state] = (byState[c.state] ?? 0) + 1;
    if (c.blocks.length) blockedCaseIds.push(c.input.integrityId);
    missingEntryIds.push(...c.missingEntryIds);
    extraEntryIds.push(...c.extraEntryIds);
    digestMismatchIds.push(...c.digestMismatchIds);
    truncatedIds.push(...c.truncatedIds);
    const expect = fingerprint(`${prev}|${headerText(c.input)}`);
    if (expect !== c.fingerprint || c.prevFingerprint !== prev) {
      tamperedCaseIds.push(c.input.integrityId);
    }
    prev = c.fingerprint;
  }
  let uncoveredQueues: string[] | null = null;
  let coverageRate: number | null = null;
  if (targetQueues !== null && targetQueues.length > 0) {
    const done = new Set(book.cases
      .filter((c) => c.state === 'completed')
      .map((c) => c.input.targetQueueRef));
    uncoveredQueues = targetQueues.filter((q) => !done.has(q));
    coverageRate = (targetQueues.length - uncoveredQueues.length)
      / targetQueues.length;
  }
  const passed = book.enabled && book.cases.length > 0
    && book.cases.every((c) => c.state === 'completed')
    && tamperedCaseIds.length === 0
    && (coverageRate === null || coverageRate === 1);
  return {
    enabled: book.enabled, delivered: false, accepted: false,
    price: null, chainClosed: false,
    totalCases: book.cases.length, byState, blockedCaseIds,
    missingEntryIds, extraEntryIds, digestMismatchIds, truncatedIds,
    tamperedCaseIds, uncoveredQueues, coverageRate, passed,
  };
}

export function assertAutoAcquireIntegrityPassed(
  book: AutoAcquireIntegrityBook,
  targetQueues: string[] | null = null,
): void {
  const s = summarizeAutoAcquireIntegrity(book, targetQueues);
  if (!s.passed) throw new Error('auto-acquire integrity not passed');
}
