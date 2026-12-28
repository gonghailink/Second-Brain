// Fleet medal & rank face （勋章军衔面 2026-12-23, luxury
// cockpit batch): the user's fleet rank grows with BOTH
// membership tier (the rank floor a tier can hold) and
// real accumulation (knowledge nodes / works / skill uses /
// lessons from the entries + admin_events single sources,
// never invented). Medals light as accumulation crosses
// named thresholds; locked medals show honest progress.
// Admin is the superset (tier gate = advanced) but score
// still counts — no fabricated glory. price=null,
// purchasable=false, not deployed.
import { hasLoneSurrogate } from "../text/chunk";
import { planAccountRecordFace } from "./membership-account-record-face-core";

export type MedalTier = "free" | "entry" | "medium" | "advanced";
const TIER_INDEX: Record<MedalTier, number> = {
  free: 0, entry: 1, medium: 2, advanced: 3,
};
const TIER_ZH: Record<MedalTier, string> = {
  free: "免费档", entry: "入门档", medium: "中级档", advanced: "高级档",
};

export interface Accumulation {
  knowledge_nodes: number; works: number;
  skill_uses: number; lessons_completed: number;
}
export const ACCUMULATION_WEIGHTS = {
  knowledge_nodes: 2, works: 5, skill_uses: 3, lessons_completed: 4,
} as const;

interface RankSpec {
  key: string; name_zh: string; min_tier: MedalTier;
  min_score: number; stars: number; bars: number; color: string;
}
// Rank ladder: tier gates the ceiling, accumulation grows
// the rank inside it — a free user can shine, a paid tier
// unlocks higher command. Thresholds are config, not price.
export const FLEET_RANKS: RankSpec[] = [
  { key: "stardust_recruit", name_zh: "星尘新兵", min_tier: "free", min_score: 0, stars: 1, bars: 0, color: "#94a3b8" },
  { key: "cabin_cadet", name_zh: "舱内学员", min_tier: "free", min_score: 20, stars: 1, bars: 1, color: "#38bdf8" },
  { key: "nebula_sailor", name_zh: "星云水手", min_tier: "free", min_score: 80, stars: 2, bars: 1, color: "#22d3ee" },
  { key: "star_route_officer", name_zh: "星航军官", min_tier: "entry", min_score: 150, stars: 2, bars: 2, color: "#2dd4bf" },
  { key: "fleet_captain", name_zh: "舰队舰长", min_tier: "entry", min_score: 400, stars: 3, bars: 2, color: "#a78bfa" },
  { key: "developer_commander", name_zh: "开发者指挥官", min_tier: "medium", min_score: 800, stars: 3, bars: 3, color: "#f472b6" },
  { key: "vendor_admiral", name_zh: "厂商上将", min_tier: "advanced", min_score: 1600, stars: 4, bars: 3, color: "#f59e0b" },
  { key: "mothership_marshal", name_zh: "母舰元帅", min_tier: "advanced", min_score: 3200, stars: 5, bars: 4, color: "#fbbf24" },
];

interface MedalSpec {
  key: string; name_zh: string; desc_zh: string;
  metric: keyof Accumulation | "tier" | "admin"; target: number;
}
export const FLEET_MEDALS: MedalSpec[] = [
  { key: "first_star", name_zh: "登舱首星", desc_zh: "知识库亮起第一颗星", metric: "knowledge_nodes", target: 1 },
  { key: "knowledge_nebula", name_zh: "知识星云", desc_zh: "知识节点成云", metric: "knowledge_nodes", target: 50 },
  { key: "creation_launch", name_zh: "创作启航", desc_zh: "第一件作品上架", metric: "works", target: 1 },
  { key: "works_fleet", name_zh: "作品舰队", desc_zh: "作品成舰队", metric: "works", target: 20 },
  { key: "skill_veteran", name_zh: "技能熟手", desc_zh: "技能用顺手了", metric: "skill_uses", target: 10 },
  { key: "lifelong_learner", name_zh: "学无止境", desc_zh: "学习课时积累", metric: "lessons_completed", target: 5 },
  { key: "paid_crew", name_zh: "付费舰员", desc_zh: "开通付费会员档", metric: "tier", target: 1 },
  { key: "developer_fleet", name_zh: "开发者舰队", desc_zh: "中级开发者档", metric: "tier", target: 2 },
  { key: "vendor_flagship", name_zh: "厂商旗舰", desc_zh: "高级厂商档", metric: "tier", target: 3 },
  { key: "admin_flagship", name_zh: "管理员旗舰", desc_zh: "管理员超集", metric: "admin", target: 1 },
];

export function accumulationScore(a: Accumulation): number {
  return a.knowledge_nodes * ACCUMULATION_WEIGHTS.knowledge_nodes
    + a.works * ACCUMULATION_WEIGHTS.works
    + a.skill_uses * ACCUMULATION_WEIGHTS.skill_uses
    + a.lessons_completed * ACCUMULATION_WEIGHTS.lessons_completed;
}

// Producer counts come from LIMIT 5000 ledger reads; the cap
// only keeps a polluted caller from minting an Infinity score.
const ACCUMULATION_CAP = 1_000_000;
const boundedId = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 128 &&
  !hasLoneSurrogate(v);

export function planFleetMedalRank(opts: {
  tier?: string; isAdmin?: boolean; accumulation?: Partial<Accumulation>;
} = {}) {
  if (!opts || typeof opts !== "object" || Array.isArray(opts))
    return { ok: false as const, reason: "invalid_fleet_medal_input", price: null };
  const rawTier = opts.tier ?? "free";
  const tier = (rawTier === "high" ? "advanced" : rawTier) as MedalTier;
  // Own keys only: `in` lets "toString"/"constructor" impersonate a
  // tier and the inherited function becomes the tier index.
  if (typeof tier !== "string" || !Object.hasOwn(TIER_INDEX, tier))
    return { ok: false as const, reason: "unknown_tier", price: null };
  if (opts.isAdmin !== undefined && typeof opts.isAdmin !== "boolean")
    return { ok: false as const, reason: "isAdmin_must_be_boolean", price: null };
  const isAdmin = opts.isAdmin ?? false;
  if (opts.accumulation !== undefined &&
      (!opts.accumulation || typeof opts.accumulation !== "object" ||
       Array.isArray(opts.accumulation)))
    return { ok: false as const, reason: "accumulation_must_be_object", price: null };
  // Rebuild producer shape: only the four named counts survive —
  // smuggled fields (price/role/…) are never echoed back raw.
  const rawAcc = (opts.accumulation ?? {}) as Record<string, unknown>;
  const acc = {} as Accumulation;
  for (const k of Object.keys(ACCUMULATION_WEIGHTS) as (keyof Accumulation)[]) {
    const v = rawAcc[k] === undefined ? 0 : rawAcc[k];
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0 ||
        v > ACCUMULATION_CAP)
      return { ok: false as const, reason: `${k}_must_be_nonnegative_integer`, price: null };
    acc[k] = v;
  }
  // Admin superset: tier gate counts as advanced, score honest.
  const tierIndex = isAdmin ? 3 : TIER_INDEX[tier];
  const score = accumulationScore(acc);
  const ranks = FLEET_RANKS.map((r) => ({
    ...r, min_tier_zh: TIER_ZH[r.min_tier],
    earned: tierIndex >= TIER_INDEX[r.min_tier] && score >= r.min_score,
    tier_met: tierIndex >= TIER_INDEX[r.min_tier],
    score_gap: Math.max(0, r.min_score - score),
  }));
  const earnedRanks = ranks.filter((r) => r.earned);
  const current = earnedRanks[earnedRanks.length - 1];
  const next = ranks.find((r) => !r.earned) ?? null;
  const medals = FLEET_MEDALS.map((m) => {
    const currentValue = m.metric === "tier" ? tierIndex
      : m.metric === "admin" ? (isAdmin ? 1 : 0) : acc[m.metric];
    return {
      key: m.key, name_zh: m.name_zh, desc_zh: m.desc_zh,
      earned: currentValue >= m.target,
      progress: Math.min(currentValue, m.target), target: m.target,
    };
  });
  const earnedMedals = medals.filter((m) => m.earned).length;
  return {
    ok: true as const,
    tier, tier_zh: TIER_ZH[tier], is_admin: isAdmin,
    accumulation: acc, score,
    rank: { key: current.key, name_zh: current.name_zh,
      stars: current.stars, bars: current.bars, color: current.color },
    ranks, next_rank: next ? {
      key: next.key, name_zh: next.name_zh, min_tier: next.min_tier,
      min_tier_zh: next.min_tier_zh, tier_met: next.tier_met,
      score_gap: next.score_gap,
      guide_zh: !next.tier_met
        ? `升到${next.min_tier_zh}并积累到 ${next.min_score} 分晋升${next.name_zh}`
        : `再积累 ${next.score_gap} 分晋升${next.name_zh}`,
    } : null,
    medals, earned_medal_count: earnedMedals,
    medal_count: medals.length,
    summary_zh: `${current.name_zh} · 积累 ${score} 分 · 勋章 ${earnedMedals}/${medals.length}`
      + (next ? ` · 下一军衔${next.name_zh}` : " · 已登顶母舰军衔"),
    price: null, purchasable: false,
  };
}

type Db = { prepare(sql: string): { bind(...a: unknown[]): {
  all<T>(): Promise<{ results?: T[] }>;
} } };

const WORK_EVENTS = ["document_created", "design_created", "image_created",
  "marketing_copy_created", "code_created"];

// Face from real ledgers: knowledge nodes = own entries,
// works/skill/lessons = admin_events counts, tier = account
// record single source. Others cannot read; admin audits.
export async function planFleetMedalFace(
  db: Db, session: { userId: string; role: string },
  targetUserId?: string, nowMs: number = Date.now(),
) {
  if (!session || typeof session !== "object" ||
      !boundedId(session.userId) ||
      (session.role !== "admin" && session.role !== "member"))
    return { ok: false as const, reason: "invalid_session", price: null };
  if (targetUserId !== undefined && !boundedId(targetUserId))
    return { ok: false as const, reason: "invalid_target_user", price: null };
  const accountId = targetUserId || session.userId;
  if (session.role !== "admin" && accountId !== session.userId)
    return { ok: false as const, reason: "cannot_read_other_user", price: null };
  // A polluted clock must not throw RangeError in toISOString
  // or bind NaN into the validity filter.
  const safeNow = Number.isFinite(nowMs) && nowMs > 0
    ? Math.floor(nowMs) : Date.now();
  const entryRows = (await db.prepare(
    // validity: current: valid_until filter above. DISTINCT + SQL
    // time window: duplicate membership rows ate the LIMIT 5000
    // window (JS set dedup runs after) and undercounted nodes,
    // future entries counted as knowledge today, and a text
    // valid_until sorts above every integer in SQLite type order
    // so polluted rows never expired.
    `SELECT DISTINCT e.id FROM entries e
      JOIN memberships m ON m.workspace_id = e.workspace_id
      WHERE m.user_id = ? AND (e.valid_until IS NULL OR
        (typeof(e.valid_until) IN ('integer','real') AND e.valid_until > ?))
        AND e.created_at > 0 AND e.created_at <= ?
      LIMIT 5000`,
  ).bind(accountId, safeNow, safeNow + 60_000).all<{ id: string }>()).results ?? [];
  const eventRows = (await db.prepare(
    // Future/text-time events must not count as works/skill/lessons
    // today or eat the LIMIT window ahead of true events.
    `SELECT event FROM admin_events WHERE target_user_id = ?
      AND event IN ('document_created','design_created','image_created',
        'marketing_copy_created','code_created','user_skill_used',
        'learning_lesson_completed')
      AND created_at > 0 AND created_at <= ? LIMIT 5000`,
  ).bind(accountId, safeNow + 60_000).all<{ event: string }>()).results ?? [];
  // Stored rows rebuilt: duplicate join rows / null / non-string
  // ids never inflate knowledge_nodes; a null event row used to
  // crash the whole face in count().
  const entryIds = new Set<string>();
  for (const r of (Array.isArray(entryRows) ? entryRows : []).slice(0, 5000)) {
    if (r && typeof r === "object" && boundedId(r.id)) entryIds.add(r.id);
  }
  const cleanEvents = (Array.isArray(eventRows) ? eventRows : [])
    .slice(0, 5000)
    .filter((r) => r && typeof r === "object" && typeof r.event === "string");
  const count = (names: string[]) =>
    cleanEvents.filter((r) => names.includes(r.event)).length;
  const record: any = await planAccountRecordFace(
    db as never, session, targetUserId, new Date(safeNow).toISOString());
  const summary = record.ok ? record.summary : null;
  const tier = summary ? (summary.tier_effective_now ?? summary.tier) : null;
  if (!tier)
    return { ok: false as const, reason: "tier_unknown", price: null };
  const plan = planFleetMedalRank({
    tier, isAdmin: session.role === "admin" && accountId === session.userId,
    accumulation: {
      knowledge_nodes: entryIds.size,
      works: count(WORK_EVENTS),
      skill_uses: count(["user_skill_used"]),
      lessons_completed: count(["learning_lesson_completed"]),
    },
  });
  if (!plan.ok) return plan;
  return { ...plan, account_id: accountId,
    scope: session.role === "admin" && accountId !== session.userId
      ? "admin_panel" : "session_user" };
}
