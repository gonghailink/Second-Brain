// 意义引擎释放包决策口径 · 真接线新功能片 (liudi-new-s3w118-1225, 2026-12-25)
//
// 建在释放包就绪/清障/解除片之上:就绪管八维上游结论汇到
// 一处,清障管障碍面逐项查清,本片管决策本身——go/no-go
// 怎么投、谁拍板、否决能不能被推翻、附条件与延期怎么算,
// 决策作出不等于已真发出:
// - 决策绑死包:每案须 decisionCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人;摘要坏逐件
//   点名恒挡。决策后包摘要变了(currentDigest 不全等)恒挡
//   须重新决策,不拿旧决策罩新包。声称已发出/已送达直接
//   抛:go 只决定能不能进发送窗,不等于已真发出。
// - 六判据逐项表态:readiness/license/budget/downstream/
//   membership/risk,判据外抛;声明判据数须与逐项数全等,
//   缺判据逐项点名,同判据重复不双计。表态只认 go/no-go/
//   abstain/pending:pending 明标未表态恒挡,abstain 须理由
//   且不计入赞成。每项须表态人+时刻+证据,表态人不得是
//   备包人(自备自投不采信),时刻不得在未来,超有效期
//   (可配)判 stale 恒挡须重投。
// - 否决分级:readiness/license/membership 三判据为强制判据,
//   任一 no-go 即一票否决,指挥官也不许推翻——包没就绪、
//   许可没清、会员门没开,不许一纸 go 放行。其余判据
//   no-go 为咨询异议:指挥官 go 时须带推翻理由+证据,异议
//   原样留痕不抹掉;没推翻记录的 go 恒挡。赞成数须达
//   法定数(可配),弃权不凑数。
// - 拍板独立:决策只许指挥官带理由+证据,不得早于最后
//   表态;决策种类只认 go/no-go/deferred/conditional-go。
//   no-go 须否决成因登记(六类)+下步引用,否了不等于包
//   作废,重来走新案。deferred 须复议期限+理由,延期次数
//   封顶(可配),到期未复议明标恒挡,不无限拖。conditional-go
//   须条件逐条登记,条件未全满足明标 conditional-pending
//   恒挡,满足须时刻+证据且不早于决策。
// - 决策有时效:go/conditional-go 有效期可配,过期判
//   decision-expired 恒挡须重新决策,临近到期列 dueSoon,
//   过期不自动续。生效未到 awaiting-effective。异议未消解
//   恒挡;包取代/召回 moot;空批恒不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,decisionClear 恒空、passed 恒 false、断言抛。
//   决策 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本决策模型内在册决策案 0 个,真数未翻。
// 本片只判读释放包决策案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketGoNoGoCriterion =
  | 'readiness'
  | 'license'
  | 'budget'
  | 'downstream'
  | 'membership'
  | 'risk';
export type SendPacketGoNoGoVote = 'go' | 'no-go' | 'abstain' | 'pending';
export type SendPacketGoNoGoDecision = 'go' | 'no-go' | 'deferred' | 'conditional-go';
export type SendPacketGoNoGoRejectionCause =
  | 'not-ready'
  | 'license-blocked'
  | 'budget-blocked'
  | 'downstream-not-accepting'
  | 'membership-closed'
  | 'risk-too-high';

export interface SendPacketGoNoGoConfig {
  /** 释放包决策开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 判据表态有效期小时数,可配;超期 stale 须重投。 */
  voteValidityHours: number;
  /** go 决策有效期小时数,可配;过期须重新决策。 */
  decisionValidityHours: number;
  /** 赞成法定数,可配;弃权不凑数。 */
  minGoVotes: number;
  /** 延期次数封顶,可配。 */
  maxDeferrals: number;
  /** 临近决策到期提醒小时数,可配。 */
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_GO_NO_GO_CONFIG: SendPacketGoNoGoConfig = {
  enabled: false,
  voteValidityHours: 12,
  decisionValidityHours: 24,
  minGoVotes: 4,
  maxDeferrals: 2,
  dueSoonHours: 2,
};

/** 释放包决策快照(2026-12-25 17:58 CST):208 门 ready,在册决策案 0 个,真数未翻。 */
export const SEND_PACKET_GO_NO_GO_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:58:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  decisionClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketGoNoGoCriterionVote {
  /** 决策判据;只认登记六判据,案内不得重复。 */
  criterion: SendPacketGoNoGoCriterion;
  /** 表态;只认 go/no-go/abstain/pending。 */
  vote: SendPacketGoNoGoVote;
  /** 表态人;不得是备包人,自备自投不采信。 */
  votedBy?: string | null;
  /** 表态时刻 ISO;不得在未来,超有效期 stale。 */
  votedAt?: string | null;
  /** 表态证据指针;go/no-go 必填。 */
  evidenceRef?: string | null;
  /** 弃权理由;abstain 必填。 */
  abstainReason?: string | null;
}

export interface SendPacketGoNoGoCondition {
  /** 条件引用;必填,案内不得重复。 */
  conditionRef: string;
  /** 满足时刻 ISO;未满足留空。 */
  satisfiedAt?: string | null;
  /** 满足证据指针;满足时必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketGoNoGoCase {
  /** 决策案号;必填,批内不得重复。 */
  decisionCaseId: string;
  /** 释放包引用;必填,同包只许一笔未终态决策案。 */
  packetRef: string;
  /** 决策时包摘要 sha256(64 位十六进制);决策绑死此摘要。 */
  packetDigest?: string | null;
  /** 当前包摘要;与决策摘要不全等恒挡须重新决策。 */
  currentDigest?: string | null;
  /** 包内门数;必填正整数。 */
  doorCount: number;
  /** 备包人;必填,不得自投。 */
  preparedBy: string;
  /** 申请人;必填。 */
  requestedBy: string;
  /** 声明判据总数;须与逐项判据数全等,少报恒挡。 */
  declaredCriterionCount: number;
  /** 逐项判据表态;六判据必备逐项登记。 */
  criteria: SendPacketGoNoGoCriterionVote[];
  /** 决策种类;只认 go/no-go/deferred/conditional-go。 */
  decision?: SendPacketGoNoGoDecision | null;
  /** 决策人;只许 commander。 */
  decidedBy?: string | null;
  /** 决策时刻 ISO;不得早于最后表态、不得在未来。 */
  decidedAt?: string | null;
  /** 决策理由;必填。 */
  decisionReason?: string | null;
  /** 决策证据指针;必填。 */
  decisionEvidenceRef?: string | null;
  /** 推翻咨询异议理由;有咨询 no-go 仍 go 时必填。 */
  overrideReason?: string | null;
  /** 推翻咨询异议证据指针;有咨询 no-go 仍 go 时必填。 */
  overrideEvidenceRef?: string | null;
  /** 否决成因;no-go 必填,只认登记六类。 */
  rejectionCause?: SendPacketGoNoGoRejectionCause | null;
  /** 否决后下步引用;no-go 必填。 */
  nextStepRef?: string | null;
  /** 复议期限 ISO;deferred 必填且晚于决策。 */
  revisitAt?: string | null;
  /** 已延期次数;deferred 须不超封顶。 */
  deferralCount?: number;
  /** 附条件清单;conditional-go 必填非空。 */
  conditions?: SendPacketGoNoGoCondition[];
  /** 生效时刻 ISO;未到 awaiting-effective。 */
  effectiveAt?: string | null;
  /** 未消解异议引用;有则恒挡。 */
  openObjectionRef?: string | null;
  /** 取代/召回标记;moot 恒挡走新案。 */
  supersededOrRecalled?: boolean;
  /** 声称已发出;true 直接抛。 */
  claimedSent?: boolean;
  /** 声称已送达;true 直接抛。 */
  claimedDelivered?: boolean;
}

export type SendPacketGoNoGoVerdict =
  | 'go'
  | 'no-go'
  | 'deferred'
  | 'conditional-pending'
  | 'awaiting-effective'
  | 'decision-expired'
  | 'moot'
  | 'invalid';

export interface SendPacketGoNoGoCaseResult {
  decisionCaseId: string;
  packetRef: string;
  verdict: SendPacketGoNoGoVerdict;
  blockers: string[];
  missingCriteria: SendPacketGoNoGoCriterion[];
  goVotes: number;
  mandatoryNoGo: SendPacketGoNoGoCriterion[];
  advisoryNoGo: SendPacketGoNoGoCriterion[];
  decisionExpiresAt: string | null;
  dueSoon: boolean;
}

export interface SendPacketGoNoGoSummary {
  enabled: boolean;
  totalCases: number;
  goCases: number;
  decisionClear: string[];
  results: SendPacketGoNoGoCaseResult[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const CRITERIA: SendPacketGoNoGoCriterion[] = [
  'readiness',
  'license',
  'budget',
  'downstream',
  'membership',
  'risk',
];
const MANDATORY: SendPacketGoNoGoCriterion[] = ['readiness', 'license', 'membership'];
const VOTES: SendPacketGoNoGoVote[] = ['go', 'no-go', 'abstain', 'pending'];
const DECISIONS: SendPacketGoNoGoDecision[] = ['go', 'no-go', 'deferred', 'conditional-go'];
const REJECTION_CAUSES: SendPacketGoNoGoRejectionCause[] = [
  'not-ready',
  'license-blocked',
  'budget-blocked',
  'downstream-not-accepting',
  'membership-closed',
  'risk-too-high',
];
const DIGEST_RE = /^[0-9a-f]{64}$/i;
const HOUR_MS = 3600_000;

function parseTime(value: string | null | undefined, label: string): number | null {
  if (value == null || value === '') return null;
  const t = Date.parse(value);
  if (Number.isNaN(t)) throw new Error(`send-packet-go-no-go: bad time ${label}=${value}`);
  return t;
}

function validateConfig(config: SendPacketGoNoGoConfig): void {
  for (const [k, v] of Object.entries(config)) {
    if (k === 'enabled') {
      if (typeof v !== 'boolean') throw new Error('send-packet-go-no-go: enabled must be boolean');
    } else if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) {
      throw new Error(`send-packet-go-no-go: bad config ${k}=${v}`);
    }
  }
  if (!Number.isInteger(config.minGoVotes) || config.minGoVotes > CRITERIA.length) {
    throw new Error('send-packet-go-no-go: bad minGoVotes');
  }
  if (!Number.isInteger(config.maxDeferrals)) {
    throw new Error('send-packet-go-no-go: bad maxDeferrals');
  }
}

export function summarizeSendPacketGoNoGo(
  cases: SendPacketGoNoGoCase[],
  nowIso: string,
  config: SendPacketGoNoGoConfig = DEFAULT_SEND_PACKET_GO_NO_GO_CONFIG,
): SendPacketGoNoGoSummary {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  if (now == null) throw new Error('send-packet-go-no-go: now required');
  if (!Array.isArray(cases)) throw new Error('send-packet-go-no-go: cases must be array');

  const seenCaseIds = new Set<string>();
  const seenPackets = new Set<string>();
  const results: SendPacketGoNoGoCaseResult[] = [];

  for (const c of cases) {
    if (!c || typeof c !== 'object') throw new Error('send-packet-go-no-go: bad case');
    if (!c.decisionCaseId || !c.packetRef || !c.preparedBy || !c.requestedBy) {
      throw new Error('send-packet-go-no-go: case identity fields required');
    }
    if (seenCaseIds.has(c.decisionCaseId)) {
      throw new Error(`send-packet-go-no-go: duplicate case ${c.decisionCaseId}`);
    }
    seenCaseIds.add(c.decisionCaseId);
    if (seenPackets.has(c.packetRef)) {
      throw new Error(`send-packet-go-no-go: duplicate packet ${c.packetRef}`);
    }
    seenPackets.add(c.packetRef);
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error('send-packet-go-no-go: decision is not sent/delivered');
    }
    if (!Number.isInteger(c.doorCount) || c.doorCount <= 0) {
      throw new Error(`send-packet-go-no-go: bad doorCount ${c.doorCount}`);
    }
    if (!Array.isArray(c.criteria)) throw new Error('send-packet-go-no-go: criteria must be array');
    if (!Number.isInteger(c.declaredCriterionCount) || c.declaredCriterionCount < 0) {
      throw new Error('send-packet-go-no-go: bad declaredCriterionCount');
    }
    if (c.decision != null && !DECISIONS.includes(c.decision)) {
      throw new Error(`send-packet-go-no-go: unknown decision ${c.decision}`);
    }
    if (c.rejectionCause != null && !REJECTION_CAUSES.includes(c.rejectionCause)) {
      throw new Error(`send-packet-go-no-go: unknown rejectionCause ${c.rejectionCause}`);
    }

    const blockers: string[] = [];
    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
    if (!c.currentDigest || !DIGEST_RE.test(c.currentDigest)) blockers.push('bad-current-digest');
    else if (c.packetDigest && c.currentDigest.toLowerCase() !== c.packetDigest.toLowerCase()) {
      blockers.push('digest-changed-redecide');
    }

    if (c.declaredCriterionCount !== c.criteria.length) blockers.push('declared-criterion-mismatch');
    const seenCriteria = new Set<string>();
    let lastVotedAt: number | null = null;
    let goVotes = 0;
    const mandatoryNoGo: SendPacketGoNoGoCriterion[] = [];
    const advisoryNoGo: SendPacketGoNoGoCriterion[] = [];
    for (const v of c.criteria) {
      if (!CRITERIA.includes(v.criterion)) {
        throw new Error(`send-packet-go-no-go: unknown criterion ${v.criterion}`);
      }
      if (!VOTES.includes(v.vote)) {
        throw new Error(`send-packet-go-no-go: unknown vote ${v.vote}`);
      }
      if (seenCriteria.has(v.criterion)) blockers.push(`duplicate-criterion:${v.criterion}`);
      seenCriteria.add(v.criterion);
      if (v.vote === 'pending') {
        blockers.push(`pending:${v.criterion}`);
        continue;
      }
      if (v.vote === 'abstain') {
        if (!v.abstainReason) blockers.push(`abstain-without-reason:${v.criterion}`);
        if (MANDATORY.includes(v.criterion)) blockers.push(`mandatory-abstain:${v.criterion}`);
      }
      if (v.vote === 'go') goVotes += 1;
      if (v.vote === 'no-go') {
        if (MANDATORY.includes(v.criterion)) mandatoryNoGo.push(v.criterion);
        else advisoryNoGo.push(v.criterion);
      }
      if (v.vote === 'go' || v.vote === 'no-go') {
        if (!v.evidenceRef) blockers.push(`missing-evidence:${v.criterion}`);
      }
      if (!v.votedBy) blockers.push(`missing-voter:${v.criterion}`);
      else if (v.votedBy === c.preparedBy) blockers.push(`self-vote:${v.criterion}`);
      const votedAt = parseTime(v.votedAt, `${v.criterion}.votedAt`);
      if (votedAt == null) blockers.push(`missing-voted-at:${v.criterion}`);
      else {
        if (votedAt > now) blockers.push(`future-vote:${v.criterion}`);
        if (now - votedAt > config.voteValidityHours * HOUR_MS) blockers.push(`stale:${v.criterion}`);
        lastVotedAt = lastVotedAt == null ? votedAt : Math.max(lastVotedAt, votedAt);
      }
    }
    const missingCriteria = CRITERIA.filter((x) => !seenCriteria.has(x));
    for (const x of missingCriteria) blockers.push(`missing-criterion:${x}`);
    if (goVotes < config.minGoVotes) blockers.push('go-votes-below-quorum');

    const decidedAt = parseTime(c.decidedAt, 'decidedAt');
    if (!c.decision || !c.decidedBy || decidedAt == null || !c.decisionReason || !c.decisionEvidenceRef) {
      blockers.push('missing-decision');
    } else {
      if (c.decidedBy !== 'commander') blockers.push('decision-not-commander');
      if (decidedAt > now) blockers.push('future-decision');
      if (lastVotedAt != null && decidedAt < lastVotedAt) blockers.push('decision-before-votes');
    }

    const isGoDecision = c.decision === 'go' || c.decision === 'conditional-go';
    if (isGoDecision && mandatoryNoGo.length > 0) {
      for (const x of mandatoryNoGo) blockers.push(`mandatory-veto:${x}`);
    }
    if (isGoDecision && advisoryNoGo.length > 0 && (!c.overrideReason || !c.overrideEvidenceRef)) {
      blockers.push('advisory-dissent-not-overridden');
    }
    if (c.decision === 'no-go') {
      if (!c.rejectionCause) blockers.push('missing-rejection-cause');
      if (!c.nextStepRef) blockers.push('missing-next-step');
    }
    const revisitAt = parseTime(c.revisitAt, 'revisitAt');
    if (c.decision === 'deferred') {
      if (revisitAt == null) blockers.push('missing-revisit-at');
      else if (decidedAt != null && revisitAt <= decidedAt) blockers.push('revisit-not-after-decision');
      else if (now > revisitAt) blockers.push('revisit-overdue');
      const deferrals = c.deferralCount ?? 0;
      if (!Number.isInteger(deferrals) || deferrals < 0) {
        throw new Error(`send-packet-go-no-go: bad deferralCount ${c.deferralCount}`);
      }
      if (deferrals > config.maxDeferrals) blockers.push('deferral-cap-exceeded');
    }
    let conditionsPending = false;
    if (c.decision === 'conditional-go') {
      const conditions = c.conditions ?? [];
      if (!Array.isArray(conditions) || conditions.length === 0) {
        blockers.push('missing-conditions');
        conditionsPending = true;
      } else {
        const seenConditions = new Set<string>();
        for (const cond of conditions) {
          if (!cond.conditionRef) throw new Error('send-packet-go-no-go: conditionRef required');
          if (seenConditions.has(cond.conditionRef)) blockers.push(`duplicate-condition:${cond.conditionRef}`);
          seenConditions.add(cond.conditionRef);
          const satisfiedAt = parseTime(cond.satisfiedAt, `${cond.conditionRef}.satisfiedAt`);
          if (satisfiedAt == null || !cond.evidenceRef) {
            conditionsPending = true;
            blockers.push(`condition-pending:${cond.conditionRef}`);
          } else {
            if (satisfiedAt > now) blockers.push(`future-condition:${cond.conditionRef}`);
            if (decidedAt != null && satisfiedAt < decidedAt) {
              blockers.push(`condition-before-decision:${cond.conditionRef}`);
            }
          }
        }
      }
    }

    const effectiveAt = parseTime(c.effectiveAt, 'effectiveAt');
    if (c.openObjectionRef) blockers.push('open-objection');

    let decisionExpiresAt: string | null = null;
    let dueSoon = false;
    let decisionExpired = false;
    if (isGoDecision && decidedAt != null) {
      const expiry = decidedAt + config.decisionValidityHours * HOUR_MS;
      decisionExpiresAt = new Date(expiry).toISOString();
      decisionExpired = now > expiry;
      dueSoon = !decisionExpired && expiry - now <= config.dueSoonHours * HOUR_MS;
      if (decisionExpired) blockers.push('decision-expired');
    }

    let verdict: SendPacketGoNoGoVerdict;
    if (c.supersededOrRecalled) {
      verdict = 'moot';
      blockers.push('superseded-or-recalled');
    } else if (decisionExpired) {
      verdict = 'decision-expired';
    } else if (effectiveAt != null && now < effectiveAt && isGoDecision) {
      verdict = 'awaiting-effective';
      blockers.push('awaiting-effective');
    } else if (c.decision === 'conditional-go' && conditionsPending) {
      verdict = 'conditional-pending';
    } else if (blockers.length > 0) {
      verdict = 'invalid';
    } else if (c.decision === 'go' || c.decision === 'conditional-go') {
      verdict = 'go';
    } else if (c.decision === 'no-go') {
      verdict = 'no-go';
    } else {
      verdict = 'deferred';
    }

    results.push({
      decisionCaseId: c.decisionCaseId,
      packetRef: c.packetRef,
      verdict,
      blockers,
      missingCriteria,
      goVotes,
      mandatoryNoGo,
      advisoryNoGo,
      decisionExpiresAt,
      dueSoon,
    });
  }

  const goResults = results.filter((r) => r.verdict === 'go');
  const passed = config.enabled && results.length > 0 && goResults.length === results.length;
  return {
    enabled: config.enabled,
    totalCases: results.length,
    goCases: goResults.length,
    decisionClear: config.enabled ? goResults.map((r) => r.decisionCaseId) : [],
    results,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketGoNoGoClear(
  cases: SendPacketGoNoGoCase[],
  nowIso: string,
  config: SendPacketGoNoGoConfig = DEFAULT_SEND_PACKET_GO_NO_GO_CONFIG,
): SendPacketGoNoGoSummary {
  const summary = summarizeSendPacketGoNoGo(cases, nowIso, config);
  if (!summary.passed) {
    throw new Error('send-packet-go-no-go: not clear (default-off or blockers present)');
  }
  return summary;
}
