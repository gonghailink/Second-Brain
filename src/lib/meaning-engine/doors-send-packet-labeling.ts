// 意义引擎释放包标注口径 · 真接线新功能片 (liudi-new-s3w125-1225, 2026-12-25)
//
// 建在释放包打包/路由/派发/决策片之上:打包管装了什么,
// 路由管走哪条道,本片管标注本身——包外面贴了什么标、
// 标与包内容对不对得上、谁贴的、过期没有,贴好标不等于
// 已真发出:
// - 标注绑死包:每案须 labelingCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人+上游 go 决策
//   引用;摘要坏逐件点名恒挡。标注后包摘要变了
//   (currentDigest 不全等)恒挡须重新标注,不拿旧标罩新包。
//   声称已发出/已送达直接抛:标注只贴标,不等于已发出。
// - 必备标五键写死:route/membership/sensitivity/audience/
//   locale 缺一恒挡逐键点名;route 只认 bus-membership-user
//   (线是总线接会员系统给用户使用的,绕会员的标恒挡不可
//   豁免),membership 只认 free/entry/mid/high/admin 且须
//   与声明档位全等,audience 只认 user/user-ai/both 且
//   user-ai 须与 user 同权(both 或同档,用户权限就是用户
//   AI 权限),locale 须为语言标签形。未知键/未知值逐件
//   点名不采信,声明标数与实际标数对版。
// - 同键冲突不许糊:同键同值重复逐件点名不双计,同键异值
//   判 label-conflict 恒挡须裁定留一;敏感度不许降标——
//   sensitivity 标值低于源敏感度判 downgrade 恒挡,升标
//   只许指挥官带证据。credential/raw-secret/raw-user-data
//   类标值恒挡不许贴上释放包;restricted 包贴 public 标
//   恒挡。
// - 贴标人独立:贴标人不得是备包人(自备自贴不采信),
//   贴标须时刻+证据、不得在未来;high/critical 须核标人
//   且核标人不得是备包人/贴标人。标有效期必填,过期
//   label-expired 恒挡须重新标注,临近到期 dueSoon。
// - 重贴有界:relabelCount>0 须上一标注引用+成因登记,
//   重贴次数封顶可配,防无理由反复改标。范围 full 须覆盖
//   全部 doorCount,partial 未标注门数如实报
//   remainingDoorCount 但整批恒不通过;幂等键批内唯一、
//   同包只许一笔未终态标注,防双标注。生效未到
//   awaiting-effective,异议未消恒挡,取代/召回 moot,
//   空批(案)恒不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,labelingClear 恒空、passed 恒 false、断言抛。
//   标注 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本标注模型内在册标注案 0 个,真数未翻。
// 本片只判读释放包标注案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketLabelingPriority = 'normal' | 'high' | 'critical';
export type SendPacketLabelKey =
  | 'route'
  | 'membership'
  | 'sensitivity'
  | 'audience'
  | 'locale';
export type SendPacketSensitivity = 'public' | 'internal' | 'restricted';
export type SendPacketMembershipTier = 'free' | 'entry' | 'mid' | 'high' | 'admin';
export type SendPacketRelabelCause =
  | 'label-error'
  | 'tier-change'
  | 'sensitivity-change'
  | 'commander-order';

export interface SendPacketLabelingConfig {
  /** 释放包标注开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单案标数上限,可配;超上限恒挡须拆案。 */
  maxLabels: number;
  /** 重贴次数封顶,可配。 */
  maxRelabels: number;
  /** 临近标到期提醒小时数,可配。 */
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_LABELING_CONFIG: SendPacketLabelingConfig = {
  enabled: false,
  maxLabels: 12,
  maxRelabels: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_LABELING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:14:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  labelingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const REQUIRED_LABEL_KEYS: SendPacketLabelKey[] = [
  'route',
  'membership',
  'sensitivity',
  'audience',
  'locale',
];

const SENSITIVITY_RANK: Record<SendPacketSensitivity, number> = {
  public: 0,
  internal: 1,
  restricted: 2,
};
const TIERS: SendPacketMembershipTier[] = ['free', 'entry', 'mid', 'high', 'admin'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];

export interface SendPacketLabel {
  labelId: string;
  key: string;
  value: string;
  sourceRef?: string | null;
}

export interface SendPacketLabelingCase {
  labelingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  /** 本次标注门数;full 须等于 doorCount。 */
  labelingDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  /** 上游 go 决策引用;必填,无 go 不许标注。 */
  goDecisionRef?: string | null;
  priority: SendPacketLabelingPriority;
  /** 声明会员档位;membership 标须与之全等。 */
  declaredTier: SendPacketMembershipTier;
  /** 源敏感度;sensitivity 标不许低于它。 */
  sourceSensitivity: SendPacketSensitivity;
  labels: SendPacketLabel[];
  declaredLabelCount: number;
  labeledBy?: string | null;
  labeledAt?: string | null;
  labelingEvidenceRef?: string | null;
  /** high/critical 核标人;不得是备包人/贴标人。 */
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  /** 敏感度升标推翻:只许指挥官带证据。 */
  upgradeBy?: string | null;
  upgradeEvidenceRef?: string | null;
  relabelCount?: number;
  previousLabelingRef?: string | null;
  relabelCause?: SendPacketRelabelCause | null;
  labelExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketLabelingVerdict =
  | 'labeling-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'label-expired'
  | 'moot';

export interface SendPacketLabelingResult {
  labelingCaseId: string;
  packetRef: string;
  verdict: SendPacketLabelingVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  labelCount: number;
}

export interface SendPacketLabelingSummary {
  enabled: boolean;
  results: SendPacketLabelingResult[];
  labelingClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const LOCALE_RE = /^[a-z]{2,3}(-[A-Z]{2})?$/;

function parseTime(v: string | null | undefined): number | null {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

function validateConfig(c: SendPacketLabelingConfig): void {
  if (!Number.isInteger(c.maxLabels) || c.maxLabels < REQUIRED_LABEL_KEYS.length) {
    throw new Error('maxLabels must be an integer >= required label keys');
  }
  if (!Number.isInteger(c.maxRelabels) || c.maxRelabels < 0) {
    throw new Error('maxRelabels must be a non-negative integer');
  }
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
}

function judgeCase(
  c: SendPacketLabelingCase,
  nowMs: number,
  config: SendPacketLabelingConfig,
): SendPacketLabelingResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error(`labeling case ${c.labelingCaseId} claims sent/delivered`);
  }
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.labelingDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) blockers.push('digest-changed-relabel');
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (!TIERS.includes(c.declaredTier)) blockers.push('bad-declared-tier');
  if (!(c.sourceSensitivity in SENSITIVITY_RANK)) blockers.push('bad-source-sensitivity');
  if (c.scope === 'full' && c.labelingDoorCount !== c.doorCount) blockers.push('full-scope-door-mismatch');
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (c.declaredLabelCount !== c.labels.length) blockers.push('declared-label-count-mismatch');
  if (c.labels.length === 0) blockers.push('empty-labels');
  if (c.labels.length > config.maxLabels) blockers.push('too-many-labels');

  const byKey = new Map<string, SendPacketLabel[]>();
  const seenIds = new Set<string>();
  for (const l of c.labels) {
    if (seenIds.has(l.labelId)) blockers.push(`duplicate-label-id:${l.labelId}`);
    seenIds.add(l.labelId);
    if (!REQUIRED_LABEL_KEYS.includes(l.key as SendPacketLabelKey)) {
      blockers.push(`unknown-label-key:${l.key}`);
    }
    if (FORBIDDEN_VALUES.includes(l.value)) blockers.push(`forbidden-label-value:${l.labelId}`);
    if (!l.sourceRef) blockers.push(`missing-label-source:${l.labelId}`);
    const arr = byKey.get(l.key) ?? [];
    arr.push(l);
    byKey.set(l.key, arr);
  }
  for (const key of REQUIRED_LABEL_KEYS) {
    const arr = byKey.get(key) ?? [];
    if (arr.length === 0) {
      blockers.push(`missing-required-label:${key}`);
      continue;
    }
    const values = new Set(arr.map((l) => l.value));
    if (values.size > 1) blockers.push(`label-conflict:${key}`);
    else if (arr.length > 1) blockers.push(`duplicate-label:${key}`);
  }

  const valueOf = (key: SendPacketLabelKey): string | null => {
    const arr = byKey.get(key) ?? [];
    return arr.length > 0 ? arr[0].value : null;
  };
  const route = valueOf('route');
  if (route !== null && route !== 'bus-membership-user') blockers.push('route-bypasses-membership');
  const membership = valueOf('membership');
  if (membership !== null) {
    if (!TIERS.includes(membership as SendPacketMembershipTier)) blockers.push('bad-membership-label');
    else if (membership !== c.declaredTier) blockers.push('membership-label-tier-mismatch');
  }
  const sensitivity = valueOf('sensitivity');
  if (sensitivity !== null) {
    if (!(sensitivity in SENSITIVITY_RANK)) blockers.push('bad-sensitivity-label');
    else {
      const rank = SENSITIVITY_RANK[sensitivity as SendPacketSensitivity];
      const src = SENSITIVITY_RANK[c.sourceSensitivity];
      if (rank < src) blockers.push('sensitivity-downgrade');
      if (rank > src && !(c.upgradeBy === 'commander' && c.upgradeEvidenceRef)) {
        blockers.push('sensitivity-upgrade-needs-commander');
      }
      if (c.sourceSensitivity === 'restricted' && sensitivity === 'public') {
        blockers.push('restricted-labeled-public');
      }
    }
  }
  const audience = valueOf('audience');
  if (audience !== null && !['user', 'user-ai', 'both'].includes(audience)) {
    blockers.push('bad-audience-label');
  }
  const locale = valueOf('locale');
  if (locale !== null && !LOCALE_RE.test(locale)) blockers.push('bad-locale-label');

  if (!c.labeledBy) blockers.push('missing-labeler');
  else if (c.labeledBy === c.preparedBy) blockers.push('self-labeling');
  const labeledAt = parseTime(c.labeledAt);
  if (labeledAt === null) blockers.push('missing-labeled-at');
  else if (labeledAt > nowMs) blockers.push('labeled-in-future');
  if (!c.labelingEvidenceRef) blockers.push('missing-labeling-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-label-verifier');
    else if (c.verifiedBy === c.preparedBy || c.verifiedBy === c.labeledBy) {
      blockers.push('verifier-not-independent');
    }
  }

  const relabels = c.relabelCount ?? 0;
  if (!Number.isInteger(relabels) || relabels < 0) blockers.push('bad-relabel-count');
  else {
    if (relabels > config.maxRelabels) blockers.push('relabel-cap-exceeded');
    if (relabels > 0 && (!c.previousLabelingRef || !c.relabelCause)) {
      blockers.push('relabel-missing-previous-or-cause');
    }
  }

  const expiresAt = parseTime(c.labelExpiresAt);
  let dueSoon = false;
  let expired = false;
  if (expiresAt === null) blockers.push('missing-label-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketLabelingVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'label-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'labeling-ready';
  }
  if (expired && verdict === 'label-expired') blockers.push('label-expired');

  return {
    labelingCaseId: c.labelingCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    labelCount: c.labels.length,
  };
}

export function summarizeSendPacketLabeling(
  cases: SendPacketLabelingCase[],
  now: string,
  config: SendPacketLabelingConfig = DEFAULT_SEND_PACKET_LABELING_CONFIG,
): SendPacketLabelingSummary {
  validateConfig(config);
  const nowMs = parseTime(now);
  if (nowMs === null) throw new Error('now must be a valid timestamp');
  const seenKeys = new Set<string>();
  const activePackets = new Set<string>();
  const results = cases.map((c) => {
    const r = judgeCase(c, nowMs, config);
    if (seenKeys.has(c.idempotencyKey)) r.blockers.push('duplicate-idempotency-key');
    seenKeys.add(c.idempotencyKey);
    if (r.verdict !== 'moot') {
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-labeling');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'labeling-ready') r.verdict = 'blocked';
    return r;
  });
  const labelingClear =
    config.enabled && cases.length > 0
      ? results.filter((r) => r.verdict === 'labeling-ready').map((r) => r.labelingCaseId)
      : [];
  return {
    enabled: config.enabled,
    results,
    labelingClear,
    passed:
      config.enabled &&
      cases.length > 0 &&
      results.every((r) => r.verdict === 'labeling-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketLabelingClear(
  cases: SendPacketLabelingCase[],
  now: string,
  config: SendPacketLabelingConfig = DEFAULT_SEND_PACKET_LABELING_CONFIG,
): void {
  const s = summarizeSendPacketLabeling(cases, now, config);
  if (!s.passed) throw new Error('send packet labeling not clear');
}
