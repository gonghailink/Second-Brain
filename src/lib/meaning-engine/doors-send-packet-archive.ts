// 意义引擎释放包归档口径 · 真接线新功能片 (liudi-new-s3w95-1225, 2026-12-25)
//
// 建在释放包片与释放包核验片之上:包备齐/核验对版之后,本片管这份
// 包副本进归档账时能不能入档、留多久、什么时候才许删——归档是留痕
// 不是销毁,入档不等于送达,到期可删不等于已删:
// - 只归终态包:包终态须 verified/expired/rejected/superseded 四类
//   之一,pending(还在途)恒挡不入档,不拿归档冒充流程走完;终态
//   须带终态证据指针,无证据不采信。
// - 入档完整性:归档副本按释放包规范摘要实算,须与归档登记摘要全等,
//   未登记/不符逐项挡下——改过的包进不了档;逐门清单空恒挡,声明
//   门数须与实数全等,重复门直接抛不双计。
// - 归档登记必填:archiveId/存储指针/归档人/归档时刻/归档证据缺一
//   挡下;归档时刻不得早于包备好时刻、不得在未来;归档人不得是
//   备包人(自备自档不采信,归档须另一席登记)。
// - 留存期硬门:retentionUntil 必填且晚于归档时刻,留存天数不得
//   短于配置下限(可配不写死),无留存期不开永久档也不开即删档;
//   留存未到期恒不可删,恰到/过了留存期才谈删除资格。
// - 法律保留压删除:legalHold=true 时哪怕留存到期也恒不可删并点名,
//   保留须带保留证据指针,无证据的保留不采信也不放行删除(两头挡)。
// - 删除资格与入档分开判:packetArchivable 只管能不能入档,
//   deletionEligible 只管留存到期且无法律保留且开关开;本片永不
//   真删,assertPacketDeletionEligible 只是资格断言。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判定照常
//   出数,packetArchivable/deletionEligible 恒 false、断言抛并逐项
//   点名挡因。归档 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收 ≠ 已删除。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本归档模型内已归档释放包 0 个,真数未翻。
// 本片只判读归档登记,不真发出、不真删除、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

import {
  computeSendPacketDigest,
  type SendPacketDoor,
  type SendPacketSection,
} from './doors-send-packet';

export type SendPacketFinalState = 'verified' | 'expired' | 'rejected' | 'superseded' | 'pending';

export interface SendPacketArchiveConfig {
  /** 释放包归档开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 最短留存天数下限,可配不写死;短于下限挡下。 */
  minRetentionDays: number;
}

export const DEFAULT_SEND_PACKET_ARCHIVE_CONFIG: SendPacketArchiveConfig = {
  enabled: false,
  minRetentionDays: 365,
};

/** 释放包归档快照(2026-12-25 17:18 CST):208 门 ready,已归档释放包 0 个,真数未翻。 */
export const SEND_PACKET_ARCHIVE_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:18:00+08:00',
  readyDoors: 208,
  archivedPackets: 0,
  packetArchivable: false,
  deletionEligible: false,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketArchiveInput {
  /** 归档登记 id;必填。 */
  archiveId: string;
  /** 归档存储指针;必填,只记指针不记内容。 */
  storageRef: string;
  /** 归档人标识;不得与备包人相同。 */
  archivedBy: string;
  /** 归档时刻 ISO;不得早于包备好时刻。 */
  archivedAt: string;
  /** 归档证据指针;必填,无证据不采信。 */
  evidenceRef?: string | null;
  /** 包终态;pending 恒不入档。 */
  finalState: SendPacketFinalState;
  /** 终态证据指针;必填,无证据不采信终态。 */
  finalStateEvidenceRef?: string | null;
  /** 留存到期 ISO;必填,无留存期不开档。 */
  retentionUntil?: string | null;
  /** 法律保留;true 时恒不可删。 */
  legalHold?: boolean;
  /** 法律保留证据指针;legalHold 时必填。 */
  legalHoldEvidenceRef?: string | null;
  /** 归档登记摘要;须与副本实算全等。 */
  registeredDigest?: string | null;
  /** 包副本:包头。 */
  packetRef: string;
  scopeRef: string;
  preparedBy: string;
  preparedAt: string;
  expiresAt?: string | null;
  declaredDoorCount: number;
  sections: readonly SendPacketSection[];
  doors: readonly SendPacketDoor[];
  /** 判定时刻 ISO。 */
  now: string;
}

export interface SendPacketArchiveVerdict {
  kind: 'meaning-engine-doors-send-packet-archive';
  /** 能否入档且开关开;关着恒 false。 */
  packetArchivable: boolean;
  /** 是否具备删除资格(留存到期+无法律保留+开关开);永不真删。 */
  deletionEligible: boolean;
  /** 入档挡因逐项点名;packetArchivable 时为空。 */
  blockReasons: string[];
  /** 删除挡因逐项点名;deletionEligible 时为空。 */
  deletionBlockReasons: string[];
  /** 对归档副本实算的规范摘要。 */
  computedDigest: string;
  /** 实算是否与登记摘要全等;未登记为 null 不垫 true。 */
  registeredDigestMatches: boolean | null;
  /** 清单实数门数。 */
  doorCount: number;
  /** 留存天数(归档到留存到期);无留存期为 null 不垫数。 */
  retentionDays: number | null;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const SHA256_RE = /^[0-9a-f]{64}$/;
const FINAL_STATES = new Set(['verified', 'expired', 'rejected', 'superseded', 'pending']);

function parseTime(v: unknown, what: string): number {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`send-packet-archive ${what} required`);
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`send-packet-archive ${what} invalid time`);
  return t;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

/**
 * 释放包归档判定:终态/完整性/登记/留存四关逐项过才可入档;
 * 删除资格另判留存到期与法律保留,入档与删除不混称。
 */
export function evaluateSendPacketArchive(
  input: SendPacketArchiveInput,
  config: Partial<SendPacketArchiveConfig> = {},
): SendPacketArchiveVerdict {
  const cfg: SendPacketArchiveConfig = { ...DEFAULT_SEND_PACKET_ARCHIVE_CONFIG, ...config };
  if (!Number.isInteger(cfg.minRetentionDays) || cfg.minRetentionDays <= 0) {
    throw new Error('send-packet-archive minRetentionDays config invalid');
  }
  if (!nonEmpty(input?.archiveId)) throw new Error('send-packet-archive archiveId required');
  if (!nonEmpty(input.storageRef)) throw new Error('send-packet-archive storageRef required');
  if (!nonEmpty(input.archivedBy)) throw new Error('send-packet-archive archivedBy required');
  if (!nonEmpty(input.packetRef)) throw new Error('send-packet-archive packetRef required');
  if (!nonEmpty(input.scopeRef)) throw new Error('send-packet-archive scopeRef required');
  if (!nonEmpty(input.preparedBy)) throw new Error('send-packet-archive preparedBy required');
  if (!FINAL_STATES.has(input.finalState)) {
    throw new Error(`send-packet-archive finalState invalid: ${input.finalState}`);
  }
  if (!Array.isArray(input.sections)) throw new Error('send-packet-archive sections required');
  if (!Array.isArray(input.doors)) throw new Error('send-packet-archive doors required');
  if (!Number.isInteger(input.declaredDoorCount) || input.declaredDoorCount < 0) {
    throw new Error('send-packet-archive declaredDoorCount invalid');
  }
  const preparedAt = parseTime(input.preparedAt, 'preparedAt');
  const archivedAt = parseTime(input.archivedAt, 'archivedAt');
  const now = parseTime(input.now, 'now');
  if (preparedAt > now) throw new Error('send-packet-archive preparedAt in future');
  if (archivedAt > now) throw new Error('send-packet-archive archivedAt in future');
  if (archivedAt < preparedAt) throw new Error('send-packet-archive archivedAt before packet prepared');

  const blockReasons: string[] = [];
  if (!cfg.enabled) blockReasons.push('disabled');

  // 登记与终态:自备自档不采信,无证据不采信,在途包不入档。
  if (input.archivedBy === input.preparedBy) blockReasons.push('self-archiving');
  if (!nonEmpty(input.evidenceRef)) blockReasons.push('missing-archive-evidence');
  if (input.finalState === 'pending') blockReasons.push('packet-not-final:pending');
  if (!nonEmpty(input.finalStateEvidenceRef)) blockReasons.push('missing-final-state-evidence');

  // 逐门清单完整性。
  const seenDoors = new Set<string>();
  for (const d of input.doors) {
    if (!nonEmpty(d?.doorId)) throw new Error('send-packet-archive doorId required');
    if (seenDoors.has(d.doorId)) throw new Error(`send-packet-archive duplicate door: ${d.doorId}`);
    seenDoors.add(d.doorId);
    if (!nonEmpty(d.expectedSha256) || !SHA256_RE.test(d.expectedSha256)) {
      throw new Error(`send-packet-archive expectedSha256 invalid: ${d.doorId}`);
    }
  }
  const doorCount = input.doors.length;
  if (doorCount === 0) blockReasons.push('empty-packet');
  if (input.declaredDoorCount !== doorCount) {
    blockReasons.push(`door-count-mismatch:declared-${input.declaredDoorCount}-actual-${doorCount}`);
  }

  // 摘要实算对登记:改过的包进不了档。
  const computedDigest = computeSendPacketDigest(input);
  let registeredDigestMatches: boolean | null = null;
  if (!nonEmpty(input.registeredDigest)) {
    blockReasons.push('missing-registered-digest');
  } else {
    registeredDigestMatches = input.registeredDigest === computedDigest;
    if (!registeredDigestMatches) blockReasons.push('registered-digest-mismatch');
  }

  // 留存期硬门。
  let retentionDays: number | null = null;
  let retentionUntil: number | null = null;
  if (!nonEmpty(input.retentionUntil)) {
    blockReasons.push('missing-retention-until');
  } else {
    retentionUntil = parseTime(input.retentionUntil, 'retentionUntil');
    if (retentionUntil <= archivedAt) {
      throw new Error('send-packet-archive retentionUntil not after archivedAt');
    }
    retentionDays = Math.floor((retentionUntil - archivedAt) / 86_400_000);
    if (retentionDays < cfg.minRetentionDays) {
      blockReasons.push(`retention-too-short:${retentionDays}-under-${cfg.minRetentionDays}`);
    }
  }

  // 法律保留:保留须证据;无证据保留两头挡(入档点名+删除恒挡)。
  const legalHold = input.legalHold === true;
  if (legalHold && !nonEmpty(input.legalHoldEvidenceRef)) {
    blockReasons.push('missing-legal-hold-evidence');
  }

  // 删除资格另判:留存到期+无法律保留+开关开,缺一恒挡。
  const deletionBlockReasons: string[] = [];
  if (!cfg.enabled) deletionBlockReasons.push('disabled');
  if (retentionUntil === null) {
    deletionBlockReasons.push('missing-retention-until');
  } else if (now < retentionUntil) {
    deletionBlockReasons.push('retention-not-expired');
  }
  if (legalHold) deletionBlockReasons.push('legal-hold');
  if (legalHold && !nonEmpty(input.legalHoldEvidenceRef)) {
    deletionBlockReasons.push('missing-legal-hold-evidence');
  }

  return {
    kind: 'meaning-engine-doors-send-packet-archive',
    packetArchivable: blockReasons.length === 0,
    deletionEligible: deletionBlockReasons.length === 0,
    blockReasons,
    deletionBlockReasons,
    computedDigest,
    registeredDigestMatches,
    doorCount,
    retentionDays,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 释放包归档断言:不可入档直接抛并逐项列挡因,不入档。 */
export function assertSendPacketArchivable(verdict: SendPacketArchiveVerdict): void {
  if (!verdict.packetArchivable) {
    throw new Error(
      `send packet archive blocked: ${verdict.blockReasons.join(', ')}`
      + ` (doors ${verdict.doorCount}, retentionDays ${verdict.retentionDays ?? 'null'})`,
    );
  }
}

/** 删除资格断言:无资格直接抛;有资格也只是资格,本片永不真删。 */
export function assertSendPacketDeletionEligible(verdict: SendPacketArchiveVerdict): void {
  if (!verdict.deletionEligible) {
    throw new Error(
      `send packet deletion not eligible: ${verdict.deletionBlockReasons.join(', ')}`,
    );
  }
}
