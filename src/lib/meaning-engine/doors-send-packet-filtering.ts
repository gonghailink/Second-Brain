// 意义引擎释放包过滤口径 · 真接线新功能片 (liudi-new-s3w131-1225, 2026-12-25)
//
// 建在释放包排序/检索/索引/编目/标记/标注片之上:检索管命中
// 哪些门、排序管名次,本片管过滤本身——按什么面、什么算子
// 筛,留下的凭什么留、筛掉的凭什么筛,筛完不等于已真发出:
// - 过滤绑死包:每案须 filteringCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+doorCount+备包人+申请人+上游
//   go 引用+检索引用;摘要变恒挡须重筛,无检索引用恒挡不许
//   凭空过滤。声称已发出/已送达直接抛。
// - 面与算子有账:面只认 domain/region/language/format/
//   source/quality/freshness-band 七类,算子只认 eq/in/gte/
//   lte/range/exists/not;permission/route/membership/
//   sensitivity/audience 面冒充权限恒挡——过滤不放行,权限
//   走会员系统接总线接口;credential/raw-secret/raw-user-
//   data 恒挡。面值词表未注入恒挡不垫判定,未注册面值逐件
//   点名;range 下界大于上界、in 空集、eq 多值逐件点名;
//   all 模式同面 eq 异值自相矛盾恒挡,不许筛出空集冒充无门。
// - 留筛逐件对账:每门登记面值+声明留筛,按模式 all(全过
//   才留)/any(任一过即留)重算,声明与重算不符逐件点名;
//   筛掉的须点名首个未过谓词,留下的带未过谓词恒挡;缺面
//   值逐件点名不垫判定;门全集未注入恒挡,缺门/全集外/重
//   复门逐件点名,声明留筛数逐数对版,空案恒挡,上限可配。
// - 选择率有界:留门占比如实报,上下限配置注入,未注入恒
//   null 不垫判定,超限恒挡;留 0 门须明标 zero-kept 确认,
//   不明标恒挡不冒充查无此门;全留须明标 all-kept,过滤
//   不起作用不许冒充已筛。
// - 来源分账:过滤人不得是备包人,须时刻+证据不得未来;
//   high/critical 核筛人独立。结果有效期必填,过期
//   filtering-expired 恒挡须重筛,临近 dueSoon。重筛有界:
//   须上一过滤引用+成因,次数封顶可配。partial 剩余如实报
//   整批恒不通过;幂等唯一、同包一笔未终态;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读照常、
//   filteringClear 恒空、passed 恒 false、断言抛。过滤 ≠
//   已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册过滤案 0 个,真数未翻。
// 本片只判读释放包过滤案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketFilteringPriority = 'normal' | 'high' | 'critical';
export type SendPacketFilterFacet =
  | 'domain' | 'region' | 'language' | 'format' | 'source' | 'quality' | 'freshness-band';
export type SendPacketFilterOperator = 'eq' | 'in' | 'gte' | 'lte' | 'range' | 'exists' | 'not';
export type SendPacketRefilterCause =
  | 'predicate-change'
  | 'vocabulary-change'
  | 'content-change'
  | 'commander-order';

export interface SendPacketFilteringConfig {
  enabled: boolean;
  maxEntries: number;
  maxPredicates: number;
  maxRefilters: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_FILTERING_CONFIG: SendPacketFilteringConfig = {
  enabled: false,
  maxEntries: 500,
  maxPredicates: 32,
  maxRefilters: 3,
  dueSoonHours: 2,
};

export const SEND_PACKET_FILTERING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:23:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  filteringClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const FILTER_FACETS: SendPacketFilterFacet[] = [
  'domain', 'region', 'language', 'format', 'source', 'quality', 'freshness-band',
];
export const FILTER_OPERATORS: SendPacketFilterOperator[] = [
  'eq', 'in', 'gte', 'lte', 'range', 'exists', 'not',
];

const FORBIDDEN_FACETS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface SendPacketFilterPredicate {
  predicateId: string;
  facet: string;
  operator: string;
  /** eq/not 单值;in 多值;gte/lte/range 数值界。 */
  values?: string[];
  min?: number | null;
  max?: number | null;
}

export interface SendPacketFilterEntry {
  doorRef: string;
  facetValues: Partial<Record<SendPacketFilterFacet, string | number>> & Record<string, string | number | undefined>;
  kept: boolean;
  /** 筛掉时首个未过谓词;留时恒空。 */
  excludedBy?: string | null;
}

export interface SendPacketFilteringCase {
  filteringCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  filteringDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  searchRef?: string | null;
  priority: SendPacketFilteringPriority;
  mode: 'all' | 'any';
  predicates: SendPacketFilterPredicate[];
  entries: SendPacketFilterEntry[];
  declaredKeptCount: number;
  declaredExcludedCount: number;
  expectedDoorRefs?: string[] | null;
  /** 面值词表 facet -> 注册值集;未注入恒挡不垫判定。 */
  facetVocabulary?: Partial<Record<SendPacketFilterFacet, string[]>> | null;
  /** 选择率上下限;未注入恒 null 不垫判定。 */
  minSelectivity?: number | null;
  maxSelectivity?: number | null;
  zeroKeptAck?: boolean;
  allKeptAck?: boolean;
  filteredBy?: string | null;
  filteredAt?: string | null;
  filteringEvidenceRef?: string | null;
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  refilterCount?: number;
  previousFilteringRef?: string | null;
  refilterCause?: SendPacketRefilterCause | null;
  filteringExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketFilteringVerdict =
  | 'filtering-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'filtering-expired'
  | 'moot';

export interface SendPacketFilteringResult {
  filteringCaseId: string;
  packetRef: string;
  verdict: SendPacketFilteringVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  keptCount: number;
  excludedCount: number;
  keptRefs: string[];
  /** 留门占比;空案恒 null。 */
  selectivity: number | null;
}

export interface SendPacketFilteringSummary {
  enabled: boolean;
  results: SendPacketFilteringResult[];
  filteringClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/;

function parseTime(v: string | null | undefined): number | null {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

function validateConfig(c: SendPacketFilteringConfig): void {
  if (!Number.isInteger(c.maxEntries) || c.maxEntries < 1) throw new Error('maxEntries must be a positive integer');
  if (!Number.isInteger(c.maxPredicates) || c.maxPredicates < 1) throw new Error('maxPredicates must be a positive integer');
  if (!Number.isInteger(c.maxRefilters) || c.maxRefilters < 0) throw new Error('maxRefilters must be a non-negative integer');
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
}

/** 谓词对一门判读:true 过,false 未过,null 缺面值不垫判定。 */
function evalPredicate(p: SendPacketFilterPredicate, value: string | number | undefined): boolean | null {
  if (p.operator === 'exists') return value !== undefined;
  if (value === undefined) return null;
  switch (p.operator) {
    case 'eq': return String(value) === (p.values ?? [])[0];
    case 'not': return String(value) !== (p.values ?? [])[0];
    case 'in': return (p.values ?? []).includes(String(value));
    case 'gte': return typeof value === 'number' && p.min != null && value >= p.min;
    case 'lte': return typeof value === 'number' && p.max != null && value <= p.max;
    case 'range': return typeof value === 'number' && p.min != null && p.max != null && value >= p.min && value <= p.max;
    default: return null;
  }
}

function judgeCase(c: SendPacketFilteringCase, nowMs: number, config: SendPacketFilteringConfig): SendPacketFilteringResult {
  if (c.claimedSent || c.claimedDelivered) throw new Error(`filtering case ${c.filteringCaseId} claims sent/delivered`);
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.filteringDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) blockers.push('digest-changed-refilter');
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (!c.searchRef) blockers.push('missing-search-ref');
  if (c.scope === 'full' && c.filteringDoorCount !== c.doorCount) blockers.push('full-scope-door-mismatch');
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (c.entries.length === 0) blockers.push('empty-filtering');
  if (c.entries.length > config.maxEntries) blockers.push('too-many-entries');
  if (c.predicates.length === 0) blockers.push('empty-predicates');
  if (c.predicates.length > config.maxPredicates) blockers.push('too-many-predicates');
  if (c.mode !== 'all' && c.mode !== 'any') blockers.push('bad-mode');

  const universe = c.expectedDoorRefs ? new Set(c.expectedDoorRefs) : null;
  if (universe === null) blockers.push('door-universe-missing');
  else if (universe.size !== c.doorCount) blockers.push('door-universe-count-mismatch');

  const vocab = c.facetVocabulary ?? null;
  if (vocab === null) blockers.push('facet-vocabulary-missing');

  // 谓词治理
  const seenPredicates = new Set<string>();
  const eqByFacet = new Map<string, string>();
  for (const p of c.predicates) {
    if (seenPredicates.has(p.predicateId)) blockers.push(`duplicate-predicate:${p.predicateId}`);
    seenPredicates.add(p.predicateId);
    if (FORBIDDEN_FACETS.includes(p.facet)) { blockers.push(`facet-impersonates-permission:${p.predicateId}:${p.facet}`); continue; }
    if (!FILTER_FACETS.includes(p.facet as SendPacketFilterFacet)) { blockers.push(`unknown-facet:${p.predicateId}:${p.facet}`); continue; }
    if (!FILTER_OPERATORS.includes(p.operator as SendPacketFilterOperator)) { blockers.push(`unknown-operator:${p.predicateId}:${p.operator}`); continue; }
    const values = p.values ?? [];
    for (const v of values) {
      if (FORBIDDEN_VALUES.includes(v)) blockers.push(`forbidden-filter-value:${p.predicateId}:${v}`);
      else if (!SLUG_RE.test(v)) blockers.push(`bad-filter-value:${p.predicateId}:${v}`);
      else if (vocab !== null && !(vocab[p.facet as SendPacketFilterFacet] ?? []).includes(v)) {
        blockers.push(`unregistered-filter-value:${p.predicateId}:${v}`);
      }
    }
    if ((p.operator === 'eq' || p.operator === 'not') && values.length !== 1) blockers.push(`bad-value-count:${p.predicateId}`);
    if (p.operator === 'in' && values.length === 0) blockers.push(`empty-in-values:${p.predicateId}`);
    if (p.operator === 'gte' && p.min == null) blockers.push(`missing-min:${p.predicateId}`);
    if (p.operator === 'lte' && p.max == null) blockers.push(`missing-max:${p.predicateId}`);
    if (p.operator === 'range') {
      if (p.min == null || p.max == null) blockers.push(`missing-range-bound:${p.predicateId}`);
      else if (p.min > p.max) blockers.push(`inverted-range:${p.predicateId}`);
    }
    if (c.mode === 'all' && p.operator === 'eq' && values.length === 1) {
      const prior = eqByFacet.get(p.facet);
      if (prior !== undefined && prior !== values[0]) blockers.push(`contradictory-eq:${p.facet}`);
      eqByFacet.set(p.facet, values[0]);
    }
  }

  // 逐门留筛重算对账
  const seenDoors = new Set<string>();
  const keptRefs: string[] = [];
  let keptCount = 0;
  for (const e of c.entries) {
    if (seenDoors.has(e.doorRef)) blockers.push(`duplicate-entry-door:${e.doorRef}`);
    seenDoors.add(e.doorRef);
    if (universe !== null && !universe.has(e.doorRef)) blockers.push(`entry-outside-universe:${e.doorRef}`);
    for (const key of Object.keys(e.facetValues)) {
      if (FORBIDDEN_FACETS.includes(key)) blockers.push(`entry-facet-impersonates-permission:${e.doorRef}:${key}`);
      else if (!FILTER_FACETS.includes(key as SendPacketFilterFacet)) blockers.push(`unknown-entry-facet:${e.doorRef}:${key}`);
    }
    const outcomes = c.predicates.map((p) => ({ p, r: evalPredicate(p, e.facetValues[p.facet]) }));
    for (const { p, r } of outcomes) {
      if (r === null && p.operator !== 'exists') blockers.push(`missing-facet-value:${e.doorRef}:${p.facet}`);
    }
    const firstFail = outcomes.find((o) => o.r === false);
    const anyPass = outcomes.some((o) => o.r === true);
    const recomputedKept = c.mode === 'any' ? anyPass : firstFail === undefined && outcomes.every((o) => o.r === true);
    if (e.kept !== recomputedKept) blockers.push(`kept-mismatch:${e.doorRef}`);
    if (!e.kept) {
      if (!e.excludedBy) blockers.push(`excluded-without-predicate:${e.doorRef}`);
      else if (c.mode === 'all' && firstFail && e.excludedBy !== firstFail.p.predicateId) {
        blockers.push(`excluded-by-mismatch:${e.doorRef}`);
      } else if (!seenPredicates.has(e.excludedBy)) blockers.push(`excluded-by-unknown:${e.doorRef}`);
    } else if (e.excludedBy) blockers.push(`kept-with-excluded-by:${e.doorRef}`);
    if (e.kept) { keptCount += 1; keptRefs.push(e.doorRef); }
  }
  if (universe !== null) {
    for (const ref of universe) if (!seenDoors.has(ref)) blockers.push(`unfiltered-door:${ref}`);
  }
  const excludedCount = c.entries.length - keptCount;
  if (c.declaredKeptCount !== keptCount) blockers.push('declared-kept-count-mismatch');
  if (c.declaredExcludedCount !== excludedCount) blockers.push('declared-excluded-count-mismatch');

  const selectivity = c.entries.length > 0 ? keptCount / c.entries.length : null;
  if (selectivity !== null) {
    if (c.minSelectivity != null && selectivity < c.minSelectivity) blockers.push('selectivity-below-min');
    if (c.maxSelectivity != null && selectivity > c.maxSelectivity) blockers.push('selectivity-above-max');
  }
  if (c.entries.length > 0 && keptCount === 0 && !c.zeroKeptAck) blockers.push('zero-kept-unacknowledged');
  if (c.entries.length > 0 && excludedCount === 0 && !c.allKeptAck) blockers.push('all-kept-unacknowledged');

  if (!c.filteredBy) blockers.push('missing-filterer');
  else if (c.filteredBy === c.preparedBy) blockers.push('self-filtering');
  const filteredAt = parseTime(c.filteredAt);
  if (filteredAt === null) blockers.push('missing-filtered-at');
  else if (filteredAt > nowMs) blockers.push('filtered-in-future');
  if (!c.filteringEvidenceRef) blockers.push('missing-filtering-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-filtering-verifier');
    else if (c.verifiedBy === c.preparedBy || c.verifiedBy === c.filteredBy) blockers.push('verifier-not-independent');
  }

  const refilters = c.refilterCount ?? 0;
  if (!Number.isInteger(refilters) || refilters < 0) blockers.push('bad-refilter-count');
  else {
    if (refilters > config.maxRefilters) blockers.push('refilter-cap-exceeded');
    if (refilters > 0 && (!c.previousFilteringRef || !c.refilterCause)) blockers.push('refilter-missing-previous-or-cause');
  }

  const expiresAt = parseTime(c.filteringExpiresAt);
  let dueSoon = false; let expired = false;
  if (expiresAt === null) blockers.push('missing-filtering-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketFilteringVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'filtering-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'filtering-ready';
  }
  if (expired && verdict === 'filtering-expired') blockers.push('filtering-expired');

  return {
    filteringCaseId: c.filteringCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    keptCount,
    excludedCount,
    keptRefs,
    selectivity,
  };
}

export function summarizeSendPacketFiltering(
  cases: SendPacketFilteringCase[],
  now: string,
  config: SendPacketFilteringConfig = DEFAULT_SEND_PACKET_FILTERING_CONFIG,
): SendPacketFilteringSummary {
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
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-filtering');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'filtering-ready') r.verdict = 'blocked';
    return r;
  });
  const filteringClear = config.enabled && cases.length > 0
    ? results.filter((r) => r.verdict === 'filtering-ready').map((r) => r.filteringCaseId)
    : [];
  return {
    enabled: config.enabled,
    results,
    filteringClear,
    passed: config.enabled && cases.length > 0 && results.every((r) => r.verdict === 'filtering-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketFilteringClear(
  cases: SendPacketFilteringCase[],
  now: string,
  config: SendPacketFilteringConfig = DEFAULT_SEND_PACKET_FILTERING_CONFIG,
): void {
  const s = summarizeSendPacketFiltering(cases, now, config);
  if (!s.passed) throw new Error('send packet filtering not clear');
}
