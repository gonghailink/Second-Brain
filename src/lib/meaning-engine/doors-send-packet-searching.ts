// 意义引擎释放包检索口径 · 真接线新功能片 (liudi-new-s3w129-1225, 2026-12-25)
//
// 建在释放包索引/编目/标记/标注/路由片之上:索引管倒排词条
// 指向哪些门,本片管检索本身——查什么、按什么算子查、命中
// 哪些门、排序凭什么、翻页对不对,查到不等于已真发出:
// - 检索绑死包:每案须 searchingCaseId+packetRef+
//   packetDigest(64 位)+currentDigest 全等+doorCount+备包人
//   +申请人+上游 go 引用+索引引用;摘要变恒挡须重检,无索引
//   引用恒挡不许凭空检索。声称已发出/已送达直接抛。
// - 查询治理:词条四字段 title/subject/keyword/locale,词形
//   小写 slug;算子只认 and/or/not/phrase,not 须有正向词
//   同案(纯否定恒挡防全集倾倒),phrase 须至少两词。停用词/
//   别名未归一/废弃词逐件点名;permission/route/membership
//   等冒充权限词恒挡——权限走会员系统接总线接口,检索不放
//   行;credential/raw-secret/raw-user-data 恒挡。会员过滤
//   必备:membershipTier 须与声明档位全等,缺过滤恒挡防越档
//   检索;locale 过滤必填与声明全等。
// - 命中对账:结果门须在门全集内,全集未注入恒挡、召回率
//   恒 null 不垫;结果重复逐件点名不双计,声明命中数逐数
//   对版;零命中须明标 zero-result 且不得声称有命中,零命中
//   不冒充查无此门(只证明本查询无命中)。期望命中集注入时
//   漏检/多检逐件点名,召回率=真命中/期望,分母零恒 null。
// - 排序分页:排序键只认 relevance/door-ref/freshness,同分
//   须 doorRef 升序决胜防不确定序,分数缺失/为负逐件点名,
//   relevance 须分数齐全。页大小上限可配,页号从 1 起,声明
//   总页数与命中数对版,本页结果数不得超页大小,末页余数
//   如实报不凑页。
// - 来源分账:检索人不得是备包人,须时刻+证据不得未来;
//   high/critical 核检人独立。结果有效期必填,过期
//   search-expired 恒挡须重检,临近 dueSoon。重检有界:须
//   上一检索引用+成因,次数封顶可配。partial 剩余如实报
//   整批恒不通过;幂等唯一、同包一笔未终态;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读照常、
//   searchingClear 恒空、passed 恒 false、断言抛。检索 ≠
//   已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册检索案 0 个,真数未翻。
// 本片只判读释放包检索案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketSearchingPriority = 'normal' | 'high' | 'critical';
export type SendPacketSearchField = 'title' | 'subject' | 'keyword' | 'locale';
export type SendPacketSearchOperator = 'and' | 'or' | 'not' | 'phrase';
export type SendPacketSearchSort = 'relevance' | 'door-ref' | 'freshness';
export type SendPacketResearchCause =
  | 'query-error'
  | 'index-change'
  | 'content-change'
  | 'commander-order';

export interface SendPacketSearchingConfig {
  enabled: boolean;
  maxQueryTerms: number;
  maxPageSize: number;
  minTermLength: number;
  maxResearches: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_SEARCHING_CONFIG: SendPacketSearchingConfig = {
  enabled: false,
  maxQueryTerms: 50,
  maxPageSize: 100,
  minTermLength: 2,
  maxResearches: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_SEARCHING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:18:51+08:00',
  readyDoors: 208,
  registeredCases: 0,
  searchingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const SEARCH_FIELDS: SendPacketSearchField[] = ['title', 'subject', 'keyword', 'locale'];
export const SEARCH_OPERATORS: SendPacketSearchOperator[] = ['and', 'or', 'not', 'phrase'];

const FORBIDDEN_TERMS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];

export interface SendPacketQueryTerm {
  termId: string;
  field: SendPacketSearchField;
  term: string;
  operator: SendPacketSearchOperator;
  /** phrase 算子词组;须至少两词。 */
  phraseTerms?: string[];
  sourceRef?: string | null;
}

export interface SendPacketSearchHit {
  doorRef: string;
  score?: number | null;
  freshnessAt?: string | null;
}

export interface SendPacketSearchingCase {
  searchingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  searchingDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  /** 索引引用;无索引不许凭空检索。 */
  indexRef?: string | null;
  priority: SendPacketSearchingPriority;
  queryTerms: SendPacketQueryTerm[];
  declaredTermCount: number;
  hits: SendPacketSearchHit[];
  declaredHitCount: number;
  zeroResult?: boolean;
  expectedDoorRefs?: string[] | null;
  /** 期望命中集;注入时漏检/多检逐件点名。 */
  expectedHitRefs?: string[] | null;
  stopwords?: string[] | null;
  aliasMap?: Record<string, string> | null;
  deprecatedTerms?: string[] | null;
  /** 会员过滤档位;须与声明档位全等。 */
  membershipTier?: string | null;
  declaredTier?: string | null;
  localeFilter?: string | null;
  declaredLocale?: string | null;
  sortBy: SendPacketSearchSort;
  page: number;
  pageSize: number;
  declaredTotalPages: number;
  searchedBy?: string | null;
  searchedAt?: string | null;
  searchingEvidenceRef?: string | null;
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  researchCount?: number;
  previousSearchingRef?: string | null;
  researchCause?: SendPacketResearchCause | null;
  searchExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketSearchingVerdict =
  | 'searching-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'search-expired'
  | 'moot';

export interface SendPacketSearchingResult {
  searchingCaseId: string;
  packetRef: string;
  verdict: SendPacketSearchingVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  termCount: number;
  hitCount: number;
  canonicalTerms: string[];
  /** 召回率;期望集未注入或为空恒 null。 */
  recallRatio: number | null;
  totalPages: number;
  pageRemainder: number;
}

export interface SendPacketSearchingSummary {
  enabled: boolean;
  results: SendPacketSearchingResult[];
  searchingClear: string[];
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

function validateConfig(c: SendPacketSearchingConfig): void {
  if (!Number.isInteger(c.maxQueryTerms) || c.maxQueryTerms < 1) throw new Error('maxQueryTerms must be a positive integer');
  if (!Number.isInteger(c.maxPageSize) || c.maxPageSize < 1) throw new Error('maxPageSize must be a positive integer');
  if (!Number.isInteger(c.minTermLength) || c.minTermLength < 1) throw new Error('minTermLength must be a positive integer');
  if (!Number.isInteger(c.maxResearches) || c.maxResearches < 0) throw new Error('maxResearches must be a non-negative integer');
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
}

function judgeCase(c: SendPacketSearchingCase, nowMs: number, config: SendPacketSearchingConfig): SendPacketSearchingResult {
  if (c.claimedSent || c.claimedDelivered) throw new Error(`searching case ${c.searchingCaseId} claims sent/delivered`);
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.searchingDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) blockers.push('digest-changed-research');
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (!c.indexRef) blockers.push('missing-index-ref');
  if (c.scope === 'full' && c.searchingDoorCount !== c.doorCount) blockers.push('full-scope-door-mismatch');
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (c.declaredTermCount !== c.queryTerms.length) blockers.push('declared-term-count-mismatch');
  if (c.queryTerms.length === 0) blockers.push('empty-query');
  if (c.queryTerms.length > config.maxQueryTerms) blockers.push('too-many-query-terms');
  if (!c.membershipTier || !c.declaredTier || c.membershipTier !== c.declaredTier) blockers.push('membership-filter-mismatch');
  if (!c.localeFilter || !c.declaredLocale || c.localeFilter !== c.declaredLocale) blockers.push('locale-filter-mismatch');

  const universe = c.expectedDoorRefs ? new Set(c.expectedDoorRefs) : null;
  if (universe === null) blockers.push('door-universe-missing');
  else if (universe.size !== c.doorCount) blockers.push('door-universe-count-mismatch');
  const stopwords = new Set(c.stopwords ?? []);
  const deprecated = new Set(c.deprecatedTerms ?? []);
  const aliasMap = c.aliasMap ?? {};

  const seenIds = new Set<string>();
  const canonical = new Map<string, string>();
  let positiveTerms = 0;
  for (const t of c.queryTerms) {
    if (seenIds.has(t.termId)) blockers.push(`duplicate-term-id:${t.termId}`);
    seenIds.add(t.termId);
    if (!t.sourceRef) blockers.push(`missing-term-source:${t.termId}`);
    if (!SEARCH_FIELDS.includes(t.field)) { blockers.push(`bad-search-field:${t.termId}`); continue; }
    if (!SEARCH_OPERATORS.includes(t.operator)) { blockers.push(`bad-operator:${t.termId}`); continue; }
    if (t.operator !== 'not') positiveTerms += 1;
    if ((t.operator === 'phrase' && (!t.phraseTerms || t.phraseTerms.length < 2)) || (t.phraseTerms && t.phraseTerms.length < 2)) blockers.push(`phrase-too-short:${t.termId}`);
    if (!TERM_RE.test(t.term)) { blockers.push(`bad-term-form:${t.termId}`); continue; }
    if (t.term.length < config.minTermLength) blockers.push(`term-too-short:${t.termId}`);
    if (FORBIDDEN_TERMS.includes(t.term)) { blockers.push(`term-impersonates-permission:${t.termId}`); continue; }
    if (FORBIDDEN_VALUES.includes(t.term)) blockers.push(`forbidden-term-value:${t.termId}`);
    if (stopwords.has(t.term)) blockers.push(`stopword-term:${t.termId}`);
    if (deprecated.has(t.term)) blockers.push(`deprecated-term:${t.termId}`);
    let canon = t.term;
    if (aliasMap[t.term]) { blockers.push(`alias-not-canonical:${t.termId}`); canon = aliasMap[t.term]; }
    const key = `${t.field}:${t.operator}:${canon}`;
    if (canonical.has(key)) blockers.push(`duplicate-term:${key}`);
    else canonical.set(key, t.termId);
  }
  if (c.queryTerms.length > 0 && positiveTerms === 0) blockers.push('pure-negation-query');

  // 命中对账
  if (c.declaredHitCount !== c.hits.length) blockers.push('declared-hit-count-mismatch');
  if (c.hits.length === 0 && !c.zeroResult) blockers.push('zero-result-not-marked');
  if (c.hits.length > 0 && c.zeroResult) blockers.push('zero-result-claimed-with-hits');
  const hitRefs = new Set<string>();
  for (const h of c.hits) {
    if (hitRefs.has(h.doorRef)) blockers.push(`duplicate-hit:${h.doorRef}`);
    hitRefs.add(h.doorRef);
    if (universe !== null && !universe.has(h.doorRef)) blockers.push(`hit-outside-universe:${h.doorRef}`);
    if (c.sortBy === 'relevance' && (h.score === null || h.score === undefined)) blockers.push(`missing-score:${h.doorRef}`);
    if (h.score !== null && h.score !== undefined && !(h.score >= 0)) blockers.push(`bad-score:${h.doorRef}`);
    if (c.sortBy === 'freshness' && parseTime(h.freshnessAt) === null) blockers.push(`missing-freshness:${h.doorRef}`);
  }
  // 排序确定性:relevance 分数降序同分 doorRef 升序;door-ref 升序;freshness 降序同刻 doorRef 升序
  for (let i = 1; i < c.hits.length; i += 1) {
    const a = c.hits[i - 1]; const b = c.hits[i];
    let bad = false;
    if (c.sortBy === 'relevance' && a.score != null && b.score != null) {
      bad = a.score < b.score || (a.score === b.score && a.doorRef > b.doorRef);
    } else if (c.sortBy === 'door-ref') bad = a.doorRef > b.doorRef;
    else if (c.sortBy === 'freshness') {
      const ta = parseTime(a.freshnessAt); const tb = parseTime(b.freshnessAt);
      if (ta !== null && tb !== null) bad = ta < tb || (ta === tb && a.doorRef > b.doorRef);
    }
    if (bad) blockers.push(`sort-order-violation:${b.doorRef}`);
  }

  let recallRatio: number | null = null;
  if (c.expectedHitRefs) {
    const expected = new Set(c.expectedHitRefs);
    let trueHits = 0;
    for (const ref of expected) {
      if (hitRefs.has(ref)) trueHits += 1;
      else blockers.push(`missed-hit:${ref}`);
    }
    for (const ref of hitRefs) if (!expected.has(ref)) blockers.push(`extra-hit:${ref}`);
    recallRatio = expected.size === 0 ? null : trueHits / expected.size;
  }

  // 分页
  if (!Number.isInteger(c.page) || c.page < 1) blockers.push('bad-page');
  if (!Number.isInteger(c.pageSize) || c.pageSize < 1) blockers.push('bad-page-size');
  else if (c.pageSize > config.maxPageSize) blockers.push('page-size-exceeded');
  const totalPages = c.pageSize >= 1 ? Math.ceil(c.hits.length / c.pageSize) : 0;
  if (c.declaredTotalPages !== totalPages) blockers.push('declared-total-pages-mismatch');
  if (Number.isInteger(c.page) && totalPages > 0 && c.page > totalPages) blockers.push('page-out-of-range');
  const pageRemainder = c.pageSize >= 1 && c.hits.length > 0 ? c.hits.length % c.pageSize : 0;

  if (!c.searchedBy) blockers.push('missing-searcher');
  else if (c.searchedBy === c.preparedBy) blockers.push('self-searching');
  const searchedAt = parseTime(c.searchedAt);
  if (searchedAt === null) blockers.push('missing-searched-at');
  else if (searchedAt > nowMs) blockers.push('searched-in-future');
  if (!c.searchingEvidenceRef) blockers.push('missing-searching-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-search-verifier');
    else if (c.verifiedBy === c.preparedBy || c.verifiedBy === c.searchedBy) blockers.push('verifier-not-independent');
  }

  const researches = c.researchCount ?? 0;
  if (!Number.isInteger(researches) || researches < 0) blockers.push('bad-research-count');
  else {
    if (researches > config.maxResearches) blockers.push('research-cap-exceeded');
    if (researches > 0 && (!c.previousSearchingRef || !c.researchCause)) blockers.push('research-missing-previous-or-cause');
  }

  const expiresAt = parseTime(c.searchExpiresAt);
  let dueSoon = false; let expired = false;
  if (expiresAt === null) blockers.push('missing-search-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketSearchingVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'search-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'searching-ready';
  }
  if (expired && verdict === 'search-expired') blockers.push('search-expired');

  return {
    searchingCaseId: c.searchingCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    termCount: c.queryTerms.length,
    hitCount: c.hits.length,
    canonicalTerms: [...canonical.keys()].sort(),
    recallRatio,
    totalPages,
    pageRemainder,
  };
}

export function summarizeSendPacketSearching(
  cases: SendPacketSearchingCase[],
  now: string,
  config: SendPacketSearchingConfig = DEFAULT_SEND_PACKET_SEARCHING_CONFIG,
): SendPacketSearchingSummary {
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
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-searching');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'searching-ready') r.verdict = 'blocked';
    return r;
  });
  const searchingClear = config.enabled && cases.length > 0
    ? results.filter((r) => r.verdict === 'searching-ready').map((r) => r.searchingCaseId)
    : [];
  return {
    enabled: config.enabled,
    results,
    searchingClear,
    passed: config.enabled && cases.length > 0 && results.every((r) => r.verdict === 'searching-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketSearchingClear(
  cases: SendPacketSearchingCase[],
  now: string,
  config: SendPacketSearchingConfig = DEFAULT_SEND_PACKET_SEARCHING_CONFIG,
): void {
  const s = summarizeSendPacketSearching(cases, now, config);
  if (!s.passed) throw new Error('send packet searching not clear');
}
