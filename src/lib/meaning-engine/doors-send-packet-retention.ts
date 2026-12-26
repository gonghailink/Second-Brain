// 意义引擎释放包留存口径 · 真接线新功能片 (liudi-new-s3w96-1225, 2026-12-25)
//
// 建在释放包归档片之上:归档片管单个包能不能入档/留存下限/删除资格,
// 本片管一批已归档包的留存期治理——到期前要复核、延期只能延不能缩、
// 到期不等于可销毁,销毁候选须过复核与法律保留两关:
// - 留存分级定下限:retentionClass 三类(standard/audit/legal)各有
//   配置下限天数(可配不写死),归档到留存到期短于本级下限逐件点名
//   恒挡,不拿短留存冒充达标;未知级别直接抛不自创级。
// - 延期只延不缩:延期申请新到期须晚于现到期,缩短留存直接抛不受理
//   (防提前销毁抹痕);延期须证据+批准人,批准人不得是申请人(自申
//   自批不采信);无证据延期不采信、现到期照旧判读。
// - 定期复核:每件须 lastReviewAt+复核证据,距今超复核窗(可配)
//   逐件点名 review-overdue;从未复核明标 never-reviewed 不垫时刻,
//   复核时刻在未来直接抛。
// - 到期三态分账不混称:active(未到期)/expiring-soon(临期窗内,
//   可配)/expired(恰到或过了到期);到期只进销毁候选池,不等于
//   已销毁、不等于可销毁。
// - 销毁候选硬门:expired 且无法律保留且复核未逾期且开关开才列
//   disposalCandidates;法律保留压销毁(保留须证据,无证据保留两头
//   挡:既点名缺证据也不放行销毁);本片永不真销毁,只出候选清单。
// - 批量汇总逐态计数+临期/到期/逾期复核/法律保留逐件点名,空批
//   恒不通过,archiveId 重复直接抛不双计。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   出数,disposalCandidates 恒空、passed 恒 false、断言抛。
//   留存治理 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收 ≠ 已销毁。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本留存模型内在册归档包 0 个,真数未翻。
// 本片只判读留存登记,不真发出、不真销毁、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketRetentionClass = 'standard' | 'audit' | 'legal';

export interface SendPacketRetentionConfig {
  /** 释放包留存开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 各留存级最短天数下限,可配不写死。 */
  minDaysByClass: Record<SendPacketRetentionClass, number>;
  /** 复核窗天数:距上次复核超过即逾期,可配。 */
  reviewWindowDays: number;
  /** 临期窗天数:到期前此窗内列 expiring-soon,可配。 */
  expiringSoonDays: number;
}

export const DEFAULT_SEND_PACKET_RETENTION_CONFIG: SendPacketRetentionConfig = {
  enabled: false,
  minDaysByClass: { standard: 365, audit: 1095, legal: 2555 },
  reviewWindowDays: 180,
  expiringSoonDays: 30,
};

/** 释放包留存快照(2026-12-25 17:19 CST):208 门 ready,在册归档包 0 个,真数未翻。 */
export const SEND_PACKET_RETENTION_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:19:00+08:00',
  readyDoors: 208,
  registeredArchives: 0,
  disposalCandidates: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketRetentionExtension {
  /** 延期后新到期 ISO;须晚于现到期,缩短直接抛。 */
  newRetentionUntil: string;
  /** 延期申请人。 */
  requestedBy: string;
  /** 延期批准人;不得与申请人相同。 */
  approvedBy?: string | null;
  /** 延期证据指针;必填,无证据不采信。 */
  evidenceRef?: string | null;
}

export interface SendPacketRetentionRecord {
  /** 归档登记 id;必填,批内不得重复。 */
  archiveId: string;
  /** 释放包引用;必填。 */
  packetRef: string;
  /** 留存级别;定下限。 */
  retentionClass: SendPacketRetentionClass;
  /** 归档时刻 ISO。 */
  archivedAt: string;
  /** 现留存到期 ISO;必填,无到期不开留存账。 */
  retentionUntil?: string | null;
  /** 法律保留;true 时恒不进销毁候选。 */
  legalHold?: boolean;
  /** 法律保留证据指针;legalHold 时必填。 */
  legalHoldEvidenceRef?: string | null;
  /** 上次复核时刻 ISO;缺失明标 never-reviewed。 */
  lastReviewAt?: string | null;
  /** 复核证据指针;有复核时刻时必填。 */
  reviewEvidenceRef?: string | null;
  /** 延期申请;至多一笔在账。 */
  extension?: SendPacketRetentionExtension | null;
}

export type SendPacketRetentionState = 'active' | 'expiring-soon' | 'expired' | 'unknown';

export interface SendPacketRetentionItem {
  archiveId: string;
  packetRef: string;
  retentionClass: SendPacketRetentionClass;
  state: SendPacketRetentionState;
  /** 归档到(采信延期后的)到期的留存天数;无到期为 null 不垫数。 */
  retentionDays: number | null;
  /** 延期是否被采信;无延期为 null 不垫。 */
  extensionAccepted: boolean | null;
  /** 是否进销毁候选(到期+无保留+复核未逾期+开关开)。 */
  disposalCandidate: boolean;
  /** 本件挡因逐项点名。 */
  blockReasons: string[];
}

export interface SendPacketRetentionVerdict {
  kind: 'meaning-engine-doors-send-packet-retention';
  /** 全批无挡因且开关开才 true;空批恒 false。 */
  passed: boolean;
  items: SendPacketRetentionItem[];
  counts: { total: number; active: number; expiringSoon: number; expired: number; unknown: number };
  /** 临期逐件点名。 */
  expiringSoonIds: string[];
  /** 已到期逐件点名(到期≠可销毁)。 */
  expiredIds: string[];
  /** 复核逾期/从未复核逐件点名。 */
  reviewOverdueIds: string[];
  /** 法律保留逐件点名。 */
  legalHoldIds: string[];
  /** 销毁候选清单;开关关恒空,本片永不真销毁。 */
  disposalCandidateIds: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const CLASSES = new Set<SendPacketRetentionClass>(['standard', 'audit', 'legal']);
const DAY_MS = 86_400_000;

function parseTime(v: unknown, what: string): number {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`send-packet-retention ${what} required`);
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`send-packet-retention ${what} invalid time`);
  return t;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

/**
 * 释放包留存批量判读:分级下限/延期只延不缩/定期复核/到期三态/
 * 法律保留五关逐件过,销毁候选另过复核与保留硬门,到期不混称可销毁。
 */
export function evaluateSendPacketRetention(
  records: readonly SendPacketRetentionRecord[],
  nowIso: string,
  config: Partial<SendPacketRetentionConfig> = {},
): SendPacketRetentionVerdict {
  const cfg: SendPacketRetentionConfig = {
    ...DEFAULT_SEND_PACKET_RETENTION_CONFIG,
    ...config,
    minDaysByClass: { ...DEFAULT_SEND_PACKET_RETENTION_CONFIG.minDaysByClass, ...(config.minDaysByClass ?? {}) },
  };
  for (const cls of CLASSES) {
    const min = cfg.minDaysByClass[cls as SendPacketRetentionClass];
    if (!Number.isInteger(min) || min <= 0) throw new Error(`send-packet-retention minDaysByClass.${cls} config invalid`);
  }
  if (!Number.isInteger(cfg.reviewWindowDays) || cfg.reviewWindowDays <= 0) {
    throw new Error('send-packet-retention reviewWindowDays config invalid');
  }
  if (!Number.isInteger(cfg.expiringSoonDays) || cfg.expiringSoonDays < 0) {
    throw new Error('send-packet-retention expiringSoonDays config invalid');
  }
  if (!Array.isArray(records)) throw new Error('send-packet-retention records required');
  const now = parseTime(nowIso, 'now');

  const seen = new Set<string>();
  const items: SendPacketRetentionItem[] = [];
  const expiringSoonIds: string[] = [];
  const expiredIds: string[] = [];
  const reviewOverdueIds: string[] = [];
  const legalHoldIds: string[] = [];
  const disposalCandidateIds: string[] = [];

  for (const r of records) {
    if (!nonEmpty(r?.archiveId)) throw new Error('send-packet-retention archiveId required');
    if (seen.has(r.archiveId)) throw new Error(`send-packet-retention duplicate archiveId: ${r.archiveId}`);
    seen.add(r.archiveId);
    if (!nonEmpty(r.packetRef)) throw new Error(`send-packet-retention packetRef required: ${r.archiveId}`);
    if (!CLASSES.has(r.retentionClass)) {
      throw new Error(`send-packet-retention retentionClass invalid: ${r.archiveId}:${r.retentionClass}`);
    }
    const archivedAt = parseTime(r.archivedAt, `archivedAt:${r.archiveId}`);
    if (archivedAt > now) throw new Error(`send-packet-retention archivedAt in future: ${r.archiveId}`);

    const blockReasons: string[] = [];
    if (!cfg.enabled) blockReasons.push('disabled');

    // 到期与延期:无到期不开账;延期只延不缩,须证据+他人批准才采信。
    let retentionUntil: number | null = null;
    let extensionAccepted: boolean | null = null;
    if (!nonEmpty(r.retentionUntil)) {
      blockReasons.push('missing-retention-until');
    } else {
      retentionUntil = parseTime(r.retentionUntil, `retentionUntil:${r.archiveId}`);
      if (retentionUntil <= archivedAt) {
        throw new Error(`send-packet-retention retentionUntil not after archivedAt: ${r.archiveId}`);
      }
    }
    if (r.extension != null) {
      if (retentionUntil === null) throw new Error(`send-packet-retention extension without retentionUntil: ${r.archiveId}`);
      if (!nonEmpty(r.extension.requestedBy)) {
        throw new Error(`send-packet-retention extension requestedBy required: ${r.archiveId}`);
      }
      const newUntil = parseTime(r.extension.newRetentionUntil, `extension.newRetentionUntil:${r.archiveId}`);
      if (newUntil <= retentionUntil) {
        throw new Error(`send-packet-retention extension must extend, shortening refused: ${r.archiveId}`);
      }
      extensionAccepted = true;
      if (!nonEmpty(r.extension.evidenceRef)) {
        blockReasons.push('missing-extension-evidence');
        extensionAccepted = false;
      }
      if (!nonEmpty(r.extension.approvedBy)) {
        blockReasons.push('missing-extension-approver');
        extensionAccepted = false;
      } else if (r.extension.approvedBy === r.extension.requestedBy) {
        blockReasons.push('extension-self-approved');
        extensionAccepted = false;
      }
      if (extensionAccepted) retentionUntil = newUntil;
    }

    // 分级下限与到期三态。
    let retentionDays: number | null = null;
    let state: SendPacketRetentionState = 'unknown';
    if (retentionUntil !== null) {
      retentionDays = Math.floor((retentionUntil - archivedAt) / DAY_MS);
      const minDays = cfg.minDaysByClass[r.retentionClass as SendPacketRetentionClass];
      if (retentionDays < minDays) {
        blockReasons.push(`retention-too-short:${r.retentionClass}-${retentionDays}-under-${minDays}`);
      }
      if (now >= retentionUntil) state = 'expired';
      else if (retentionUntil - now <= cfg.expiringSoonDays * DAY_MS) state = 'expiring-soon';
      else state = 'active';
    }
    if (state === 'expiring-soon') expiringSoonIds.push(r.archiveId);
    if (state === 'expired') expiredIds.push(r.archiveId);

    // 定期复核:从未复核明标,超窗逾期,无证据复核不采信。
    let reviewOverdue = false;
    if (!nonEmpty(r.lastReviewAt)) {
      blockReasons.push('never-reviewed');
      reviewOverdue = true;
    } else {
      const lastReviewAt = parseTime(r.lastReviewAt, `lastReviewAt:${r.archiveId}`);
      if (lastReviewAt > now) throw new Error(`send-packet-retention lastReviewAt in future: ${r.archiveId}`);
      if (lastReviewAt < archivedAt) throw new Error(`send-packet-retention lastReviewAt before archivedAt: ${r.archiveId}`);
      if (!nonEmpty(r.reviewEvidenceRef)) {
        blockReasons.push('missing-review-evidence');
        reviewOverdue = true;
      } else if (now - lastReviewAt > cfg.reviewWindowDays * DAY_MS) {
        blockReasons.push('review-overdue');
        reviewOverdue = true;
      }
    }
    if (reviewOverdue) reviewOverdueIds.push(r.archiveId);

    // 法律保留压销毁;无证据保留两头挡。
    const legalHold = r.legalHold === true;
    if (legalHold) {
      legalHoldIds.push(r.archiveId);
      if (!nonEmpty(r.legalHoldEvidenceRef)) blockReasons.push('missing-legal-hold-evidence');
    }

    // 销毁候选硬门:到期+无保留+复核未逾期+开关开,缺一不列。
    const disposalCandidate = cfg.enabled && state === 'expired' && !legalHold && !reviewOverdue
      && retentionDays !== null && retentionDays >= cfg.minDaysByClass[r.retentionClass as SendPacketRetentionClass];
    if (disposalCandidate) disposalCandidateIds.push(r.archiveId);

    items.push({
      archiveId: r.archiveId,
      packetRef: r.packetRef,
      retentionClass: r.retentionClass,
      state,
      retentionDays,
      extensionAccepted,
      disposalCandidate,
      blockReasons,
    });
  }

  const counts = {
    total: items.length,
    active: items.filter((i) => i.state === 'active').length,
    expiringSoon: expiringSoonIds.length,
    expired: expiredIds.length,
    unknown: items.filter((i) => i.state === 'unknown').length,
  };
  const passed = cfg.enabled && items.length > 0 && items.every((i) => i.blockReasons.length === 0);

  return {
    kind: 'meaning-engine-doors-send-packet-retention',
    passed,
    items,
    counts,
    expiringSoonIds,
    expiredIds,
    reviewOverdueIds,
    legalHoldIds,
    disposalCandidateIds,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 留存判读断言:未通过直接抛并逐件列挡因,不放行销毁候选。 */
export function assertSendPacketRetentionPassed(verdict: SendPacketRetentionVerdict): void {
  if (!verdict.passed) {
    const detail = verdict.items
      .filter((i) => i.blockReasons.length > 0)
      .map((i) => `${i.archiveId}:${i.blockReasons.join('|')}`)
      .join(', ');
    throw new Error(`send packet retention not passed: ${detail || 'empty-batch'}`);
  }
}
