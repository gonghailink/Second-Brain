// 意义引擎释放包分面口径 · 真接线新功能片 (liudi-new-s3w132-1225, 2026-12-25)
//
// 建在释放包过滤/排序/检索/索引片之上:过滤管留筛、排序管
// 名次,本片管分面计数本身——每个面有哪些值、每值挂几扇门、
// 缺值的门算哪、截断的尾巴去哪,数完不等于已真发出:
// - 分面绑死包:每案须 facetingCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+doorCount+备包人+申请人+上游
//   go 引用+过滤引用;摘要变恒挡须重分面,无过滤引用恒挡不许
//   凭空分面。声称已发出/已送达直接抛。
// - 面与词表有账:面只认 domain/region/language/format/
//   source/quality/freshness-band 七类;permission/route/
//   membership/sensitivity/audience 面冒充权限恒挡——分面
//   不放行,权限走会员系统接总线接口;credential/raw-secret/
//   raw-user-data 值恒挡。面值词表未注入恒挡不垫判定,未注
//   册面值逐件点名,同面重复登记/空面逐件点名。
// - 计数逐桶重算对账:按每门面值重算各桶门数,声明桶数与
//   重算不符/漏桶/多桶/重复桶/零计数桶逐件点名;桶序写死
//   计数降序、同数面值升序决胜,乱序点名。声明占比按门数
//   分母重算对版,容忍可配。单值面一门多值逐件点名,桶和
//   加缺值须等于门数;多值面同门同值重复点名不双计,赋值
//   总数逐数对版,占比和可超 1 如实报不强行归一。
// - 缺值与覆盖有账:无面值的门单列缺值数,声明缺值不符点
//   名,不许把缺值塞进任一桶凑平;覆盖率=(门数-缺值)/门
//   数如实报,下限配置注入、未注入恒 null 不垫判定,跌破
//   恒挡。不同值个数声明对版。
// - 截断尾巴有账:topN 截断须明标,桶只许前 N 桶加一个
//   other 桶,other 数须等于尾部各桶合计;未明标截断带
//   other 恒挡,明标截断却漏 other/桶数超 N+1 逐件点名,
//   不许把尾巴藏起来冒充只有这些值。
// - 来源分账:分面人不得是备包人,须时刻+证据不得未来;
//   high/critical 核面人独立。结果有效期必填,过期
//   faceting-expired 恒挡须重分面,临近 dueSoon。重分面有
//   界:须上一分面引用+成因,次数封顶可配。partial 剩余如
//   实报整批恒不通过;幂等唯一、同包一笔未终态;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读照常、
//   facetingClear 恒空、passed 恒 false、断言抛。分面 ≠
//   已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册分面案 0 个,真数未翻。
// 本片只判读释放包分面案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketFacetingPriority = 'normal' | 'high' | 'critical';
export type SendPacketFacet =
  | 'domain' | 'region' | 'language' | 'format' | 'source' | 'quality' | 'freshness-band';
export type SendPacketRefacetCause =
  | 'facet-change'
  | 'vocabulary-change'
  | 'content-change'
  | 'commander-order';

export interface SendPacketFacetingConfig {
  enabled: boolean;
  maxEntries: number;
  maxFacets: number;
  maxBucketsPerFacet: number;
  maxRefacets: number;
  dueSoonHours: number;
  shareTolerance: number;
}

export const DEFAULT_SEND_PACKET_FACETING_CONFIG: SendPacketFacetingConfig = {
  enabled: false,
  maxEntries: 500,
  maxFacets: 7,
  maxBucketsPerFacet: 64,
  maxRefacets: 3,
  dueSoonHours: 2,
  shareTolerance: 1e-9,
};

export const SEND_PACKET_FACETING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:24:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  facetingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const FACET_NAMES: SendPacketFacet[] = [
  'domain', 'region', 'language', 'format', 'source', 'quality', 'freshness-band',
];
export const FACET_OTHER_VALUE = '__other__';

const FORBIDDEN_FACETS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DIGEST_RE = /^[0-9a-f]{64}$/;

export interface SendPacketFacetBucket {
  value: string;
  count: number;
  /** 声明占比=count/门数;未声明不判。 */
  declaredShare?: number | null;
}

export interface SendPacketFacetSpec {
  facet: string;
  cardinality: 'single' | 'multi';
  buckets: SendPacketFacetBucket[];
  declaredMissingCount: number;
  declaredDistinctCount: number;
  /** 多值面赋值总数;单值面等于门数-缺值。 */
  declaredAssignmentCount: number;
  /** 覆盖率下限;未注入恒 null 不垫判定。 */
  minCoverage?: number | null;
  /** topN 截断:明标才许带 other 桶。 */
  topN?: number | null;
  truncated?: boolean;
}

export interface SendPacketFacetEntry {
  doorRef: string;
  facetValues: Partial<Record<SendPacketFacet, string[]>> & Record<string, string[] | undefined>;
}

export interface SendPacketFacetingCase {
  facetingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  facetingDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  filteringRef?: string | null;
  priority: SendPacketFacetingPriority;
  facets: SendPacketFacetSpec[];
  entries: SendPacketFacetEntry[];
  expectedDoorRefs?: string[] | null;
  /** 面值词表 facet -> 注册值集;未注入恒挡不垫判定。 */
  facetVocabulary?: Partial<Record<SendPacketFacet, string[]>> | null;
  facetedBy?: string | null;
  facetedAt?: string | null;
  facetingEvidenceRef?: string | null;
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  refacetCount?: number;
  previousFacetingRef?: string | null;
  refacetCause?: SendPacketRefacetCause | null;
  facetingExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketFacetingVerdict =
  | 'faceting-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'faceting-expired'
  | 'moot';

export interface SendPacketFacetResult {
  facet: string;
  distinctCount: number;
  missingCount: number;
  assignmentCount: number;
  /** 覆盖率;空案恒 null。 */
  coverage: number | null;
  /** 各桶占比和;多值面可超 1。 */
  shareSum: number | null;
}

export interface SendPacketFacetingResult {
  facetingCaseId: string;
  packetRef: string;
  verdict: SendPacketFacetingVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  facetResults: SendPacketFacetResult[];
}

export interface SendPacketFacetingSummary {
  enabled: boolean;
  results: SendPacketFacetingResult[];
  facetingClear: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(v: string | null | undefined): number | null {
  if (!v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

function validateConfig(c: SendPacketFacetingConfig): void {
  if (!Number.isInteger(c.maxEntries) || c.maxEntries < 1) throw new Error('maxEntries must be a positive integer');
  if (!Number.isInteger(c.maxFacets) || c.maxFacets < 1) throw new Error('maxFacets must be a positive integer');
  if (!Number.isInteger(c.maxBucketsPerFacet) || c.maxBucketsPerFacet < 1) throw new Error('maxBucketsPerFacet must be a positive integer');
  if (!Number.isInteger(c.maxRefacets) || c.maxRefacets < 0) throw new Error('maxRefacets must be a non-negative integer');
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
  if (!(c.shareTolerance >= 0)) throw new Error('shareTolerance must be >= 0');
}

function judgeCase(c: SendPacketFacetingCase, nowMs: number, config: SendPacketFacetingConfig): SendPacketFacetingResult {
  if (c.claimedSent || c.claimedDelivered) throw new Error(`faceting case ${c.facetingCaseId} claims sent/delivered`);
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.facetingDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) blockers.push('digest-changed-refacet');
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (!c.filteringRef) blockers.push('missing-filtering-ref');
  if (c.scope === 'full' && c.facetingDoorCount !== c.doorCount) blockers.push('full-scope-door-mismatch');
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (c.entries.length === 0) blockers.push('empty-faceting');
  if (c.entries.length > config.maxEntries) blockers.push('too-many-entries');
  if (c.facets.length === 0) blockers.push('empty-facets');
  if (c.facets.length > config.maxFacets) blockers.push('too-many-facets');

  const universe = c.expectedDoorRefs ? new Set(c.expectedDoorRefs) : null;
  if (universe === null) blockers.push('door-universe-missing');
  else if (universe.size !== c.doorCount) blockers.push('door-universe-count-mismatch');

  const vocab = c.facetVocabulary ?? null;
  if (vocab === null) blockers.push('facet-vocabulary-missing');

  const seenDoors = new Set<string>();
  for (const e of c.entries) {
    if (seenDoors.has(e.doorRef)) blockers.push(`duplicate-entry-door:${e.doorRef}`);
    seenDoors.add(e.doorRef);
    if (universe !== null && !universe.has(e.doorRef)) blockers.push(`entry-outside-universe:${e.doorRef}`);
    for (const key of Object.keys(e.facetValues)) {
      if (FORBIDDEN_FACETS.includes(key)) blockers.push(`entry-facet-impersonates-permission:${e.doorRef}:${key}`);
      else if (!FACET_NAMES.includes(key as SendPacketFacet)) blockers.push(`unknown-entry-facet:${e.doorRef}:${key}`);
    }
  }
  if (universe !== null) {
    for (const ref of universe) if (!seenDoors.has(ref)) blockers.push(`unfaceted-door:${ref}`);
  }

  const facetResults: SendPacketFacetResult[] = [];
  const seenFacets = new Set<string>();
  for (const spec of c.facets) {
    if (seenFacets.has(spec.facet)) blockers.push(`duplicate-facet:${spec.facet}`);
    seenFacets.add(spec.facet);
    if (FORBIDDEN_FACETS.includes(spec.facet)) { blockers.push(`facet-impersonates-permission:${spec.facet}`); continue; }
    if (!FACET_NAMES.includes(spec.facet as SendPacketFacet)) { blockers.push(`unknown-facet:${spec.facet}`); continue; }
    if (spec.cardinality !== 'single' && spec.cardinality !== 'multi') blockers.push(`bad-cardinality:${spec.facet}`);
    if (spec.buckets.length > config.maxBucketsPerFacet) blockers.push(`too-many-buckets:${spec.facet}`);

    // 重算桶计数/缺值/赋值
    const counts = new Map<string, number>();
    let missingCount = 0;
    let assignmentCount = 0;
    for (const e of c.entries) {
      const raw = e.facetValues[spec.facet] ?? [];
      const values = [...new Set(raw)];
      if (values.length !== raw.length) blockers.push(`duplicate-facet-value:${e.doorRef}:${spec.facet}`);
      if (values.length === 0) { missingCount += 1; continue; }
      if (spec.cardinality === 'single' && values.length > 1) blockers.push(`single-facet-multi-value:${e.doorRef}:${spec.facet}`);
      for (const v of values) {
        if (FORBIDDEN_VALUES.includes(v)) blockers.push(`forbidden-facet-value:${e.doorRef}:${spec.facet}:${v}`);
        else if (!SLUG_RE.test(v)) blockers.push(`bad-facet-value:${e.doorRef}:${spec.facet}:${v}`);
        else if (vocab !== null && !(vocab[spec.facet as SendPacketFacet] ?? []).includes(v)) {
          blockers.push(`unregistered-facet-value:${e.doorRef}:${spec.facet}:${v}`);
        }
        counts.set(v, (counts.get(v) ?? 0) + 1);
        assignmentCount += 1;
      }
    }

    const sorted = [...counts.entries()]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || (a.value < b.value ? -1 : 1));

    // 截断口径:明标 topN 才许 other 桶
    const truncated = spec.truncated === true;
    let expectedBuckets = sorted;
    if (truncated) {
      if (spec.topN == null || !Number.isInteger(spec.topN) || spec.topN < 1) blockers.push(`bad-top-n:${spec.facet}`);
      else if (sorted.length > spec.topN) {
        const tail = sorted.slice(spec.topN);
        expectedBuckets = [
          ...sorted.slice(0, spec.topN),
          { value: FACET_OTHER_VALUE, count: tail.reduce((s, b) => s + b.count, 0) },
        ];
      } else blockers.push(`truncated-without-tail:${spec.facet}`);
    }

    const expectedByValue = new Map(expectedBuckets.map((b) => [b.value, b.count]));
    const seenBuckets = new Set<string>();
    for (const b of spec.buckets) {
      if (seenBuckets.has(b.value)) blockers.push(`duplicate-bucket:${spec.facet}:${b.value}`);
      seenBuckets.add(b.value);
      if (b.value === FACET_OTHER_VALUE && !truncated) blockers.push(`other-bucket-without-truncation:${spec.facet}`);
      if (!Number.isInteger(b.count) || b.count < 0) blockers.push(`bad-bucket-count:${spec.facet}:${b.value}`);
      else if (b.count === 0) blockers.push(`zero-count-bucket:${spec.facet}:${b.value}`);
      const expected = expectedByValue.get(b.value);
      if (expected === undefined) blockers.push(`extra-bucket:${spec.facet}:${b.value}`);
      else if (expected !== b.count) blockers.push(`bucket-count-mismatch:${spec.facet}:${b.value}`);
      if (b.declaredShare != null && c.entries.length > 0) {
        const share = b.count / c.entries.length;
        if (Math.abs(share - b.declaredShare) > config.shareTolerance) {
          blockers.push(`bucket-share-mismatch:${spec.facet}:${b.value}`);
        }
      }
    }
    for (const b of expectedBuckets) {
      if (!seenBuckets.has(b.value)) blockers.push(`missing-bucket:${spec.facet}:${b.value}`);
    }
    // 桶序:计数降序、同数面值升序,other 恒末
    const declaredOrder = spec.buckets.map((b) => b.value);
    const expectedOrder = expectedBuckets.map((b) => b.value);
    if (declaredOrder.length === expectedOrder.length
      && declaredOrder.some((v, i) => v !== expectedOrder[i])) {
      blockers.push(`bucket-order-mismatch:${spec.facet}`);
    }

    if (spec.declaredMissingCount !== missingCount) blockers.push(`declared-missing-mismatch:${spec.facet}`);
    if (spec.declaredDistinctCount !== counts.size) blockers.push(`declared-distinct-mismatch:${spec.facet}`);
    if (spec.declaredAssignmentCount !== assignmentCount) blockers.push(`declared-assignment-mismatch:${spec.facet}`);
    if (spec.cardinality === 'single' && assignmentCount + missingCount !== c.entries.length) {
      blockers.push(`single-facet-sum-mismatch:${spec.facet}`);
    }

    const coverage = c.entries.length > 0 ? (c.entries.length - missingCount) / c.entries.length : null;
    if (coverage !== null && spec.minCoverage != null && coverage < spec.minCoverage) {
      blockers.push(`coverage-below-min:${spec.facet}`);
    }
    facetResults.push({
      facet: spec.facet,
      distinctCount: counts.size,
      missingCount,
      assignmentCount,
      coverage,
      shareSum: c.entries.length > 0 ? assignmentCount / c.entries.length : null,
    });
  }

  if (!c.facetedBy) blockers.push('missing-faceter');
  else if (c.facetedBy === c.preparedBy) blockers.push('self-faceting');
  const facetedAt = parseTime(c.facetedAt);
  if (facetedAt === null) blockers.push('missing-faceted-at');
  else if (facetedAt > nowMs) blockers.push('faceted-in-future');
  if (!c.facetingEvidenceRef) blockers.push('missing-faceting-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-faceting-verifier');
    else if (c.verifiedBy === c.preparedBy || c.verifiedBy === c.facetedBy) blockers.push('verifier-not-independent');
  }

  const refacets = c.refacetCount ?? 0;
  if (!Number.isInteger(refacets) || refacets < 0) blockers.push('bad-refacet-count');
  else {
    if (refacets > config.maxRefacets) blockers.push('refacet-cap-exceeded');
    if (refacets > 0 && (!c.previousFacetingRef || !c.refacetCause)) blockers.push('refacet-missing-previous-or-cause');
  }

  const expiresAt = parseTime(c.facetingExpiresAt);
  let dueSoon = false; let expired = false;
  if (expiresAt === null) blockers.push('missing-faceting-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketFacetingVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'faceting-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'faceting-ready';
  }
  if (expired && verdict === 'faceting-expired') blockers.push('faceting-expired');

  return {
    facetingCaseId: c.facetingCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    facetResults,
  };
}

export function summarizeSendPacketFaceting(
  cases: SendPacketFacetingCase[],
  now: string,
  config: SendPacketFacetingConfig = DEFAULT_SEND_PACKET_FACETING_CONFIG,
): SendPacketFacetingSummary {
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
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-faceting');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'faceting-ready') r.verdict = 'blocked';
    return r;
  });
  const facetingClear = config.enabled && cases.length > 0
    ? results.filter((r) => r.verdict === 'faceting-ready').map((r) => r.facetingCaseId)
    : [];
  return {
    enabled: config.enabled,
    results,
    facetingClear,
    passed: config.enabled && cases.length > 0 && results.every((r) => r.verdict === 'faceting-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketFacetingClear(
  cases: SendPacketFacetingCase[],
  now: string,
  config: SendPacketFacetingConfig = DEFAULT_SEND_PACKET_FACETING_CONFIG,
): void {
  const s = summarizeSendPacketFaceting(cases, now, config);
  if (!s.passed) throw new Error('send packet faceting not clear');
}
