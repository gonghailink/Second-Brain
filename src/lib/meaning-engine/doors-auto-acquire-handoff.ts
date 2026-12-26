// 数据源自动化获取交接口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w178-1225)
//
// 与租约片(lease)/续跑片(resume)/检查点片(checkpoint)/下游确认片
// (downstream)的分工:租约管独占持有,续跑管中断后从哪续,检查点管状态
// 留底,下游确认管发出后各目标收没收到;本片管责任交接本身——一轮抓取/
// 一个源的负责席从一席转到另一席时,交出方、接收方、交接包、确认与
// 完成怎样才算数,防两席都以为对方在管(漏管)或两席同时管(双写)。
// 交接登记≠已交接≠已抓取≠已送达:
// - 先登记现任负责席:资源首次入账须登记 owner+证据;发起交接的 from
//   必须等于现任 owner,不是现任不许交(没在手里交不出),完成交接后
//   owner 才翻到接收方,链条逐笔可查不跳席。
// - 交接包齐全才许发起:状态摘要(64 位十六进制)+检查点引用+已完成数+
//   待办数+证据五件齐,缺一抛;待办数未知不许填 0 冒充无待办——未知
//   就别发起,先盘清再交。摘要绑死交接包,完成时接收方回读摘要须全等,
//   对不上恒挡并点名,防交接途中状态被换掉还假装交清。
// - 接收只许接收方本人:accept/reject 只许 toHolder,交出方自接自
//   (from==to)发起即抛,他人代接抛;拒绝须理由+证据留痕,被拒后 owner
//   不变、须重新发起新交接,不许在被拒单上改接收方续用。
// - 接受与完成分开判:accept 只算接收方愿意接,complete(接收方回读
//   摘要全等+证据)才算交清、owner 才翻;已接受未完成明标 in-transition
//   逐件点名,passed 恒 false——过渡期最容易漏管,不许当已交清报。
// - 交接窗有界可配:发起后 accept 须在窗内(默认 120 分钟口径起点),
//   超窗 accept 抛、汇总逐件点名 overdue;取消只许发起方或 commander
//   带理由+证据,取消后 owner 不变。同一资源同时只许一笔未终态交接,
//   第二笔发起抛,防双头交接。
// - 强制交接留痕:现任席离线/故障时 commander 可代发起(initiatedBy=
//   commander,from 仍须是现任 owner),理由只认登记六类;非 commander
//   代他人发起抛。理由分类外抛,不自创。
// - 幂等防双交:idempotencyKey 全账唯一,重复发起抛;证据必填,时刻
//   不倒退(接受/完成/拒绝/取消早于发起抛),未来时刻在汇总以 now 核对
//   逐件点名挡 passed。
// - 覆盖对账:调用方注入应登记资源清单,未登记者逐项点名 uncovered,
//   分母未注入/为零覆盖率恒 null;空账恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着登记/发起/接受/拒绝/
//   完成/取消直接抛,汇总只读出数但 passed 恒 false。
//   本片纯内存口径模型,不真跑、不真抓、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进交接判定。

export type AutoAcquireHandoffState =
  | 'pending' | 'accepted' | 'completed' | 'rejected' | 'cancelled';

export type AutoAcquireHandoffReason =
  | 'shift-change' | 'capacity' | 'failure'
  | 'maintenance' | 'commander-order' | 'seat-offline';

const REASONS: readonly AutoAcquireHandoffReason[] = [
  'shift-change', 'capacity', 'failure',
  'maintenance', 'commander-order', 'seat-offline',
];

export interface AutoAcquireHandoff {
  handoffId: string;
  resourceId: string;
  fromHolder: string;
  toHolder: string;
  initiatedBy: string;
  reason: AutoAcquireHandoffReason;
  stateDigest: string;
  checkpointRef: string;
  completedCount: number;
  pendingCount: number;
  state: AutoAcquireHandoffState;
  initiatedAt: string;
  deadlineAt: string;
  evidenceRef: string;
  idempotencyKey: string;
  acceptedAt: string | null;
  acceptEvidenceRef: string | null;
  completedAt: string | null;
  readbackDigest: string | null;
  completeEvidenceRef: string | null;
  closedAt: string | null;
  closedBy: string | null;
  closeReason: string | null;
  closeEvidenceRef: string | null;
}

export interface AutoAcquireHandoffBook {
  enabled: boolean;
  /** 资源 -> 现任负责席(完成交接才翻)。 */
  ownerByResource: Map<string, string>;
  handoffs: Map<string, AutoAcquireHandoff>;
  idempotencyKeys: Set<string>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireHandoffOptions {
  acceptWindowMinutes?: number;
}

export interface AutoAcquireHandoffSummary {
  totalHandoffs: number;
  registeredResources: number;
  byState: Record<AutoAcquireHandoffState, number>;
  owners: { resourceId: string; owner: string }[];
  pending: { handoffId: string; resourceId: string; fromHolder: string; toHolder: string; deadlineAt: string }[];
  inTransition: { handoffId: string; resourceId: string; fromHolder: string; toHolder: string; acceptedAt: string }[];
  overdue: { handoffId: string; resourceId: string; toHolder: string; deadlineAt: string }[];
  rejected: { handoffId: string; resourceId: string; fromHolder: string; toHolder: string }[];
  futureDated: string[];
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DEFAULTS = { acceptWindowMinutes: 120 };

function opts(o?: AutoAcquireHandoffOptions) {
  const merged = { ...DEFAULTS, ...(o ?? {}) };
  if (!Number.isFinite(merged.acceptWindowMinutes) || merged.acceptWindowMinutes <= 0) {
    throw new Error('bad handoff option acceptWindowMinutes');
  }
  return merged;
}

function requireEnabled(book: AutoAcquireHandoffBook) {
  if (!book.enabled) throw new Error('auto-acquire handoff book disabled (default off)');
}

function parseTime(iso: string, field: string): number {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) throw new Error(`bad time ${field}: ${iso}`);
  return t;
}

function requireText(v: string, field: string) {
  if (!v || !v.trim()) throw new Error(`missing ${field}`);
}

function requireDigest(v: string, field: string) {
  if (!/^[0-9a-f]{64}$/i.test(v ?? '')) throw new Error(`bad ${field}: must be 64-hex digest`);
}

export function createAutoAcquireHandoffBook(enabled = false): AutoAcquireHandoffBook {
  return {
    enabled,
    ownerByResource: new Map(),
    handoffs: new Map(),
    idempotencyKeys: new Set(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 登记资源现任负责席;已登记者不许重登记改 owner(改 owner 走交接)。 */
export function registerHandoffResource(
  book: AutoAcquireHandoffBook,
  resourceId: string, owner: string, evidenceRef: string,
): void {
  requireEnabled(book);
  requireText(resourceId, 'resourceId');
  requireText(owner, 'owner');
  requireText(evidenceRef, 'evidenceRef');
  if (book.ownerByResource.has(resourceId)) {
    throw new Error(`resource ${resourceId} already registered to ${book.ownerByResource.get(resourceId)}`);
  }
  book.ownerByResource.set(resourceId, owner);
}

export function initiateHandoff(
  book: AutoAcquireHandoffBook,
  input: {
    handoffId: string; resourceId: string;
    fromHolder: string; toHolder: string; initiatedBy: string;
    reason: AutoAcquireHandoffReason;
    stateDigest: string; checkpointRef: string;
    completedCount: number; pendingCount: number;
    initiatedAt: string; evidenceRef: string; idempotencyKey: string;
  },
  options?: AutoAcquireHandoffOptions,
): AutoAcquireHandoff {
  requireEnabled(book);
  const o = opts(options);
  requireText(input.handoffId, 'handoffId');
  requireText(input.resourceId, 'resourceId');
  requireText(input.fromHolder, 'fromHolder');
  requireText(input.toHolder, 'toHolder');
  requireText(input.initiatedBy, 'initiatedBy');
  requireText(input.checkpointRef, 'checkpointRef');
  requireText(input.evidenceRef, 'evidenceRef');
  requireText(input.idempotencyKey, 'idempotencyKey');
  requireDigest(input.stateDigest, 'stateDigest');
  if (!REASONS.includes(input.reason)) throw new Error(`unknown handoff reason ${input.reason}`);
  if (input.fromHolder === input.toHolder) {
    throw new Error('self-handoff not allowed (fromHolder == toHolder)');
  }
  if (book.handoffs.has(input.handoffId)) throw new Error(`duplicate handoffId ${input.handoffId}`);
  if (book.idempotencyKeys.has(input.idempotencyKey)) {
    throw new Error(`duplicate idempotencyKey ${input.idempotencyKey}`);
  }
  const owner = book.ownerByResource.get(input.resourceId);
  if (owner === undefined) throw new Error(`resource ${input.resourceId} not registered`);
  if (owner !== input.fromHolder) {
    throw new Error(`resource ${input.resourceId} owned by ${owner}, not ${input.fromHolder}`);
  }
  if (input.initiatedBy !== input.fromHolder && input.initiatedBy !== 'commander') {
    throw new Error('only current owner or commander may initiate a handoff');
  }
  for (const [field, v] of [['completedCount', input.completedCount], ['pendingCount', input.pendingCount]] as const) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${field}: ${v}`);
  }
  for (const h of book.handoffs.values()) {
    if (h.resourceId === input.resourceId && (h.state === 'pending' || h.state === 'accepted')) {
      throw new Error(`resource ${input.resourceId} already has open handoff ${h.handoffId}`);
    }
  }
  const initiatedMs = parseTime(input.initiatedAt, 'initiatedAt');
  const handoff: AutoAcquireHandoff = {
    handoffId: input.handoffId,
    resourceId: input.resourceId,
    fromHolder: input.fromHolder,
    toHolder: input.toHolder,
    initiatedBy: input.initiatedBy,
    reason: input.reason,
    stateDigest: input.stateDigest.toLowerCase(),
    checkpointRef: input.checkpointRef,
    completedCount: input.completedCount,
    pendingCount: input.pendingCount,
    state: 'pending',
    initiatedAt: input.initiatedAt,
    deadlineAt: new Date(initiatedMs + o.acceptWindowMinutes * 60_000).toISOString(),
    evidenceRef: input.evidenceRef,
    idempotencyKey: input.idempotencyKey,
    acceptedAt: null,
    acceptEvidenceRef: null,
    completedAt: null,
    readbackDigest: null,
    completeEvidenceRef: null,
    closedAt: null,
    closedBy: null,
    closeReason: null,
    closeEvidenceRef: null,
  };
  book.handoffs.set(handoff.handoffId, handoff);
  book.idempotencyKeys.add(input.idempotencyKey);
  return handoff;
}

function getHandoff(book: AutoAcquireHandoffBook, handoffId: string): AutoAcquireHandoff {
  const h = book.handoffs.get(handoffId);
  if (!h) throw new Error(`unknown handoff ${handoffId}`);
  return h;
}

function checkAt(h: AutoAcquireHandoff, atIso: string, field: string): number {
  const atMs = parseTime(atIso, field);
  if (atMs < Date.parse(h.initiatedAt)) throw new Error(`${field} before initiatedAt`);
  return atMs;
}

/** 接受只许接收方本人、须在交接窗内;接受≠交清,owner 完成时才翻。 */
export function acceptHandoff(
  book: AutoAcquireHandoffBook,
  handoffId: string, acceptedBy: string, acceptedAt: string, evidenceRef: string,
): AutoAcquireHandoff {
  requireEnabled(book);
  requireText(evidenceRef, 'evidenceRef');
  const h = getHandoff(book, handoffId);
  if (h.state !== 'pending') throw new Error(`handoff ${handoffId} is ${h.state}, not pending`);
  if (acceptedBy !== h.toHolder) {
    throw new Error(`only receiver ${h.toHolder} may accept, not ${acceptedBy}`);
  }
  const atMs = checkAt(h, acceptedAt, 'acceptedAt');
  if (atMs > Date.parse(h.deadlineAt)) {
    throw new Error(`handoff ${handoffId} accept window expired at ${h.deadlineAt}`);
  }
  h.state = 'accepted';
  h.acceptedAt = acceptedAt;
  h.acceptEvidenceRef = evidenceRef;
  return h;
}

/** 拒绝只许接收方本人带理由+证据;被拒 owner 不变,须重新发起。 */
export function rejectHandoff(
  book: AutoAcquireHandoffBook,
  handoffId: string, rejectedBy: string, reason: string,
  rejectedAt: string, evidenceRef: string,
): AutoAcquireHandoff {
  requireEnabled(book);
  requireText(reason, 'reason');
  requireText(evidenceRef, 'evidenceRef');
  const h = getHandoff(book, handoffId);
  if (h.state !== 'pending') throw new Error(`handoff ${handoffId} is ${h.state}, not pending`);
  if (rejectedBy !== h.toHolder) {
    throw new Error(`only receiver ${h.toHolder} may reject, not ${rejectedBy}`);
  }
  checkAt(h, rejectedAt, 'rejectedAt');
  h.state = 'rejected';
  h.closedAt = rejectedAt;
  h.closedBy = rejectedBy;
  h.closeReason = reason;
  h.closeEvidenceRef = evidenceRef;
  return h;
}

/** 完成只许接收方回读摘要全等+证据;对不上恒挡,owner 不翻。 */
export function completeHandoff(
  book: AutoAcquireHandoffBook,
  handoffId: string, completedBy: string, readbackDigest: string,
  completedAt: string, evidenceRef: string,
): AutoAcquireHandoff {
  requireEnabled(book);
  requireText(evidenceRef, 'evidenceRef');
  requireDigest(readbackDigest, 'readbackDigest');
  const h = getHandoff(book, handoffId);
  if (h.state !== 'accepted') throw new Error(`handoff ${handoffId} is ${h.state}, not accepted`);
  if (completedBy !== h.toHolder) {
    throw new Error(`only receiver ${h.toHolder} may complete, not ${completedBy}`);
  }
  const atMs = checkAt(h, completedAt, 'completedAt');
  if (atMs < Date.parse(h.acceptedAt as string)) throw new Error('completedAt before acceptedAt');
  if (readbackDigest.toLowerCase() !== h.stateDigest) {
    throw new Error(`handoff ${handoffId} readback digest mismatch, owner unchanged`);
  }
  h.state = 'completed';
  h.completedAt = completedAt;
  h.readbackDigest = readbackDigest.toLowerCase();
  h.completeEvidenceRef = evidenceRef;
  book.ownerByResource.set(h.resourceId, h.toHolder);
  return h;
}

/** 取消只许发起方或 commander 带理由+证据;已接受的不可单方取消。 */
export function cancelHandoff(
  book: AutoAcquireHandoffBook,
  handoffId: string, cancelledBy: string, reason: string,
  cancelledAt: string, evidenceRef: string,
): AutoAcquireHandoff {
  requireEnabled(book);
  requireText(reason, 'reason');
  requireText(evidenceRef, 'evidenceRef');
  const h = getHandoff(book, handoffId);
  if (h.state !== 'pending') throw new Error(`handoff ${handoffId} is ${h.state}, not pending`);
  if (cancelledBy !== h.initiatedBy && cancelledBy !== 'commander') {
    throw new Error('only initiator or commander may cancel a handoff');
  }
  checkAt(h, cancelledAt, 'cancelledAt');
  h.state = 'cancelled';
  h.closedAt = cancelledAt;
  h.closedBy = cancelledBy;
  h.closeReason = reason;
  h.closeEvidenceRef = evidenceRef;
  return h;
}

/** 只读判读:此刻资源现任负责席与未终态交接。 */
export function checkHandoff(
  book: AutoAcquireHandoffBook, resourceId: string,
): { owner: string | null; openHandoffId: string | null; openState: AutoAcquireHandoffState | null } {
  let open: AutoAcquireHandoff | null = null;
  for (const h of book.handoffs.values()) {
    if (h.resourceId === resourceId && (h.state === 'pending' || h.state === 'accepted')) open = h;
  }
  return {
    owner: book.ownerByResource.get(resourceId) ?? null,
    openHandoffId: open?.handoffId ?? null,
    openState: open?.state ?? null,
  };
}

export function summarizeHandoff(
  book: AutoAcquireHandoffBook, nowIso: string, expectedResources?: string[],
): AutoAcquireHandoffSummary {
  const nowMs = parseTime(nowIso, 'now');
  const byState: Record<AutoAcquireHandoffState, number> = {
    pending: 0, accepted: 0, completed: 0, rejected: 0, cancelled: 0,
  };
  const pending: AutoAcquireHandoffSummary['pending'] = [];
  const inTransition: AutoAcquireHandoffSummary['inTransition'] = [];
  const overdue: AutoAcquireHandoffSummary['overdue'] = [];
  const rejected: AutoAcquireHandoffSummary['rejected'] = [];
  const futureDated: string[] = [];
  for (const h of book.handoffs.values()) {
    byState[h.state] += 1;
    if (Date.parse(h.initiatedAt) > nowMs) futureDated.push(h.handoffId);
    if (h.state === 'pending') {
      pending.push({
        handoffId: h.handoffId, resourceId: h.resourceId,
        fromHolder: h.fromHolder, toHolder: h.toHolder, deadlineAt: h.deadlineAt,
      });
      if (nowMs > Date.parse(h.deadlineAt)) {
        overdue.push({
          handoffId: h.handoffId, resourceId: h.resourceId,
          toHolder: h.toHolder, deadlineAt: h.deadlineAt,
        });
      }
    }
    if (h.state === 'accepted') {
      inTransition.push({
        handoffId: h.handoffId, resourceId: h.resourceId,
        fromHolder: h.fromHolder, toHolder: h.toHolder,
        acceptedAt: h.acceptedAt as string,
      });
    }
    if (h.state === 'rejected') {
      rejected.push({
        handoffId: h.handoffId, resourceId: h.resourceId,
        fromHolder: h.fromHolder, toHolder: h.toHolder,
      });
    }
  }
  const expected = expectedResources ?? [];
  const uncovered = expected.filter((r) => !book.ownerByResource.has(r));
  const coverageRate = expected.length === 0
    ? null
    : (expected.length - uncovered.length) / expected.length;
  const passed = book.enabled
    && book.handoffs.size > 0
    && pending.length === 0
    && inTransition.length === 0
    && overdue.length === 0
    && futureDated.length === 0
    && uncovered.length === 0;
  return {
    totalHandoffs: book.handoffs.size,
    registeredResources: book.ownerByResource.size,
    byState,
    owners: [...book.ownerByResource.entries()].map(([resourceId, owner]) => ({ resourceId, owner })),
    pending,
    inTransition,
    overdue,
    rejected,
    futureDated,
    uncovered,
    coverageRate,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertHandoffPassed(
  book: AutoAcquireHandoffBook, nowIso: string, expectedResources?: string[],
): AutoAcquireHandoffSummary {
  const s = summarizeHandoff(book, nowIso, expectedResources);
  if (!s.passed) {
    throw new Error(
      `handoff book not passed: total=${s.totalHandoffs} `
      + `pending=${s.pending.map((r) => r.handoffId).join(',')} `
      + `inTransition=${s.inTransition.map((r) => r.handoffId).join(',')} `
      + `overdue=${s.overdue.map((r) => r.handoffId).join(',')} `
      + `uncovered=${s.uncovered.join(',')}`,
    );
  }
  return s;
}
