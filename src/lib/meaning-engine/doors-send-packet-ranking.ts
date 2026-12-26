// 意义引擎释放包排序口径 · 真接线新功能片 (liudi-new-s3w130-1225, 2026-12-25)
//
// 建在释放包检索/索引/编目/标记/标注片之上:检索管命中哪些
// 门,本片管排序本身——分数怎样合成、名次怎样排、并列怎样
// 决胜、截断线切在哪,排在前面不等于已真发出:
// - 排序绑死包:每案须 rankingCaseId+packetRef+packetDigest
//   (64 位)+currentDigest 全等+doorCount+备包人+申请人+上游
//   go 引用+检索引用;摘要变恒挡须重排,无检索引用恒挡不许
//   凭空排序。声称已发出/已送达直接抛。
// - 分数合成有账:信号只认 relevance/freshness/quality/
//   authority 四类,每信号 0..1 逐件对版,缺信号/越界逐件
//   点名;权重逐信号声明、和须为 1,权重未注入恒挡不垫判定;
//   合成分=Σ权重×信号,声明分与重算差超容忍逐件点名。
//   permission/route/membership 等冒充权限信号恒挡——排序不
//   放行,权限走会员系统接总线接口;credential/raw-secret/
//   raw-user-data 恒挡。归一化只认 none/min-max/z-score,
//   min-max 时归一分须落 0..1 且最高为 1、最低为 0(全同分
//   除外),z-score 须带均值与标准差引用。
// - 名次确定性:rank 从 1 连续不跳号,按合成分降序、同分
//   doorRef 升序决胜,声明名次与重算逐件对版,重复门逐件
//   点名不双计;门全集未注入恒挡,缺门/全集外逐件点名,
//   声明排序数逐数对版,空排序恒挡,单案上限可配。
// - 截断线有界:topK 须在 1..排序数内,线内/线外逐件分账;
//   截断处同分(线内末名与线外首名合成分相等)须决胜证据
//   引用,无证据判 tie-at-cutoff 恒挡,不许悄悄切掉并列门;
//   截断分差如实报,topK 未注入恒 null 不垫判定。
// - 来源分账:排序人不得是备包人,须时刻+证据不得未来;
//   high/critical 核排人独立。结果有效期必填,过期
//   ranking-expired 恒挡须重排,临近 dueSoon。重排有界:须
//   上一排序引用+成因,次数封顶可配。partial 剩余如实报
//   整批恒不通过;幂等唯一、同包一笔未终态;生效未到
//   awaiting-effective,异议恒挡,取代/召回 moot,空批不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着判读照常、
//   rankingClear 恒空、passed 恒 false、断言抛。排序 ≠
//   已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本模型在册排序案 0 个,真数未翻。
// 本片只判读释放包排序案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketRankingPriority = 'normal' | 'high' | 'critical';
export type SendPacketRankSignal = 'relevance' | 'freshness' | 'quality' | 'authority';
export type SendPacketRankNormalization = 'none' | 'min-max' | 'z-score';
export type SendPacketRerankCause =
  | 'signal-change'
  | 'weight-change'
  | 'content-change'
  | 'commander-order';

export interface SendPacketRankingConfig {
  enabled: boolean;
  maxRankedEntries: number;
  maxReranks: number;
  scoreTolerance: number;
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_RANKING_CONFIG: SendPacketRankingConfig = {
  enabled: false,
  maxRankedEntries: 500,
  maxReranks: 3,
  scoreTolerance: 1e-6,
  dueSoonHours: 2,
};

export const SEND_PACKET_RANKING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:21:55+08:00',
  readyDoors: 208,
  registeredCases: 0,
  rankingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const RANK_SIGNALS: SendPacketRankSignal[] = ['relevance', 'freshness', 'quality', 'authority'];

const FORBIDDEN_SIGNALS = ['permission', 'route', 'membership', 'sensitivity', 'audience'];
const FORBIDDEN_VALUES = ['credential', 'raw-secret', 'raw-user-data'];

export interface SendPacketRankEntry {
  doorRef: string;
  rank: number;
  signals: Partial<Record<SendPacketRankSignal, number>> & Record<string, number | undefined>;
  declaredScore?: number | null;
  normalizedScore?: number | null;
}

export interface SendPacketRankingCase {
  rankingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  rankingDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  goDecisionRef?: string | null;
  /** 检索引用;无检索不许凭空排序。 */
  searchRef?: string | null;
  priority: SendPacketRankingPriority;
  entries: SendPacketRankEntry[];
  declaredEntryCount: number;
  expectedDoorRefs?: string[] | null;
  /** 信号权重;未注入恒挡不垫判定,和须为 1。 */
  weights?: Partial<Record<SendPacketRankSignal, number>> | null;
  normalization: SendPacketRankNormalization;
  normalizationStatsRef?: string | null;
  /** 截断线;未注入截断判定恒 null。 */
  topK?: number | null;
  tieBreakRef?: string | null;
  rankedBy?: string | null;
  rankedAt?: string | null;
  rankingEvidenceRef?: string | null;
  verifiedBy?: string | null;
  verifyEvidenceRef?: string | null;
  rerankCount?: number;
  previousRankingRef?: string | null;
  rerankCause?: SendPacketRerankCause | null;
  rankingExpiresAt?: string | null;
  effectiveAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
  idempotencyKey: string;
}

export type SendPacketRankingVerdict =
  | 'ranking-ready'
  | 'blocked'
  | 'awaiting-effective'
  | 'ranking-expired'
  | 'moot';

export interface SendPacketRankingResult {
  rankingCaseId: string;
  packetRef: string;
  verdict: SendPacketRankingVerdict;
  blockers: string[];
  remainingDoorCount: number;
  dueSoon: boolean;
  entryCount: number;
  /** 重算合成分,按名次序;权重未注入恒空。 */
  scores: number[];
  /** 截断分差(线内末名-线外首名);topK 未注入或无线外恒 null。 */
  cutoffGap: number | null;
  topKRefs: string[];
}

export interface SendPacketRankingSummary {
  enabled: boolean;
  results: SendPacketRankingResult[];
  rankingClear: string[];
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

function validateConfig(c: SendPacketRankingConfig): void {
  if (!Number.isInteger(c.maxRankedEntries) || c.maxRankedEntries < 1) throw new Error('maxRankedEntries must be a positive integer');
  if (!Number.isInteger(c.maxReranks) || c.maxReranks < 0) throw new Error('maxReranks must be a non-negative integer');
  if (!(c.scoreTolerance >= 0)) throw new Error('scoreTolerance must be >= 0');
  if (!(c.dueSoonHours >= 0)) throw new Error('dueSoonHours must be >= 0');
}

function judgeCase(c: SendPacketRankingCase, nowMs: number, config: SendPacketRankingConfig): SendPacketRankingResult {
  if (c.claimedSent || c.claimedDelivered) throw new Error(`ranking case ${c.rankingCaseId} claims sent/delivered`);
  const blockers: string[] = [];
  const remainingDoorCount = Math.max(0, c.doorCount - c.rankingDoorCount);

  if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) blockers.push('bad-packet-digest');
  if (!c.currentDigest || c.currentDigest !== c.packetDigest) blockers.push('digest-changed-rerank');
  if (!c.goDecisionRef) blockers.push('missing-go-decision');
  if (!c.searchRef) blockers.push('missing-search-ref');
  if (c.scope === 'full' && c.rankingDoorCount !== c.doorCount) blockers.push('full-scope-door-mismatch');
  if (c.scope === 'partial') blockers.push('partial-scope');
  if (c.declaredEntryCount !== c.entries.length) blockers.push('declared-entry-count-mismatch');
  if (c.entries.length === 0) blockers.push('empty-ranking');
  if (c.entries.length > config.maxRankedEntries) blockers.push('too-many-ranked-entries');

  const universe = c.expectedDoorRefs ? new Set(c.expectedDoorRefs) : null;
  if (universe === null) blockers.push('door-universe-missing');
  else if (universe.size !== c.doorCount) blockers.push('door-universe-count-mismatch');

  // 权重:未注入恒挡不垫;注入须逐信号非负且和为 1
  const weights = c.weights ?? null;
  let weightSum = 0;
  if (weights === null) blockers.push('weights-missing');
  else {
    for (const s of RANK_SIGNALS) {
      const w = weights[s];
      if (w === undefined || w === null) blockers.push(`missing-weight:${s}`);
      else if (!(w >= 0)) blockers.push(`bad-weight:${s}`);
      else weightSum += w;
    }
    if (Math.abs(weightSum - 1) > config.scoreTolerance) blockers.push('weights-sum-not-one');
  }

  if (!['none', 'min-max', 'z-score'].includes(c.normalization)) blockers.push('bad-normalization');
  if (c.normalization === 'z-score' && !c.normalizationStatsRef) blockers.push('missing-normalization-stats');

  // 逐件信号与合成分重算
  const seenDoors = new Set<string>();
  const scoreOf = new Map<string, number>();
  for (const e of c.entries) {
    if (seenDoors.has(e.doorRef)) blockers.push(`duplicate-ranked-door:${e.doorRef}`);
    seenDoors.add(e.doorRef);
    if (universe !== null && !universe.has(e.doorRef)) blockers.push(`ranked-outside-universe:${e.doorRef}`);
    for (const key of Object.keys(e.signals)) {
      if (FORBIDDEN_SIGNALS.includes(key)) blockers.push(`signal-impersonates-permission:${e.doorRef}:${key}`);
      else if (FORBIDDEN_VALUES.includes(key)) blockers.push(`forbidden-signal:${e.doorRef}:${key}`);
      else if (!RANK_SIGNALS.includes(key as SendPacketRankSignal)) blockers.push(`unknown-signal:${e.doorRef}:${key}`);
    }
    let score = 0;
    let complete = weights !== null;
    for (const s of RANK_SIGNALS) {
      const v = e.signals[s];
      if (v === undefined || v === null) { blockers.push(`missing-signal:${e.doorRef}:${s}`); complete = false; continue; }
      if (!(v >= 0 && v <= 1)) { blockers.push(`signal-out-of-range:${e.doorRef}:${s}`); complete = false; continue; }
      if (weights !== null && weights[s] != null) score += weights[s] * v;
    }
    if (complete) {
      scoreOf.set(e.doorRef, score);
      if (e.declaredScore === null || e.declaredScore === undefined) blockers.push(`missing-declared-score:${e.doorRef}`);
      else if (Math.abs(e.declaredScore - score) > config.scoreTolerance) blockers.push(`declared-score-mismatch:${e.doorRef}`);
    }
    if (c.normalization === 'min-max') {
      if (e.normalizedScore === null || e.normalizedScore === undefined) blockers.push(`missing-normalized-score:${e.doorRef}`);
      else if (!(e.normalizedScore >= 0 && e.normalizedScore <= 1)) blockers.push(`normalized-out-of-range:${e.doorRef}`);
    }
  }
  if (universe !== null) {
    for (const ref of universe) if (!seenDoors.has(ref)) blockers.push(`unranked-door:${ref}`);
  }
  if (c.normalization === 'min-max' && c.entries.length > 1) {
    const norms = c.entries.map((e) => e.normalizedScore).filter((v): v is number => v != null);
    const scores = [...scoreOf.values()];
    const allSame = scores.length > 1 && Math.max(...scores) - Math.min(...scores) <= config.scoreTolerance;
    if (norms.length === c.entries.length && !allSame) {
      if (Math.abs(Math.max(...norms) - 1) > config.scoreTolerance) blockers.push('normalized-max-not-one');
      if (Math.abs(Math.min(...norms)) > config.scoreTolerance) blockers.push('normalized-min-not-zero');
    }
  }

  // 名次:1..N 连续,合成分降序同分 doorRef 升序,声明名次对版
  const byRank = [...c.entries].sort((a, b) => a.rank - b.rank);
  byRank.forEach((e, i) => {
    if (e.rank !== i + 1) blockers.push(`rank-gap:${e.doorRef}`);
  });
  for (let i = 1; i < byRank.length; i += 1) {
    const a = byRank[i - 1]; const b = byRank[i];
    const sa = scoreOf.get(a.doorRef); const sb = scoreOf.get(b.doorRef);
    if (sa === undefined || sb === undefined) continue;
    if (sa < sb - config.scoreTolerance || (Math.abs(sa - sb) <= config.scoreTolerance && a.doorRef > b.doorRef)) {
      blockers.push(`rank-order-violation:${b.doorRef}`);
    }
  }
  const scores = byRank.map((e) => scoreOf.get(e.doorRef)).filter((v): v is number => v !== undefined);

  // 截断线
  let cutoffGap: number | null = null;
  let topKRefs: string[] = [];
  if (c.topK !== null && c.topK !== undefined) {
    if (!Number.isInteger(c.topK) || c.topK < 1 || c.topK > c.entries.length) blockers.push('bad-top-k');
    else {
      topKRefs = byRank.slice(0, c.topK).map((e) => e.doorRef);
      if (c.topK < byRank.length) {
        const inside = scoreOf.get(byRank[c.topK - 1].doorRef);
        const outside = scoreOf.get(byRank[c.topK].doorRef);
        if (inside !== undefined && outside !== undefined) {
          cutoffGap = inside - outside;
          if (Math.abs(cutoffGap) <= config.scoreTolerance && !c.tieBreakRef) blockers.push('tie-at-cutoff');
        }
      }
    }
  }

  if (!c.rankedBy) blockers.push('missing-ranker');
  else if (c.rankedBy === c.preparedBy) blockers.push('self-ranking');
  const rankedAt = parseTime(c.rankedAt);
  if (rankedAt === null) blockers.push('missing-ranked-at');
  else if (rankedAt > nowMs) blockers.push('ranked-in-future');
  if (!c.rankingEvidenceRef) blockers.push('missing-ranking-evidence');
  if (c.priority === 'high' || c.priority === 'critical') {
    if (!c.verifiedBy || !c.verifyEvidenceRef) blockers.push('missing-ranking-verifier');
    else if (c.verifiedBy === c.preparedBy || c.verifiedBy === c.rankedBy) blockers.push('verifier-not-independent');
  }

  const reranks = c.rerankCount ?? 0;
  if (!Number.isInteger(reranks) || reranks < 0) blockers.push('bad-rerank-count');
  else {
    if (reranks > config.maxReranks) blockers.push('rerank-cap-exceeded');
    if (reranks > 0 && (!c.previousRankingRef || !c.rerankCause)) blockers.push('rerank-missing-previous-or-cause');
  }

  const expiresAt = parseTime(c.rankingExpiresAt);
  let dueSoon = false; let expired = false;
  if (expiresAt === null) blockers.push('missing-ranking-expiry');
  else if (expiresAt <= nowMs) expired = true;
  else if (expiresAt - nowMs <= config.dueSoonHours * 3600_000) dueSoon = true;

  if (c.objectionOpen) blockers.push('objection-open');

  let verdict: SendPacketRankingVerdict;
  if (c.superseded || c.recalled) verdict = 'moot';
  else if (expired) verdict = 'ranking-expired';
  else if (blockers.length > 0) verdict = 'blocked';
  else {
    const eff = parseTime(c.effectiveAt);
    verdict = eff !== null && eff > nowMs ? 'awaiting-effective' : 'ranking-ready';
  }
  if (expired && verdict === 'ranking-expired') blockers.push('ranking-expired');

  return {
    rankingCaseId: c.rankingCaseId,
    packetRef: c.packetRef,
    verdict,
    blockers,
    remainingDoorCount,
    dueSoon,
    entryCount: c.entries.length,
    scores,
    cutoffGap,
    topKRefs,
  };
}

export function summarizeSendPacketRanking(
  cases: SendPacketRankingCase[],
  now: string,
  config: SendPacketRankingConfig = DEFAULT_SEND_PACKET_RANKING_CONFIG,
): SendPacketRankingSummary {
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
      if (activePackets.has(c.packetRef)) r.blockers.push('duplicate-active-ranking');
      activePackets.add(c.packetRef);
    }
    if (r.blockers.length > 0 && r.verdict === 'ranking-ready') r.verdict = 'blocked';
    return r;
  });
  const rankingClear = config.enabled && cases.length > 0
    ? results.filter((r) => r.verdict === 'ranking-ready').map((r) => r.rankingCaseId)
    : [];
  return {
    enabled: config.enabled,
    results,
    rankingClear,
    passed: config.enabled && cases.length > 0 && results.every((r) => r.verdict === 'ranking-ready'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketRankingClear(
  cases: SendPacketRankingCase[],
  now: string,
  config: SendPacketRankingConfig = DEFAULT_SEND_PACKET_RANKING_CONFIG,
): void {
  const s = summarizeSendPacketRanking(cases, now, config);
  if (!s.passed) throw new Error('send packet ranking not clear');
}
