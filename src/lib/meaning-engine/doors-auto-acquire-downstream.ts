// 数据源自动化获取下游确认口径 · 新功能片 (liudi-new-s5w177-1225)
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收)
//
// 与放行片(release)/栅栏片(fencing)/幂等片(idempotency)/管线回执片
// (pipeline-run-receipt)的分工:放行管批准下行决定(downstreamDelivered
// 恒 false),栅栏管写入侧令牌高水位,幂等管重复提交只生效一次,管线回执
// 管日跑五槽;本片管下行之后各下游目标逐个确认收到——没确认不算送达,
// 自报送达不采信。确认≠已入湖消费≠已送达用户≠闭环:
// - 下行批绑死:handoffId+sourceId+runId+batchDigest(64位)+doorCount+
//   recordCount+放行人+放行时刻+应确认目标清单;摘要坏/门数记录数坏/
//   目标空或清单外/重复目标逐件抛。同源同轮同摘要重复登记抛,不双记。
//   登记时自报全部已确认(claimedAllConfirmed)直接抛,完成由确认账判。
// - 目标五类固定登记:lake/queue/catalog/registry/bus,类外不自创;
//   每批应确认目标由登记方给子集,未列目标不冒充已确认也不计分母。
// - 逐目标确认须证据:确认人+时刻+证据+收到记录数+收到摘要五齐;
//   确认人不得是放行人(自确认不采信),确认不得早于放行时刻。
//   摘要与批摘要不一致逐目标点名 digestMismatches,不计已确认;
//   收到数少于批记录数判 partial 并报缺口,多于判 overcount 逐件点名,
//   两者都不计已确认,不拿部分收到冒充全批送达。
// - 拒绝留痕可再确认:目标拒绝须理由+证据,逐件点名恒挡通过;拒绝后
//   可再确认(留尝试次数),已确认目标再确认抛不双计。确认尝试全账
//   幂等键唯一,重复抛。
// - 确认窗有界:窗长可配(默认24小时口径起点);窗内未确认列 pending,
//   过窗未确认列 overdue 逐目标点名;过窗才到的确认照记但列
//   lateConfirmations 恒挡通过,不假装按时送达。未来时刻确认汇总
//   点名 futureConfirmations 恒挡。
// - 状态判读:全目标确认齐且无迟到/未来判 confirmed;有拒绝判
//   rejected;有过窗未确认判 overdue;有部分收到判 partial;其余
//   awaiting。覆盖对账:注入应下行源清单,未登记者逐项点名 uncovered,
//   分母未注入/为零覆盖率恒 null;空账恒不通过,passed 须全批
//   confirmed 且无未覆盖,不拿部分确认冒充全批送达。
// - 默认关 fail-closed:enabled 默认 false,关着登记/确认/拒绝直接抛,
//   只读判读 confirmedTargets 照常出数但 passed 恒 false、断言抛。
//   本片纯内存口径模型,不真跑、不真下行、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进确认判定。

export type AutoAcquireDownstreamTarget = 'lake' | 'queue' | 'catalog' | 'registry' | 'bus';

export type AutoAcquireDownstreamState =
  | 'awaiting' | 'partial' | 'rejected' | 'overdue' | 'confirmed';

export interface AutoAcquireDownstreamHandoffInput {
  handoffId: string;
  sourceId: string;
  runId: string;
  /** 批摘要:64 位小写 sha256 形。 */
  batchDigest: string;
  doorCount: number;
  recordCount: number;
  releasedBy: string;
  releasedAt: string;
  expectedTargets: AutoAcquireDownstreamTarget[];
  evidenceRef: string;
  /** 登记时自报全部已确认:直接抛,完成由确认账判。 */
  claimedAllConfirmed?: boolean;
}

export interface AutoAcquireDownstreamConfirmation {
  target: AutoAcquireDownstreamTarget;
  confirmedBy: string;
  at: string;
  evidenceRef: string;
  receivedRecordCount: number;
  receivedDigest: string;
  idempotencyKey: string;
}

export interface AutoAcquireDownstreamRejection {
  target: AutoAcquireDownstreamTarget;
  rejectedBy: string;
  at: string;
  reason: string;
  evidenceRef: string;
  idempotencyKey: string;
}

export interface AutoAcquireDownstreamTargetRecord {
  target: AutoAcquireDownstreamTarget;
  status: 'pending' | 'confirmed' | 'partial' | 'overcount' | 'digest-mismatch' | 'rejected';
  attempts: number;
  confirmedAt: string | null;
  confirmedBy: string | null;
  receivedRecordCount: number | null;
  /** partial 时缺口数,其余 null 不垫。 */
  shortfall: number | null;
  late: boolean;
  lastRejectionReason: string | null;
}

export interface AutoAcquireDownstreamHandoff extends Omit<
  AutoAcquireDownstreamHandoffInput, 'claimedAllConfirmed'
> {
  targets: Map<AutoAcquireDownstreamTarget, AutoAcquireDownstreamTargetRecord>;
}

export interface AutoAcquireDownstreamBook {
  enabled: boolean;
  handoffs: Map<string, AutoAcquireDownstreamHandoff>;
  usedKeys: Set<string>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireDownstreamSummary {
  totalHandoffs: number;
  byState: Record<AutoAcquireDownstreamState, number>;
  /** 每批状态与已确认/应确认目标数,一处可查。 */
  handoffs: {
    handoffId: string; sourceId: string; state: AutoAcquireDownstreamState;
    confirmedTargets: number; expectedTargets: number;
  }[];
  /** 未确认目标逐件点名(pending/partial/overcount/摘要不符/拒绝分列)。 */
  pendingTargets: { handoffId: string; target: AutoAcquireDownstreamTarget }[];
  partialTargets: { handoffId: string; target: AutoAcquireDownstreamTarget; shortfall: number }[];
  overcountTargets: { handoffId: string; target: AutoAcquireDownstreamTarget; receivedRecordCount: number; recordCount: number }[];
  digestMismatches: { handoffId: string; target: AutoAcquireDownstreamTarget }[];
  rejectedTargets: { handoffId: string; target: AutoAcquireDownstreamTarget; reason: string | null }[];
  overdueTargets: { handoffId: string; target: AutoAcquireDownstreamTarget }[];
  lateConfirmations: { handoffId: string; target: AutoAcquireDownstreamTarget; confirmedAt: string }[];
  futureConfirmations: { handoffId: string; target: AutoAcquireDownstreamTarget; confirmedAt: string }[];
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const TARGETS: AutoAcquireDownstreamTarget[] = ['lake', 'queue', 'catalog', 'registry', 'bus'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (!v || Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}
function need(v: string, field: string): string {
  if (!v || !v.trim()) throw new Error(`missing ${field}`);
  return v;
}
function assertEnabled(book: AutoAcquireDownstreamBook): void {
  if (!book.enabled) throw new Error('auto-acquire downstream disabled (default off)');
}
function getHandoff(book: AutoAcquireDownstreamBook, handoffId: string): AutoAcquireDownstreamHandoff {
  const h = book.handoffs.get(handoffId);
  if (!h) throw new Error(`unknown handoff ${handoffId} (unregistered handoff cannot be confirmed)`);
  return h;
}
function getTarget(
  h: AutoAcquireDownstreamHandoff, target: AutoAcquireDownstreamTarget,
): AutoAcquireDownstreamTargetRecord {
  if (!TARGETS.includes(target)) throw new Error(`bad target ${target}`);
  const t = h.targets.get(target);
  if (!t) throw new Error(`target ${target} not expected for handoff ${h.handoffId}`);
  return t;
}
function claimKey(book: AutoAcquireDownstreamBook, key: string): void {
  need(key, 'idempotencyKey');
  if (book.usedKeys.has(key)) throw new Error(`duplicate idempotencyKey ${key}`);
  book.usedKeys.add(key);
}

export function createAutoAcquireDownstreamBook(enabled = false): AutoAcquireDownstreamBook {
  return {
    enabled, handoffs: new Map(), usedKeys: new Set(),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function registerDownstreamHandoff(
  book: AutoAcquireDownstreamBook, input: AutoAcquireDownstreamHandoffInput,
): AutoAcquireDownstreamHandoff {
  assertEnabled(book);
  need(input.handoffId, 'handoffId'); need(input.sourceId, 'sourceId');
  need(input.runId, 'runId'); need(input.releasedBy, 'releasedBy');
  need(input.evidenceRef, 'evidenceRef');
  if (!DIGEST_RE.test(input.batchDigest)) throw new Error('bad batchDigest (64-hex required)');
  if (!Number.isInteger(input.doorCount) || input.doorCount < 1) throw new Error('bad doorCount');
  if (!Number.isInteger(input.recordCount) || input.recordCount < 0) throw new Error('bad recordCount');
  parseTime(input.releasedAt, 'releasedAt');
  if (input.claimedAllConfirmed) {
    throw new Error('claimedAllConfirmed not accepted (confirmation book decides)');
  }
  if (!Array.isArray(input.expectedTargets) || input.expectedTargets.length === 0) {
    throw new Error('expectedTargets must be non-empty');
  }
  const seen = new Set<string>();
  for (const t of input.expectedTargets) {
    if (!TARGETS.includes(t)) throw new Error(`bad target ${t}`);
    if (seen.has(t)) throw new Error(`duplicate target ${t}`);
    seen.add(t);
  }
  if (book.handoffs.has(input.handoffId)) throw new Error(`duplicate handoffId ${input.handoffId}`);
  for (const h of book.handoffs.values()) {
    if (h.sourceId === input.sourceId && h.runId === input.runId
      && h.batchDigest === input.batchDigest) {
      throw new Error('same source/run/digest already registered (no double handoff)');
    }
  }
  const targets = new Map<AutoAcquireDownstreamTarget, AutoAcquireDownstreamTargetRecord>();
  for (const t of input.expectedTargets) {
    targets.set(t, {
      target: t, status: 'pending', attempts: 0, confirmedAt: null,
      confirmedBy: null, receivedRecordCount: null, shortfall: null,
      late: false, lastRejectionReason: null,
    });
  }
  const handoff: AutoAcquireDownstreamHandoff = {
    handoffId: input.handoffId, sourceId: input.sourceId, runId: input.runId,
    batchDigest: input.batchDigest, doorCount: input.doorCount,
    recordCount: input.recordCount, releasedBy: input.releasedBy,
    releasedAt: input.releasedAt, expectedTargets: [...input.expectedTargets],
    evidenceRef: input.evidenceRef, targets,
  };
  book.handoffs.set(input.handoffId, handoff);
  return handoff;
}

export function confirmDownstreamTarget(
  book: AutoAcquireDownstreamBook, handoffId: string,
  confirmation: AutoAcquireDownstreamConfirmation,
  options?: { confirmWindowHours?: number },
): AutoAcquireDownstreamTargetRecord {
  assertEnabled(book);
  const h = getHandoff(book, handoffId);
  const t = getTarget(h, confirmation.target);
  need(confirmation.confirmedBy, 'confirmedBy');
  need(confirmation.evidenceRef, 'evidenceRef');
  if (!DIGEST_RE.test(confirmation.receivedDigest)) {
    throw new Error('bad receivedDigest (64-hex required)');
  }
  if (!Number.isInteger(confirmation.receivedRecordCount)
    || confirmation.receivedRecordCount < 0) {
    throw new Error('bad receivedRecordCount');
  }
  const atMs = parseTime(confirmation.at, 'at');
  if (atMs < parseTime(h.releasedAt, 'releasedAt')) {
    throw new Error('confirmation before handoff released');
  }
  if (confirmation.confirmedBy === h.releasedBy) {
    throw new Error('self-confirmation not accepted (confirmer must not be releaser)');
  }
  if (t.status === 'confirmed') {
    throw new Error(`target ${confirmation.target} already confirmed (no double count)`);
  }
  const windowHours = options?.confirmWindowHours ?? 24;
  if (!(windowHours > 0)) throw new Error('bad confirmWindowHours');
  claimKey(book, confirmation.idempotencyKey);
  t.attempts++;
  t.receivedRecordCount = confirmation.receivedRecordCount;
  t.shortfall = null;
  if (confirmation.receivedDigest !== h.batchDigest) {
    t.status = 'digest-mismatch';
    return t;
  }
  if (confirmation.receivedRecordCount < h.recordCount) {
    t.status = 'partial';
    t.shortfall = h.recordCount - confirmation.receivedRecordCount;
    return t;
  }
  if (confirmation.receivedRecordCount > h.recordCount) {
    t.status = 'overcount';
    return t;
  }
  t.status = 'confirmed';
  t.confirmedAt = confirmation.at;
  t.confirmedBy = confirmation.confirmedBy;
  t.late = atMs > parseTime(h.releasedAt, 'releasedAt') + windowHours * 3600_000;
  return t;
}

export function rejectDownstreamTarget(
  book: AutoAcquireDownstreamBook, handoffId: string,
  rejection: AutoAcquireDownstreamRejection,
): AutoAcquireDownstreamTargetRecord {
  assertEnabled(book);
  const h = getHandoff(book, handoffId);
  const t = getTarget(h, rejection.target);
  need(rejection.rejectedBy, 'rejectedBy');
  need(rejection.reason, 'reason'); need(rejection.evidenceRef, 'evidenceRef');
  const atMs = parseTime(rejection.at, 'at');
  if (atMs < parseTime(h.releasedAt, 'releasedAt')) {
    throw new Error('rejection before handoff released');
  }
  if (t.status === 'confirmed') {
    throw new Error(`target ${rejection.target} already confirmed (cannot reject after confirm)`);
  }
  claimKey(book, rejection.idempotencyKey);
  t.attempts++;
  t.status = 'rejected';
  t.lastRejectionReason = rejection.reason;
  return t;
}

export function summarizeDownstream(
  book: AutoAcquireDownstreamBook, now: string,
  expectedSourceIds?: string[], options?: { confirmWindowHours?: number },
): AutoAcquireDownstreamSummary {
  const nowMs = parseTime(now, 'now');
  const windowHours = options?.confirmWindowHours ?? 24;
  if (!(windowHours > 0)) throw new Error('bad confirmWindowHours');
  const byState: Record<AutoAcquireDownstreamState, number> = {
    awaiting: 0, partial: 0, rejected: 0, overdue: 0, confirmed: 0,
  };
  const handoffs: AutoAcquireDownstreamSummary['handoffs'] = [];
  const pendingTargets: AutoAcquireDownstreamSummary['pendingTargets'] = [];
  const partialTargets: AutoAcquireDownstreamSummary['partialTargets'] = [];
  const overcountTargets: AutoAcquireDownstreamSummary['overcountTargets'] = [];
  const digestMismatches: AutoAcquireDownstreamSummary['digestMismatches'] = [];
  const rejectedTargets: AutoAcquireDownstreamSummary['rejectedTargets'] = [];
  const overdueTargets: AutoAcquireDownstreamSummary['overdueTargets'] = [];
  const lateConfirmations: AutoAcquireDownstreamSummary['lateConfirmations'] = [];
  const futureConfirmations: AutoAcquireDownstreamSummary['futureConfirmations'] = [];
  for (const h of book.handoffs.values()) {
    const deadlineMs = parseTime(h.releasedAt, 'releasedAt') + windowHours * 3600_000;
    let confirmed = 0;
    let hasRejected = false;
    let hasOverdue = false;
    let hasPartial = false;
    for (const t of h.targets.values()) {
      if (t.status === 'confirmed') {
        confirmed++;
        if (t.late && t.confirmedAt) {
          lateConfirmations.push({
            handoffId: h.handoffId, target: t.target, confirmedAt: t.confirmedAt,
          });
        }
        if (t.confirmedAt && parseTime(t.confirmedAt, 'confirmedAt') > nowMs) {
          futureConfirmations.push({
            handoffId: h.handoffId, target: t.target, confirmedAt: t.confirmedAt,
          });
        }
        continue;
      }
      if (nowMs > deadlineMs) {
        hasOverdue = true;
        overdueTargets.push({ handoffId: h.handoffId, target: t.target });
      }
      if (t.status === 'pending') {
        pendingTargets.push({ handoffId: h.handoffId, target: t.target });
      } else if (t.status === 'partial') {
        hasPartial = true;
        partialTargets.push({
          handoffId: h.handoffId, target: t.target, shortfall: t.shortfall ?? 0,
        });
      } else if (t.status === 'overcount') {
        hasPartial = true;
        overcountTargets.push({
          handoffId: h.handoffId, target: t.target,
          receivedRecordCount: t.receivedRecordCount ?? 0, recordCount: h.recordCount,
        });
      } else if (t.status === 'digest-mismatch') {
        hasPartial = true;
        digestMismatches.push({ handoffId: h.handoffId, target: t.target });
      } else if (t.status === 'rejected') {
        hasRejected = true;
        rejectedTargets.push({
          handoffId: h.handoffId, target: t.target, reason: t.lastRejectionReason,
        });
      }
    }
    const allConfirmed = confirmed === h.targets.size;
    const state: AutoAcquireDownstreamState = allConfirmed
      ? 'confirmed'
      : hasRejected ? 'rejected'
        : hasOverdue ? 'overdue'
          : hasPartial ? 'partial' : 'awaiting';
    byState[state]++;
    handoffs.push({
      handoffId: h.handoffId, sourceId: h.sourceId, state,
      confirmedTargets: confirmed, expectedTargets: h.targets.size,
    });
  }
  let uncovered: string[] = [];
  let coverageRate: number | null = null;
  if (expectedSourceIds !== undefined) {
    const covered = new Set([...book.handoffs.values()].map((h) => h.sourceId));
    uncovered = expectedSourceIds.filter((id) => !covered.has(id));
    coverageRate = expectedSourceIds.length === 0
      ? null : (expectedSourceIds.length - uncovered.length) / expectedSourceIds.length;
  }
  const totalHandoffs = book.handoffs.size;
  const passed = book.enabled && totalHandoffs > 0
    && byState.confirmed === totalHandoffs
    && lateConfirmations.length === 0 && futureConfirmations.length === 0
    && uncovered.length === 0;
  return {
    totalHandoffs, byState, handoffs, pendingTargets, partialTargets,
    overcountTargets, digestMismatches, rejectedTargets, overdueTargets,
    lateConfirmations, futureConfirmations, uncovered, coverageRate, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertDownstreamPassed(
  book: AutoAcquireDownstreamBook, now: string,
  expectedSourceIds?: string[], options?: { confirmWindowHours?: number },
): AutoAcquireDownstreamSummary {
  const s = summarizeDownstream(book, now, expectedSourceIds, options);
  if (!s.passed) {
    throw new Error(`downstream not passed: handoffs=${s.totalHandoffs} confirmed=${s.byState.confirmed} pending=${s.pendingTargets.length} partial=${s.partialTargets.length} rejected=${s.rejectedTargets.length} overdue=${s.overdueTargets.length} late=${s.lateConfirmations.length} uncovered=${s.uncovered.length}`);
  }
  return s;
}
