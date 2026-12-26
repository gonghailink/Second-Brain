// 意义引擎释放包流水口径 · 真接线新功能片 (liudi-new-s3w144-1225, 2026-12-25)
//
// 建在释放包账本/对账/同步片之上:账本管条目余额与冲正、
// 对账管两边逐门对平、同步管端点版本,本片管事件流水本身
// ——偏移连不连续、水位推到哪、迟到事件藏没藏、回放游标
// 落后多少,记流水不等于已真发出:
// - 流水绑死包:每案须 journalCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+备包人+申请人+上游 go 引用
//   +账本引用;摘要变恒挡须重记流水,无账本引用恒挡不许
//   凭空开流水。声称已发出/已送达直接抛。
// - 事件只追加:offset 从 0 起连续唯一,缺号/重号逐件点名;
//   eventId 唯一。类别只认 created/validated/approved/held/
//   release-intent/checkpoint/correction,unknown 直接抛——
//   release-intent 只记放行意向,不冒充已真发出。标签冒充
//   权限/credential 恒挡。事件未注入(null)恒挡不垫判定。
// - 双时钟分开:occurredAt(发生)与 recordedAt(落流水)逐件
//   对版,recorded 早于 occurred 恒挡,任一未来恒挡;按
//   offset 发生时刻不得倒序。迟到 lag=recorded-occurred
//   逐件重算,上限未注入恒 null 不判定,注入超限逐件点名
//   late-event——迟到不许静默混进流水冒充准时。
// - 水位与游标:水位 watermarkOffset 须等于最大连续偏移
//   (缺号时水位停在缺口前),声明水位重算对版;检查点
//   checkpointOffset 不得超末偏移,未检查数如实报。回放
//   游标 consumerCursorOffset 未注入恒 null 不垫落后数,
//   注入则落后=末偏移-游标,游标超末偏移恒挡,落后上限
//   未注入不判定、超限点名 cursor-lag-excess。
// - 更正不删流水:correction 须 supersedesEventId 指向已
//   存在的非更正事件,只许更正一次,更正本身不许被更正;
//   被更正事件留流水明标 superseded,不静默消失。
// - 流水指纹:按 offset 序对规范串算 FNV-1a(明标不冒充
//   签名),声明指纹未注入恒 null 不垫,注入不符点名
//   journal-digest-mismatch。声明事件数/末偏移注入逐数
//   对版,未声明恒 null。
// - 来源分账:记流水人不得是备包人,须时刻+证据不得未来;
//   high/critical 核流水人独立。结果有效期必填,过期
//   journal-expired 恒挡须重记,临近 dueSoon。重记有界:
//   须上一流水引用+成因,次数封顶可配。partial 剩余如实
//   报整批恒不通过;幂等唯一、同包一笔未终态;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,
//   空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读
//   照常、journalClear 恒空、passed 恒 false、断言抛。
//   记流水 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册流水案 0 个,真数未翻。
// 本片只判读释放包流水案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketJournalPriority = 'normal' | 'high' | 'critical';
export type SendPacketJournalEventKind =
  | 'created'
  | 'validated'
  | 'approved'
  | 'held'
  | 'release-intent'
  | 'checkpoint'
  | 'correction';
export type SendPacketReJournalCause =
  | 'event-appended'
  | 'correction-posted'
  | 'content-change'
  | 'commander-order';

export interface SendPacketJournalConfig {
  enabled: boolean;
  maxEntries: number;
  maxJournalEvents: number;
  maxReJournals: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_JOURNAL_CONFIG: SendPacketJournalConfig = {
  enabled: false,
  maxEntries: 500,
  maxJournalEvents: 4096,
  maxReJournals: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_JOURNAL_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:52:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  journalClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

const FORBIDDEN_LABELS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const DIGEST_RE = /^[0-9a-f]{64}$/;
const EVENT_KINDS: SendPacketJournalEventKind[] = [
  'created', 'validated', 'approved', 'held',
  'release-intent', 'checkpoint', 'correction',
];

export interface SendPacketJournalEvent {
  eventId: string;
  offset: number;
  kind: SendPacketJournalEventKind;
  doorRef: string;
  occurredAt: string;
  recordedAt: string;
  /** 更正指向;kind=correction 必填且须指向非更正事件。 */
  supersedesEventId?: string | null;
  eventLabel?: string | null;
}

export interface SendPacketJournalCase {
  journalCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  ledgerRef?: string | null;
  priority: SendPacketJournalPriority;
  /** 流水事件;未注入(null)恒挡不垫。 */
  events?: SendPacketJournalEvent[] | null;
  /** 迟到上限秒;未注入恒 null 不判定。 */
  maxLateSeconds?: number | null;
  declaredEventCount?: number | null;
  declaredLastOffset?: number | null;
  declaredWatermarkOffset?: number | null;
  declaredJournalDigest?: string | null;
  /** 检查点偏移;未注入恒 null,未检查数不垫。 */
  checkpointOffset?: number | null;
  /** 回放游标偏移;未注入恒 null 不垫落后数。 */
  consumerCursorOffset?: number | null;
  /** 游标落后上限;未注入不判定。 */
  maxCursorLag?: number | null;
  journaledBy: string;
  journaledAt: string;
  journalEvidenceRef?: string | null;
  journalExpiresAt: string;
  verifierId?: string | null;
  reJournalCount?: number;
  previousJournalRef?: string | null;
  reJournalCause?: SendPacketReJournalCause | null;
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

export interface SendPacketJournalResult {
  journalCaseId: string;
  packetRef: string;
  verdict: string;
  blockers: string[];
  warnings: string[];
  eventCount: number | null;
  supersededCount: number;
  lastOffset: number | null;
  watermarkOffset: number | null;
  uncheckpointedCount: number | null;
  cursorLag: number | null;
  maxLateSecondsObserved: number | null;
  journalDigest: string | null;
}

export interface SendPacketJournalSummary {
  results: SendPacketJournalResult[];
  journalClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** FNV-1a 32 位,明标不冒充签名;规范串按 offset 序拼接。 */
export function computeSendPacketJournalDigest(
  events: SendPacketJournalEvent[],
): string {
  const canonical = [...events]
    .sort((a, b) => a.offset - b.offset)
    .map((e) => [
      String(e.offset), e.eventId, e.kind, e.doorRef,
      e.occurredAt, e.recordedAt, e.supersedesEventId ?? '',
    ].join('|'))
    .join('\n');
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function parseTime(v: string, field: string): number {
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`bad time ${field}: ${v}`);
  return t;
}

export function summarizeSendPacketJournal(
  cases: SendPacketJournalCase[],
  now: string,
  config: SendPacketJournalConfig = DEFAULT_SEND_PACKET_JOURNAL_CONFIG,
): SendPacketJournalSummary {
  const nowMs = parseTime(now, 'now');
  if (cases.length > config.maxEntries) throw new Error('too many journal cases');
  const seenIdem = new Set<string>();
  const seenPacket = new Set<string>();
  const results: SendPacketJournalResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`journal case ${c.journalCaseId} claims sent/delivered`);
    }
    const blockers: string[] = [];
    const warnings: string[] = [];
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('packet-digest-missing');
    if (c.currentDigest !== c.packetDigest) blockers.push('digest-changed');
    if (!c.goDecisionRef) blockers.push('go-ref-missing');
    if (!c.ledgerRef) blockers.push('ledger-ref-missing');
    if (seenIdem.has(c.idempotencyKey)) blockers.push('idempotency-duplicate');
    seenIdem.add(c.idempotencyKey);
    if (seenPacket.has(c.packetRef)) blockers.push('packet-duplicate-open');
    seenPacket.add(c.packetRef);

    const events = c.events ?? null;
    if (events == null) blockers.push('events-not-injected');
    if ((events?.length ?? 0) > config.maxJournalEvents) {
      blockers.push('too-many-journal-events');
    }
    const sorted = [...(events ?? [])].sort((a, b) => a.offset - b.offset);
    const byId = new Map<string, SendPacketJournalEvent>();
    const seenOffsets = new Set<number>();
    const supersededIds = new Set<string>();
    let prevOccurred = -Infinity;
    let maxLate: number | null = null;
    sorted.forEach((e, idx) => {
      if (!EVENT_KINDS.includes(e.kind)) {
        throw new Error(`unknown journal event kind: ${String(e.kind)}`);
      }
      if (byId.has(e.eventId)) blockers.push(`duplicate-event:${e.eventId}`);
      else byId.set(e.eventId, e);
      if (seenOffsets.has(e.offset)) blockers.push(`duplicate-offset:${e.offset}`);
      seenOffsets.add(e.offset);
      if (!Number.isInteger(e.offset) || e.offset < 0) {
        blockers.push(`bad-offset:${e.eventId}`);
      } else if (e.offset !== idx) {
        blockers.push(`offset-gap:${e.eventId}:expected-${idx}-got-${e.offset}`);
      }
      const occurred = parseTime(e.occurredAt, 'occurredAt');
      const recorded = parseTime(e.recordedAt, 'recordedAt');
      if (occurred < prevOccurred) blockers.push(`occurred-out-of-order:${e.eventId}`);
      prevOccurred = Math.max(prevOccurred, occurred);
      if (occurred > nowMs || recorded > nowMs) blockers.push(`event-in-future:${e.eventId}`);
      if (recorded < occurred) {
        blockers.push(`recorded-before-occurred:${e.eventId}`);
      } else {
        const late = (recorded - occurred) / 1000;
        maxLate = maxLate == null ? late : Math.max(maxLate, late);
        if (c.maxLateSeconds != null && late > c.maxLateSeconds) {
          blockers.push(`late-event:${e.eventId}:${late}s`);
        }
      }
      const label = (e.eventLabel ?? '').toLowerCase();
      if (FORBIDDEN_LABELS.some((f) => label.includes(f)) ||
          FORBIDDEN_VALUES.some((f) => label.includes(f))) {
        blockers.push(`label-forbidden:${e.eventId}`);
      }
      if (e.kind === 'correction') {
        const target = e.supersedesEventId ? byId.get(e.supersedesEventId) : undefined;
        if (!e.supersedesEventId || !target || target.eventId === e.eventId) {
          blockers.push(`correction-target-missing:${e.eventId}`);
        } else if (target.kind === 'correction') {
          blockers.push(`correction-of-correction:${e.eventId}`);
        } else if (supersededIds.has(target.eventId)) {
          blockers.push(`already-superseded:${target.eventId}`);
        } else {
          supersededIds.add(target.eventId);
          warnings.push(`superseded:${target.eventId}`);
        }
      } else if (e.supersedesEventId) {
        blockers.push(`non-correction-with-target:${e.eventId}`);
      }
    });

    const eventCount = events == null ? null : sorted.length;
    const lastOffset = sorted.length > 0 ? sorted[sorted.length - 1].offset : null;
    // 水位 = 从 0 起最大连续偏移;缺口后不算水位内。
    let watermark: number | null = null;
    if (events != null) {
      watermark = -1;
      const offsetSet = new Set(sorted.map((e) => e.offset));
      while (offsetSet.has(watermark + 1)) watermark += 1;
    }
    const journalDigest = events == null ? null : computeSendPacketJournalDigest(sorted);
    if (c.declaredEventCount != null && c.declaredEventCount !== eventCount) {
      blockers.push('declared-event-count-mismatch');
    }
    if (c.declaredLastOffset != null && c.declaredLastOffset !== lastOffset) {
      blockers.push('declared-last-offset-mismatch');
    }
    if (c.declaredWatermarkOffset != null && c.declaredWatermarkOffset !== watermark) {
      blockers.push('declared-watermark-mismatch');
    }
    if (c.declaredJournalDigest != null && c.declaredJournalDigest !== journalDigest) {
      blockers.push('journal-digest-mismatch');
    }

    let uncheckpointed: number | null = null;
    if (c.checkpointOffset != null && lastOffset != null) {
      if (c.checkpointOffset > lastOffset) blockers.push('checkpoint-beyond-last');
      else uncheckpointed = lastOffset - c.checkpointOffset;
    }
    let cursorLag: number | null = null;
    if (c.consumerCursorOffset != null && lastOffset != null) {
      if (c.consumerCursorOffset > lastOffset) {
        blockers.push('cursor-beyond-last');
      } else {
        cursorLag = lastOffset - c.consumerCursorOffset;
        if (c.maxCursorLag != null && cursorLag > c.maxCursorLag) {
          blockers.push(`cursor-lag-excess:${cursorLag}`);
        }
      }
    }

    if (c.journaledBy === c.preparedBy) blockers.push('self-journal');
    if (!c.journalEvidenceRef) blockers.push('evidence-missing');
    if (parseTime(c.journaledAt, 'journaledAt') > nowMs) blockers.push('journaled-in-future');
    if ((c.priority === 'high' || c.priority === 'critical') &&
        (!c.verifierId || c.verifierId === c.journaledBy || c.verifierId === c.preparedBy)) {
      blockers.push('verifier-not-independent');
    }
    const expMs = parseTime(c.journalExpiresAt, 'journalExpiresAt');
    if (expMs <= nowMs) blockers.push('journal-expired');
    else if (expMs - nowMs <= config.dueSoonHours * 3600_000) warnings.push('due-soon');
    const reCount = c.reJournalCount ?? 0;
    if (reCount > config.maxReJournals) blockers.push('re-journal-cap-exceeded');
    if (reCount > 0 && (!c.previousJournalRef || !c.reJournalCause)) {
      blockers.push('re-journal-ref-or-cause-missing');
    }
    if (c.partial) blockers.push(`partial-remaining:${c.remainingCount ?? 'unknown'}`);
    if (c.effectiveAt && parseTime(c.effectiveAt, 'effectiveAt') > nowMs) {
      blockers.push('awaiting-effective');
    }
    if (c.objectionRef) blockers.push('objection-open');
    let verdict = 'journal-ready';
    if (c.supersededByRef || c.recalledRef) verdict = 'moot';
    else if (blockers.length > 0) verdict = 'journal-blocked';
    if (verdict === 'moot') blockers.push('moot');
    return {
      journalCaseId: c.journalCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      warnings,
      eventCount,
      supersededCount: supersededIds.size,
      lastOffset,
      watermarkOffset: watermark,
      uncheckpointedCount: uncheckpointed,
      cursorLag,
      maxLateSecondsObserved: maxLate,
      journalDigest,
    };
  });
  if (cases.length === 0) {
    return {
      results, journalClear: [], passed: false,
      delivered: false, accepted: false, price: null, chainClosed: false,
    };
  }
  const clear = config.enabled
    ? results.filter((r) => r.verdict === 'journal-ready').map((r) => r.journalCaseId)
    : [];
  return {
    results,
    journalClear: clear,
    passed: clear.length === results.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketJournalClear(
  summary: SendPacketJournalSummary,
): void {
  if (!summary.passed) throw new Error('send packet journal not clear');
}
