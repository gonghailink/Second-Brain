// 意义引擎释放包标记口径 · 真接线新功能片 (liudi-new-s3w126-1225, 2026-12-25)
//
// 建在释放包标注/路由/派发/决策片之上:标注管必备五键
// (route/membership/sensitivity/audience/locale)贴对没有,
// 本片管标记本身——自由发现标记(namespace:value)贴了
// 哪些、词表认不认、别名归没归一、自动标记凭什么、
// 互斥标记打没打架,贴好标记不等于已真发出:
// - 标记绑死包:每案须 taggingCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人+上游 go 决策
//   引用;摘要坏逐件点名恒挡。标记后包摘要变了
//   (currentDigest 不全等)恒挡须重新标记,不拿旧标记罩
//   新包。声称已发出/已送达直接抛:标记只贴记,不等于
//   已发出。标记不许冒充权限:permission/route/membership/
//   sensitivity 命名空间恒挡——权限走会员系统接总线接口,
//   不靠标记放行;credential/raw-secret/raw-user-data 类
//   标记值恒挡不许贴上释放包。
// - 词表治理:标记形写死 namespace:value 小写 slug,命名
//   空间只认 topic/domain/region/language/format/source/
//   quality/lifecycle 八类,未知命名空间/坏形逐件点名。
//   注册词表注入(registeredTags),未注册标记恒挡不采信
//   (词表未注入恒挡,不垫判定);别名须经 aliasMap 归一到
//   正名,贴别名未归一判 alias-not-canonical 恒挡,归一
//   后重复逐件点名不双计。废弃标记(deprecatedTags)恒挡
//   须换正名。单案标记数上限可配,超上限恒挡须拆案;
//   声明标记数与实际对版,空标记恒挡。
// - 互斥与必备:互斥组注入(exclusiveGroups,同组至多一
//   个正名),同组多标记判 tag-conflict 恒挡须裁定留一;
//   必备命名空间注入(requiredNamespaces),缺一逐类点名
//   恒挡。未注入互斥/必备只明标不判定,不垫通过。
// - 来源分账:manual 标记须标记人;auto 标记须规则引用+
//   置信度,置信度低于门槛(可配)判 low-confidence 恒挡
//   须人工复核,置信度缺失/越界恒挡。标记人不得是备包人
//   (自备自记不采信),标记须时刻+证据、不得在未来;
//   high/critical 须核记人且核记人不得是备包人/标记人。
//   标记有效期必填,过期 tag-expired 恒挡须重新标记,
//   临近到期 dueSoon。
// - 重记有界:retagCount>0 须上一标记引用+成因登记,重记
//   次数封顶可配,防无理由反复改记。范围 full 须覆盖全部
//   doorCount,partial 未标记门数如实报 remainingDoorCount
//   但整批恒不通过;幂等键批内唯一、同包只许一笔未终态
//   标记,防双标记。生效未到 awaiting-effective,异议未消
//   恒挡,取代/召回 moot,空批(案)恒不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,taggingClear 恒空、passed 恒 false、断言抛。
//   标记 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本标记模型内在册标记案 0 个,真数未翻。
// 本片只判读释放包标记案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketTaggingPriority = 'normal' | 'high' | 'critical';
export type SendPacketTagNamespace =
  | 'topic'
  | 'domain'
  | 'region'
  | 'language'
  | 'format'
  | 'source'
  | 'quality'
  | 'lifecycle';
export type SendPacketRetagCause =
  | 'tag-error'
  | 'taxonomy-change'
  | 'content-change'
  | 'commander-order';

export interface SendPacketTaggingConfig {
  /** 释放包标记开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单案标记数上限,可配;超上限恒挡须拆案。 */
  maxTags: number;
  /** 重记次数封顶,可配。 */
  maxRetags: number;
  /** 自动标记置信度门槛 0..1,可配;低于恒挡须人工复核。 */
  minAutoConfidence: number;
  /** 临近标记到期提醒小时数,可配。 */
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_TAGGING_CONFIG: SendPacketTaggingConfig = {
  enabled: false,
  maxTags: 20,
  maxRetags: 3,
  minAutoConfidence: 0.8,
  dueSoonHours: 2,
};

export const SEND_PACKET_TAGGING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:15:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  taggingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const TAG_NAMESPACES: SendPacketTagNamespace[] = [
  'topic',
  'domain',
  'region',
  'language',
  'format',
  'source',
  'quality',
  'lifecycle',
];

/** 标记不许冒充权限/路由/会员/敏感度:这些走标注与会员系统。 */
const FORBIDDEN_NAMESPACES = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];

export interface SendPacketTag {
  tagId: string;
  /** namespace:value 小写 slug,如 topic:climate。 */
  tag: string;
  origin: 'manual' | 'auto';
  /** auto 标记规则引用;manual 可空。 */
  ruleRef?: string | null;
  /** auto 标记置信度 0..1;manual 可空。 */
  confidence?: number | null;
  sourceRef?: string | null;
}

export interface SendPacketTaggingCase {
  taggingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  /** 本次标记门数;full 须等于 doorCount。 */
  taggingDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  /** 上游 go 决策引用;必填,无 go 不许标记。 */
  goDecisionRef?: string | null;
  priority: SendPacketTaggingPriority;
  tags: SendPacketTag[];
  declaredTagCount: number;
  /** 注册词表(正名全集);未注入恒挡,不垫判定。 */
  registeredTags?: string[] | null;
  /** 别名→正名映射;贴别名未归一恒挡。 */
  aliasMap?: Record<string, string> | null;
  /** 废弃标记全集;贴上恒挡须换正名。 */
  deprecatedTags?: string[] | null;
  /** 互斥组:同组至多一个正名;未注入只明标不判定。 */
  exclusiveGroups?: string[][] | null;
  /** 必备命名空间;未注入只明标不判定。 */
  requiredNamespaces?: SendPacketTagNamespace[] | null;
  taggedBy?: string | null;
  taggedAt?: string | null;
  taggingEvidenceRef?: string | null;
  /** high/critical 核记人;不得是备包人/标记人。 */
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  retagCount?: number;
  previousTaggingRef?: string | null;
  retagCause?: SendPacketRetagCause | null;
  tagExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketTaggingVerdict =
  | 'tagging-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'tag-expired'
  | 'moot';

export interface SendPacketTaggingResult {
  taggingCaseId: string;
  packetRef: string;
  verdict: SendPacketTaggingVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  tagCount: number;
  /** 归一后正名集(去重排序),供对账。 */
  canonicalTags: string[];
}

export interface SendPacketTaggingSummary {
  enabled: boolean;
  results: SendPacketTaggingResult[];
  taggingClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const TAG_RE = /^([a-z][a-z0-9-]*):([a-z0-9][a-z0-9-]*)$/;

function parseTime(v: string | null | undefined): number | null {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

function validateConfig(c: SendPacketTaggingConfig): void {
  if (!Number.isInteger(c.maxTags) || c.maxTags < 1) {
    throw new Error('maxTags must be a positive integer');
  }
  if (!Number.isInteger(c.maxRetags) || c.maxRetags < 0) {
    throw new Error('maxRetags must be a non-negative integer');
  }
  if (!(c.minAutoConfidence >= 0 && c.minAutoConfidence <= 1)) {
    throw new Error('minAutoConfidence must be within 0..1');
  }
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
}

function judgeCase(
  c: SendPacketTaggingCase,
  nowMs: number,
  config: SendPacketTaggingConfig,
): SendPacketTaggingResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error(`tagging case ${c.taggingCaseId} claims sent/delivered`);
  }
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.taggingDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) blockers.push('digest-changed-retag');
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (c.scope === 'full' && c.taggingDoorCount !== c.doorCount) blockers.push('full-scope-door-mismatch');
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (c.declaredTagCount !== c.tags.length) blockers.push('declared-tag-count-mismatch');
  if (c.tags.length === 0) blockers.push('empty-tags');
  if (c.tags.length > config.maxTags) blockers.push('too-many-tags');

  const registered = c.registeredTags ? new Set(c.registeredTags) : null;
  if (registered === null) blockers.push('tag-registry-missing');
  const deprecated = new Set(c.deprecatedTags ?? []);
  const aliasMap = c.aliasMap ?? {};

  const seenIds = new Set<string>();
  const canonical = new Map<string, string>(); // 正名 -> 首个 tagId
  const namespacesPresent = new Set<string>();
  for (const t of c.tags) {
    if (seenIds.has(t.tagId)) blockers.push(`duplicate-tag-id:${t.tagId}`);
    seenIds.add(t.tagId);
    if (!t.sourceRef) blockers.push(`missing-tag-source:${t.tagId}`);
    const m = TAG_RE.exec(t.tag);
    if (!m) {
      blockers.push(`bad-tag-form:${t.tagId}`);
      continue;
    }
    const [, ns, value] = m;
    if (FORBIDDEN_NAMESPACES.includes(ns)) {
      blockers.push(`tag-impersonates-permission:${t.tagId}`);
      continue;
    }
    if (!TAG_NAMESPACES.includes(ns as SendPacketTagNamespace)) {
      blockers.push(`unknown-tag-namespace:${t.tagId}`);
      continue;
    }
    if (FORBIDDEN_VALUES.includes(value)) blockers.push(`forbidden-tag-value:${t.tagId}`);
    if (deprecated.has(t.tag)) blockers.push(`deprecated-tag:${t.tagId}`);
    let canon = t.tag;
    if (aliasMap[t.tag]) {
      blockers.push(`alias-not-canonical:${t.tagId}`);
      canon = aliasMap[t.tag];
    }
    if (registered !== null && !registered.has(canon)) {
      blockers.push(`unregistered-tag:${t.tagId}`);
    }
    if (canonical.has(canon)) blockers.push(`duplicate-tag:${canon}`);
    else canonical.set(canon, t.tagId);
    namespacesPresent.add(ns);

    if (t.origin === 'auto') {
      if (!t.ruleRef) blockers.push(`auto-tag-missing-rule:${t.tagId}`);
      if (t.confidence === null || t.confidence === undefined) {
        blockers.push(`auto-tag-missing-confidence:${t.tagId}`);
      } else if (!(t.confidence >= 0 && t.confidence <= 1)) {
        blockers.push(`auto-tag-bad-confidence:${t.tagId}`);
      } else if (t.confidence < config.minAutoConfidence) {
        blockers.push(`auto-tag-low-confidence:${t.tagId}`);
      }
    } else if (t.origin !== 'manual') {
      blockers.push(`bad-tag-origin:${t.tagId}`);
    }
  }

  if (c.exclusiveGroups) {
    for (const group of c.exclusiveGroups) {
      const hit = group.filter((g) => canonical.has(g));
      if (hit.length > 1) blockers.push(`tag-conflict:${hit.join('+')}`);
    }
  }
  if (c.requiredNamespaces) {
    for (const ns of c.requiredNamespaces) {
      if (!namespacesPresent.has(ns)) blockers.push(`missing-required-namespace:${ns}`);
    }
  }

  if (!c.taggedBy) blockers.push('missing-tagger');
  else if (c.taggedBy === c.preparedBy) blockers.push('self-tagging');
  const taggedAt = parseTime(c.taggedAt);
  if (taggedAt === null) blockers.push('missing-tagged-at');
  else if (taggedAt > nowMs) blockers.push('tagged-in-future');
  if (!c.taggingEvidenceRef) blockers.push('missing-tagging-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-tag-verifier');
    else if (c.verifiedBy === c.preparedBy || c.verifiedBy === c.taggedBy) {
      blockers.push('verifier-not-independent');
    }
  }

  const retags = c.retagCount ?? 0;
  if (!Number.isInteger(retags) || retags < 0) blockers.push('bad-retag-count');
  else {
    if (retags > config.maxRetags) blockers.push('retag-cap-exceeded');
    if (retags > 0 && (!c.previousTaggingRef || !c.retagCause)) {
      blockers.push('retag-missing-previous-or-cause');
    }
  }

  const expiresAt = parseTime(c.tagExpiresAt);
  let dueSoon = false;
  let expired = false;
  if (expiresAt === null) blockers.push('missing-tag-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketTaggingVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'tag-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'tagging-ready';
  }
  if (expired && verdict === 'tag-expired') blockers.push('tag-expired');

  return {
    taggingCaseId: c.taggingCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    tagCount: c.tags.length,
    canonicalTags: [...canonical.keys()].sort(),
  };
}

export function summarizeSendPacketTagging(
  cases: SendPacketTaggingCase[],
  now: string,
  config: SendPacketTaggingConfig = DEFAULT_SEND_PACKET_TAGGING_CONFIG,
): SendPacketTaggingSummary {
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
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-tagging');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'tagging-ready') r.verdict = 'blocked';
    return r;
  });
  const taggingClear =
    config.enabled && cases.length > 0
      ? results.filter((r) => r.verdict === 'tagging-ready').map((r) => r.taggingCaseId)
      : [];
  return {
    enabled: config.enabled,
    results,
    taggingClear,
    passed:
      config.enabled &&
      cases.length > 0 &&
      results.every((r) => r.verdict === 'tagging-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketTaggingClear(
  cases: SendPacketTaggingCase[],
  now: string,
  config: SendPacketTaggingConfig = DEFAULT_SEND_PACKET_TAGGING_CONFIG,
): void {
  const s = summarizeSendPacketTagging(cases, now, config);
  if (!s.passed) throw new Error('send packet tagging not clear');
}
