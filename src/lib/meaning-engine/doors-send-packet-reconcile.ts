// 意义引擎释放包对账口径 · 真接线新功能片 (liudi-new-s3w142-1225, 2026-12-25)
//
// 建在释放包同步/复制/镜像片之上:同步管端点版本走到哪、
// 复制管增量应用到哪、镜像管全量逐门全等,本片管对账本身
// ——发出方账本与接收方账本逐门对不对平、差在哪几门、
// 差异有没有调查指针、净差会不会把逐门差异抵消藏住,
// 对平不等于已真发出:
// - 对账绑死包:每案须 reconcileCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+备包人+申请人+上游 go 引用
//   +同步引用;摘要变恒挡须重对账,无同步引用恒挡不许凭空
//   对账。声称已发出/已送达直接抛。
// - 两边账本逐门重算:发出方 senderEntries 与接收方
//   receiverEntries 逐 doorRef 对账——两边都有且摘要全等
//   matched;只有发出方 missing-in-receiver;只有接收方
//   missing-in-sender;两边都有摘要不等 digest-mismatch。
//   同侧重复门 duplicate-entry 逐件点名。任一边账本未注入
//   (null) 恒挡 ledger-not-injected 不垫判定——没账本不许
//   报对平。条目摘要缺失/坏格式逐件点名,标签冒充权限/
//   credential 恒挡——对账不放行,权限走会员系统接总线接口。
// - 差异有账:任一差异门无 investigateRef 判 unhandled-
//   difference 恒挡;有调查指针仍报 differences-open 警告,
//   不冒充已对平。差异占比=差异门/并集门数,分母零恒 null;
//   maxDifferenceRatio 未注入恒 null 不判定,超限 difference-
//   excess 点名。
// - 总账分开报:净差 netDifference=发出方门数-接收方门数,
//   逐门差异数 grossDifferences 单列——正负相抵净差为零
//   照样 differences-open,净差藏不住逐门差异。声明三总数
//   (发出/接收/matched) 注入逐数对版,未注入恒 null。
// - 来源分账:对账人不得是备包人,须时刻+证据不得未来;
//   high/critical 核对账人独立。结果有效期必填,过期
//   reconcile-expired 恒挡须重对账,临近 dueSoon。重对账
//   有界:须上一对账引用+成因,次数封顶可配。partial 剩余
//   如实报整批恒不通过;幂等唯一、同包一笔未终态;生效未
//   到 awaiting-effective,异议恒挡,取代/召回 moot,
//   空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读
//   照常、reconcileClear 恒空、passed 恒 false、断言抛。
//   对账 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册对账案 0 个,真数未翻。
// 本片只判读释放包对账案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketReconcilePriority = 'normal' | 'high' | 'critical';
export type SendPacketReReconcileCause =
  | 'ledger-update'
  | 'difference-resolved'
  | 'content-change'
  | 'commander-order';

export interface SendPacketReconcileConfig {
  enabled: boolean;
  maxEntries: number;
  maxLedgerEntries: number;
  maxReReconciles: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_RECONCILE_CONFIG: SendPacketReconcileConfig = {
  enabled: false,
  maxEntries: 500,
  maxLedgerEntries: 512,
  maxReReconciles: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_RECONCILE_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:48:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  reconcileClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketLedgerEntry {
  doorRef: string;
  /** 本门内容摘要;两边全等才算 matched。 */
  digest?: string | null;
  /** 条目标签;冒充权限/凭证恒挡。 */
  entryLabel?: string | null;
  /** 差异调查指针;差异门无此引用恒挡。 */
  investigateRef?: string | null;
}

export interface SendPacketReconcileCase {
  reconcileCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  syncRef?: string | null;
  priority: SendPacketReconcilePriority;
  /** 发出方账本;未注入(null)恒挡不垫。 */
  senderEntries?: SendPacketLedgerEntry[] | null;
  /** 接收方账本;未注入(null)恒挡不垫。 */
  receiverEntries?: SendPacketLedgerEntry[] | null;
  /** 差异占比上限;未注入恒 null 不判定。 */
  maxDifferenceRatio?: number | null;
  /** 声明三总数;未声明恒 null。 */
  declaredSenderCount?: number | null;
  declaredReceiverCount?: number | null;
  declaredMatchedCount?: number | null;
  reconciledBy: string;
  reconciledAt: string;
  reconcileEvidenceRef?: string | null;
  reconcileExpiresAt: string;
  verifierId?: string | null;
  reReconcileCount?: number;
  previousReconcileRef?: string | null;
  reReconcileCause?: SendPacketReReconcileCause | null;
  partial?: boolean;
  remainingCount?: number;
  effectiveAt?: string | null;
  objectionRef?: string | null;
  supersededByRef?: string | null;
  recalledRef?: string | null;
  idempotencyKey: string;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
}

export interface SendPacketReconcileResult {
  reconcileCaseId: string;
  packetRef: string;
  verdict: string;
  blockers: string[];
  warnings: string[];
  senderCount: number | null;
  receiverCount: number | null;
  matchedCount: number;
  grossDifferences: number;
  netDifference: number | null;
  differenceRatio: number | null;
  differenceDoorRefs: string[];
}

export interface SendPacketReconcileSummary {
  results: SendPacketReconcileResult[];
  reconcileClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}

export function summarizeSendPacketReconcile(
  cases: SendPacketReconcileCase[],
  now: string,
  config: SendPacketReconcileConfig = DEFAULT_SEND_PACKET_RECONCILE_CONFIG,
): SendPacketReconcileSummary {
  const nowMs = parseTime(now, 'now');
  if (cases.length > config.maxEntries) throw new Error('too many reconcile cases');
  const seenIdem = new Set<string>();
  const seenPacket = new Set<string>();
  const results: SendPacketReconcileResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`reconcile case ${c.reconcileCaseId} claims sent/delivered`);
    }
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('packet-digest-missing');
    if (c.currentDigest !== c.packetDigest) blockers.push('digest-changed');
    if (!c.goDecisionRef) blockers.push('go-ref-missing');
    if (!c.syncRef) blockers.push('sync-ref-missing');
    if (seenIdem.has(c.idempotencyKey)) blockers.push('idempotency-duplicate');
    seenIdem.add(c.idempotencyKey);
    if (seenPacket.has(c.packetRef)) blockers.push('packet-duplicate-open');
    seenPacket.add(c.packetRef);

    const sender = c.senderEntries ?? null;
    const receiver = c.receiverEntries ?? null;
    if (sender == null) blockers.push('sender-ledger-not-injected');
    if (receiver == null) blockers.push('receiver-ledger-not-injected');
    if ((sender?.length ?? 0) > config.maxLedgerEntries ||
        (receiver?.length ?? 0) > config.maxLedgerEntries) {
      blockers.push('too-many-ledger-entries');
    }

    const indexSide = (
      entries: SendPacketLedgerEntry[] | null,
      side: string,
    ): Map<string, SendPacketLedgerEntry> => {
      const map = new Map<string, SendPacketLedgerEntry>();
      for (const e of entries ?? []) {
        if (map.has(e.doorRef)) blockers.push(`duplicate-entry:${side}:${e.doorRef}`);
        else map.set(e.doorRef, e);
        if (!e.digest || !DIGEST_RE.test(e.digest)) {
          blockers.push(`entry-digest-missing:${side}:${e.doorRef}`);
        }
        const label = (e.entryLabel ?? '').toLowerCase();
        if (FORBIDDEN_LABELS.some((f) => label.includes(f)) ||
            FORBIDDEN_VALUES.some((f) => label.includes(f))) {
          blockers.push(`label-forbidden:${side}:${e.doorRef}`);
        }
      }
      return map;
    };
    const senderMap = indexSide(sender, 'sender');
    const receiverMap = indexSide(receiver, 'receiver');

    const differenceDoorRefs: string[] = [];
    let matchedCount = 0;
    if (sender != null && receiver != null) {
      const union = new Set([...senderMap.keys(), ...receiverMap.keys()]);
      for (const doorRef of union) {
        const s = senderMap.get(doorRef);
        const r = receiverMap.get(doorRef);
        let kind: string | null = null;
        if (s && !r) kind = 'missing-in-receiver';
        else if (!s && r) kind = 'missing-in-sender';
        else if (s && r && s.digest !== r.digest) kind = 'digest-mismatch';
        if (kind == null) {
          matchedCount += 1;
        } else {
          differenceDoorRefs.push(doorRef);
          blockers.push(`${kind}:${doorRef}`);
          const ref = s?.investigateRef ?? r?.investigateRef;
          if (!ref) blockers.push(`unhandled-difference:${doorRef}`);
          else warnings.push(`differences-open:${doorRef}`);
        }
      }
    }
    const grossDifferences = differenceDoorRefs.length;
    const unionCount = new Set([...senderMap.keys(), ...receiverMap.keys()]).size;
    const differenceRatio =
      sender != null && receiver != null && unionCount > 0
        ? grossDifferences / unionCount
        : null;
    if (c.maxDifferenceRatio != null && differenceRatio != null &&
        differenceRatio > c.maxDifferenceRatio) {
      blockers.push('difference-excess');
    }
    const senderCount = sender == null ? null : senderMap.size;
    const receiverCount = receiver == null ? null : receiverMap.size;
    const netDifference =
      senderCount != null && receiverCount != null ? senderCount - receiverCount : null;
    if (c.declaredSenderCount != null && c.declaredSenderCount !== senderCount) {
      blockers.push('declared-sender-mismatch');
    }
    if (c.declaredReceiverCount != null && c.declaredReceiverCount !== receiverCount) {
      blockers.push('declared-receiver-mismatch');
    }
    if (c.declaredMatchedCount != null && c.declaredMatchedCount !== matchedCount) {
      blockers.push('declared-matched-mismatch');
    }

    if (c.reconciledBy === c.preparedBy) blockers.push('self-reconcile');
    if (!c.reconcileEvidenceRef) blockers.push('evidence-missing');
    if (parseTime(c.reconciledAt, 'reconciledAt') > nowMs) blockers.push('reconciled-in-future');
    if ((c.priority === 'high' || c.priority === 'critical') &&
        (!c.verifierId || c.verifierId === c.reconciledBy || c.verifierId === c.preparedBy)) {
      blockers.push('verifier-not-independent');
    }
    const expMs = parseTime(c.reconcileExpiresAt, 'reconcileExpiresAt');
    if (expMs <= nowMs) blockers.push('reconcile-expired');
    else if (expMs - nowMs <= config.dueSoonHours * 3600_000) warnings.push('due-soon');
    const reCount = c.reReconcileCount ?? 0;
    if (reCount > config.maxReReconciles) blockers.push('re-reconcile-cap-exceeded');
    if (reCount > 0 && (!c.previousReconcileRef || !c.reReconcileCause)) {
      blockers.push('re-reconcile-ref-or-cause-missing');
    }
    if (c.partial) blockers.push(`partial-remaining:${c.remainingCount ?? 'unknown'}`);
    if (c.effectiveAt && parseTime(c.effectiveAt, 'effectiveAt') > nowMs) {
      blockers.push('awaiting-effective');
    }
    if (c.objectionRef) blockers.push('objection-open');
    let verdict = 'reconcile-ready';
    if (c.supersededByRef || c.recalledRef) verdict = 'moot';
    else if (blockers.length > 0) verdict = 'reconcile-blocked';
    if (verdict === 'moot') blockers.push('moot');
    return {
      reconcileCaseId: c.reconcileCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      warnings,
      senderCount,
      receiverCount,
      matchedCount,
      grossDifferences,
      netDifference,
      differenceRatio,
      differenceDoorRefs,
    };
  });
  if (cases.length === 0) {
    return {
      results, reconcileClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = config.enabled
    ? results.filter((r) => r.verdict === 'reconcile-ready').map((r) => r.reconcileCaseId)
    : [];
  return {
    results,
    reconcileClear: clear,
    passed: clear.length === results.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketReconcileClear(
  summary: SendPacketReconcileSummary,
): void {
  if (!summary.passed) throw new Error('send packet reconcile not clear');
}
