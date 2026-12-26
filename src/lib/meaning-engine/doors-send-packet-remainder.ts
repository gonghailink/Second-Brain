// 意义引擎释放包剩余口径 · 真接线新功能片 (liudi-new-s3w108-1225, 2026-12-25)
//
// 建在释放包部分送达片之上:部分片判一包多目标只到一部分的
// 中间态并要求剩余补发计划,本片管剩余部分本身的台账——剩余
// 不是一句"还没到的",是逐项登记、逐项重试、逐项有着落的账:
// - 剩余数对版:remainderDoorCount 须与声明-已达-豁免全等,
//   对不上逐件点名恒挡,不垫数;剩余为零不立本账(走部分片
//   全到/豁免闭合),剩余超声明恒挡;摘要 64 位绑死原包。
// - 逐项对账:每剩余项一段门数,各段之和须等于剩余门数;
//   目标重复抛不双计;子包拆分可选,拆了子包门数和须等于
//   剩余门数、子包引用不得等于原包(自拆恒挡)不得重复。
// - 五态分开判:queued 未尝试(attempts 须 0);in-flight 须
//   开始时刻+证据,超陈旧窗判 stale-in-flight;retry-wait
//   须已尝试+失败成因证据+下次尝试时刻,退避不足点名、
//   到期未重试判 retry-overdue;exhausted 须尝试达上限+
//   失败证据,没试满自报耗尽不采信;abandoned 须指挥官
//   批准+理由+残余风险签字,明标 abandoned-not-delivered。
// - 重试有界:attempts 不得超 maxAttempts,maxAttempts 不得
//   超配置封顶,无限重试恒挡;尝试时刻不得早于原包发出、
//   不得在未来。
// - 账龄升级:剩余自原包发出起算,超老化窗判 aging 点名、
//   超升级窗判 escalated 恒不通过须指挥官接管;剩余期限
//   过期判 remainder-deadline-expired,临近期限列 dueSoon。
// - 责任有着落:剩余须责任席+期限+计划证据三齐,缺一恒挡,
//   剩余不许无主挂着;自报剩余已清(claimedRemainderCleared)
//   而实判非全放弃直接抛,清账只认逐项有着落不认自报。
// - 治理口径:无挡因且账龄未升级判 remainder-governed
//   (剩余被管住≠剩余已送达);全项放弃判 remainder-abandoned
//   明标非送达;有耗尽项未放弃判 remainder-exhausted 待裁。
//   只有 governed 且开关开才 passed,governedRemainders
//   只列 governed 案。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,governedRemainders 恒空、passed 恒 false、断言抛。
//   剩余判读 ≠ 已真发出 ≠ 剩余已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本剩余模型内在册案 0 个,真数未翻。
// 本片只判读剩余台账,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketRemainderConfig {
  /** 释放包剩余开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单项重试次数封顶,可配;maxAttempts 超此恒挡。 */
  maxAttemptsCap: number;
  /** 重试最小退避分钟,可配。 */
  minBackoffMinutes: number;
  /** in-flight 陈旧窗小时,可配。 */
  inFlightStaleHours: number;
  /** 剩余老化窗小时(自原包发出起),可配。 */
  agingHours: number;
  /** 超窗升级指挥官接管小时,可配。 */
  escalationHours: number;
  /** 临近剩余期限提醒小时,可配。 */
  dueSoonHours: number;
  /** 单包声明门数上限,可配。 */
  maxDoorCount: number;
  /** 单批剩余案上限,可配;超限整批恒挡分批。 */
  maxBatchCases: number;
}

export const DEFAULT_SEND_PACKET_REMAINDER_CONFIG: SendPacketRemainderConfig = {
  enabled: false,
  maxAttemptsCap: 5,
  minBackoffMinutes: 15,
  inFlightStaleHours: 4,
  agingHours: 24,
  escalationHours: 72,
  dueSoonHours: 4,
  maxDoorCount: 208,
  maxBatchCases: 500,
};

/** 释放包剩余快照(2026-12-25 17:39 CST):208 门 ready,在册案 0 个,真数未翻。 */
export const SEND_PACKET_REMAINDER_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:39:00+08:00',
  readyDoors: 208,
  registeredRemainderCases: 0,
  governedRemainders: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const SEND_PACKET_REMAINDER_ITEM_STATUSES = [
  'queued',
  'in-flight',
  'retry-wait',
  'exhausted',
  'abandoned',
] as const;
export type SendPacketRemainderItemStatus =
  (typeof SEND_PACKET_REMAINDER_ITEM_STATUSES)[number];

export interface SendPacketRemainderItem {
  /** 剩余目标引用;案内唯一,重复直接抛。 */
  targetRef: string;
  /** 本项段门数;正整数,各段之和须等于剩余门数。 */
  doorCount: number;
  /** 剩余项状态;只认登记五态,状态外抛。 */
  status: SendPacketRemainderItemStatus;
  /** 已尝试次数;非负整数,不得超 maxAttempts。 */
  attempts: number;
  /** 本项重试上限;正整数,不得超配置封顶。 */
  maxAttempts: number;
  /** 最近尝试时刻 ISO;attempts>0 必填,不早于发出、不在未来。 */
  lastAttemptAt?: string | null;
  /** 最近失败成因;attempts>0 必填。 */
  failureCause?: string | null;
  /** 最近失败证据;attempts>0 必填。 */
  failureEvidenceRef?: string | null;
  /** 下次尝试时刻 ISO;retry-wait 必填,退避须达最小退避。 */
  nextAttemptAt?: string | null;
  /** 本轮开始时刻 ISO;in-flight 必填。 */
  inFlightSinceAt?: string | null;
  /** 本轮开始证据;in-flight 必填。 */
  inFlightEvidenceRef?: string | null;
  /** 放弃批准人;abandoned 必填且须 commander。 */
  abandonApprovalBy?: string | null;
  /** 放弃批准证据;abandoned 必填。 */
  abandonApprovalEvidenceRef?: string | null;
  /** 放弃理由;abandoned 必填。 */
  abandonReason?: string | null;
  /** 放弃残余风险签字人;abandoned 必填,不得是备包人。 */
  residualRiskSignedBy?: string | null;
}

export interface SendPacketRemainderChildPacket {
  /** 子包引用;案内唯一且不得等于原包,重复/自拆直接抛。 */
  packetRef: string;
  /** 子包门数;正整数,子包之和须等于剩余门数。 */
  doorCount: number;
}

export interface SendPacketRemainderEntry {
  /** 剩余案引用;批内唯一,重复直接抛。 */
  remainderCaseRef: string;
  /** 原释放包引用;批内唯一,重复直接抛不双计。 */
  packetRef: string;
  /** 原包摘要;64 位十六进制。 */
  packetDigest: string;
  /** 原包声明门数;正整数且不超上限。 */
  declaredDoorCount: number;
  /** 原包已达门数;非负整数。 */
  deliveredDoorCount: number;
  /** 原包豁免门数;非负整数,豁免不等于送达。 */
  waivedDoorCount: number;
  /** 剩余门数;须等于声明-已达-豁免且为正。 */
  remainderDoorCount: number;
  /** 备包人;必填,放弃风险签字不得是备包人自签。 */
  preparedBy: string;
  /** 原包发出时刻 ISO;必填,不得在未来,账龄自此起算。 */
  sentAt: string;
  /** 原包发出证据;必填。 */
  sentEvidenceRef: string;
  /** 逐项剩余账;非空,各段门数之和须等于剩余门数。 */
  items: SendPacketRemainderItem[];
  /** 子包拆分;可选,拆了门数和须等于剩余门数。 */
  childPackets?: SendPacketRemainderChildPacket[] | null;
  /** 剩余责任席;必填,剩余不许无主。 */
  remainderOwnerSeat: string;
  /** 剩余期限 ISO;必填,不早于发出。 */
  remainderDeadlineAt: string;
  /** 剩余计划证据;必填。 */
  remainderPlanEvidenceRef: string;
  /** 自报剩余已清;实判非全放弃时直接抛,不采信自报。 */
  claimedRemainderCleared?: boolean;
}

export type SendPacketRemainderState =
  | 'remainder-governed'
  | 'remainder-aging'
  | 'remainder-overdue'
  | 'remainder-escalated'
  | 'remainder-exhausted'
  | 'remainder-abandoned'
  | 'invalid';

export interface SendPacketRemainderItemVerdict {
  remainderCaseRef: string;
  packetRef: string;
  state: SendPacketRemainderState;
  queuedTargets: string[];
  inFlightTargets: string[];
  retryWaitTargets: string[];
  exhaustedTargets: string[];
  abandonedTargets: string[];
  remainderDoorCount: number;
  activeDoorCount: number;
  blockers: string[];
}

export interface SendPacketRemainderVerdict {
  items: SendPacketRemainderItemVerdict[];
  /** 临近剩余期限的案,逐件点名如实报。 */
  dueSoon: string[];
  /** 开关开且 remainder-governed 的案才列;关着恒空。 */
  governedRemainders: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (Number.isNaN(t)) throw new Error(`invalid ${field}: ${value}`);
  return t;
}

export function evaluateSendPacketRemainder(
  entries: SendPacketRemainderEntry[],
  nowIso: string,
  config: SendPacketRemainderConfig = DEFAULT_SEND_PACKET_REMAINDER_CONFIG,
): SendPacketRemainderVerdict {
  const now = parseTime(nowIso, 'now');
  if (!Array.isArray(entries)) throw new Error('entries must be an array');
  const seenCases = new Set<string>();
  const seenPackets = new Set<string>();
  for (const e of entries) {
    if (!e.remainderCaseRef) throw new Error('remainderCaseRef required');
    if (seenCases.has(e.remainderCaseRef)) {
      throw new Error(`duplicate remainderCaseRef: ${e.remainderCaseRef}`);
    }
    seenCases.add(e.remainderCaseRef);
    if (!e.packetRef) throw new Error('packetRef required');
    if (seenPackets.has(e.packetRef)) {
      throw new Error(`duplicate packetRef: ${e.packetRef}`);
    }
    seenPackets.add(e.packetRef);
    if (!Array.isArray(e.items)) throw new Error(`items must be an array: ${e.remainderCaseRef}`);
    const seenTargets = new Set<string>();
    for (const t of e.items) {
      if (!t.targetRef) throw new Error(`targetRef required: ${e.remainderCaseRef}`);
      if (seenTargets.has(t.targetRef)) {
        throw new Error(`duplicate targetRef ${t.targetRef} in ${e.remainderCaseRef}`);
      }
      seenTargets.add(t.targetRef);
      if (!SEND_PACKET_REMAINDER_ITEM_STATUSES.includes(t.status)) {
        throw new Error(`unknown remainder item status: ${t.status}`);
      }
    }
    const seenChildren = new Set<string>();
    for (const c of e.childPackets ?? []) {
      if (!c.packetRef) throw new Error(`child packetRef required: ${e.remainderCaseRef}`);
      if (c.packetRef === e.packetRef) {
        throw new Error(`child packet equals original packet: ${c.packetRef}`);
      }
      if (seenChildren.has(c.packetRef)) {
        throw new Error(`duplicate child packetRef ${c.packetRef} in ${e.remainderCaseRef}`);
      }
      seenChildren.add(c.packetRef);
    }
  }

  const items: SendPacketRemainderItemVerdict[] = [];
  const dueSoon: string[] = [];

  for (const e of entries) {
    const blockers: string[] = [];
    const add = (b: string) => {
      if (!blockers.includes(b)) blockers.push(b);
    };
    if (entries.length > config.maxBatchCases) add('batch-over-limit');

    const sent = parseTime(e.sentAt, 'sentAt');
    if (!DIGEST_RE.test(e.packetDigest ?? '')) add('bad-packet-digest');
    const countsOk =
      Number.isInteger(e.declaredDoorCount) &&
      e.declaredDoorCount >= 1 &&
      e.declaredDoorCount <= config.maxDoorCount &&
      Number.isInteger(e.deliveredDoorCount) &&
      e.deliveredDoorCount >= 0 &&
      Number.isInteger(e.waivedDoorCount) &&
      e.waivedDoorCount >= 0 &&
      Number.isInteger(e.remainderDoorCount);
    if (!countsOk) {
      add('bad-door-counts');
    } else {
      if (e.deliveredDoorCount + e.waivedDoorCount > e.declaredDoorCount) {
        add('delivered-plus-waived-over-declared');
      }
      if (e.remainderDoorCount !== e.declaredDoorCount - e.deliveredDoorCount - e.waivedDoorCount) {
        add('remainder-door-count-mismatch');
      }
      if (e.remainderDoorCount < 1) add('no-remainder');
    }
    if (!e.preparedBy) add('missing-preparer');
    if (!e.sentEvidenceRef) add('missing-sent-evidence');
    if (sent > now) add('sent-in-future');
    if (e.items.length === 0) add('no-remainder-items');
    if (!e.remainderOwnerSeat) add('missing-remainder-owner');
    if (!e.remainderPlanEvidenceRef) add('missing-remainder-plan-evidence');
    const deadline = e.remainderDeadlineAt
      ? parseTime(e.remainderDeadlineAt, 'remainderDeadlineAt')
      : null;
    if (deadline === null) add('missing-remainder-deadline');
    else if (deadline < sent) add('remainder-deadline-before-sent');

    // 子包拆分对版:拆了门数和须等于剩余门数
    if (e.childPackets && e.childPackets.length > 0) {
      let childSum = 0;
      for (const c of e.childPackets) {
        if (!Number.isInteger(c.doorCount) || c.doorCount < 1) {
          add(`bad-child-door-count:${c.packetRef}`);
        } else {
          childSum += c.doorCount;
        }
      }
      if (countsOk && childSum !== e.remainderDoorCount) {
        add('child-packet-door-count-mismatch');
      }
    }

    // 逐项剩余账
    let segmentSum = 0;
    let activeDoorCount = 0;
    const queuedTargets: string[] = [];
    const inFlightTargets: string[] = [];
    const retryWaitTargets: string[] = [];
    const exhaustedTargets: string[] = [];
    const abandonedTargets: string[] = [];
    for (const t of e.items) {
      const doorOk = Number.isInteger(t.doorCount) && t.doorCount >= 1;
      if (!doorOk) add(`bad-item-door-count:${t.targetRef}`);
      else segmentSum += t.doorCount;

      const attemptsOk = Number.isInteger(t.attempts) && t.attempts >= 0;
      const maxOk = Number.isInteger(t.maxAttempts) && t.maxAttempts >= 1;
      if (!attemptsOk) add(`bad-attempts:${t.targetRef}`);
      if (!maxOk) add(`bad-max-attempts:${t.targetRef}`);
      else if (t.maxAttempts > config.maxAttemptsCap) {
        add(`max-attempts-over-cap:${t.targetRef}`);
      }
      if (attemptsOk && maxOk && t.attempts > t.maxAttempts) {
        add(`attempts-over-max:${t.targetRef}`);
      }
      if (attemptsOk && t.attempts > 0) {
        if (!t.failureCause) add(`missing-failure-cause:${t.targetRef}`);
        if (!t.failureEvidenceRef) add(`missing-failure-evidence:${t.targetRef}`);
        if (!t.lastAttemptAt) add(`missing-last-attempt-at:${t.targetRef}`);
        else {
          const last = parseTime(t.lastAttemptAt, 'lastAttemptAt');
          if (last < sent) add(`attempt-before-sent:${t.targetRef}`);
          if (last > now) add(`attempt-in-future:${t.targetRef}`);
        }
      }

      if (t.status === 'queued') {
        if (attemptsOk && t.attempts > 0) add(`queued-with-attempts-inconsistent:${t.targetRef}`);
        queuedTargets.push(t.targetRef);
        if (doorOk) activeDoorCount += t.doorCount;
      } else if (t.status === 'in-flight') {
        if (!t.inFlightEvidenceRef) add(`missing-in-flight-evidence:${t.targetRef}`);
        if (!t.inFlightSinceAt) add(`missing-in-flight-since:${t.targetRef}`);
        else {
          const since = parseTime(t.inFlightSinceAt, 'inFlightSinceAt');
          if (since < sent) add(`in-flight-before-sent:${t.targetRef}`);
          if (since > now) add(`in-flight-in-future:${t.targetRef}`);
          else if (now - since > config.inFlightStaleHours * HOUR_MS) {
            add(`stale-in-flight:${t.targetRef}`);
          }
        }
        inFlightTargets.push(t.targetRef);
        if (doorOk) activeDoorCount += t.doorCount;
      } else if (t.status === 'retry-wait') {
        if (attemptsOk && t.attempts === 0) add(`retry-wait-without-attempt:${t.targetRef}`);
        if (attemptsOk && maxOk && t.attempts >= t.maxAttempts) {
          add(`retry-wait-attempts-exhausted:${t.targetRef}`);
        }
        if (!t.nextAttemptAt) add(`missing-next-attempt-at:${t.targetRef}`);
        else {
          const next = parseTime(t.nextAttemptAt, 'nextAttemptAt');
          if (t.lastAttemptAt) {
            const last = parseTime(t.lastAttemptAt, 'lastAttemptAt');
            if (next - last < config.minBackoffMinutes * MINUTE_MS) {
              add(`backoff-too-short:${t.targetRef}`);
            }
          }
          if (next <= now) add(`retry-overdue:${t.targetRef}`);
        }
        retryWaitTargets.push(t.targetRef);
        if (doorOk) activeDoorCount += t.doorCount;
      } else if (t.status === 'exhausted') {
        if (attemptsOk && maxOk && t.attempts < t.maxAttempts) {
          add(`exhausted-before-max-attempts:${t.targetRef}`);
        }
        add(`exhausted-awaiting-ruling:${t.targetRef}`);
        exhaustedTargets.push(t.targetRef);
        if (doorOk) activeDoorCount += t.doorCount;
      } else {
        // abandoned:指挥官批准 + 理由 + 风险签字,明标非送达
        add(`abandoned-not-delivered:${t.targetRef}`);
        if (t.abandonApprovalBy !== 'commander') add(`abandon-not-commander:${t.targetRef}`);
        if (!t.abandonApprovalEvidenceRef) add(`missing-abandon-approval-evidence:${t.targetRef}`);
        if (!t.abandonReason) add(`missing-abandon-reason:${t.targetRef}`);
        if (!t.residualRiskSignedBy) add(`missing-residual-risk-signoff:${t.targetRef}`);
        else if (t.residualRiskSignedBy === e.preparedBy) {
          add(`self-signed-residual-risk:${t.targetRef}`);
        }
        abandonedTargets.push(t.targetRef);
      }
    }
    if (e.items.length > 0 && countsOk && segmentSum !== e.remainderDoorCount) {
      add('item-door-count-mismatch');
    }

    const ageMs = now - sent;
    const allAbandoned =
      e.items.length > 0 && abandonedTargets.length === e.items.length;
    const shapeBlockers = blockers.filter(
      (b) =>
        !b.startsWith('abandoned-not-delivered:') &&
        !b.startsWith('exhausted-awaiting-ruling:'),
    );

    let state: SendPacketRemainderState;
    if (allAbandoned && shapeBlockers.length === 0) {
      state = 'remainder-abandoned';
    } else if (shapeBlockers.length > 0 && e.items.length === 0) {
      state = 'invalid';
    } else if (ageMs > config.escalationHours * HOUR_MS) {
      state = 'remainder-escalated';
      add('escalation-window-expired');
    } else if (deadline !== null && now > deadline && !allAbandoned) {
      state = 'remainder-overdue';
      add('remainder-deadline-expired');
    } else if (exhaustedTargets.length > 0) {
      state = 'remainder-exhausted';
    } else if (ageMs > config.agingHours * HOUR_MS) {
      state = 'remainder-aging';
      add('remainder-aging');
    } else if (shapeBlockers.length > 0) {
      state = 'invalid';
    } else {
      state = 'remainder-governed';
    }
    if (
      deadline !== null &&
      state !== 'remainder-abandoned' &&
      now <= deadline &&
      deadline - now <= config.dueSoonHours * HOUR_MS
    ) {
      dueSoon.push(e.remainderCaseRef);
    }

    if (e.claimedRemainderCleared && state !== 'remainder-abandoned') {
      throw new Error(`claimedRemainderCleared but judged ${state}: ${e.remainderCaseRef}`);
    }
    items.push({
      remainderCaseRef: e.remainderCaseRef,
      packetRef: e.packetRef,
      state,
      queuedTargets,
      inFlightTargets,
      retryWaitTargets,
      exhaustedTargets,
      abandonedTargets,
      remainderDoorCount: countsOk ? e.remainderDoorCount : 0,
      activeDoorCount,
      blockers,
    });
  }

  const governedRemainders = config.enabled
    ? items.filter((i) => i.state === 'remainder-governed').map((i) => i.remainderCaseRef).sort()
    : [];
  const passed =
    config.enabled &&
    items.length > 0 &&
    items.every((i) => i.state === 'remainder-governed');
  return {
    items,
    dueSoon,
    governedRemainders,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketRemainderGoverned(
  entries: SendPacketRemainderEntry[],
  nowIso: string,
  config: SendPacketRemainderConfig = DEFAULT_SEND_PACKET_REMAINDER_CONFIG,
): SendPacketRemainderVerdict {
  const verdict = evaluateSendPacketRemainder(entries, nowIso, config);
  if (!verdict.passed) {
    const blocked = verdict.items
      .filter((i) => i.state !== 'remainder-governed')
      .map((i) => `${i.remainderCaseRef}:${i.state}[${i.blockers.join(',')}]`)
      .join(' ');
    throw new Error(
      `send packet remainder not governed: ${blocked || 'empty batch or disabled'}`,
    );
  }
  return verdict;
}
