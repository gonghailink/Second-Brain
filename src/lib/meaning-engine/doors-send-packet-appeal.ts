// 意义引擎释放包申诉口径 · 真接线新功能片 (liudi-new-s3w111-1225, 2026-12-25)
//
// 建在释放包裁定片之上:裁定片管批准齐后的最终裁定(内含申诉
// 一笔的粗判),本片管申诉本身的完整台账——谁有资格申、凭什么
// 理由申、申诉期间原裁定冻不冻结、谁复核、多久必须结、结成
// 什么、能不能再申:
// - 申诉绑死原裁定:每案须 appealCaseId+rulingCaseId+packetRef+
//   packetDigest(64 位十六进制)+原裁定种类+原裁定时刻+原裁定
//   人+备包人+申请人;摘要坏/原裁定缺失逐件点名恒挡,不拿申 A
//   包裁定的案子冻 B 包的释放。
// - 资格与理由登记:申诉人角色只认登记四类
//   preparer/requester/dissenter/auditor,角色外抛;申诉人须是
//   备包人/申请人/登记异议人之一(auditor 须审计证据),无关人
//   申诉不受理;理由只认登记五类 procedure-error/evidence-error/
//   scope-error/new-evidence/condition-dispute,理由外抛;
//   new-evidence 须新证据指针+为何裁定时未提交说明双齐。
// - 窗与冻结:申诉须在申诉窗(可配,自原裁定起)内提出,窗外
//   逐件点名不受理;受理的申诉自动冻结原裁定释放效力
//   (stay),冻结期间明标 appeal-stay 不许释放,除非指挥官
//   带理由+证据解除冻结(liftStay),解除人不得是申诉人。
// - 复核独立:复核人不得是原裁定人/申诉人/备包人(自复核不
//   采信),须复核理由+证据;复核结论只认登记四类
//   uphold/overturn/remand/dismiss,结论外抛;remand 须发回
//   事项清单非空,overturn 恒挡须重新走批准与裁定,dismiss
//   须驳回理由分类登记(inadmissible/no-merit/duplicate)。
// - 期限与逾期:复核须在复核期限(可配,自受理起)内结案,
//   未结超期明标 review-overdue 恒挡并逐件点名,临近期限列
//   dueSoon;撤回须申诉人本人+理由+证据,撤回后冻结解除但
//   明标 withdrawn 不冒充 uphold;同一原裁定同理由重复申诉
//   直接抛不双计,uphold 后再申须 new-evidence 理由。
// - 原裁定已取代/已过期:申诉明标 moot 恒挡走新案,不拿旧
//   裁定的申诉结果套新裁定。声称已发出/已送达直接抛不受理:
//   申诉结案只决定原裁定效力,不等于已真发出。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,releaseUnfrozen 恒空、passed 恒 false、断言抛。
//   申诉 uphold ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本申诉模型内在册申诉案 0 个,真数未翻。
// 本片只判读释放包申诉案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketAppealRole = 'preparer' | 'requester' | 'dissenter' | 'auditor';
export type SendPacketAppealGround =
  | 'procedure-error'
  | 'evidence-error'
  | 'scope-error'
  | 'new-evidence'
  | 'condition-dispute';
export type SendPacketAppealDecisionKind = 'uphold' | 'overturn' | 'remand' | 'dismiss';
export type SendPacketAppealDismissReason = 'inadmissible' | 'no-merit' | 'duplicate';
export type SendPacketAppealRulingKind = 'release' | 'hold' | 'reject' | 'conditional-release';

export interface SendPacketAppealConfig {
  /** 释放包申诉开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 申诉窗天数(自原裁定时刻起),可配。 */
  appealWindowDays: number;
  /** 复核期限天数(自申诉受理起),可配。 */
  reviewDeadlineDays: number;
  /** 临近期限提醒天数,可配。 */
  dueSoonDays: number;
}

export const DEFAULT_SEND_PACKET_APPEAL_CONFIG: SendPacketAppealConfig = {
  enabled: false,
  appealWindowDays: 7,
  reviewDeadlineDays: 5,
  dueSoonDays: 1,
};

/** 释放包申诉快照(2026-12-25 17:45 CST):208 门 ready,在册申诉案 0 个,真数未翻。 */
export const SEND_PACKET_APPEAL_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:45:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  pendingAppeals: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketAppealStayLift {
  /** 解除冻结人;须 commander 且不得是申诉人。 */
  liftedBy: string;
  /** 解除人角色;只许 commander。 */
  role: string;
  /** 解除时刻 ISO;不得早于申诉、不得在未来。 */
  liftedAt: string;
  /** 解除理由;必填。 */
  reason?: string | null;
  /** 解除证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketAppealDecision {
  /** 复核人;不得是原裁定人/申诉人/备包人。 */
  reviewedBy: string;
  /** 复核结论;只认登记四类。 */
  kind: SendPacketAppealDecisionKind;
  /** 结案时刻 ISO;不得早于申诉、不得在未来。 */
  decidedAt: string;
  /** 复核理由;必填。 */
  reason?: string | null;
  /** 复核证据指针;必填。 */
  evidenceRef?: string | null;
  /** 发回事项清单;remand 必填非空。 */
  remandItems?: string[];
  /** 驳回理由分类;dismiss 必填且只认登记三类。 */
  dismissReason?: SendPacketAppealDismissReason | null;
}

export interface SendPacketAppealWithdrawal {
  /** 撤回人;须申诉人本人。 */
  withdrawnBy: string;
  /** 撤回时刻 ISO;不得早于申诉、不得在未来。 */
  withdrawnAt: string;
  /** 撤回理由;必填。 */
  reason?: string | null;
  /** 撤回证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketAppealCase {
  /** 申诉案号;必填,批内不得重复。 */
  appealCaseId: string;
  /** 原裁定案号;必填。 */
  rulingCaseId: string;
  /** 释放包引用;必填。 */
  packetRef: string;
  /** 包摘要 sha256(64 位十六进制);申诉绑死此摘要。 */
  packetDigest?: string | null;
  /** 原裁定种类;只认登记四类。 */
  rulingKind: SendPacketAppealRulingKind;
  /** 原裁定时刻 ISO;必填,申诉窗自此起算。 */
  ruledAt?: string | null;
  /** 原裁定人;必填,不得自复核。 */
  ruledBy: string;
  /** 备包人;必填。 */
  preparedBy: string;
  /** 申请人;必填。 */
  requestedBy: string;
  /** 登记异议人清单;dissenter 申诉须在此列。 */
  dissenters?: string[];
  /** 申诉人;必填。 */
  appealedBy: string;
  /** 申诉人角色;只认登记四类。 */
  appellantRole: SendPacketAppealRole;
  /** 申诉理由分类;只认登记五类。 */
  ground: SendPacketAppealGround;
  /** 申诉时刻 ISO;须在申诉窗内、不得在未来。 */
  appealedAt: string;
  /** 申诉理由说明;必填。 */
  reason?: string | null;
  /** 申诉证据指针;必填。 */
  evidenceRef?: string | null;
  /** 新证据指针;new-evidence 理由必填。 */
  newEvidenceRef?: string | null;
  /** 为何裁定时未提交说明;new-evidence 理由必填。 */
  newEvidenceWhyLate?: string | null;
  /** 审计证据指针;auditor 申诉必填。 */
  auditEvidenceRef?: string | null;
  /** 同一原裁定此前是否已有 uphold 结案;有则再申须 new-evidence。 */
  priorUpheld?: boolean;
  /** 解除冻结记录;无则受理即冻结。 */
  stayLift?: SendPacketAppealStayLift | null;
  /** 复核结论;未结为 null 明标待复核。 */
  decision?: SendPacketAppealDecision | null;
  /** 撤回记录;与结论同存判矛盾。 */
  withdrawal?: SendPacketAppealWithdrawal | null;
  /** 原裁定已被新裁定取代;true 明标 moot。 */
  rulingSuperseded?: boolean;
  /** 原裁定已过期;true 明标 moot。 */
  rulingExpired?: boolean;
  /** 声称已发出时刻;有值直接抛,本片永不真发出。 */
  sentAt?: string | null;
  /** 声称已送达时刻;有值直接抛。 */
  deliveredAt?: string | null;
}

export type SendPacketAppealState =
  | 'blocked'
  | 'inadmissible'
  | 'appeal-stay'
  | 'stay-lifted-pending'
  | 'review-overdue'
  | 'upheld'
  | 'overturned'
  | 'remanded'
  | 'dismissed'
  | 'withdrawn'
  | 'moot';

export interface SendPacketAppealItem {
  appealCaseId: string;
  rulingCaseId: string;
  packetRef: string;
  state: SendPacketAppealState;
  ground: SendPacketAppealGround;
  /** 是否受理(资格+理由+窗+证据齐)。 */
  admissible: boolean;
  /** 原裁定释放效力当前是否被冻结。 */
  stayed: boolean;
  /** 复核期限时刻;不受理为 null 不垫。 */
  reviewDeadlineAt: string | null;
  /** 是否临近复核期限。 */
  dueSoon: boolean;
  /** 结案种类;未结为 null。 */
  decisionKind: SendPacketAppealDecisionKind | null;
  /** 原裁定效力是否恢复(uphold/dismiss/withdrawn 且开关开);恢复 ≠ 已发出。 */
  releaseUnfrozen: boolean;
  /** 本件挡因逐项点名。 */
  blockReasons: string[];
}

export interface SendPacketAppealVerdict {
  kind: 'meaning-engine-doors-send-packet-appeal';
  /** 全批无挡因且开关开才 true;空批恒 false。 */
  passed: boolean;
  items: SendPacketAppealItem[];
  counts: {
    total: number;
    blocked: number;
    inadmissible: number;
    appealStay: number;
    stayLiftedPending: number;
    reviewOverdue: number;
    upheld: number;
    overturned: number;
    remanded: number;
    dismissed: number;
    withdrawn: number;
    moot: number;
  };
  inadmissible: string[];
  appealStay: string[];
  stayLiftedPending: string[];
  reviewOverdue: string[];
  dueSoon: string[];
  overturned: string[];
  remanded: string[];
  moot: string[];
  /** 原裁定效力恢复的包(开关关恒空);恢复 ≠ 已真发出。 */
  releaseUnfrozen: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;
const ROLES: SendPacketAppealRole[] = ['preparer', 'requester', 'dissenter', 'auditor'];
const GROUNDS: SendPacketAppealGround[] = [
  'procedure-error',
  'evidence-error',
  'scope-error',
  'new-evidence',
  'condition-dispute',
];
const DECISIONS: SendPacketAppealDecisionKind[] = ['uphold', 'overturn', 'remand', 'dismiss'];
const DISMISS_REASONS: SendPacketAppealDismissReason[] = ['inadmissible', 'no-merit', 'duplicate'];
const RULING_KINDS: SendPacketAppealRulingKind[] = ['release', 'hold', 'reject', 'conditional-release'];

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`invalid time ${field}: ${value}`);
  return t;
}

function requireText(value: string | null | undefined, field: string): string {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
  return value;
}

function validateConfig(config: SendPacketAppealConfig): void {
  for (const [k, v] of [
    ['appealWindowDays', config.appealWindowDays],
    ['reviewDeadlineDays', config.reviewDeadlineDays],
    ['dueSoonDays', config.dueSoonDays],
  ] as const) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`invalid config ${k}: ${v}`);
  }
  if (config.dueSoonDays >= config.reviewDeadlineDays) {
    throw new Error('invalid config dueSoonDays must be < reviewDeadlineDays');
  }
}

export function evaluateSendPacketAppeal(
  cases: SendPacketAppealCase[],
  nowIso: string,
  config: SendPacketAppealConfig = DEFAULT_SEND_PACKET_APPEAL_CONFIG,
): SendPacketAppealVerdict {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  const seenCases = new Set<string>();
  const seenRulingGround = new Set<string>();
  const items: SendPacketAppealItem[] = [];

  for (const c of cases) {
    const appealCaseId = requireText(c.appealCaseId, 'appealCaseId');
    if (seenCases.has(appealCaseId)) throw new Error(`duplicate appealCaseId: ${appealCaseId}`);
    seenCases.add(appealCaseId);
    const rulingCaseId = requireText(c.rulingCaseId, 'rulingCaseId');
    const packetRef = requireText(c.packetRef, 'packetRef');
    if (!RULING_KINDS.includes(c.rulingKind)) throw new Error(`unknown ruling kind: ${c.rulingKind}`);
    const ruledBy = requireText(c.ruledBy, 'ruledBy');
    const preparedBy = requireText(c.preparedBy, 'preparedBy');
    const requestedBy = requireText(c.requestedBy, 'requestedBy');
    const appealedBy = requireText(c.appealedBy, 'appealedBy');
    if (!ROLES.includes(c.appellantRole)) throw new Error(`unknown appellant role: ${c.appellantRole}`);
    if (!GROUNDS.includes(c.ground)) throw new Error(`unknown appeal ground: ${c.ground}`);
    const appealedAt = parseTime(requireText(c.appealedAt, 'appealedAt'), 'appealedAt');
    if (appealedAt > now) throw new Error(`appealedAt in future: ${appealCaseId}`);
    if (c.sentAt) throw new Error(`sent claim not accepted, appeal never sends here: ${appealCaseId}`);
    if (c.deliveredAt) throw new Error(`delivered claim not accepted here: ${appealCaseId}`);

    // 同一原裁定同理由重复申诉不双计;撤回案不占位。
    if (!c.withdrawal) {
      const key = `${rulingCaseId}:${c.ground}`;
      if (seenRulingGround.has(key)) throw new Error(`duplicate appeal ground for ruling: ${key}`);
      seenRulingGround.add(key);
    }

    const blockReasons: string[] = [];
    let admissible = true;
    const inadmissible = (r: string) => {
      blockReasons.push(r);
      admissible = false;
    };

    if (!c.packetDigest || !/^[0-9a-f]{64}$/i.test(c.packetDigest)) {
      inadmissible('packet-digest-missing-or-invalid');
    }
    let ruledAt: number | null = null;
    if (!c.ruledAt) {
      inadmissible('ruling-time-missing');
    } else {
      ruledAt = parseTime(c.ruledAt, 'ruledAt');
      if (appealedAt < ruledAt) throw new Error(`appealedAt before ruledAt: ${appealCaseId}`);
      if (appealedAt > ruledAt + config.appealWindowDays * DAY_MS) {
        inadmissible('appeal-out-of-window');
      }
    }
    if (!c.reason?.trim()) inadmissible('appeal-reason-missing');
    if (!c.evidenceRef?.trim()) inadmissible('appeal-evidence-missing');

    // 资格:角色与身份须对版,auditor 须审计证据。
    const dissenters = c.dissenters ?? [];
    if (c.appellantRole === 'preparer' && appealedBy !== preparedBy) inadmissible('appellant-not-preparer');
    if (c.appellantRole === 'requester' && appealedBy !== requestedBy) inadmissible('appellant-not-requester');
    if (c.appellantRole === 'dissenter' && !dissenters.includes(appealedBy)) {
      inadmissible('appellant-not-registered-dissenter');
    }
    if (c.appellantRole === 'auditor' && !c.auditEvidenceRef?.trim()) {
      inadmissible('auditor-appeal-without-audit-evidence');
    }
    if (appealedBy === ruledBy) inadmissible('ruler-appealing-own-ruling');

    if (c.ground === 'new-evidence') {
      if (!c.newEvidenceRef?.trim()) inadmissible('new-evidence-ref-missing');
      if (!c.newEvidenceWhyLate?.trim()) inadmissible('new-evidence-why-late-missing');
    }
    if (c.priorUpheld && c.ground !== 'new-evidence') {
      inadmissible('repeat-appeal-after-uphold-needs-new-evidence');
    }

    const moot = Boolean(c.rulingSuperseded || c.rulingExpired);
    if (c.rulingSuperseded) blockReasons.push('ruling-superseded-appeal-moot');
    if (c.rulingExpired) blockReasons.push('ruling-expired-appeal-moot');

    // 冻结与解除:受理即冻结;解除只许 commander 带理由证据。
    let stayLifted = false;
    if (c.stayLift) {
      const liftedBy = requireText(c.stayLift.liftedBy, 'liftedBy');
      const liftedAt = parseTime(requireText(c.stayLift.liftedAt, 'liftedAt'), 'liftedAt');
      if (liftedAt < appealedAt) throw new Error(`stay lifted before appeal: ${appealCaseId}`);
      if (liftedAt > now) throw new Error(`liftedAt in future: ${appealCaseId}`);
      if (c.stayLift.role !== 'commander') blockReasons.push('stay-lift-not-commander-not-accepted');
      else if (liftedBy === appealedBy) blockReasons.push('stay-lift-by-appellant-not-accepted');
      else if (!c.stayLift.reason?.trim() || !c.stayLift.evidenceRef?.trim()) {
        blockReasons.push('stay-lift-reason-or-evidence-missing');
      } else stayLifted = true;
    }

    // 撤回与结论矛盾判 invalid 挡因。
    let withdrawn = false;
    if (c.withdrawal) {
      const w = c.withdrawal;
      const withdrawnAt = parseTime(requireText(w.withdrawnAt, 'withdrawnAt'), 'withdrawnAt');
      if (withdrawnAt < appealedAt) throw new Error(`withdrawn before appeal: ${appealCaseId}`);
      if (withdrawnAt > now) throw new Error(`withdrawnAt in future: ${appealCaseId}`);
      if (w.withdrawnBy !== appealedBy) blockReasons.push('withdrawal-not-by-appellant');
      else if (!w.reason?.trim() || !w.evidenceRef?.trim()) {
        blockReasons.push('withdrawal-reason-or-evidence-missing');
      } else withdrawn = true;
      if (c.decision) blockReasons.push('withdrawal-and-decision-conflict');
    }

    // 复核结论:独立复核人+理由证据,四类分账。
    let decisionKind: SendPacketAppealDecisionKind | null = null;
    let decided = false;
    if (c.decision && !withdrawn) {
      const d = c.decision;
      const reviewedBy = requireText(d.reviewedBy, 'reviewedBy');
      if (!DECISIONS.includes(d.kind)) throw new Error(`unknown appeal decision: ${d.kind}`);
      decisionKind = d.kind;
      const decidedAt = parseTime(requireText(d.decidedAt, 'decidedAt'), 'decidedAt');
      if (decidedAt < appealedAt) throw new Error(`decided before appeal: ${appealCaseId}`);
      if (decidedAt > now) throw new Error(`decidedAt in future: ${appealCaseId}`);
      if (reviewedBy === ruledBy) blockReasons.push('self-review-by-ruler-not-accepted');
      else if (reviewedBy === appealedBy) blockReasons.push('self-review-by-appellant-not-accepted');
      else if (reviewedBy === preparedBy) blockReasons.push('review-by-preparer-not-accepted');
      else if (!d.reason?.trim() || !d.evidenceRef?.trim()) {
        blockReasons.push('decision-reason-or-evidence-missing');
      } else if (d.kind === 'remand' && !(d.remandItems ?? []).some((x) => x.trim())) {
        blockReasons.push('remand-without-items');
      } else if (d.kind === 'dismiss' && (!d.dismissReason || !DISMISS_REASONS.includes(d.dismissReason))) {
        blockReasons.push('dismiss-without-registered-reason');
      } else decided = true;
      if (decided && d.kind === 'overturn') blockReasons.push('appeal-overturned');
      if (decided && d.kind === 'remand') blockReasons.push('appeal-remanded');
    }

    const reviewDeadlineAtMs = admissible ? appealedAt + config.reviewDeadlineDays * DAY_MS : null;
    const pending = admissible && !decided && !withdrawn && !moot;
    const overdue = pending && reviewDeadlineAtMs != null && now >= reviewDeadlineAtMs;
    const dueSoon =
      pending && !overdue && reviewDeadlineAtMs != null &&
      reviewDeadlineAtMs - now <= config.dueSoonDays * DAY_MS;
    if (overdue) blockReasons.push('review-overdue');
    if (pending && !overdue) blockReasons.push(stayLifted ? 'appeal-pending-stay-lifted' : 'appeal-pending-stay');

    let state: SendPacketAppealState;
    if (moot) state = 'moot';
    else if (!admissible) state = 'inadmissible';
    else if (withdrawn && !c.decision) state = blockReasons.length > 0 ? 'blocked' : 'withdrawn';
    else if (decided && decisionKind === 'uphold') state = 'upheld';
    else if (decided && decisionKind === 'overturn') state = 'overturned';
    else if (decided && decisionKind === 'remand') state = 'remanded';
    else if (decided && decisionKind === 'dismiss') state = 'dismissed';
    else if (overdue) state = 'review-overdue';
    else if (blockReasons.some((r) => r.startsWith('stay-lift') || r.startsWith('withdrawal') || r.includes('review'))) {
      state = 'blocked';
    } else state = stayLifted ? 'stay-lifted-pending' : 'appeal-stay';

    const stayed = admissible && !moot && !withdrawn && !decided && !stayLifted;
    const unfrozenStates: SendPacketAppealState[] = ['upheld', 'dismissed', 'withdrawn'];
    const releaseUnfrozen =
      config.enabled && unfrozenStates.includes(state) && blockReasons.length === 0;

    items.push({
      appealCaseId,
      rulingCaseId,
      packetRef,
      state,
      ground: c.ground,
      admissible,
      stayed,
      reviewDeadlineAt: reviewDeadlineAtMs != null ? new Date(reviewDeadlineAtMs).toISOString() : null,
      dueSoon,
      decisionKind,
      releaseUnfrozen,
      blockReasons,
    });
  }

  const byState = (s: SendPacketAppealState) => items.filter((i) => i.state === s);
  const counts = {
    total: items.length,
    blocked: byState('blocked').length,
    inadmissible: byState('inadmissible').length,
    appealStay: byState('appeal-stay').length,
    stayLiftedPending: byState('stay-lifted-pending').length,
    reviewOverdue: byState('review-overdue').length,
    upheld: byState('upheld').length,
    overturned: byState('overturned').length,
    remanded: byState('remanded').length,
    dismissed: byState('dismissed').length,
    withdrawn: byState('withdrawn').length,
    moot: byState('moot').length,
  };
  const passed = config.enabled && items.length > 0 && items.every((i) => i.blockReasons.length === 0);

  return {
    kind: 'meaning-engine-doors-send-packet-appeal',
    passed,
    items,
    counts,
    inadmissible: byState('inadmissible').map((i) => i.appealCaseId),
    appealStay: byState('appeal-stay').map((i) => i.appealCaseId),
    stayLiftedPending: byState('stay-lifted-pending').map((i) => i.appealCaseId),
    reviewOverdue: byState('review-overdue').map((i) => i.appealCaseId),
    dueSoon: items.filter((i) => i.dueSoon).map((i) => i.appealCaseId),
    overturned: byState('overturned').map((i) => i.appealCaseId),
    remanded: byState('remanded').map((i) => i.appealCaseId),
    moot: byState('moot').map((i) => i.appealCaseId),
    releaseUnfrozen: config.enabled ? items.filter((i) => i.releaseUnfrozen).map((i) => i.packetRef) : [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketAppealClear(
  cases: SendPacketAppealCase[],
  nowIso: string,
  config: SendPacketAppealConfig = DEFAULT_SEND_PACKET_APPEAL_CONFIG,
): SendPacketAppealVerdict {
  const verdict = evaluateSendPacketAppeal(cases, nowIso, config);
  if (!verdict.passed) {
    const reasons = verdict.items.flatMap((i) => i.blockReasons.map((r) => `${i.appealCaseId}:${r}`));
    throw new Error(
      `send packet appeal not clear: ${reasons.length ? reasons.join(', ') : 'empty-or-disabled'}`,
    );
  }
  return verdict;
}
