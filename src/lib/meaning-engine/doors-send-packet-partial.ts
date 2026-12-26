// 意义引擎释放包部分送达口径 · 真接线新功能片 (liudi-new-s3w107-1225, 2026-12-25)
//
// 建在释放包回执/缺口/召回片之上:回执片判送没送到,缺口片管
// 整号缺失,本片管一包多目标只到一部分的中间态——最容易被
// 含糊成"基本送达"的地带,不许部分冒充全部,也不许剩余静默挂着:
// - 包绑死:packetRef + 摘要 64 位 + 声明门数(上限可配)+ 发出
//   时刻/发出证据/备包人;摘要坏/门数坏超限/发出在未来逐件点名。
// - 逐目标对账:每目标一段门数,各段门数之和须与声明门数全等,
//   对不上逐件点名恒挡,不垫数不四舍五入;目标重复抛不双计。
// - 四态分开判:delivered 须回执证据+回执时刻(不早于发出、
//   不在未来);pending 不许带回执(带了判 inconsistent 不采信);
//   failed 须失败成因+失败证据;waived 须指挥官批准+理由+残余
//   风险签字,豁免明标 waived-not-delivered,不等于送达。
// - 部分送达明标:有已达有未达判 partially-delivered-*,已达/
//   待达/失败/豁免门数与目标逐件列明;一个都没到判
//   awaiting-first-delivery,不冒充部分送达;全到才 fully-delivered。
//   自报全送达(claimedFullyDelivered)而实判非全到直接抛。
// - 剩余补发计划:部分送达须有剩余计划——计划目标集须与未达
//   (pending+failed)目标集全等,漏列判 remainder-plan-incomplete,
//   把已达目标列进补发判 duplicate-resend-risk 恒挡(补发只补
//   未达,不重发已达防下游重复消费);计划须责任席+期限+证据。
// - 时限升级:发出后剩余窗(可配默认 24 小时)内未全到判
//   overdue,超升级窗(可配默认 72 小时)判 escalated 恒不通过
//   须指挥官接管;临近剩余窗列 dueSoon 如实报。
// - 闭合口径:全目标 delivered 才 fully-delivered;已达+豁免
//   齐且无 pending/failed 判 resolved-with-waiver(明标非全送达);
//   只有这两态且开关开才 passed,fullyDeliveredPackets 只列全到包。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   出数,fullyDeliveredPackets 恒空、passed 恒 false、断言抛。
//   部分送达判读 ≠ 已真发出 ≠ 已全送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本部分送达模型内在册案 0 个,真数未翻。
// 本片只判读部分送达,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export interface SendPacketPartialConfig {
  /** 释放包部分送达开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 发出后剩余补齐窗小时,可配。 */
  remainderWindowHours: number;
  /** 超窗升级指挥官接管小时,可配。 */
  escalationHours: number;
  /** 临近剩余窗提醒小时,可配。 */
  dueSoonHours: number;
  /** 单包声明门数上限,可配。 */
  maxDoorCount: number;
  /** 单批部分送达案上限,可配;超限整批恒挡分批。 */
  maxBatchCases: number;
}

export const DEFAULT_SEND_PACKET_PARTIAL_CONFIG: SendPacketPartialConfig = {
  enabled: false,
  remainderWindowHours: 24,
  escalationHours: 72,
  dueSoonHours: 4,
  maxDoorCount: 208,
  maxBatchCases: 500,
};

/** 释放包部分送达快照(2026-12-25 17:38 CST):208 门 ready,在册案 0 个,真数未翻。 */
export const SEND_PACKET_PARTIAL_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:38:00+08:00',
  readyDoors: 208,
  registeredPartialCases: 0,
  fullyDeliveredPackets: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const SEND_PACKET_PARTIAL_TARGET_STATUSES = [
  'delivered',
  'pending',
  'failed',
  'waived',
] as const;
export type SendPacketPartialTargetStatus =
  (typeof SEND_PACKET_PARTIAL_TARGET_STATUSES)[number];

export interface SendPacketPartialTarget {
  /** 目标引用;案内唯一,重复直接抛。 */
  targetRef: string;
  /** 本目标段门数;正整数,各段之和须等于声明门数。 */
  doorCount: number;
  /** 目标状态;只认登记四态,状态外抛。 */
  status: SendPacketPartialTargetStatus;
  /** 回执证据;delivered 必填,pending 带了判 inconsistent。 */
  receiptEvidenceRef?: string | null;
  /** 回执时刻 ISO;delivered 必填,不早于发出、不在未来。 */
  receiptAt?: string | null;
  /** 失败成因;failed 必填。 */
  failureCause?: string | null;
  /** 失败证据;failed 必填。 */
  failureEvidenceRef?: string | null;
  /** 豁免批准人;waived 必填且须 commander。 */
  waiverApprovalBy?: string | null;
  /** 豁免批准证据;waived 必填。 */
  waiverApprovalEvidenceRef?: string | null;
  /** 豁免理由;waived 必填。 */
  waiverReason?: string | null;
  /** 豁免残余风险签字人;waived 必填,不得是备包人。 */
  residualRiskSignedBy?: string | null;
}

export interface SendPacketPartialEntry {
  /** 部分送达案引用;批内唯一,重复直接抛。 */
  partialCaseRef: string;
  /** 释放包引用;批内唯一,重复直接抛不双计。 */
  packetRef: string;
  /** 包摘要;64 位十六进制。 */
  packetDigest: string;
  /** 声明门数;正整数且不超上限,各目标段之和须与之全等。 */
  declaredDoorCount: number;
  /** 备包人;必填,豁免风险签字不得是备包人自签。 */
  preparedBy: string;
  /** 发出时刻 ISO;必填,不得在未来。 */
  sentAt: string;
  /** 发出证据;必填。 */
  sentEvidenceRef: string;
  /** 逐目标送达账;非空。 */
  targets: SendPacketPartialTarget[];
  /** 剩余补发计划目标集;部分送达必填,须与未达目标集全等。 */
  remainderPlanTargetRefs?: string[] | null;
  /** 剩余补发责任席;有未达时必填。 */
  remainderOwnerSeat?: string | null;
  /** 剩余补发期限 ISO;有未达时必填。 */
  remainderDeadlineAt?: string | null;
  /** 剩余补发计划证据;有未达时必填。 */
  remainderPlanEvidenceRef?: string | null;
  /** 自报全送达;实判非 fully-delivered 时直接抛,不采信自报。 */
  claimedFullyDelivered?: boolean;
}

export type SendPacketPartialState =
  | 'fully-delivered'
  | 'resolved-with-waiver'
  | 'partially-delivered-awaiting-remainder'
  | 'partially-delivered-overdue'
  | 'partially-delivered-escalated'
  | 'awaiting-first-delivery'
  | 'invalid';

export interface SendPacketPartialItem {
  partialCaseRef: string;
  packetRef: string;
  state: SendPacketPartialState;
  deliveredTargets: string[];
  pendingTargets: string[];
  failedTargets: string[];
  waivedTargets: string[];
  deliveredDoorCount: number;
  undeliveredDoorCount: number;
  blockers: string[];
}

export interface SendPacketPartialVerdict {
  items: SendPacketPartialItem[];
  /** 临近剩余补齐窗的部分送达案,逐件点名如实报。 */
  dueSoon: string[];
  /** 开关开且全目标 delivered 的包才列;关着恒空,豁免闭合不列。 */
  fullyDeliveredPackets: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const HOUR_MS = 3_600_000;

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (Number.isNaN(t)) throw new Error(`invalid ${field}: ${value}`);
  return t;
}

export function evaluateSendPacketPartial(
  entries: SendPacketPartialEntry[],
  nowIso: string,
  config: SendPacketPartialConfig = DEFAULT_SEND_PACKET_PARTIAL_CONFIG,
): SendPacketPartialVerdict {
  const now = parseTime(nowIso, 'now');
  if (!Array.isArray(entries)) throw new Error('entries must be an array');
  const seenCases = new Set<string>();
  const seenPackets = new Set<string>();
  for (const e of entries) {
    if (!e.partialCaseRef) throw new Error('partialCaseRef required');
    if (seenCases.has(e.partialCaseRef)) {
      throw new Error(`duplicate partialCaseRef: ${e.partialCaseRef}`);
    }
    seenCases.add(e.partialCaseRef);
    if (!e.packetRef) throw new Error('packetRef required');
    if (seenPackets.has(e.packetRef)) {
      throw new Error(`duplicate packetRef: ${e.packetRef}`);
    }
    seenPackets.add(e.packetRef);
    if (!Array.isArray(e.targets)) throw new Error(`targets must be an array: ${e.partialCaseRef}`);
    const seenTargets = new Set<string>();
    for (const t of e.targets) {
      if (!t.targetRef) throw new Error(`targetRef required: ${e.partialCaseRef}`);
      if (seenTargets.has(t.targetRef)) {
        throw new Error(`duplicate targetRef ${t.targetRef} in ${e.partialCaseRef}`);
      }
      seenTargets.add(t.targetRef);
      if (!SEND_PACKET_PARTIAL_TARGET_STATUSES.includes(t.status)) {
        throw new Error(`unknown target status: ${t.status}`);
      }
    }
  }

  const items: SendPacketPartialItem[] = [];
  const dueSoon: string[] = [];

  for (const e of entries) {
    const blockers: string[] = [];
    const add = (b: string) => {
      if (!blockers.includes(b)) blockers.push(b);
    };
    if (entries.length > config.maxBatchCases) add('batch-over-limit');

    const sent = parseTime(e.sentAt, 'sentAt');
    if (!DIGEST_RE.test(e.packetDigest ?? '')) add('bad-packet-digest');
    if (
      !Number.isInteger(e.declaredDoorCount) ||
      e.declaredDoorCount < 1 ||
      e.declaredDoorCount > config.maxDoorCount
    ) {
      add('bad-declared-door-count');
    }
    if (!e.preparedBy) add('missing-preparer');
    if (!e.sentEvidenceRef) add('missing-sent-evidence');
    if (sent > now) add('sent-in-future');
    if (e.targets.length === 0) add('no-targets');

    // 逐目标对账
    let segmentSum = 0;
    let deliveredDoorCount = 0;
    const deliveredTargets: string[] = [];
    const pendingTargets: string[] = [];
    const failedTargets: string[] = [];
    const waivedTargets: string[] = [];
    for (const t of e.targets) {
      if (!Number.isInteger(t.doorCount) || t.doorCount < 1) {
        add(`bad-target-door-count:${t.targetRef}`);
      } else {
        segmentSum += t.doorCount;
      }
      if (t.status === 'delivered') {
        let receiptOk = true;
        if (!t.receiptEvidenceRef) {
          add(`missing-receipt-evidence:${t.targetRef}`);
          receiptOk = false;
        }
        if (!t.receiptAt) {
          add(`missing-receipt-at:${t.targetRef}`);
          receiptOk = false;
        } else {
          const receipt = parseTime(t.receiptAt, 'receiptAt');
          if (receipt < sent) {
            add(`receipt-before-sent:${t.targetRef}`);
            receiptOk = false;
          }
          if (receipt > now) {
            add(`receipt-in-future:${t.targetRef}`);
            receiptOk = false;
          }
        }
        // 回执不齐的"已达"不计入已达,不垫送达数
        if (receiptOk) {
          deliveredTargets.push(t.targetRef);
          if (Number.isInteger(t.doorCount) && t.doorCount > 0) {
            deliveredDoorCount += t.doorCount;
          }
        } else {
          pendingTargets.push(t.targetRef);
        }
      } else if (t.status === 'pending') {
        if (t.receiptEvidenceRef || t.receiptAt) {
          add(`pending-with-receipt-inconsistent:${t.targetRef}`);
        }
        pendingTargets.push(t.targetRef);
      } else if (t.status === 'failed') {
        if (!t.failureCause) add(`missing-failure-cause:${t.targetRef}`);
        if (!t.failureEvidenceRef) add(`missing-failure-evidence:${t.targetRef}`);
        failedTargets.push(t.targetRef);
      } else {
        // waived:指挥官批准 + 理由 + 风险签字,明标非送达
        add(`waived-not-delivered:${t.targetRef}`);
        if (t.waiverApprovalBy !== 'commander') add(`waiver-not-commander:${t.targetRef}`);
        if (!t.waiverApprovalEvidenceRef) add(`missing-waiver-approval-evidence:${t.targetRef}`);
        if (!t.waiverReason) add(`missing-waiver-reason:${t.targetRef}`);
        if (!t.residualRiskSignedBy) add(`missing-residual-risk-signoff:${t.targetRef}`);
        else if (t.residualRiskSignedBy === e.preparedBy) {
          add(`self-signed-residual-risk:${t.targetRef}`);
        }
        waivedTargets.push(t.targetRef);
      }
    }
    if (e.targets.length > 0 && segmentSum !== e.declaredDoorCount) {
      add('segment-door-count-mismatch');
    }

    const undeliveredTargets = [...pendingTargets, ...failedTargets];
    const undeliveredDoorCount =
      Number.isInteger(e.declaredDoorCount) && e.declaredDoorCount > 0
        ? Math.max(0, e.declaredDoorCount - deliveredDoorCount)
        : 0;

    // 剩余补发计划:目标集须与未达集全等,只补未达不重发已达
    if (undeliveredTargets.length > 0) {
      const plan = e.remainderPlanTargetRefs ?? null;
      if (!plan || plan.length === 0) {
        add('missing-remainder-plan');
      } else {
        const planSet = new Set(plan);
        if (planSet.size !== plan.length) add('remainder-plan-duplicate-target');
        for (const ref of undeliveredTargets) {
          if (!planSet.has(ref)) add(`remainder-plan-incomplete:${ref}`);
        }
        for (const ref of plan) {
          if (deliveredTargets.includes(ref)) add(`duplicate-resend-risk:${ref}`);
          else if (waivedTargets.includes(ref)) add(`remainder-plan-includes-waived:${ref}`);
          else if (!undeliveredTargets.includes(ref)) add(`remainder-plan-unknown-target:${ref}`);
        }
      }
      if (!e.remainderOwnerSeat) add('missing-remainder-owner');
      if (!e.remainderPlanEvidenceRef) add('missing-remainder-plan-evidence');
      if (!e.remainderDeadlineAt) add('missing-remainder-deadline');
      else if (parseTime(e.remainderDeadlineAt, 'remainderDeadlineAt') < sent) {
        add('remainder-deadline-before-sent');
      }
    }

    const shapeBlockers = blockers.filter((b) => !b.startsWith('waived-not-delivered:'));
    const allDelivered =
      e.targets.length > 0 &&
      deliveredTargets.length === e.targets.length &&
      shapeBlockers.length === 0;
    const resolvedWithWaiver =
      e.targets.length > 0 &&
      undeliveredTargets.length === 0 &&
      waivedTargets.length > 0 &&
      deliveredTargets.length + waivedTargets.length === e.targets.length &&
      shapeBlockers.length === 0;

    const ageMs = now - sent;
    let state: SendPacketPartialState;
    if (allDelivered) {
      state = 'fully-delivered';
    } else if (resolvedWithWaiver) {
      state = 'resolved-with-waiver';
    } else if (deliveredTargets.length === 0) {
      state = e.targets.length === 0 || shapeBlockers.length > 0 && pendingTargets.length === 0 && failedTargets.length === 0
        ? 'invalid'
        : 'awaiting-first-delivery';
      if (ageMs > config.escalationHours * HOUR_MS) add('escalation-window-expired');
      else if (ageMs > config.remainderWindowHours * HOUR_MS) add('remainder-window-expired');
    } else if (ageMs > config.escalationHours * HOUR_MS) {
      state = 'partially-delivered-escalated';
      add('escalation-window-expired');
    } else if (ageMs > config.remainderWindowHours * HOUR_MS) {
      state = 'partially-delivered-overdue';
      add('remainder-window-expired');
    } else {
      state = 'partially-delivered-awaiting-remainder';
    }
    if (
      !allDelivered &&
      !resolvedWithWaiver &&
      ageMs >= 0 &&
      ageMs <= config.remainderWindowHours * HOUR_MS &&
      config.remainderWindowHours * HOUR_MS - ageMs <= config.dueSoonHours * HOUR_MS
    ) {
      dueSoon.push(e.partialCaseRef);
    }

    if (e.claimedFullyDelivered && state !== 'fully-delivered') {
      throw new Error(`claimedFullyDelivered but judged ${state}: ${e.partialCaseRef}`);
    }
    items.push({
      partialCaseRef: e.partialCaseRef,
      packetRef: e.packetRef,
      state,
      deliveredTargets,
      pendingTargets,
      failedTargets,
      waivedTargets,
      deliveredDoorCount,
      undeliveredDoorCount,
      blockers,
    });
  }

  const fullyDeliveredPackets = config.enabled
    ? items.filter((i) => i.state === 'fully-delivered').map((i) => i.packetRef).sort()
    : [];
  const passed =
    config.enabled &&
    items.length > 0 &&
    items.every(
      (i) => i.state === 'fully-delivered' || i.state === 'resolved-with-waiver',
    );
  return {
    items,
    dueSoon,
    fullyDeliveredPackets,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketPartialResolved(
  entries: SendPacketPartialEntry[],
  nowIso: string,
  config: SendPacketPartialConfig = DEFAULT_SEND_PACKET_PARTIAL_CONFIG,
): SendPacketPartialVerdict {
  const verdict = evaluateSendPacketPartial(entries, nowIso, config);
  if (!verdict.passed) {
    const blocked = verdict.items
      .filter(
        (i) => i.state !== 'fully-delivered' && i.state !== 'resolved-with-waiver',
      )
      .map((i) => `${i.partialCaseRef}:${i.state}[${i.blockers.join(',')}]`)
      .join(' ');
    throw new Error(
      `send packet partial delivery not resolved: ${blocked || 'empty batch or disabled'}`,
    );
  }
  return verdict;
}
