// 数据源自动化获取放行口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w176-1225)
//
// 与合法门片(legal-gate)/偏差验收片(deviation-accept)/目录卡读回片
// (catalog-readback)/租约片(lease)/发送放行检查片(send-release-check)的
// 分工:那些片各判一门或一类发送前检查;本片管一轮自动化获取批次从
// 「申请放行」到「批准放行下行」的全程治理——六门证据汇齐才许批,批了
// 才许记放行,任何一门缺失/失败逐件点名恒挡。放行≠已下行≠已送达:
// - 申请绑死批次:releaseId+sourceId+runId+batchDigest(64位)+scopeRef+
//   doorCount+recordCount+申请人+申请时刻+有效期;摘要坏/门数坏超限/
//   记录数坏/有效期不晚于申请逐件抛。同源同轮同摘要重复申请抛,不双放。
// - 六门固定登记:legal-gate/license/deviation/catalog-readback/dedup/
//   membership-switch,门外不自创;逐门须判定(pass/fail)+核查人+证据+
//   时刻,核查人不得是申请人(自查不采信),时刻不得早于申请。失败门可
//   整改后以更晚时刻重记覆盖(留重记次数),旧失败不洗白成没发生过。
// - 批准分级:批准人不得是申请人;高风险/商用/首放三类只许 commander
//   批准,其余 commander/liudi 可批;六门未全 pass(缺门/有 fail)恒不许
//   批准,缺门失败门在汇总逐件点名。批准带批准窗(可配默认24小时),
//   过窗未放行判过期,须重新申请不许拿旧批准放行。
// - 拒绝/撤销留痕:拒绝须批准资格席+理由+证据,被拒终态不冒充已放行;
//   撤销只许 commander+理由+证据,只许在放行前,已放行撤销抛(走召回
//   另账,不假装没放)。批准与拒绝同案不并存(终态后一切操作抛)。
// - 记放行防双放:只许已批准且在批准窗内记放行,执行人不得是批准人
//   (批放分离),须证据+全账唯一幂等键,同键二次记放行抛。记放行只是
//   本账记录放行决定已执行登记,downstreamDelivered 恒 false,不冒充
//   下行已收到/已入湖/已送达用户。
// - 覆盖对账:调用方注入应放行源清单,未登记者逐项点名 uncovered,
//   分母未注入/为零覆盖率恒 null;空账恒不通过,passed 须全案已放行
//   且无未覆盖,不拿部分放行冒充全批通过。
// - 默认关 fail-closed:enabled 默认 false,关着申请/记门/批准/拒绝/
//   撤销/记放行直接抛,只读判读 releasable 恒 false,汇总 passed 恒
//   false。本片纯内存口径模型,不真跑、不真抓、不真下行、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进放行判定。

export type AutoAcquireReleaseGate =
  | 'legal-gate' | 'license' | 'deviation'
  | 'catalog-readback' | 'dedup' | 'membership-switch';

export const AUTO_ACQUIRE_RELEASE_GATES: AutoAcquireReleaseGate[] = [
  'legal-gate', 'license', 'deviation',
  'catalog-readback', 'dedup', 'membership-switch',
];

export type AutoAcquireReleaseState =
  | 'requested' | 'approved' | 'rejected' | 'revoked' | 'released' | 'expired';

export interface AutoAcquireReleaseGateRecord {
  gate: AutoAcquireReleaseGate;
  verdict: 'pass' | 'fail';
  checker: string;
  evidenceRef: string;
  at: string;
  /** 该门被重记覆盖的次数(整改留痕,失败历史不洗白)。 */
  reRecordCount: number;
}

export interface AutoAcquireReleaseCase {
  releaseId: string;
  sourceId: string;
  runId: string;
  batchDigest: string;
  scopeRef: string;
  doorCount: number;
  recordCount: number;
  requestedBy: string;
  requestedAt: string;
  validUntil: string;
  evidenceRef: string;
  riskLevel: 'low' | 'high';
  commercial: boolean;
  firstRelease: boolean;
  state: AutoAcquireReleaseState;
  gates: Map<AutoAcquireReleaseGate, AutoAcquireReleaseGateRecord>;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionReason: string | null;
  decisionEvidenceRef: string | null;
  approvalExpiresAt: string | null;
  releasedBy: string | null;
  releasedAt: string | null;
  releaseEvidenceRef: string | null;
  idempotencyKey: string | null;
  /** 本账记放行≠下行已收到,恒 false。 */
  downstreamDelivered: false;
}

export interface AutoAcquireReleaseBook {
  enabled: boolean;
  cases: Map<string, AutoAcquireReleaseCase>;
  /** 全账已用幂等键(防双放)。 */
  usedIdempotencyKeys: Set<string>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireReleaseOptions {
  maxDoors?: number;
  approvalWindowHours?: number;
  requiredGates?: AutoAcquireReleaseGate[];
}

export interface AutoAcquireReleaseSummary {
  totalCases: number;
  byState: Record<AutoAcquireReleaseState, number>;
  /** 未全门通过逐件点名:缺门与失败门分开列。 */
  blocked: { releaseId: string; sourceId: string; missingGates: string[]; failedGates: string[] }[];
  awaitingApproval: string[];
  expiredApprovals: string[];
  released: string[];
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DEFAULTS = { maxDoors: 208, approvalWindowHours: 24 };

function opts(o?: AutoAcquireReleaseOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  if (!Number.isInteger(merged.maxDoors) || merged.maxDoors <= 0) {
    throw new Error('bad release option maxDoors');
  }
  if (!Number.isFinite(merged.approvalWindowHours) || merged.approvalWindowHours <= 0) {
    throw new Error('bad release option approvalWindowHours');
  }
  const requiredGates = o?.requiredGates ?? AUTO_ACQUIRE_RELEASE_GATES;
  if (requiredGates.length === 0) throw new Error('requiredGates must not be empty');
  for (const g of requiredGates) {
    if (!AUTO_ACQUIRE_RELEASE_GATES.includes(g)) throw new Error(`unknown gate ${g}`);
  }
  if (new Set(requiredGates).size !== requiredGates.length) {
    throw new Error('duplicate requiredGate');
  }
  return { ...merged, requiredGates };
}

function requireEnabled(book: AutoAcquireReleaseBook) {
  if (!book.enabled) throw new Error('auto-acquire release book disabled (default off)');
}

function parseTime(iso: string, field: string): number {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) throw new Error(`bad time ${field}: ${iso}`);
  return t;
}

function requireText(v: string, field: string) {
  if (!v || !v.trim()) throw new Error(`missing ${field}`);
}

export function createAutoAcquireReleaseBook(enabled = false): AutoAcquireReleaseBook {
  return {
    enabled,
    cases: new Map(),
    usedIdempotencyKeys: new Set(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function getCase(book: AutoAcquireReleaseBook, releaseId: string): AutoAcquireReleaseCase {
  const c = book.cases.get(releaseId);
  if (!c) throw new Error(`unknown release case ${releaseId}`);
  return c;
}

/** 惰性过期:批准过窗未放行标 expired 留痕;申请过有效期未批同样过期。 */
function sweepExpired(c: AutoAcquireReleaseCase, nowMs: number) {
  if (c.state === 'approved' && c.approvalExpiresAt
    && Date.parse(c.approvalExpiresAt) <= nowMs) {
    c.state = 'expired';
  }
  if (c.state === 'requested' && Date.parse(c.validUntil) <= nowMs) {
    c.state = 'expired';
  }
}

function gateStatus(c: AutoAcquireReleaseCase, requiredGates: AutoAcquireReleaseGate[]) {
  const missingGates: string[] = [];
  const failedGates: string[] = [];
  for (const g of requiredGates) {
    const rec = c.gates.get(g);
    if (!rec) missingGates.push(g);
    else if (rec.verdict === 'fail') failedGates.push(g);
  }
  return { missingGates, failedGates, allPass: missingGates.length === 0 && failedGates.length === 0 };
}

function requireApprover(c: AutoAcquireReleaseCase, actor: string) {
  requireText(actor, 'actor');
  if (actor === c.requestedBy) throw new Error('requester may not decide own release case');
  const commanderOnly = c.riskLevel === 'high' || c.commercial || c.firstRelease;
  if (commanderOnly && actor !== 'commander') {
    throw new Error('high-risk/commercial/first release: only commander may decide');
  }
  if (!commanderOnly && actor !== 'commander' && actor !== 'liudi') {
    throw new Error(`actor ${actor} has no release decision authority`);
  }
}

export function requestRelease(
  book: AutoAcquireReleaseBook,
  input: {
    releaseId: string; sourceId: string; runId: string; batchDigest: string;
    scopeRef: string; doorCount: number; recordCount: number;
    requestedBy: string; requestedAt: string; validUntil: string;
    evidenceRef: string; riskLevel?: 'low' | 'high';
    commercial?: boolean; firstRelease?: boolean;
  },
  options?: AutoAcquireReleaseOptions,
): AutoAcquireReleaseCase {
  requireEnabled(book);
  const o = opts(options);
  requireText(input.releaseId, 'releaseId');
  requireText(input.sourceId, 'sourceId');
  requireText(input.runId, 'runId');
  requireText(input.scopeRef, 'scopeRef');
  requireText(input.requestedBy, 'requestedBy');
  requireText(input.evidenceRef, 'evidenceRef');
  if (!/^[0-9a-f]{64}$/.test(input.batchDigest)) {
    throw new Error('batchDigest must be 64 lowercase hex chars');
  }
  if (!Number.isInteger(input.doorCount) || input.doorCount <= 0
    || input.doorCount > o.maxDoors) {
    throw new Error(`doorCount ${input.doorCount} outside 1..${o.maxDoors}`);
  }
  if (!Number.isInteger(input.recordCount) || input.recordCount < 0) {
    throw new Error(`bad recordCount ${input.recordCount}`);
  }
  const riskLevel = input.riskLevel ?? 'low';
  if (riskLevel !== 'low' && riskLevel !== 'high') throw new Error(`bad riskLevel ${riskLevel}`);
  const requestedMs = parseTime(input.requestedAt, 'requestedAt');
  const validMs = parseTime(input.validUntil, 'validUntil');
  if (validMs <= requestedMs) throw new Error('validUntil must be after requestedAt');
  if (book.cases.has(input.releaseId)) throw new Error(`duplicate releaseId ${input.releaseId}`);
  for (const c of book.cases.values()) {
    if (c.sourceId === input.sourceId && c.runId === input.runId
      && c.batchDigest === input.batchDigest) {
      throw new Error(`duplicate batch ${input.sourceId}/${input.runId} already in case ${c.releaseId}`);
    }
  }
  const c: AutoAcquireReleaseCase = {
    releaseId: input.releaseId,
    sourceId: input.sourceId,
    runId: input.runId,
    batchDigest: input.batchDigest,
    scopeRef: input.scopeRef,
    doorCount: input.doorCount,
    recordCount: input.recordCount,
    requestedBy: input.requestedBy,
    requestedAt: input.requestedAt,
    validUntil: input.validUntil,
    evidenceRef: input.evidenceRef,
    riskLevel,
    commercial: input.commercial ?? false,
    firstRelease: input.firstRelease ?? false,
    state: 'requested',
    gates: new Map(),
    decidedBy: null,
    decidedAt: null,
    decisionReason: null,
    decisionEvidenceRef: null,
    approvalExpiresAt: null,
    releasedBy: null,
    releasedAt: null,
    releaseEvidenceRef: null,
    idempotencyKey: null,
    downstreamDelivered: false,
  };
  book.cases.set(c.releaseId, c);
  return c;
}

export function recordReleaseGate(
  book: AutoAcquireReleaseBook,
  releaseId: string,
  input: {
    gate: AutoAcquireReleaseGate; verdict: 'pass' | 'fail';
    checker: string; evidenceRef: string; at: string;
  },
): AutoAcquireReleaseCase {
  requireEnabled(book);
  const c = getCase(book, releaseId);
  if (!AUTO_ACQUIRE_RELEASE_GATES.includes(input.gate)) {
    throw new Error(`unknown gate ${input.gate}`);
  }
  if (input.verdict !== 'pass' && input.verdict !== 'fail') {
    throw new Error(`bad verdict ${input.verdict}`);
  }
  requireText(input.checker, 'checker');
  requireText(input.evidenceRef, 'evidenceRef');
  if (input.checker === c.requestedBy) {
    throw new Error('requester may not check own release gates');
  }
  const atMs = parseTime(input.at, 'at');
  if (atMs < Date.parse(c.requestedAt)) throw new Error('gate time before requestedAt');
  sweepExpired(c, atMs);
  if (c.state !== 'requested') {
    throw new Error(`release case ${releaseId} is ${c.state}, gates frozen`);
  }
  const prev = c.gates.get(input.gate);
  if (prev && atMs <= Date.parse(prev.at)) {
    throw new Error(`gate ${input.gate} re-record must be later than previous record`);
  }
  c.gates.set(input.gate, {
    gate: input.gate,
    verdict: input.verdict,
    checker: input.checker,
    evidenceRef: input.evidenceRef,
    at: input.at,
    reRecordCount: prev ? prev.reRecordCount + 1 : 0,
  });
  return c;
}

export function approveRelease(
  book: AutoAcquireReleaseBook,
  releaseId: string, approver: string, approvedAt: string, evidenceRef: string,
  options?: AutoAcquireReleaseOptions,
): AutoAcquireReleaseCase {
  requireEnabled(book);
  const o = opts(options);
  requireText(evidenceRef, 'evidenceRef');
  const c = getCase(book, releaseId);
  requireApprover(c, approver);
  const atMs = parseTime(approvedAt, 'approvedAt');
  if (atMs < Date.parse(c.requestedAt)) throw new Error('approve time before requestedAt');
  sweepExpired(c, atMs);
  if (c.state !== 'requested') {
    throw new Error(`release case ${releaseId} is ${c.state}, not requested`);
  }
  const gs = gateStatus(c, o.requiredGates);
  if (!gs.allPass) {
    throw new Error(
      `release case ${releaseId} gates not all pass: `
      + `missing=${gs.missingGates.join(',')} failed=${gs.failedGates.join(',')}`,
    );
  }
  c.state = 'approved';
  c.decidedBy = approver;
  c.decidedAt = approvedAt;
  c.decisionEvidenceRef = evidenceRef;
  c.approvalExpiresAt = new Date(
    Math.min(atMs + o.approvalWindowHours * 3_600_000, Date.parse(c.validUntil)),
  ).toISOString();
  return c;
}

export function rejectRelease(
  book: AutoAcquireReleaseBook,
  releaseId: string, rejecter: string, reason: string,
  rejectedAt: string, evidenceRef: string,
): AutoAcquireReleaseCase {
  requireEnabled(book);
  requireText(reason, 'reason');
  requireText(evidenceRef, 'evidenceRef');
  const c = getCase(book, releaseId);
  requireApprover(c, rejecter);
  const atMs = parseTime(rejectedAt, 'rejectedAt');
  if (atMs < Date.parse(c.requestedAt)) throw new Error('reject time before requestedAt');
  sweepExpired(c, atMs);
  if (c.state !== 'requested') {
    throw new Error(`release case ${releaseId} is ${c.state}, not requested`);
  }
  c.state = 'rejected';
  c.decidedBy = rejecter;
  c.decidedAt = rejectedAt;
  c.decisionReason = reason;
  c.decisionEvidenceRef = evidenceRef;
  return c;
}

export function revokeRelease(
  book: AutoAcquireReleaseBook,
  releaseId: string, revokedBy: string, reason: string,
  revokedAt: string, evidenceRef: string,
): AutoAcquireReleaseCase {
  requireEnabled(book);
  requireText(reason, 'reason');
  requireText(evidenceRef, 'evidenceRef');
  if (revokedBy !== 'commander') throw new Error('only commander may revoke a release case');
  const c = getCase(book, releaseId);
  const atMs = parseTime(revokedAt, 'revokedAt');
  if (atMs < Date.parse(c.requestedAt)) throw new Error('revoke time before requestedAt');
  sweepExpired(c, atMs);
  if (c.state === 'released') {
    throw new Error(`release case ${releaseId} already released; use recall ledger instead`);
  }
  if (c.state !== 'requested' && c.state !== 'approved') {
    throw new Error(`release case ${releaseId} is ${c.state}, not revocable`);
  }
  c.state = 'revoked';
  c.decidedBy = revokedBy;
  c.decidedAt = revokedAt;
  c.decisionReason = reason;
  c.decisionEvidenceRef = evidenceRef;
  return c;
}

export function markReleased(
  book: AutoAcquireReleaseBook,
  releaseId: string, releasedBy: string, releasedAt: string,
  evidenceRef: string, idempotencyKey: string,
): AutoAcquireReleaseCase {
  requireEnabled(book);
  requireText(releasedBy, 'releasedBy');
  requireText(evidenceRef, 'evidenceRef');
  requireText(idempotencyKey, 'idempotencyKey');
  if (book.usedIdempotencyKeys.has(idempotencyKey)) {
    throw new Error(`idempotencyKey ${idempotencyKey} already used (double release blocked)`);
  }
  const c = getCase(book, releaseId);
  const atMs = parseTime(releasedAt, 'releasedAt');
  sweepExpired(c, atMs);
  if (c.state !== 'approved') {
    throw new Error(`release case ${releaseId} is ${c.state}, not approved`);
  }
  if (c.decidedAt && atMs < Date.parse(c.decidedAt)) {
    throw new Error('release time before approvedAt');
  }
  if (releasedBy === c.decidedBy) {
    throw new Error('approver may not execute own release (approve/release separation)');
  }
  book.usedIdempotencyKeys.add(idempotencyKey);
  c.state = 'released';
  c.releasedBy = releasedBy;
  c.releasedAt = releasedAt;
  c.releaseEvidenceRef = evidenceRef;
  c.idempotencyKey = idempotencyKey;
  return c;
}

/** 只读判读:此刻该案是否可放行,不可则逐因点名。关着恒不可放行。 */
export function checkRelease(
  book: AutoAcquireReleaseBook, releaseId: string, nowIso: string,
  options?: AutoAcquireReleaseOptions,
): { releasable: boolean; state: AutoAcquireReleaseState; reasons: string[] } {
  const o = opts(options);
  const c = getCase(book, releaseId);
  const nowMs = parseTime(nowIso, 'now');
  sweepExpired(c, nowMs);
  const reasons: string[] = [];
  if (!book.enabled) reasons.push('book-disabled');
  if (c.state !== 'approved') reasons.push(`state-${c.state}`);
  const gs = gateStatus(c, o.requiredGates);
  for (const g of gs.missingGates) reasons.push(`missing-gate-${g}`);
  for (const g of gs.failedGates) reasons.push(`failed-gate-${g}`);
  return { releasable: reasons.length === 0, state: c.state, reasons };
}

export function summarizeRelease(
  book: AutoAcquireReleaseBook, nowIso: string,
  expectedSources?: string[], options?: AutoAcquireReleaseOptions,
): AutoAcquireReleaseSummary {
  const o = opts(options);
  const nowMs = parseTime(nowIso, 'now');
  const byState: Record<AutoAcquireReleaseState, number> = {
    requested: 0, approved: 0, rejected: 0, revoked: 0, released: 0, expired: 0,
  };
  const blocked: AutoAcquireReleaseSummary['blocked'] = [];
  const awaitingApproval: string[] = [];
  const expiredApprovals: string[] = [];
  const released: string[] = [];
  const seenSources = new Set<string>();
  for (const c of book.cases.values()) {
    sweepExpired(c, nowMs);
    byState[c.state] += 1;
    seenSources.add(c.sourceId);
    if (c.state === 'requested') {
      const gs = gateStatus(c, o.requiredGates);
      if (gs.allPass) awaitingApproval.push(c.releaseId);
      else {
        blocked.push({
          releaseId: c.releaseId, sourceId: c.sourceId,
          missingGates: gs.missingGates, failedGates: gs.failedGates,
        });
      }
    }
    if (c.state === 'expired' && c.approvalExpiresAt) expiredApprovals.push(c.releaseId);
    if (c.state === 'released') released.push(c.releaseId);
  }
  const expected = expectedSources ?? [];
  const uncovered = expected.filter((s) => !seenSources.has(s));
  const coverageRate = expected.length === 0
    ? null
    : (expected.length - uncovered.length) / expected.length;
  const passed = book.enabled
    && book.cases.size > 0
    && released.length === book.cases.size
    && uncovered.length === 0;
  return {
    totalCases: book.cases.size,
    byState,
    blocked,
    awaitingApproval,
    expiredApprovals,
    released,
    uncovered,
    coverageRate,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertReleasePassed(
  book: AutoAcquireReleaseBook, nowIso: string,
  expectedSources?: string[], options?: AutoAcquireReleaseOptions,
): AutoAcquireReleaseSummary {
  const s = summarizeRelease(book, nowIso, expectedSources, options);
  if (!s.passed) {
    throw new Error(
      `release book not passed: total=${s.totalCases} released=${s.released.length} `
      + `blocked=${s.blocked.map((b) => b.releaseId).join(',')} `
      + `awaiting=${s.awaitingApproval.join(',')} uncovered=${s.uncovered.join(',')}`,
    );
  }
  return s;
}
