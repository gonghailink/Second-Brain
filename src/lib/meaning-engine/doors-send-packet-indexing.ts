// 意义引擎释放包索引口径 · 真接线新功能片 (liudi-new-s3w128-1225, 2026-12-25)
//
// 建在释放包编目/标记/标注/路由/派发/决策片之上:编目管
// 主标目与分类号立没立,标记管自由发现词,本片管索引本身
// ——倒排索引词条(term)指向哪些门(postings)、每扇门有
// 没有被索引到、词表干不干净、重建凭什么,建好索引不等
// 于已真发出:
// - 索引绑死包:每案须 indexingCaseId+packetRef+
//   packetDigest(64 位十六进制)+doorCount+备包人+申请人
//   +上游 go 决策引用;摘要坏逐件点名恒挡。索引后包摘要
//   变了(currentDigest 不全等)恒挡须重建索引,不拿旧索引
//   罩新包。声称已发出/已送达直接抛:索引只立词条,不等
//   于已发出。索引不许冒充权限:permission/route/
//   membership/sensitivity/audience 词条恒挡——权限走会员
//   系统接总线接口,不靠索引放行;credential/raw-secret/
//   raw-user-data 词条恒挡不许进索引。
// - 倒排对账:词条四字段 title/subject/keyword/locale,
//   词形写死小写 slug,坏形逐件点名。每词条 postings 为
//   指向门引用清单:空 postings 判孤儿词恒挡,同词条内
//   重复门逐件点名不双计,单词条 postings 上限可配超限
//   恒挡须拆词。门全集(expectedDoorRefs)须注入:未注入
//   恒挡不垫判定,覆盖率恒 null;postings 指向全集外门逐
//   件点名,全集内未被任何词条索引到的门逐件点名
//   uncovered-door。声明词条数/声明 postings 总数与实际
//   逐数对版,空词条恒挡,单案词条数上限可配超限拆案。
// - 词表治理:停用词表(stopwords)注入时词条命中停用词
//   恒挡;别名须经 aliasMap 归一到正词,索引别名未归一判
//   alias-not-canonical 恒挡,归一后重复逐件点名不双计。
//   废弃词(deprecatedTerms)恒挡须换正词。词长下限可配,
//   过短词逐件点名防无意义碎词灌索引。
// - 来源分账:索引人不得是备包人(自备自索不采信),索引
//   须时刻+证据、不得在未来;high/critical 须核索人且核
//   索人不得是备包人/索引人。索引有效期必填,过期
//   index-expired 恒挡须重建,临近到期 dueSoon。
// - 重建有界:reindexCount>0 须上一索引引用+成因登记,重
//   建次数封顶可配,防无理由反复重建。范围 full 须覆盖
//   全部 doorCount,partial 未索引门数如实报
//   remainingDoorCount 但整批恒不通过;幂等键批内唯一、
//   同包只许一笔未终态索引,防双索引。生效未到
//   awaiting-effective,异议未消恒挡,取代/召回 moot,
//   空批(案)恒不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常出数,indexingClear 恒空、passed 恒 false、
//   断言抛。索引 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本索引模型内在册索引案 0 个,真数未翻。
// 本片只判读释放包索引案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketIndexingPriority = 'normal' | 'high' | 'critical';
export type SendPacketIndexField = 'title' | 'subject' | 'keyword' | 'locale';
export type SendPacketReindexCause =
  | 'term-error'
  | 'coverage-gap'
  | 'content-change'
  | 'commander-order';

export interface SendPacketIndexingConfig {
  /** 释放包索引开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单案词条数上限,可配;超上限恒挡须拆案。 */
  maxTerms: number;
  /** 单词条 postings 上限,可配;超上限恒挡须拆词。 */
  maxPostingsPerTerm: number;
  /** 词长下限,可配;过短词逐件点名。 */
  minTermLength: number;
  /** 重建次数封顶,可配。 */
  maxReindexes: number;
  /** 临近索引到期提醒小时数,可配。 */
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_INDEXING_CONFIG: SendPacketIndexingConfig = {
  enabled: false,
  maxTerms: 200,
  maxPostingsPerTerm: 208,
  minTermLength: 2,
  maxReindexes: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_INDEXING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:17:53+08:00',
  readyDoors: 208,
  registeredCases: 0,
  indexingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const INDEX_FIELDS: SendPacketIndexField[] = [
  'title',
  'subject',
  'keyword',
  'locale',
];

/** 索引不许冒充权限/路由/会员/敏感度:这些走标注与会员系统。 */
const FORBIDDEN_TERMS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];

export interface SendPacketIndexTerm {
  termId: string;
  field: SendPacketIndexField;
  /** 索引词小写 slug。 */
  term: string;
  /** 倒排指向的门引用清单;空判孤儿词。 */
  postings: string[];
  sourceRef?: string | null;
}

export interface SendPacketIndexingCase {
  indexingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  /** 本次索引门数;full 须等于 doorCount。 */
  indexingDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  /** 上游 go 决策引用;必填,无 go 不许索引。 */
  goDecisionRef?: string | null;
  priority: SendPacketIndexingPriority;
  terms: SendPacketIndexTerm[];
  declaredTermCount: number;
  declaredPostingCount: number;
  /** 门全集;未注入恒挡不垫判定,覆盖率恒 null。 */
  expectedDoorRefs?: string[] | null;
  /** 停用词表;注入时命中恒挡。 */
  stopwords?: string[] | null;
  /** 别名→正词映射;索引别名未归一恒挡。 */
  aliasMap?: Record<string, string> | null;
  /** 废弃词全集;索引上恒挡须换正词。 */
  deprecatedTerms?: string[] | null;
  indexedBy?: string | null;
  indexedAt?: string | null;
  indexingEvidenceRef?: string | null;
  /** high/critical 核索人;不得是备包人/索引人。 */
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  reindexCount?: number;
  previousIndexingRef?: string | null;
  reindexCause?: SendPacketReindexCause | null;
  indexExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketIndexingVerdict =
  | 'indexing-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'index-expired'
  | 'moot';

export interface SendPacketIndexingResult {
  indexingCaseId: string;
  packetRef: string;
  verdict: SendPacketIndexingVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  termCount: number;
  postingCount: number;
  /** 归一后正词集(去重排序),供对账。 */
  canonicalTerms: string[];
  /** 被索引到的门数;门全集未注入恒 null 不垫。 */
  coveredDoorCount: number | null;
  /** 覆盖率=被索引门/门全集;全集未注入或为空恒 null。 */
  coverageRatio: number | null;
}

export interface SendPacketIndexingSummary {
  enabled: boolean;
  results: SendPacketIndexingResult[];
  indexingClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const TERM_RE = /^[a-z0-9][a-z0-9-]*$/;

function parseTime(v: string | null | undefined): number | null {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

function validateConfig(c: SendPacketIndexingConfig): void {
  if (!Number.isInteger(c.maxTerms) || c.maxTerms < 1) {
    throw new Error('maxTerms must be a positive integer');
  }
  if (!Number.isInteger(c.maxPostingsPerTerm) || c.maxPostingsPerTerm < 1) {
    throw new Error('maxPostingsPerTerm must be a positive integer');
  }
  if (!Number.isInteger(c.minTermLength) || c.minTermLength < 1) {
    throw new Error('minTermLength must be a positive integer');
  }
  if (!Number.isInteger(c.maxReindexes) || c.maxReindexes < 0) {
    throw new Error('maxReindexes must be a non-negative integer');
  }
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
}

function judgeCase(
  c: SendPacketIndexingCase,
  nowMs: number,
  config: SendPacketIndexingConfig,
): SendPacketIndexingResult {
  if (c.claimedSent || c.claimedDelivered) {
    throw new Error(`indexing case ${c.indexingCaseId} claims sent/delivered`);
  }
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.indexingDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) {
    blockers.push('digest-changed-reindex');
  }
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (c.scope === 'full' && c.indexingDoorCount !== c.doorCount) {
    blockers.push('full-scope-door-mismatch');
  }
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (c.declaredTermCount !== c.terms.length) blockers.push('declared-term-count-mismatch');
  if (c.terms.length === 0) blockers.push('empty-terms');
  if (c.terms.length > config.maxTerms) blockers.push('too-many-terms');

  const universe = c.expectedDoorRefs ? new Set(c.expectedDoorRefs) : null;
  if (universe === null) blockers.push('door-universe-missing');
  else if (universe.size !== c.doorCount) blockers.push('door-universe-count-mismatch');
  const stopwords = new Set(c.stopwords ?? []);
  const deprecated = new Set(c.deprecatedTerms ?? []);
  const aliasMap = c.aliasMap ?? {};

  const seenIds = new Set<string>();
  const canonical = new Map<string, string>(); // 正词 -> 首个 termId
  const covered = new Set<string>();
  let postingCount = 0;

  for (const t of c.terms) {
    if (seenIds.has(t.termId)) blockers.push(`duplicate-term-id:${t.termId}`);
    seenIds.add(t.termId);
    if (!t.sourceRef) blockers.push(`missing-term-source:${t.termId}`);
    if (!INDEX_FIELDS.includes(t.field)) {
      blockers.push(`bad-index-field:${t.termId}`);
      continue;
    }
    if (!TERM_RE.test(t.term)) {
      blockers.push(`bad-term-form:${t.termId}`);
      continue;
    }
    if (t.term.length < config.minTermLength) blockers.push(`term-too-short:${t.termId}`);
    if (FORBIDDEN_TERMS.includes(t.term)) {
      blockers.push(`term-impersonates-permission:${t.termId}`);
      continue;
    }
    if (FORBIDDEN_VALUES.includes(t.term)) {
      blockers.push(`forbidden-term-value:${t.termId}`);
    }
    if (stopwords.has(t.term)) blockers.push(`stopword-term:${t.termId}`);
    if (deprecated.has(t.term)) blockers.push(`deprecated-term:${t.termId}`);

    let canon = t.term;
    if (aliasMap[t.term]) {
      blockers.push(`alias-not-canonical:${t.termId}`);
      canon = aliasMap[t.term];
    }
    const canonKey = `${t.field}:${canon}`;
    if (canonical.has(canonKey)) blockers.push(`duplicate-term:${canonKey}`);
    else canonical.set(canonKey, t.termId);

    if (!Array.isArray(t.postings) || t.postings.length === 0) {
      blockers.push(`orphan-term:${t.termId}`);
      continue;
    }
    if (t.postings.length > config.maxPostingsPerTerm) {
      blockers.push(`too-many-postings:${t.termId}`);
    }
    const seenPostings = new Set<string>();
    for (const doorRef of t.postings) {
      postingCount += 1;
      if (seenPostings.has(doorRef)) {
        blockers.push(`duplicate-posting:${t.termId}:${doorRef}`);
        continue;
      }
      seenPostings.add(doorRef);
      if (universe !== null && !universe.has(doorRef)) {
        blockers.push(`posting-outside-universe:${t.termId}:${doorRef}`);
        continue;
      }
      covered.add(doorRef);
    }
  }

  if (c.declaredPostingCount !== postingCount) {
    blockers.push('declared-posting-count-mismatch');
  }
  if (universe !== null) {
    for (const doorRef of universe) {
      if (!covered.has(doorRef)) blockers.push(`uncovered-door:${doorRef}`);
    }
  }

  if (!c.indexedBy) blockers.push('missing-indexer');
  else if (c.indexedBy === c.preparedBy) blockers.push('self-indexing');
  const indexedAt = parseTime(c.indexedAt);
  if (indexedAt === null) blockers.push('missing-indexed-at');
  else if (indexedAt > nowMs) blockers.push('indexed-in-future');
  if (!c.indexingEvidenceRef) blockers.push('missing-indexing-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-index-verifier');
    else if (c.verifiedBy === c.preparedBy || c.verifiedBy === c.indexedBy) {
      blockers.push('verifier-not-independent');
    }
  }

  const reindexes = c.reindexCount ?? 0;
  if (!Number.isInteger(reindexes) || reindexes < 0) blockers.push('bad-reindex-count');
  else {
    if (reindexes > config.maxReindexes) blockers.push('reindex-cap-exceeded');
    if (reindexes > 0 && (!c.previousIndexingRef || !c.reindexCause)) {
      blockers.push('reindex-missing-previous-or-cause');
    }
  }

  const expiresAt = parseTime(c.indexExpiresAt);
  let dueSoon = false;
  let expired = false;
  if (expiresAt === null) blockers.push('missing-index-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketIndexingVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'index-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'indexing-ready';
  }
  if (expired && verdict === 'index-expired') blockers.push('index-expired');

  return {
    indexingCaseId: c.indexingCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    termCount: c.terms.length,
    postingCount,
    canonicalTerms: [...canonical.keys()].sort(),
    coveredDoorCount: universe === null ? null : covered.size,
    coverageRatio:
      universe === null || universe.size === 0 ? null : covered.size / universe.size,
  };
}

export function summarizeSendPacketIndexing(
  cases: SendPacketIndexingCase[],
  now: string,
  config: SendPacketIndexingConfig = DEFAULT_SEND_PACKET_INDEXING_CONFIG,
): SendPacketIndexingSummary {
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
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-indexing');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'indexing-ready') r.verdict = 'blocked';
    return r;
  });
  const indexingClear =
    config.enabled && cases.length > 0
      ? results.filter((r) => r.verdict === 'indexing-ready').map((r) => r.indexingCaseId)
      : [];
  return {
    enabled: config.enabled,
    results,
    indexingClear,
    passed:
      config.enabled &&
      cases.length > 0 &&
      results.every((r) => r.verdict === 'indexing-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketIndexingClear(
  cases: SendPacketIndexingCase[],
  now: string,
  config: SendPacketIndexingConfig = DEFAULT_SEND_PACKET_INDEXING_CONFIG,
): void {
  const s = summarizeSendPacketIndexing(cases, now, config);
  if (!s.passed) throw new Error('send packet indexing not clear');
}
