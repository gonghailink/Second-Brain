// 数据源自动化获取栅栏口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w172-1225)
//
// 与租约片(lease)/续跑片(resume)/并发片(concurrency)的分工:租约管谁
// 持有、令牌怎么发,续跑管中断后怎么续,并发管在飞名额;本片管下游写入侧
// 的栅栏本身——落湖/入队/目录卡/注册表等写入面只认见过的最高令牌
// (高水位),旧执行者哪怕还以为自己持有租约,拿旧令牌回来写也恒被拒。
// 栅栏拒写≠已抓取≠已送达≠闭环:
// - 高水位只进不退:每受栅资源记 highWaterToken;写入令牌小于高水位恒拒
//   并逐笔点名 staleWrites(写者/令牌/当时高水位),不静默吞、不覆盖新账。
// - 等令牌只认原持有者:令牌等于高水位时只许上次被接受的同一持有者续写,
//   他人拿同号令牌写恒拒(token-reuse),防令牌被抄走冒写。
// - 高令牌接管留痕:令牌大于高水位接受并抬高水位;持有者变更记
//   holderTransitions;令牌跳号(中间号没见过)逐笔报 tokenGap,不假装
//   中间轮次写过——跳号可能是中间轮次没写成,如实报不垫账。
// - 主动栅出(fence-out):指挥官带理由+证据可把高水位抬到指定更高号
//   (至少当前+1),当场废掉现持有者及其以下全部令牌,不等租约自然过期;
//   非指挥官栅出抛,抬号不高于现水位抛。栅出留痕不删账。
// - 幂等防双写:writeId 与 idempotencyKey 全账唯一,重复抛;被拒写入也
//   占键,防换个说法重放同一笔。证据必填,无证据不登记不接受。
// - 时刻不倒退:被接受写入时刻不得早于该资源上次被接受时刻,倒退抛;
//   未来时刻以调用方注入 now 核对(汇总时点名 futureWrites)。
// - 迁移起点须批准:资源登记默认高水位 0;带初始高水位(>0)登记须指挥官
//   批准证据,不许悄悄把水位抬高把在飞写入全栅掉。
// - 覆盖对账:调用方注入应受栅资源清单,未登记者逐项点名 uncovered,
//   分母未注入/为零覆盖率恒 null;空账恒不通过。passed 认栅栏完好:
//   每资源至少一笔被接受、无未覆盖;被拒旧写是栅栏在工作,如实点名
//   不算失败,但也不冒充没发生过。
// - 默认关 fail-closed:enabled 默认 false,关着登记/写入/栅出直接抛,
//   只读核对 wouldAccept 恒 false,汇总只读出数但 passed 恒 false。
//   本片纯内存口径模型,不真跑、不真写、不碰 D1、不推仓。令牌是本账内
//   序号口径,不冒充分布式共识或下游真栅栏已装。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进栅栏判定。

export type AutoAcquireFenceSinkKind = 'lake' | 'queue' | 'catalog' | 'registry';

export type AutoAcquireFenceRejectReason = 'stale-token' | 'token-reuse';

export interface AutoAcquireFencedResourceInput {
  resourceId: string;
  sourceId: string;
  owner: string;
  sinkKind: AutoAcquireFenceSinkKind;
  registeredAt: string;
  evidenceRef: string;
  /** 迁移登记的初始高水位(默认 0);>0 须指挥官批准证据。 */
  initialHighWaterToken?: number;
  initialApprovedBy?: string;
  initialApprovalRef?: string;
}

export interface AutoAcquireFenceWrite {
  writeId: string;
  holder: string;
  fencingToken: number;
  idempotencyKey: string;
  at: string;
  evidenceRef: string;
}

export interface AutoAcquireFenceAcceptedWrite extends AutoAcquireFenceWrite {
  /** 本笔令牌与此前高水位之间跳过的号数(0=连号)。 */
  tokenGap: number;
  previousHolder: string | null;
}

export interface AutoAcquireFenceRejectedWrite extends AutoAcquireFenceWrite {
  reason: AutoAcquireFenceRejectReason;
  highWaterTokenAtReject: number;
}

export interface AutoAcquireFenceOutRecord {
  by: string;
  reason: string;
  evidenceRef: string;
  at: string;
  raisedFromToken: number;
  raisedToToken: number;
  fencedOutHolder: string | null;
}

export interface AutoAcquireFencedResource extends Omit<
  AutoAcquireFencedResourceInput, 'initialHighWaterToken' | 'initialApprovedBy' | 'initialApprovalRef'
> {
  highWaterToken: number;
  currentHolder: string | null;
  acceptedWrites: AutoAcquireFenceAcceptedWrite[];
  rejectedWrites: AutoAcquireFenceRejectedWrite[];
  fenceOuts: AutoAcquireFenceOutRecord[];
  lastAcceptedAt: string | null;
}

export interface AutoAcquireFencingBook {
  enabled: boolean;
  resources: Map<string, AutoAcquireFencedResource>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireFenceDecision {
  accepted: boolean;
  reason: AutoAcquireFenceRejectReason | null;
  resourceId: string;
  writeId: string;
  fencingToken: number;
  highWaterToken: number;
  tokenGap: number;
}

export interface AutoAcquireFencingSummary {
  totalResources: number;
  totalAcceptedWrites: number;
  totalRejectedWrites: number;
  bySinkKind: Record<AutoAcquireFenceSinkKind, number>;
  /** 每资源当前高水位与持有者,一处可查。 */
  highWater: { resourceId: string; highWaterToken: number; currentHolder: string | null }[];
  /** 被拒旧写逐笔点名(栅栏在工作的证据,不静默吞)。 */
  staleWrites: { resourceId: string; writeId: string; holder: string; fencingToken: number; highWaterTokenAtReject: number; reason: AutoAcquireFenceRejectReason }[];
  /** 跳号写入逐笔点名。 */
  tokenGaps: { resourceId: string; writeId: string; fencingToken: number; tokenGap: number }[];
  /** 持有者变更逐笔点名。 */
  holderTransitions: { resourceId: string; writeId: string; from: string; to: string; fencingToken: number }[];
  /** 被主动栅出的资源逐项点名。 */
  fencedOut: { resourceId: string; raisedToToken: number; fencedOutHolder: string | null }[];
  /** 登记了却一笔被接受写入都没有的资源逐项点名。 */
  noAcceptedWrite: string[];
  /** 写入时刻晚于注入 now 的逐笔点名。 */
  futureWrites: { resourceId: string; writeId: string; at: string }[];
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const SINK_KINDS: AutoAcquireFenceSinkKind[] = ['lake', 'queue', 'catalog', 'registry'];

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (!v || Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}
function need(v: string, field: string): string {
  if (!v || !v.trim()) throw new Error(`missing ${field}`);
  return v;
}
function assertEnabled(book: AutoAcquireFencingBook): void {
  if (!book.enabled) throw new Error('auto-acquire fencing disabled (default off)');
}
function getResource(book: AutoAcquireFencingBook, resourceId: string): AutoAcquireFencedResource {
  const r = book.resources.get(resourceId);
  if (!r) throw new Error(`unknown fenced resource ${resourceId} (unregistered sink is not fenced)`);
  return r;
}
function checkToken(token: number): void {
  if (!Number.isInteger(token) || token < 1) throw new Error(`bad fencingToken ${token}`);
}

export function createAutoAcquireFencingBook(enabled = false): AutoAcquireFencingBook {
  return { enabled, resources: new Map(), delivered: false, accepted: false, price: null, chainClosed: false };
}

export function registerFencedResource(
  book: AutoAcquireFencingBook, input: AutoAcquireFencedResourceInput,
): AutoAcquireFencedResource {
  assertEnabled(book);
  need(input.resourceId, 'resourceId'); need(input.sourceId, 'sourceId');
  need(input.owner, 'owner'); need(input.evidenceRef, 'evidenceRef');
  if (!SINK_KINDS.includes(input.sinkKind)) throw new Error(`bad sinkKind ${input.sinkKind}`);
  parseTime(input.registeredAt, 'registeredAt');
  const initial = input.initialHighWaterToken ?? 0;
  if (!Number.isInteger(initial) || initial < 0) throw new Error('bad initialHighWaterToken');
  if (initial > 0) {
    if (input.initialApprovedBy !== 'commander' || !input.initialApprovalRef?.trim()) {
      throw new Error('initial high-water above 0 requires commander approval with evidence');
    }
  }
  if (book.resources.has(input.resourceId)) {
    throw new Error(`resource ${input.resourceId} already registered (high-water must not reset)`);
  }
  const resource: AutoAcquireFencedResource = {
    resourceId: input.resourceId, sourceId: input.sourceId, owner: input.owner,
    sinkKind: input.sinkKind, registeredAt: input.registeredAt, evidenceRef: input.evidenceRef,
    highWaterToken: initial, currentHolder: null,
    acceptedWrites: [], rejectedWrites: [], fenceOuts: [], lastAcceptedAt: null,
  };
  book.resources.set(input.resourceId, resource);
  return resource;
}

/** 只读核对:这笔写入现在来会不会被接受。关着恒 false,不登记不改水位。 */
export function wouldAcceptFenceWrite(
  book: AutoAcquireFencingBook, resourceId: string, holder: string, fencingToken: number,
): boolean {
  if (!book.enabled) return false;
  const r = getResource(book, resourceId);
  checkToken(fencingToken);
  if (fencingToken > r.highWaterToken) return true;
  if (fencingToken === r.highWaterToken) return holder === r.currentHolder;
  return false;
}

export function presentFenceWrite(
  book: AutoAcquireFencingBook, resourceId: string, write: AutoAcquireFenceWrite,
): AutoAcquireFenceDecision {
  assertEnabled(book);
  const r = getResource(book, resourceId);
  need(write.writeId, 'writeId'); need(write.holder, 'holder');
  need(write.idempotencyKey, 'idempotencyKey'); need(write.evidenceRef, 'evidenceRef');
  checkToken(write.fencingToken);
  const atMs = parseTime(write.at, 'at');
  if (atMs < parseTime(r.registeredAt, 'registeredAt')) throw new Error('write before resource registered');
  for (const res of book.resources.values()) {
    const all = [...res.acceptedWrites, ...res.rejectedWrites];
    if (all.some((w) => w.writeId === write.writeId)) throw new Error(`duplicate writeId ${write.writeId}`);
    if (all.some((w) => w.idempotencyKey === write.idempotencyKey)) {
      throw new Error(`duplicate idempotencyKey ${write.idempotencyKey}`);
    }
  }
  const reject = (reason: AutoAcquireFenceRejectReason): AutoAcquireFenceDecision => {
    r.rejectedWrites.push({ ...write, reason, highWaterTokenAtReject: r.highWaterToken });
    return {
      accepted: false, reason, resourceId, writeId: write.writeId,
      fencingToken: write.fencingToken, highWaterToken: r.highWaterToken, tokenGap: 0,
    };
  };
  if (write.fencingToken < r.highWaterToken) return reject('stale-token');
  if (write.fencingToken === r.highWaterToken && write.holder !== r.currentHolder) {
    return reject('token-reuse');
  }
  if (r.lastAcceptedAt !== null && atMs < parseTime(r.lastAcceptedAt, 'lastAcceptedAt')) {
    throw new Error('accepted write time goes backwards');
  }
  const tokenGap = write.fencingToken > r.highWaterToken
    ? write.fencingToken - r.highWaterToken - 1 : 0;
  const previousHolder = r.currentHolder;
  r.acceptedWrites.push({ ...write, tokenGap, previousHolder });
  r.highWaterToken = write.fencingToken;
  r.currentHolder = write.holder;
  r.lastAcceptedAt = write.at;
  return {
    accepted: true, reason: null, resourceId, writeId: write.writeId,
    fencingToken: write.fencingToken, highWaterToken: r.highWaterToken, tokenGap,
  };
}

/** 主动栅出:指挥官抬高水位,当场废掉现持有者及以下全部令牌。 */
export function fenceOutResource(
  book: AutoAcquireFencingBook, resourceId: string,
  input: { by: string; reason: string; evidenceRef: string; at: string; raiseToToken?: number },
): AutoAcquireFenceOutRecord {
  assertEnabled(book);
  const r = getResource(book, resourceId);
  need(input.reason, 'reason'); need(input.evidenceRef, 'evidenceRef');
  parseTime(input.at, 'at');
  if (input.by !== 'commander') throw new Error('fence-out requires commander');
  const raiseTo = input.raiseToToken ?? r.highWaterToken + 1;
  if (!Number.isInteger(raiseTo) || raiseTo <= r.highWaterToken) {
    throw new Error(`raiseToToken must exceed current high-water ${r.highWaterToken}`);
  }
  const record: AutoAcquireFenceOutRecord = {
    by: input.by, reason: input.reason, evidenceRef: input.evidenceRef, at: input.at,
    raisedFromToken: r.highWaterToken, raisedToToken: raiseTo, fencedOutHolder: r.currentHolder,
  };
  r.fenceOuts.push(record);
  r.highWaterToken = raiseTo;
  r.currentHolder = null;
  return record;
}

export function summarizeFencing(
  book: AutoAcquireFencingBook, now: string, expectedResourceIds?: string[],
): AutoAcquireFencingSummary {
  const nowMs = parseTime(now, 'now');
  const bySinkKind: Record<AutoAcquireFenceSinkKind, number> = {
    lake: 0, queue: 0, catalog: 0, registry: 0,
  };
  const highWater: AutoAcquireFencingSummary['highWater'] = [];
  const staleWrites: AutoAcquireFencingSummary['staleWrites'] = [];
  const tokenGaps: AutoAcquireFencingSummary['tokenGaps'] = [];
  const holderTransitions: AutoAcquireFencingSummary['holderTransitions'] = [];
  const fencedOut: AutoAcquireFencingSummary['fencedOut'] = [];
  const noAcceptedWrite: string[] = [];
  const futureWrites: AutoAcquireFencingSummary['futureWrites'] = [];
  let totalAcceptedWrites = 0;
  let totalRejectedWrites = 0;
  for (const r of book.resources.values()) {
    bySinkKind[r.sinkKind]++;
    highWater.push({
      resourceId: r.resourceId, highWaterToken: r.highWaterToken, currentHolder: r.currentHolder,
    });
    totalAcceptedWrites += r.acceptedWrites.length;
    totalRejectedWrites += r.rejectedWrites.length;
    if (r.acceptedWrites.length === 0) noAcceptedWrite.push(r.resourceId);
    for (const w of r.rejectedWrites) {
      staleWrites.push({
        resourceId: r.resourceId, writeId: w.writeId, holder: w.holder,
        fencingToken: w.fencingToken, highWaterTokenAtReject: w.highWaterTokenAtReject,
        reason: w.reason,
      });
    }
    for (const w of r.acceptedWrites) {
      if (w.tokenGap > 0) {
        tokenGaps.push({
          resourceId: r.resourceId, writeId: w.writeId,
          fencingToken: w.fencingToken, tokenGap: w.tokenGap,
        });
      }
      if (w.previousHolder !== null && w.previousHolder !== w.holder) {
        holderTransitions.push({
          resourceId: r.resourceId, writeId: w.writeId,
          from: w.previousHolder, to: w.holder, fencingToken: w.fencingToken,
        });
      }
      if (parseTime(w.at, 'at') > nowMs) {
        futureWrites.push({ resourceId: r.resourceId, writeId: w.writeId, at: w.at });
      }
    }
    for (const f of r.fenceOuts) {
      fencedOut.push({
        resourceId: r.resourceId, raisedToToken: f.raisedToToken,
        fencedOutHolder: f.fencedOutHolder,
      });
    }
  }
  let uncovered: string[] = [];
  let coverageRate: number | null = null;
  if (expectedResourceIds !== undefined) {
    uncovered = expectedResourceIds.filter((id) => !book.resources.has(id));
    coverageRate = expectedResourceIds.length === 0
      ? null : (expectedResourceIds.length - uncovered.length) / expectedResourceIds.length;
  }
  const totalResources = book.resources.size;
  const passed = book.enabled && totalResources > 0
    && noAcceptedWrite.length === 0 && uncovered.length === 0
    && futureWrites.length === 0;
  return {
    totalResources, totalAcceptedWrites, totalRejectedWrites, bySinkKind,
    highWater, staleWrites, tokenGaps, holderTransitions, fencedOut,
    noAcceptedWrite, futureWrites, uncovered, coverageRate, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertFencingPassed(
  book: AutoAcquireFencingBook, now: string, expectedResourceIds?: string[],
): AutoAcquireFencingSummary {
  const s = summarizeFencing(book, now, expectedResourceIds);
  if (!s.passed) {
    throw new Error(`fencing not passed: resources=${s.totalResources} accepted=${s.totalAcceptedWrites} rejected=${s.totalRejectedWrites} noAcceptedWrite=${s.noAcceptedWrite.length} uncovered=${s.uncovered.length} futureWrites=${s.futureWrites.length}`);
  }
  return s;
}
