// Capacity-pool unified metering (掌舵人 2026-12-23): CF Artifacts
// free capacity is ONE pool under our CF account — 100MB total,
// <=1,000 repos, 1,000 ops/day, 32MB/repo (officially verified
// 2026-12-23). Paid users do NOT get a separate CF pool; membership
// only raises their logical quota (free 4MiB one repo -> basic
// paid logical 1GiB pooled, segments capped 32MiB grow on
// demand, nothing physically reserved per user — bought CF
// capacity is reusable across users), paid revenue covers
// unified-pool overage. Metering
// here is plan-only/read-only: it admits or queues new free repos
// against pool headroom, never burns paid capacity pre-revenue.
export const POOL_FREE_BYTES = 100 * 1000 * 1000;
export const POOL_MAX_REPOS = 1000;
export const POOL_FREE_OPS_PER_DAY = 1000;
export const POOL_REPO_CAP_BYTES = 32 * 1024 * 1024;
export const POOL_WARN_RATIO = 0.8;
const FREE_QUOTA_BYTES = 4 * 1024 * 1024;
const TIERS = new Set(["free", "expanded", "admin"]);

// Strict shape precheck (fail-closed): meterCapacityPool's
// Object.keys ghost-key gate cannot see symbol keys, and a
// caller pre-validating untrusted JSON-ish input needs the
// row/quota shape checked without running metering. Exact
// declared keys only (symbol keys reject), required legs
// present, dense repos/logicalQuotas, exact row shape, safe
// integers. Range/setting semantics stay in meterCapacityPool;
// values remain admin-configurable, never hardcoded here.
const DECLARED_INPUT_KEYS = new Set([
  "repos", "opsUsedToday", "logicalQuotas", "poolFreeBytes",
  "poolMaxRepos", "poolFreeOpsPerDay", "poolRepoCapBytes",
  "freeQuotaBytes", "poolWarnRatio",
  "overageStorageCentsPerGbMonth", "overageOpsCentsPerThousand",
  "monthlyRevenueCents",
]);
export function validateCapacityPoolInputStrict(input: unknown) {
  const bad = (reason: string) =>
    ({ ok: false as const, reason, price: null });
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return bad("unexpected_input_keys");
  }
  if (Object.getOwnPropertySymbols(input).length > 0 ||
      Object.keys(input).some((k) => !DECLARED_INPUT_KEYS.has(k)) ||
      !("repos" in input) || !("opsUsedToday" in input)) {
    return bad("unexpected_input_keys");
  }
  const v = input as Record<string, unknown>;
  if (!Array.isArray(v.repos) ||
      Object.keys(v.repos).length !== v.repos.length ||
      v.repos.some((r) => !r || typeof r !== "object" ||
        Array.isArray(r) ||
        Object.getOwnPropertySymbols(r).length > 0 ||
        Object.keys(r).some((k) => k !== "tier" && k !== "usedBytes") ||
        !TIERS.has((r as Record<string, unknown>).tier as string) ||
        typeof (r as Record<string, unknown>).usedBytes !== "number" ||
        !Number.isSafeInteger((r as Record<string, unknown>).usedBytes) ||
        ((r as Record<string, unknown>).usedBytes as number) < 0)) {
    return bad("invalid_repo_row");
  }
  if (typeof v.opsUsedToday !== "number" ||
      !Number.isSafeInteger(v.opsUsedToday) || v.opsUsedToday < 0) {
    return bad("invalid_ops_used");
  }
  if (v.logicalQuotas !== undefined && v.logicalQuotas !== null &&
      (!Array.isArray(v.logicalQuotas) ||
       Object.keys(v.logicalQuotas).length !== v.logicalQuotas.length ||
       v.logicalQuotas.some((q) => typeof q !== "number" ||
         !Number.isSafeInteger(q) || q < 0))) {
    return bad("invalid_logical_quotas");
  }
  for (const k of DECLARED_INPUT_KEYS) {
    if (k === "repos" || k === "opsUsedToday" || k === "logicalQuotas") continue;
    const s = v[k];
    if (s !== undefined && s !== null &&
        (typeof s !== "number" || !Number.isFinite(s))) {
      return bad("invalid_setting");
    }
  }
  return { ok: true as const, price: null };
}

export function meterCapacityPool(input: {
  repos: unknown;
  opsUsedToday: unknown;
  logicalQuotas?: unknown;
  // Pool size is a setting, never hardcoded into the shares
  // (掌舵人 2026-12-23 数值不要写死): admin-configured pool
  // bytes drive every share_of_pool denominator incl. the
  // dominant-tiers combined margin share; omitted = CF free
  // 100MB default. Invalid setting rejects, never silently
  // falls back to the default.
  poolFreeBytes?: unknown;
  // Every pool numeric is a setting, none hardcoded
  // (掌舵人 2026-12-23 所有档次数值不要写死): repo slots,
  // daily ops budget, per-repo cap and free quota are
  // admin-configured like pool bytes; omitted = CF free
  // defaults (1000 / 1000 / 32MiB / 4MiB). Invalid setting
  // rejects fail-closed, never silently falls back.
  poolMaxRepos?: unknown;
  poolFreeOpsPerDay?: unknown;
  poolRepoCapBytes?: unknown;
  freeQuotaBytes?: unknown;
  // Warn line is a setting too, never hardcoded 80%
  // (掌舵人 2026-12-23 数值不要写死): admin-configured
  // ratio in (0,1] drives pool + ops warn state; omitted
  // = 0.8 default. Invalid rejects fail-closed.
  poolWarnRatio?: unknown;
  // Overage cost rates are settings, never hardcoded
  // (掌舵人 2026-12-23 数值不要写死): storage cents per
  // GB-month (default 50 = CF Artifacts US$0.50/GB-mo
  // verified 2026-12-23) and ops cents per 1,000 over-budget
  // ops (default 15 = US$0.15/1k). Zero allowed (waived);
  // invalid rejects fail-closed, never silent default.
  overageStorageCentsPerGbMonth?: unknown;
  overageOpsCentsPerThousand?: unknown;
  // Monthly revenue (cents) actually collected, when known:
  // overage cost alone never said whether income covers it.
  // Omitted = unknown (honest null, never fake 0 revenue);
  // invalid rejects fail-closed. price=null, nothing charged.
  monthlyRevenueCents?: unknown;
}) {
  // Exact input shape: ghost keys (sellable/purchasable/price,
  // typo'd monthlyRevenue) were silently swallowed — caller
  // believed sale/revenue took effect while core planned
  // price=null with revenue unknown; non-object input threw.
  // Declared keys only (undefined optional keys fine), rest
  // fail-closed. Values stay admin-configurable, not hardcoded.
  const declaredKeys = new Set([
    "repos", "opsUsedToday", "logicalQuotas", "poolFreeBytes",
    "poolMaxRepos", "poolFreeOpsPerDay", "poolRepoCapBytes",
    "freeQuotaBytes", "poolWarnRatio",
    "overageStorageCentsPerGbMonth", "overageOpsCentsPerThousand",
    "monthlyRevenueCents",
  ]);
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).some((k) => !declaredKeys.has(k))) {
    return { ok: false as const, reason: "unexpected_input_keys", price: null };
  }
  // JSON null = absence for every optional (house口径, same
  // as auto-tier/pricing cores): the income face reports
  // unknown revenue as honest null, yet monthlyRevenueCents:
  // null — and null settings/quotas — were rejected outright.
  // Normalize null optionals to absent (defaults / revenue
  // unknown / no quotas); real values still validate below.
  input = { ...input };
  for (const k of declaredKeys) {
    if (k !== "repos" && k !== "opsUsedToday" &&
        (input as Record<string, unknown>)[k] === null) {
      delete (input as Record<string, unknown>)[k];
    }
  }
  const poolFreeBytesConfigured = input.poolFreeBytes !== undefined;
  // Setting/logical inputs were unbounded (income inputs were
  // bounded earlier): extreme or unsafe-integer values
  // overflowed derived logical/ratio/threshold fields to
  // Infinity and the frontend rejected the whole face.
  // Generous shape bounds (pool/cap/quota 1e15B, repo slots
  // 1e9, ops budget 1e12/day, logical quota 1e15B each with
  // safe-integer sum) keep every derived field finite;
  // values inside stay fully admin-configurable, never
  // hardcoded (数值不要写死). Past bound rejects fail-closed.
  if (poolFreeBytesConfigured &&
      (typeof input.poolFreeBytes !== "number" ||
       !Number.isSafeInteger(input.poolFreeBytes) ||
       input.poolFreeBytes <= 0 ||
       input.poolFreeBytes > 1_000_000_000_000_000)) {
    return { ok: false as const, reason: "invalid_pool_free_bytes", price: null };
  }
  const poolFreeBytes = poolFreeBytesConfigured
    ? (input.poolFreeBytes as number) : POOL_FREE_BYTES;
  const setting = (v: unknown, dflt: number, reason: string, max: number) =>
    v === undefined ? { value: dflt, configured: false, error: "" }
    : typeof v === "number" && Number.isSafeInteger(v) && v > 0 && v <= max
      ? { value: v, configured: true, error: "" }
      : { value: dflt, configured: false, error: reason };
  const maxReposS = setting(input.poolMaxRepos, POOL_MAX_REPOS, "invalid_pool_max_repos", 1_000_000_000);
  if (maxReposS.error) return { ok: false as const, reason: maxReposS.error, price: null };
  const opsPerDayS = setting(input.poolFreeOpsPerDay, POOL_FREE_OPS_PER_DAY, "invalid_pool_free_ops_per_day", 1_000_000_000_000);
  if (opsPerDayS.error) return { ok: false as const, reason: opsPerDayS.error, price: null };
  const repoCapS = setting(input.poolRepoCapBytes, POOL_REPO_CAP_BYTES, "invalid_pool_repo_cap_bytes", 1_000_000_000_000_000);
  if (repoCapS.error) return { ok: false as const, reason: repoCapS.error, price: null };
  const freeQuotaS = setting(input.freeQuotaBytes, FREE_QUOTA_BYTES, "invalid_free_quota_bytes", 1_000_000_000_000_000);
  if (freeQuotaS.error) return { ok: false as const, reason: freeQuotaS.error, price: null };
  const warnConfigured = input.poolWarnRatio !== undefined;
  if (warnConfigured &&
      (typeof input.poolWarnRatio !== "number" ||
       !Number.isFinite(input.poolWarnRatio) ||
       input.poolWarnRatio <= 0 || input.poolWarnRatio > 1)) {
    return { ok: false as const, reason: "invalid_pool_warn_ratio", price: null };
  }
  const poolWarnRatio = warnConfigured
    ? (input.poolWarnRatio as number) : POOL_WARN_RATIO;
  // Income inputs were unbounded: a typo'd rate/revenue/ops
  // count (or unsafe integer) overflowed derived cost/net/
  // ratio fields to Infinity, rendered as if true. Generous
  // shape bounds (rates 1,000,000c = $10k per GB-month / per
  // 1k ops, revenue 1e12c = $10bn/month, ops 1e9/day) keep
  // every derived field finite; values inside stay fully
  // admin-configurable, never hardcoded. Past bound rejects.
  const rate = (v: unknown, dflt: number, reason: string) =>
    v === undefined ? { value: dflt, configured: false, error: "" }
    : typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= 1_000_000
      ? { value: v, configured: true, error: "" }
      : { value: dflt, configured: false, error: reason };
  const storageRateS = rate(input.overageStorageCentsPerGbMonth, 50, "invalid_overage_storage_rate");
  if (storageRateS.error) return { ok: false as const, reason: storageRateS.error, price: null };
  const opsRateS = rate(input.overageOpsCentsPerThousand, 15, "invalid_overage_ops_rate");
  if (opsRateS.error) return { ok: false as const, reason: opsRateS.error, price: null };
  if (input.monthlyRevenueCents !== undefined &&
      (typeof input.monthlyRevenueCents !== "number" ||
       !Number.isSafeInteger(input.monthlyRevenueCents) ||
       input.monthlyRevenueCents < 0 ||
       input.monthlyRevenueCents > 1_000_000_000_000)) {
    return { ok: false as const, reason: "invalid_monthly_revenue", price: null };
  }
  const monthlyRevenueCents = input.monthlyRevenueCents === undefined
    ? null : (input.monthlyRevenueCents as number);
  const poolMaxRepos = maxReposS.value;
  const poolFreeOpsPerDay = opsPerDayS.value;
  const poolRepoCapBytes = repoCapS.value;
  const freeQuotaBytes = freeQuotaS.value;
  if (!Array.isArray(input.repos) || input.repos.length > 10000) {
    return { ok: false as const, reason: "invalid_repos", price: null };
  }
  const ops = input.opsUsedToday;
  if (typeof ops !== "number" || !Number.isSafeInteger(ops) || ops < 0 ||
      ops > 1_000_000_000) {
    return { ok: false as const, reason: "invalid_ops_used", price: null };
  }
  // Logical committed = sum of per-user logical quotas (e.g.
  // many 1G basic-paid quotas); admission/metering run on
  // physical used bytes only — that gap is the pooled reuse.
  let logicalCommitted: number | null = null;
  if (input.logicalQuotas !== undefined) {
    // Dense only: some()/reduce() skip holes, so a sparse
    // quota list summed past its gaps as if complete.
    if (!Array.isArray(input.logicalQuotas) || input.logicalQuotas.length > 100000 ||
        Object.keys(input.logicalQuotas).length !== input.logicalQuotas.length ||
        input.logicalQuotas.some((q) => typeof q !== "number" ||
          !Number.isSafeInteger(q) || q < 0 || q > 1_000_000_000_000_000)) {
      return { ok: false as const, reason: "invalid_logical_quotas", price: null };
    }
    logicalCommitted = (input.logicalQuotas as number[]).reduce((s, q) => s + q, 0);
    if (!Number.isSafeInteger(logicalCommitted)) {
      return { ok: false as const, reason: "invalid_logical_quotas", price: null };
    }
  }
  let used = 0;
  let largestRepo = 0;
  let reposAtCap = 0;
  const byTier = { free: 0, expanded: 0, admin: 0 };
  const usedByTier = { free: 0, expanded: 0, admin: 0 };
  for (const r of input.repos as any[]) {
    // Exact row shape: ghost keys (quotaBytes believing the
    // logical quota counted, monthlyRevenueCents believing
    // revenue reached the income face) were silently
    // swallowed. Declared tier/usedBytes only, fail-closed.
    if (!r || typeof r !== "object" || Array.isArray(r) ||
        Object.keys(r).some((k) => k !== "tier" && k !== "usedBytes") ||
        !TIERS.has(r.tier) ||
        typeof r.usedBytes !== "number" || !Number.isInteger(r.usedBytes) ||
        r.usedBytes < 0 || r.usedBytes > poolRepoCapBytes) {
      return { ok: false as const, reason: "invalid_repo_row", price: null };
    }
    // Physical used had no safe-integer sum bound (logical
    // quotas did): repos x admin-configured cap sums past
    // MAX_SAFE_INTEGER, losing precision in used/overage and
    // every income field derived from them. Reject fail-closed;
    // in-bound values stay fully configurable, never hardcoded.
    if (!Number.isSafeInteger(used + r.usedBytes)) {
      return { ok: false as const, reason: "invalid_used_total", price: null };
    }
    used += r.usedBytes;
    if (r.usedBytes > largestRepo) largestRepo = r.usedBytes;
    if (r.usedBytes >= poolRepoCapBytes) reposAtCap++;
    byTier[r.tier as keyof typeof byTier]++;
    usedByTier[r.tier as keyof typeof usedByTier] += r.usedBytes;
  }
  const repoCount = input.repos.length;
  const headroom = poolFreeBytes - used;
  const overage = Math.max(used - poolFreeBytes, 0);
  const ratio = used / poolFreeBytes;
  // Queueing must say why AND what next: space/count legs clear
  // by upgrading (paid logical quota, capacity逼升级) or waiting
  // for release (cancel/expire frees the unified pool); the ops
  // leg only clears at the daily reset — upgrading must not be
  // promised as an ops cure. Empty exactly when admitted.
  const admissionBlockers = [
    ...(repoCount >= poolMaxRepos ? ["repo_count_full"] : []),
    ...(headroom < freeQuotaBytes ? ["headroom_below_free_quota"] : []),
    ...(ops >= poolFreeOpsPerDay ? ["ops_exhausted"] : []),
  ];
  const admissionQueueGuidance = admissionBlockers.map((blocker) =>
    blocker === "ops_exhausted"
      ? { blocker, action: "retry_next_day", retry: "ops_daily_reset" }
      : { blocker, action: "upgrade_or_wait", retry: "after_space_release" });
  // Combined verdict: per-blocker guidance duplicates the
  // upgrade action and never says every leg must clear —
  // upgrading with ops exhausted (or retrying tomorrow with
  // no space) still queues. Actions deduped, single-fix
  // admission spelled out, shortfalls quantified.
  const queueActions = [...new Set(admissionQueueGuidance.map((g) => g.action))];
  // Boolean admission never said HOW MANY more free repos fit
  // before queueing: capacity is the min of the three legs
  // (slots / whole free quotas in headroom / ops left today,
  // one create op each); limiting legs name every leg at the
  // min (ties included, 0 exactly when queued).
  const capacityLegs = [
    { leg: "repo_slots", fits: Math.max(poolMaxRepos - repoCount, 0) },
    { leg: "space", fits: Math.floor(Math.max(headroom, 0) / freeQuotaBytes) },
    { leg: "ops_today", fits: Math.max(poolFreeOpsPerDay - ops, 0) },
  ];
  const admissionCapacityNow = Math.min(...capacityLegs.map((l) => l.fits));
  // Boolean admits_after_ops_reset never said HOW MANY fit
  // tomorrow: ops leg refills to full budget at reset, slots/
  // space legs unchanged (no release assumed).
  const capacityLegsAfterOpsReset = [
    capacityLegs[0], capacityLegs[1],
    { leg: "ops_today", fits: poolFreeOpsPerDay },
  ];
  const admissionCapacityAfterOpsReset =
    Math.min(...capacityLegsAfterOpsReset.map((l) => l.fits));
  const admissionQueueSummary = {
    admission_capacity_now: admissionCapacityNow,
    admission_capacity_limiting_legs:
      capacityLegs.filter((l) => l.fits === admissionCapacityNow).map((l) => l.leg),
    admission_capacity_after_ops_reset: admissionCapacityAfterOpsReset,
    admission_capacity_after_ops_reset_limiting_legs:
      capacityLegsAfterOpsReset
        .filter((l) => l.fits === admissionCapacityAfterOpsReset).map((l) => l.leg),
    // Tomorrow count alone never said the gain over now (23
    // tomorrow from 0 today vs from 23 today read the same):
    // gain is exact difference, 0 when space/slots bind both.
    admission_capacity_gain_after_ops_reset:
      admissionCapacityAfterOpsReset - admissionCapacityNow,
    // Gain count alone never said how much of tomorrow's
    // capacity is new (23 gained of 23 tomorrow vs 13 of 23
    // read alike): share of tomorrow, null when tomorrow
    // fits nothing (never fake 0%).
    admission_capacity_gain_share_of_tomorrow:
      admissionCapacityAfterOpsReset > 0
        ? (admissionCapacityAfterOpsReset - admissionCapacityNow) /
          admissionCapacityAfterOpsReset
        : null,
    // Share of tomorrow never said growth vs now (gain 13 on
    // now 10 = +130% vs gain 13 on now 100 = +13% read
    // alike): gain over now, null when now fits nothing
    // (never fake 0% or infinity).
    admission_capacity_gain_growth_vs_now:
      admissionCapacityNow > 0
        ? (admissionCapacityAfterOpsReset - admissionCapacityNow) /
          admissionCapacityNow
        : null,
    // Null growth conflates two opposite truths: now 0 growing
    // tomorrow (queue clears) vs now 0 and tomorrow still 0
    // (still queued). Name the state, never fake a percentage.
    admission_capacity_gain_growth_state:
      admissionCapacityNow > 0 ? "computed"
      : admissionCapacityAfterOpsReset > 0 ? "from_zero" : "still_zero",
    queued: admissionBlockers.length > 0,
    blocker_count: admissionBlockers.length,
    actions: queueActions,
    all_blockers_must_clear: admissionBlockers.length > 1,
    upgrade_alone_admits:
      admissionBlockers.length > 0 && !admissionBlockers.includes("ops_exhausted"),
    retry_next_day_alone_admits:
      admissionBlockers.length === 1 && admissionBlockers[0] === "ops_exhausted",
    space_shortfall_bytes: admissionBlockers.includes("headroom_below_free_quota")
      ? freeQuotaBytes - headroom : 0,
    repo_slots_to_free: admissionBlockers.includes("repo_count_full")
      ? repoCount - (poolMaxRepos - 1) : 0,
    // Clearing horizon: ops leg only clears at tomorrow's
    // reset, space/count legs on release/upgrade; both kinds
    // together means tomorrow's retry still queues.
    clearing_horizon:
      admissionBlockers.length === 0 ? "none"
      : admissionBlockers.includes("ops_exhausted") &&
          admissionBlockers.length > 1 ? "next_day_and_release"
      : admissionBlockers.includes("ops_exhausted") ? "next_day_reset"
      : "release_or_upgrade",
    ops_excess_today: Math.max(ops - poolFreeOpsPerDay, 0),
    // Excess alone lies at exactly budget: ops=1000 blocks with
    // excess 0. Reduction needed to admit today (ops must fall
    // below budget; only the daily reset actually clears it)
    // quantifies the leg at every blocked level.
    ops_reduction_needed_today: Math.max(ops - (poolFreeOpsPerDay - 1), 0),
    // Which legs survive each clearing path, named: after
    // tomorrow's ops reset the space/count legs still queue;
    // after release/upgrade the ops leg still queues. Horizon
    // alone never said what remains (count leg was rendered
    // as 空间释放 even with space to spare).
    blockers_after_ops_reset:
      admissionBlockers.filter((b) => b !== "ops_exhausted"),
    blockers_after_release_or_upgrade:
      admissionBlockers.filter((b) => b === "ops_exhausted"),
    // Named legs alone never said whether that path alone
    // admits, nor how much shortfall remains on it: quantify
    // each path's remainder (space/slots survive the reset;
    // ops excess survives release/upgrade).
    admits_after_ops_reset:
      admissionBlockers.every((b) => b === "ops_exhausted"),
    admits_after_release_or_upgrade:
      !admissionBlockers.includes("ops_exhausted"),
    remaining_after_ops_reset: {
      space_shortfall_bytes: admissionBlockers.includes("headroom_below_free_quota")
        ? freeQuotaBytes - headroom : 0,
      repo_slots_to_free: admissionBlockers.includes("repo_count_full")
        ? repoCount - (poolMaxRepos - 1) : 0,
    },
    remaining_after_release_or_upgrade: {
      ops_excess_today: admissionBlockers.includes("ops_exhausted")
        ? Math.max(ops - poolFreeOpsPerDay, 0) : 0,
      ops_reduction_needed_today: admissionBlockers.includes("ops_exhausted")
        ? Math.max(ops - (poolFreeOpsPerDay - 1), 0) : 0,
    },
  };
  // Dominant truth once, shared by every field below:
  // dominant_tier is dominant_tiers[0] (tier order), never an
  // arbitrary fixed-order winner that contradicts the tie list;
  // margin is max minus runner-up (0 exactly on a tie), and
  // empty pool is null/null, never a fake 0-byte dominant.
  const tierOrder = ["free", "expanded", "admin"] as const;
  const sortedUsed = tierOrder.map((k) => usedByTier[k]).sort((a, b) => b - a);
  const dominantTiers = used === 0 ? []
    : tierOrder.filter((k) => usedByTier[k] === sortedUsed[0]);
  return {
    ok: true as const,
    pool_scope: "cf_account_unified",
    paid_users_separate_pool: false,
    per_user_quota: "logical_membership_tier",
    allocation: "pooled_logical_reuse",
    logical_committed_bytes: logicalCommitted,
    physical_used_bytes: used,
    physical_reserved_bytes: 0,
    oversubscription_ratio:
      logicalCommitted !== null && used > 0 ? logicalCommitted / used : null,
    repo_count: repoCount,
    repos_by_tier: byTier,
    used_bytes_by_tier: usedByTier,
    // Who eats the pool: per-tier share of used + of free pool,
    // avg bytes/repo (null = no repo in tier, never fake 0 avg),
    // dominant tier (null when nothing used).
    used_share_by_tier: {
      free: used > 0 ? usedByTier.free / used : 0,
      expanded: used > 0 ? usedByTier.expanded / used : 0,
      admin: used > 0 ? usedByTier.admin / used : 0,
    },
    pool_share_by_tier: {
      free: usedByTier.free / poolFreeBytes,
      expanded: usedByTier.expanded / poolFreeBytes,
      admin: usedByTier.admin / poolFreeBytes,
    },
    avg_used_bytes_by_tier: {
      free: byTier.free > 0 ? usedByTier.free / byTier.free : null,
      expanded: byTier.expanded > 0 ? usedByTier.expanded / byTier.expanded : null,
      admin: byTier.admin > 0 ? usedByTier.admin / byTier.admin : null,
    },
    dominant_tier: dominantTiers[0] ?? null,
    dominant_tiers: dominantTiers,
    dominant_tie: dominantTiers.length > 1,
    dominant_used_bytes: used === 0 ? null : sortedUsed[0],
    dominant_margin_bytes: used === 0 ? null : sortedUsed[0] - sortedUsed[1],
    // Margin bytes alone never said WHO is second or how close
    // the lead is: name the distinct runner-up tiers (empty on
    // a tie — no distinct second place; both zero tiers named
    // when only one tier is used), their bytes, and the margin
    // as a share of used. Empty pool null/[]/null, never fake 0.
    runner_up_tiers: used === 0 ? []
      : tierOrder.filter((k) => usedByTier[k] === sortedUsed[1] &&
          !dominantTiers.includes(k)),
    runner_up_used_bytes: used === 0 ? null : sortedUsed[1],
    dominant_margin_share_of_used:
      used === 0 ? null : (sortedUsed[0] - sortedUsed[1]) / used,
    // Leading the runner-up is not a majority: expose the rest
    // combined (every non-dominant tier, tied peers included),
    // the signed margin against it, and whether the dominant
    // tier exceeds it. Empty pool nulls, never fake 0/false.
    non_dominant_used_bytes: used === 0 ? null : used - sortedUsed[0],
    dominant_margin_vs_rest_bytes:
      used === 0 ? null : sortedUsed[0] - (used - sortedUsed[0]),
    dominant_exceeds_rest:
      used === 0 ? null : sortedUsed[0] > used - sortedUsed[0],
    // Rest combined alone never said WHO the rest are (on a tie
    // it silently includes the tied peer) nor their weight:
    // name every non-dominant tier in tier order, its share of
    // used, and the signed vs-rest margin as a share of used.
    // Empty pool []/null/null, never fake names or 0 shares.
    non_dominant_tiers: used === 0 ? []
      : tierOrder.filter((k) => k !== dominantTiers[0]),
    non_dominant_share_of_used:
      used === 0 ? null : (used - sortedUsed[0]) / used,
    // Share of used never said weight against the 100MB free
    // pool itself (rest=60% of used can be 4% of pool): rest
    // combined + per-tier pool share. Empty pool null.
    non_dominant_share_of_pool:
      used === 0 ? null : (used - sortedUsed[0]) / poolFreeBytes,
    // Rest pool share alone never said the dominant tier's own
    // weight against the pool (dominant 84% of used can be 6%
    // of pool): dominant + rest pool shares sum to utilization.
    // Empty pool null, never fake 0.
    dominant_share_of_pool:
      used === 0 ? null : sortedUsed[0] / poolFreeBytes,
    // On a tie dominant_share_of_pool is per-tier only; the tied
    // tiers combined weight was invisible (each 8.4% reads half
    // of their true 16.8% pool claim). Solo combined = dominant.
    // Empty pool nulls, never fake 0.
    dominant_tiers_combined_used_bytes:
      used === 0 ? null : sortedUsed[0] * dominantTiers.length,
    dominant_tiers_combined_share_of_pool:
      used === 0 ? null
        : sortedUsed[0] * dominantTiers.length / poolFreeBytes,
    dominant_tiers_combined_share_of_used:
      used === 0 ? null : sortedUsed[0] * dominantTiers.length / used,
    dominant_margin_vs_rest_share_of_used:
      used === 0 ? null : (sortedUsed[0] - (used - sortedUsed[0])) / used,
    // Combined tied weight still had no true opponent: the rest
    // above mixes the tied peer in, so combined vs outside-only
    // tiers was invisible (16MiB combined vs 4MiB outside read
    // as "not over rest 12MiB"). Outside = tiers not dominant;
    // solo outside equals the rest. Empty []/nulls.
    outside_dominant_tiers: used === 0 ? []
      : tierOrder.filter((k) => !dominantTiers.includes(k)),
    outside_dominant_used_bytes:
      used === 0 ? null : used - sortedUsed[0] * dominantTiers.length,
    outside_dominant_share_of_used:
      used === 0 ? null
        : (used - sortedUsed[0] * dominantTiers.length) / used,
    outside_dominant_share_of_pool:
      used === 0 ? null
        : (used - sortedUsed[0] * dominantTiers.length) / poolFreeBytes,
    dominant_tiers_combined_margin_vs_outside_bytes:
      used === 0 ? null
        : sortedUsed[0] * dominantTiers.length -
          (used - sortedUsed[0] * dominantTiers.length),
    dominant_tiers_combined_margin_vs_outside_share_of_used:
      used === 0 ? null
        : (sortedUsed[0] * dominantTiers.length -
            (used - sortedUsed[0] * dominantTiers.length)) / used,
    // Margin share of used never said pool weight (60% of used
    // can be 12.6% of the 100MB pool): signed margin / pool.
    // Empty pool null, never fake 0.
    dominant_tiers_combined_margin_vs_outside_share_of_pool:
      used === 0 ? null
        : (sortedUsed[0] * dominantTiers.length -
            (used - sortedUsed[0] * dominantTiers.length)) / poolFreeBytes,
    // Margin shares of used/pool never said the margin against
    // the outside total itself (12MiB margin is 300% of a 4MiB
    // outside, 30% of a 40MiB one): signed margin / outside.
    // Outside holds nothing (or empty pool) is null, never fake.
    dominant_tiers_combined_margin_vs_outside_share_of_outside:
      used === 0 || used - sortedUsed[0] * dominantTiers.length === 0
        ? null
        : (sortedUsed[0] * dominantTiers.length -
            (used - sortedUsed[0] * dominantTiers.length)) /
          (used - sortedUsed[0] * dominantTiers.length),
    // Margin against outside still hid margin weight inside the
    // combined total itself (12MiB margin is 75% of a 16MiB
    // combined, 30% of a 40MiB one): signed margin / combined.
    // Empty pool null, never fake 0.
    dominant_tiers_combined_margin_vs_outside_share_of_combined:
      used === 0 ? null
        : (sortedUsed[0] * dominantTiers.length -
            (used - sortedUsed[0] * dominantTiers.length)) /
          (sortedUsed[0] * dominantTiers.length),
    dominant_tiers_combined_exceeds_outside:
      used === 0 ? null
        : sortedUsed[0] * dominantTiers.length >
          used - sortedUsed[0] * dominantTiers.length,
    // Rest names + combined share still hid each rest tier's own
    // weight (1MiB free vs 3MiB admin rendered identical): per-tier
    // breakdown in tier order, tied peer included. Empty []. 
    non_dominant_breakdown: used === 0 ? []
      : tierOrder.filter((k) => k !== dominantTiers[0]).map((k) => ({
          tier: k, used_bytes: usedByTier[k],
          share_of_used: usedByTier[k] / used,
          // Share within the rest itself; rest=0 (dominant tier
          // holds everything) is null, never a fake 0/0 split.
          share_of_rest: used - sortedUsed[0] > 0
            ? usedByTier[k] / (used - sortedUsed[0]) : null,
          share_of_pool: usedByTier[k] / poolFreeBytes,
        })),
    // Outside combined still hid each outside tier's own weight
    // within the outside total (non-dominant breakdown mixes the
    // tied peer in): per outside tier, share_of_outside null
    // when outside holds nothing. Empty pool [].
    outside_dominant_breakdown: used === 0 ? []
      : tierOrder.filter((k) => !dominantTiers.includes(k)).map((k) => ({
          tier: k, used_bytes: usedByTier[k],
          share_of_used: usedByTier[k] / used,
          share_of_outside:
            used - sortedUsed[0] * dominantTiers.length > 0
              ? usedByTier[k] /
                (used - sortedUsed[0] * dominantTiers.length) : null,
          share_of_pool: usedByTier[k] / poolFreeBytes,
        })),
    repo_headroom: Math.max(poolMaxRepos - repoCount, 0),
    logical_vs_pool_ratio:
      logicalCommitted !== null ? logicalCommitted / poolFreeBytes : null,
    used_bytes: used,
    pool_free_bytes: poolFreeBytes,
    pool_free_bytes_configured: poolFreeBytesConfigured,
    pool_max_repos: poolMaxRepos,
    pool_max_repos_configured: maxReposS.configured,
    pool_free_ops_per_day_configured: opsPerDayS.configured,
    pool_repo_cap_bytes_configured: repoCapS.configured,
    free_quota_bytes: freeQuotaBytes,
    free_quota_bytes_configured: freeQuotaS.configured,
    pool_warn_ratio: poolWarnRatio,
    pool_warn_ratio_configured: warnConfigured,
    headroom_bytes: Math.max(headroom, 0),
    overage_bytes: overage,
    utilization_ratio: ratio,
    ops_used_today: ops,
    ops_budget_per_day: poolFreeOpsPerDay,
    ops_headroom_today: Math.max(poolFreeOpsPerDay - ops, 0),
    ops_state: ops >= poolFreeOpsPerDay ? "exhausted" : ops >= poolFreeOpsPerDay * poolWarnRatio ? "warn" : "ok",
    // Warn line drove pool + ops state but the repo-count leg
    // had no backend state (frontend mini derived it alone, two
    // truths), and no leg said HOW FAR from the warn line it
    // sits. repos_state mirrors ops_state; warn headrooms are
    // distance to the configured warn threshold, 0 once past.
    repos_state: repoCount >= poolMaxRepos ? "full"
      : repoCount >= poolMaxRepos * poolWarnRatio ? "warn" : "ok",
    // Ratio alone hid the actual warn line per leg (80% of
    // what?): thresholds are ceil(budget x configured ratio),
    // the exact values headroom/excess/past legs measure from.
    warn_threshold_bytes: Math.ceil(poolFreeBytes * poolWarnRatio),
    ops_warn_threshold_today: Math.ceil(poolFreeOpsPerDay * poolWarnRatio),
    repo_warn_threshold: Math.ceil(poolMaxRepos * poolWarnRatio),
    // Threshold alone hid the buffer from warn line to full,
    // and ceil on small budgets can push the line to full
    // itself (budget 3, ratio 0.8 -> threshold 3): no early
    // warning at all, invisible. Buffer + effective threshold
    // share + no-early legs named, all from configured values.
    warn_buffer_bytes:
      poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio),
    ops_warn_buffer_today:
      poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio),
    repo_warn_buffer:
      poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio),
    warn_buffer_share: {
      pool: (poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio)) / poolFreeBytes,
      ops: (poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio)) / poolFreeOpsPerDay,
      repos: (poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio)) / poolMaxRepos,
    },
    warn_threshold_share: {
      pool: Math.ceil(poolFreeBytes * poolWarnRatio) / poolFreeBytes,
      ops: Math.ceil(poolFreeOpsPerDay * poolWarnRatio) / poolFreeOpsPerDay,
      repos: Math.ceil(poolMaxRepos * poolWarnRatio) / poolMaxRepos,
    },
    warn_no_early_legs: [
      ...(Math.ceil(poolFreeBytes * poolWarnRatio) >= poolFreeBytes ? ["pool"] : []),
      ...(Math.ceil(poolFreeOpsPerDay * poolWarnRatio) >= poolFreeOpsPerDay ? ["ops"] : []),
      ...(Math.ceil(poolMaxRepos * poolWarnRatio) >= poolMaxRepos ? ["repos"] : []),
    ],
    warn_no_early_count:
      (Math.ceil(poolFreeBytes * poolWarnRatio) >= poolFreeBytes ? 1 : 0) +
      (Math.ceil(poolFreeOpsPerDay * poolWarnRatio) >= poolFreeOpsPerDay ? 1 : 0) +
      (Math.ceil(poolMaxRepos * poolWarnRatio) >= poolMaxRepos ? 1 : 0),
    // Buffer size alone hid how much of it past-warn usage
    // already ate (90MB used vs 80MB line: half the 20MB
    // buffer gone, same buffer readout as empty pool):
    // remaining = buffer - excess clamped 0, consumed share
    // = excess / buffer (null on no-early legs, never 0/0),
    // exhausted legs named where usage reached full budget.
    warn_buffer_remaining_bytes: Math.max(
      poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio) -
        Math.max(used - Math.ceil(poolFreeBytes * poolWarnRatio), 0), 0),
    ops_warn_buffer_remaining_today: Math.max(
      poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio) -
        Math.max(ops - Math.ceil(poolFreeOpsPerDay * poolWarnRatio), 0), 0),
    repo_warn_buffer_remaining: Math.max(
      poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio) -
        Math.max(repoCount - Math.ceil(poolMaxRepos * poolWarnRatio), 0), 0),
    warn_buffer_consumed_share: {
      pool: poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio) > 0
        ? Math.max(used - Math.ceil(poolFreeBytes * poolWarnRatio), 0) /
          (poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio)) : null,
      ops: poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio) > 0
        ? Math.max(ops - Math.ceil(poolFreeOpsPerDay * poolWarnRatio), 0) /
          (poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio)) : null,
      repos: poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio) > 0
        ? Math.max(repoCount - Math.ceil(poolMaxRepos * poolWarnRatio), 0) /
          (poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio)) : null,
    },
    warn_buffer_exhausted_legs: [
      ...(used >= poolFreeBytes ? ["pool"] : []),
      ...(ops >= poolFreeOpsPerDay ? ["ops"] : []),
      ...(repoCount >= poolMaxRepos ? ["repos"] : []),
    ],
    warn_buffer_exhausted_count:
      (used >= poolFreeBytes ? 1 : 0) +
      (ops >= poolFreeOpsPerDay ? 1 : 0) +
      (repoCount >= poolMaxRepos ? 1 : 0),
    // Consumed share alone hid the remaining share per leg
    // and which leg's buffer is most eaten (comparable across
    // bytes/ops/repos): remaining/buffer (null no-early),
    // most-consumed leg named tie pool/ops/repos, null when
    // nothing consumed, share honest 0 then.
    warn_buffer_remaining_share: {
      pool: poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio) > 0
        ? Math.max(poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio) -
            Math.max(used - Math.ceil(poolFreeBytes * poolWarnRatio), 0), 0) /
          (poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio)) : null,
      ops: poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio) > 0
        ? Math.max(poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio) -
            Math.max(ops - Math.ceil(poolFreeOpsPerDay * poolWarnRatio), 0), 0) /
          (poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio)) : null,
      repos: poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio) > 0
        ? Math.max(poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio) -
            Math.max(repoCount - Math.ceil(poolMaxRepos * poolWarnRatio), 0), 0) /
          (poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio)) : null,
    },
    warn_buffer_most_consumed_leg: (() => {
      const c: ReadonlyArray<readonly [string, number]> = ([
        ["pool", poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio) > 0
          ? Math.max(used - Math.ceil(poolFreeBytes * poolWarnRatio), 0) /
            (poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio)) : null],
        ["ops", poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio) > 0
          ? Math.max(ops - Math.ceil(poolFreeOpsPerDay * poolWarnRatio), 0) /
            (poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio)) : null],
        ["repos", poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio) > 0
          ? Math.max(repoCount - Math.ceil(poolMaxRepos * poolWarnRatio), 0) /
            (poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio)) : null],
      ] as ReadonlyArray<readonly [string, number | null]>).filter((x): x is readonly [string, number] =>
        x[1] !== null && x[1] > 0);
      return c.length === 0 ? null
        : c.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    })(),
    warn_buffer_most_consumed_share: Math.max(0,
      poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio) > 0
        ? Math.max(used - Math.ceil(poolFreeBytes * poolWarnRatio), 0) /
          (poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio)) : 0,
      poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio) > 0
        ? Math.max(ops - Math.ceil(poolFreeOpsPerDay * poolWarnRatio), 0) /
          (poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio)) : 0,
      poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio) > 0
        ? Math.max(repoCount - Math.ceil(poolMaxRepos * poolWarnRatio), 0) /
          (poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio)) : 0,
    ),
    // Most-consumed named, but least-consumed buffer leg was
    // invisible (which leg still has the widest buffer, tie
    // pool/ops/repos): min consumed share among buffer>0 legs,
    // no-early legs excluded; all no-early honest null/null.
    warn_buffer_least_consumed_leg: (() => {
      const c: ReadonlyArray<readonly [string, number]> = ([
        ["pool", poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio) > 0
          ? Math.max(used - Math.ceil(poolFreeBytes * poolWarnRatio), 0) /
            (poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio)) : null],
        ["ops", poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio) > 0
          ? Math.max(ops - Math.ceil(poolFreeOpsPerDay * poolWarnRatio), 0) /
            (poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio)) : null],
        ["repos", poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio) > 0
          ? Math.max(repoCount - Math.ceil(poolMaxRepos * poolWarnRatio), 0) /
            (poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio)) : null],
      ] as ReadonlyArray<readonly [string, number | null]>).filter((x): x is readonly [string, number] => x[1] !== null);
      return c.length === 0 ? null
        : c.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
    })(),
    warn_buffer_least_consumed_share: (() => {
      const c = [
        poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio) > 0
          ? Math.max(used - Math.ceil(poolFreeBytes * poolWarnRatio), 0) /
            (poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio)) : null,
        poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio) > 0
          ? Math.max(ops - Math.ceil(poolFreeOpsPerDay * poolWarnRatio), 0) /
            (poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio)) : null,
        poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio) > 0
          ? Math.max(repoCount - Math.ceil(poolMaxRepos * poolWarnRatio), 0) /
            (poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio)) : null,
      ].filter((x): x is number => x !== null);
      return c.length === 0 ? null : Math.min(...c);
    })(),
    // Exhausted legs named, but buffer-zone legs (past warn,
    // below full) and untouched legs were invisible: partial
    // reads same as exhausted in past-leg lists. Untouched =
    // buffer>0 and usage at/below warn line; partial = buffer>0
    // and warn line < usage < full. No-early legs (buffer 0)
    // are neither. Untouched+partial+exhausted-with-buffer+
    // no-early partitions the three legs.
    warn_buffer_untouched_legs: [
      ...(poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio) > 0 &&
        used <= Math.ceil(poolFreeBytes * poolWarnRatio) ? ["pool"] : []),
      ...(poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio) > 0 &&
        ops <= Math.ceil(poolFreeOpsPerDay * poolWarnRatio) ? ["ops"] : []),
      ...(poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio) > 0 &&
        repoCount <= Math.ceil(poolMaxRepos * poolWarnRatio) ? ["repos"] : []),
    ],
    warn_buffer_untouched_count:
      (poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio) > 0 &&
        used <= Math.ceil(poolFreeBytes * poolWarnRatio) ? 1 : 0) +
      (poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio) > 0 &&
        ops <= Math.ceil(poolFreeOpsPerDay * poolWarnRatio) ? 1 : 0) +
      (poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio) > 0 &&
        repoCount <= Math.ceil(poolMaxRepos * poolWarnRatio) ? 1 : 0),
    warn_buffer_partial_legs: [
      ...(poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio) > 0 &&
        used > Math.ceil(poolFreeBytes * poolWarnRatio) &&
        used < poolFreeBytes ? ["pool"] : []),
      ...(poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio) > 0 &&
        ops > Math.ceil(poolFreeOpsPerDay * poolWarnRatio) &&
        ops < poolFreeOpsPerDay ? ["ops"] : []),
      ...(poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio) > 0 &&
        repoCount > Math.ceil(poolMaxRepos * poolWarnRatio) &&
        repoCount < poolMaxRepos ? ["repos"] : []),
    ],
    warn_buffer_partial_count:
      (poolFreeBytes - Math.ceil(poolFreeBytes * poolWarnRatio) > 0 &&
        used > Math.ceil(poolFreeBytes * poolWarnRatio) &&
        used < poolFreeBytes ? 1 : 0) +
      (poolFreeOpsPerDay - Math.ceil(poolFreeOpsPerDay * poolWarnRatio) > 0 &&
        ops > Math.ceil(poolFreeOpsPerDay * poolWarnRatio) &&
        ops < poolFreeOpsPerDay ? 1 : 0) +
      (poolMaxRepos - Math.ceil(poolMaxRepos * poolWarnRatio) > 0 &&
        repoCount > Math.ceil(poolMaxRepos * poolWarnRatio) &&
        repoCount < poolMaxRepos ? 1 : 0),
    warn_headroom_bytes:
      Math.max(Math.ceil(poolFreeBytes * poolWarnRatio) - used, 0),
    ops_warn_headroom_today:
      Math.max(Math.ceil(poolFreeOpsPerDay * poolWarnRatio) - ops, 0),
    repo_warn_headroom:
      Math.max(Math.ceil(poolMaxRepos * poolWarnRatio) - repoCount, 0),
    // Headroom 0 conflates sitting AT the warn line with far
    // past it (600 repos vs 1000 both read 0): excess is the
    // signed other side per leg, past legs named in pool/ops/
    // repos order. Headroom and excess never both positive.
    warn_excess_bytes:
      Math.max(used - Math.ceil(poolFreeBytes * poolWarnRatio), 0),
    ops_warn_excess_today:
      Math.max(ops - Math.ceil(poolFreeOpsPerDay * poolWarnRatio), 0),
    repo_warn_excess:
      Math.max(repoCount - Math.ceil(poolMaxRepos * poolWarnRatio), 0),
    warn_legs_past: [
      ...(used >= Math.ceil(poolFreeBytes * poolWarnRatio) ? ["pool"] : []),
      ...(ops >= Math.ceil(poolFreeOpsPerDay * poolWarnRatio) ? ["ops"] : []),
      ...(repoCount >= Math.ceil(poolMaxRepos * poolWarnRatio) ? ["repos"] : []),
    ],
    warn_legs_past_count:
      (used >= Math.ceil(poolFreeBytes * poolWarnRatio) ? 1 : 0) +
      (ops >= Math.ceil(poolFreeOpsPerDay * poolWarnRatio) ? 1 : 0) +
      (repoCount >= Math.ceil(poolMaxRepos * poolWarnRatio) ? 1 : 0),
    // Absolute excess is incomparable across legs (bytes vs ops
    // vs repos): severity is excess as share of each leg budget,
    // worst leg named (tie pool/ops/repos order), null when none
    // past, worst share honest 0 then.
    warn_excess_share: {
      pool: Math.max(used - Math.ceil(poolFreeBytes * poolWarnRatio), 0) / poolFreeBytes,
      ops: Math.max(ops - Math.ceil(poolFreeOpsPerDay * poolWarnRatio), 0) / poolFreeOpsPerDay,
      repos: Math.max(repoCount - Math.ceil(poolMaxRepos * poolWarnRatio), 0) / poolMaxRepos,
    },
    warn_worst_leg: (() => {
      const s = [
        ["pool", Math.max(used - Math.ceil(poolFreeBytes * poolWarnRatio), 0) / poolFreeBytes],
        ["ops", Math.max(ops - Math.ceil(poolFreeOpsPerDay * poolWarnRatio), 0) / poolFreeOpsPerDay],
        ["repos", Math.max(repoCount - Math.ceil(poolMaxRepos * poolWarnRatio), 0) / poolMaxRepos],
      ] as const;
      const past = s.filter(([k]) =>
        k === "pool" ? used >= Math.ceil(poolFreeBytes * poolWarnRatio)
        : k === "ops" ? ops >= Math.ceil(poolFreeOpsPerDay * poolWarnRatio)
        : repoCount >= Math.ceil(poolMaxRepos * poolWarnRatio));
      return past.length === 0 ? null
        : past.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    })(),
    warn_worst_excess_share: Math.max(
      Math.max(used - Math.ceil(poolFreeBytes * poolWarnRatio), 0) / poolFreeBytes,
      Math.max(ops - Math.ceil(poolFreeOpsPerDay * poolWarnRatio), 0) / poolFreeOpsPerDay,
      Math.max(repoCount - Math.ceil(poolMaxRepos * poolWarnRatio), 0) / poolMaxRepos,
    ),
    // Past legs named, but remaining legs / past share /
    // headroom share / closest-to-warn leg were invisible:
    // 1 past leg reads same whether other legs sit at 10% or
    // 79% of budget. Remaining in pool/ops/repos order;
    // closest = smallest headroom share among remaining
    // (tie same order), null when all past, never fake 0.
    warn_legs_past_share:
      ((used >= Math.ceil(poolFreeBytes * poolWarnRatio) ? 1 : 0) +
       (ops >= Math.ceil(poolFreeOpsPerDay * poolWarnRatio) ? 1 : 0) +
       (repoCount >= Math.ceil(poolMaxRepos * poolWarnRatio) ? 1 : 0)) / 3,
    warn_legs_remaining: [
      ...(used < Math.ceil(poolFreeBytes * poolWarnRatio) ? ["pool"] : []),
      ...(ops < Math.ceil(poolFreeOpsPerDay * poolWarnRatio) ? ["ops"] : []),
      ...(repoCount < Math.ceil(poolMaxRepos * poolWarnRatio) ? ["repos"] : []),
    ],
    warn_legs_remaining_count:
      (used < Math.ceil(poolFreeBytes * poolWarnRatio) ? 1 : 0) +
      (ops < Math.ceil(poolFreeOpsPerDay * poolWarnRatio) ? 1 : 0) +
      (repoCount < Math.ceil(poolMaxRepos * poolWarnRatio) ? 1 : 0),
    warn_headroom_share: {
      pool: Math.max(Math.ceil(poolFreeBytes * poolWarnRatio) - used, 0) / poolFreeBytes,
      ops: Math.max(Math.ceil(poolFreeOpsPerDay * poolWarnRatio) - ops, 0) / poolFreeOpsPerDay,
      repos: Math.max(Math.ceil(poolMaxRepos * poolWarnRatio) - repoCount, 0) / poolMaxRepos,
    },
    warn_closest_leg: (() => {
      const rem = ([
        ["pool", Math.max(Math.ceil(poolFreeBytes * poolWarnRatio) - used, 0) / poolFreeBytes,
          used < Math.ceil(poolFreeBytes * poolWarnRatio)],
        ["ops", Math.max(Math.ceil(poolFreeOpsPerDay * poolWarnRatio) - ops, 0) / poolFreeOpsPerDay,
          ops < Math.ceil(poolFreeOpsPerDay * poolWarnRatio)],
        ["repos", Math.max(Math.ceil(poolMaxRepos * poolWarnRatio) - repoCount, 0) / poolMaxRepos,
          repoCount < Math.ceil(poolMaxRepos * poolWarnRatio)],
      ] as const).filter(([, , open]) => open);
      return rem.length === 0 ? null
        : rem.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
    })(),
    warn_closest_headroom_share: (() => {
      const rem = [
        ...(used < Math.ceil(poolFreeBytes * poolWarnRatio)
          ? [Math.max(Math.ceil(poolFreeBytes * poolWarnRatio) - used, 0) / poolFreeBytes] : []),
        ...(ops < Math.ceil(poolFreeOpsPerDay * poolWarnRatio)
          ? [Math.max(Math.ceil(poolFreeOpsPerDay * poolWarnRatio) - ops, 0) / poolFreeOpsPerDay] : []),
        ...(repoCount < Math.ceil(poolMaxRepos * poolWarnRatio)
          ? [Math.max(Math.ceil(poolMaxRepos * poolWarnRatio) - repoCount, 0) / poolMaxRepos] : []),
      ];
      return rem.length === 0 ? null : Math.min(...rem);
    })(),
    state: overage > 0 ? "over_free_pool" : ratio >= poolWarnRatio ? "warn" : "ok",
    // New free repo only while the unified pool can actually hold
    // its quota and ops remain; otherwise queue, never overcommit.
    admission_new_free_repo:
      repoCount < poolMaxRepos && headroom >= freeQuotaBytes &&
      ops < poolFreeOpsPerDay,
    // Queueing must say why: each failed admission leg named,
    // empty exactly when admission is open.
    admission_blockers: admissionBlockers,
    admission_queue_guidance: admissionQueueGuidance,
    admission_queue_summary: admissionQueueSummary,
    pool_repo_cap_bytes: poolRepoCapBytes,
    largest_repo_bytes: largestRepo,
    repos_at_cap: reposAtCap,
    // Boolean measured storage overage only: ops-only overage
    // cost > 0 read "no coverage required" while the income
    // face said shortfall, and storage overage with both rates
    // waived to 0 read "required" with nothing to cover.
    // Required exactly when a cost leg actually costs; legs
    // named so the admin sees which leg income must cover.
    paid_coverage_required:
      overage / 1_000_000_000 * storageRateS.value > 0 ||
      Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value > 0,
    paid_coverage_legs: [
      ...(overage / 1_000_000_000 * storageRateS.value > 0 ? ["storage"] : []),
      ...(Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value > 0 ? ["ops"] : []),
    ],
    paid_coverage_summary_zh:
      overage / 1_000_000_000 * storageRateS.value > 0 &&
      Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value > 0
        ? "需付费覆盖 · 储存超额+操作超额"
        : overage / 1_000_000_000 * storageRateS.value > 0
          ? "需付费覆盖 · 储存超额"
          : Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value > 0
            ? "需付费覆盖 · 操作超额"
            : "无需付费覆盖 · 无超额成本",
    // Coverage boolean never said HOW MUCH revenue must cover:
    // storage overage at the configured GB-month rate + ops
    // overage today at the configured per-1k rate, monthlyized
    // ops at today's volume x30 (labelled estimate, not a bill;
    // price=null, nothing charged). Exact fractional cents.
    overage_storage_cents_per_gb_month: storageRateS.value,
    overage_storage_cents_per_gb_month_configured: storageRateS.configured,
    overage_ops_cents_per_thousand: opsRateS.value,
    overage_ops_cents_per_thousand_configured: opsRateS.configured,
    overage_storage_cost_cents_per_month:
      overage / 1_000_000_000 * storageRateS.value,
    ops_overage_today: Math.max(ops - poolFreeOpsPerDay, 0),
    ops_overage_cost_cents_today:
      Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value,
    overage_total_estimated_cents_per_month:
      overage / 1_000_000_000 * storageRateS.value +
      Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30,
    // Storage cost was monthly but ops cost only daily: which
    // leg eats the income (and by how much monthly) was
    // invisible, legs named without amounts. Ops monthlyized
    // at today's volume x30 (same estimate as total); shares
    // of total null when no cost, dominant leg null then too.
    overage_ops_cost_cents_per_month:
      Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30,
    overage_storage_cost_share_of_total:
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? null
        : overage / 1_000_000_000 * storageRateS.value /
          (overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30),
    overage_ops_cost_share_of_total:
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? null
        : Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 /
          (overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30),
    overage_dominant_cost_leg:
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? null
        : overage / 1_000_000_000 * storageRateS.value >=
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30
          ? "storage" : "ops",
    // Waived rates: overage exists but total cost is 0 — the
    // summary must not claim income coverage is needed while
    // paid_coverage/coverage summaries say none is.
    overage_cost_summary_zh:
      overage === 0 && ops <= poolFreeOpsPerDay
        ? "无超额成本 · 免费池内"
        : overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
          ? "有超额但费率全免 · 超额成本0美分 · 无需收入覆盖"
          : "超额成本估算每月约" +
            (overage / 1_000_000_000 * storageRateS.value +
              Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30)
              .toFixed(1) + "美分 · 需收入覆盖（估算非账单）",
    // Cost estimate alone never said whether income covers it:
    // revenue unknown is honest null state, shortfall/surplus
    // exact against the estimated monthly overage cost.
    monthly_revenue_cents: monthlyRevenueCents,
    overage_income_coverage_state:
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? "no_overage_cost"
        : monthlyRevenueCents === null ? "revenue_unknown"
        : monthlyRevenueCents >= overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30
          ? "covered" : "shortfall",
    overage_income_covered:
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? true
        : monthlyRevenueCents === null ? null
        : monthlyRevenueCents >= overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30,
    overage_income_coverage_ratio:
      monthlyRevenueCents === null ||
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? null
        : monthlyRevenueCents / (overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30),
    overage_income_shortfall_cents_per_month:
      monthlyRevenueCents === null ? null
        : Math.max(overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 -
            monthlyRevenueCents, 0),
    overage_income_surplus_cents_per_month:
      monthlyRevenueCents === null ? null
        : Math.max(monthlyRevenueCents -
            (overage / 1_000_000_000 * storageRateS.value +
              Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30), 0),
    // Coverage ratio (revenue/cost) never said what share of
    // income the overage eats, the signed net, or the exact
    // break-even revenue target: share null when revenue
    // unknown or zero (undefined, never fake 0/infinity),
    // net null when revenue unknown, break-even is whole
    // cents (revenue is integer cents, ceil the estimate).
    overage_cost_share_of_revenue:
      monthlyRevenueCents === null || monthlyRevenueCents === 0 ? null
        : (overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30) /
          monthlyRevenueCents,
    overage_income_net_cents_per_month:
      monthlyRevenueCents === null ? null
        : monthlyRevenueCents -
          (overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30),
    overage_income_net_cents_per_year:
      monthlyRevenueCents === null ? null
        : (monthlyRevenueCents -
            (overage / 1_000_000_000 * storageRateS.value +
              Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30)) * 12,
    overage_break_even_monthly_revenue_cents:
      Math.ceil(overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30),
    // Total break-even hid what EACH paid repo must contribute:
    // cost spread over expanded repos (exact fractional cents);
    // no paid repos = honest null (never fake 0/div0), no cost
    // = honest 0. Shortfall per paid repo null when revenue
    // unknown or no paid repos.
    overage_break_even_cents_per_expanded_repo_month:
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? 0
        : byTier.expanded === 0 ? null
        : (overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30) /
          byTier.expanded,
    overage_income_shortfall_cents_per_expanded_repo_month:
      monthlyRevenueCents === null || byTier.expanded === 0 ? null
        : Math.max(overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 -
            monthlyRevenueCents, 0) / byTier.expanded,
    // Break-even/shortfall per paid repo hid the actual side:
    // revenue, surplus and signed net per expanded repo were
    // invisible, so contribution vs break-even per repo could
    // not be compared. Unknown revenue or no paid repos =
    // honest null (never fake 0/div0).
    monthly_revenue_cents_per_expanded_repo:
      monthlyRevenueCents === null || byTier.expanded === 0 ? null
        : monthlyRevenueCents / byTier.expanded,
    overage_income_surplus_cents_per_expanded_repo_month:
      monthlyRevenueCents === null || byTier.expanded === 0 ? null
        : Math.max(monthlyRevenueCents -
            (overage / 1_000_000_000 * storageRateS.value +
              Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30), 0) /
          byTier.expanded,
    overage_income_net_cents_per_expanded_repo_month:
      monthlyRevenueCents === null || byTier.expanded === 0 ? null
        : (monthlyRevenueCents -
            (overage / 1_000_000_000 * storageRateS.value +
              Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30)) /
          byTier.expanded,
    // Fractional per-repo cents cannot be collected: a per-user
    // price is whole cents, charging the fraction rounded down
    // still leaves the pool short. Whole-cent ceil per expanded
    // repo (like total break-even ceil); no cost honest 0, no
    // paid repos / revenue unknown honest null.
    overage_break_even_whole_cents_per_expanded_repo_month:
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? 0
        : byTier.expanded === 0 ? null
        : Math.ceil((overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30) /
          byTier.expanded),
    overage_income_shortfall_whole_cents_per_expanded_repo_month:
      monthlyRevenueCents === null || byTier.expanded === 0 ? null
        : Math.ceil(Math.max(overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 -
            monthlyRevenueCents, 0) / byTier.expanded),
    // Whole-cent ceil per repo over-collects vs exact cost, but
    // total collected and rounding surplus were invisible
    // (per-repo ceil read like exact break-even). Collected =
    // whole x expanded, surplus = collected - cost (< expanded
    // cents); no cost honest 0, cost with no paid repos null.
    overage_break_even_whole_cents_collected_cents_per_month:
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? 0
        : byTier.expanded === 0 ? null
        : Math.ceil((overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30) /
          byTier.expanded) * byTier.expanded,
    overage_break_even_whole_cents_rounding_surplus_cents_per_month:
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? 0
        : byTier.expanded === 0 ? null
        : Math.ceil((overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30) /
          byTier.expanded) * byTier.expanded -
          (overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30),
    // Break-even whole-cent collected/surplus existed, but the
    // shortfall side only had per-repo whole cents: if every
    // paid repo tops up that whole amount, total collected and
    // rounding surplus vs exact shortfall were invisible.
    // Collected = shortfall-whole x expanded, surplus =
    // collected - shortfall (< expanded cents); revenue
    // unknown / no paid repos honest null, covered honest 0.
    overage_income_shortfall_whole_cents_collected_cents_per_month:
      monthlyRevenueCents === null || byTier.expanded === 0 ? null
        : Math.ceil(Math.max(overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 -
            monthlyRevenueCents, 0) / byTier.expanded) * byTier.expanded,
    overage_income_shortfall_whole_cents_rounding_surplus_cents_per_month:
      monthlyRevenueCents === null || byTier.expanded === 0 ? null
        : Math.ceil(Math.max(overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 -
            monthlyRevenueCents, 0) / byTier.expanded) * byTier.expanded -
          Math.max(overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 -
            monthlyRevenueCents, 0),
    // Per-repo break-even cents never said how many paid repos
    // at the current per-repo revenue cover the cost, nor how
    // many more are needed. Needed = ceil(cost / revenue per
    // expanded repo); revenue unknown / no paid repos / zero
    // per-repo revenue honest null (never fake 0/div0), no
    // cost honest 0.
    overage_break_even_expanded_repo_count:
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? 0
        : monthlyRevenueCents === null || byTier.expanded === 0 ||
            monthlyRevenueCents === 0 ? null
        : Math.ceil((overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30) /
          (monthlyRevenueCents / byTier.expanded)),
    overage_additional_expanded_repos_needed:
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? 0
        : monthlyRevenueCents === null || byTier.expanded === 0 ||
            monthlyRevenueCents === 0 ? null
        : Math.max(Math.ceil((overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30) /
          (monthlyRevenueCents / byTier.expanded)) - byTier.expanded, 0),
    // Additional-needed clamps at 0 once covered: exactly
    // break-even and several repos of churn headroom read
    // identical. Signed margin = expanded - break-even count
    // (negative = shortfall repos, mirror of additional);
    // revenue unknown / no paid repos / zero revenue honest
    // null, no cost margin is every expanded repo.
    overage_expanded_repo_margin:
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? byTier.expanded
        : monthlyRevenueCents === null || byTier.expanded === 0 ||
            monthlyRevenueCents === 0 ? null
        : byTier.expanded - Math.ceil((overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30) /
          (monthlyRevenueCents / byTier.expanded)),
    // Margin count alone hides resilience scale: margin 2 of
    // 4 paid repos (50% can churn) vs 2 of 200 (1%) read
    // identical. Signed share = margin / expanded; null
    // mirrors margin, no cost share is 1 with paid repos,
    // null with none (never fake 0/div0).
    overage_expanded_repo_margin_share:
      byTier.expanded === 0 ? null
        : overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
          ? 1
          : monthlyRevenueCents === null || monthlyRevenueCents === 0 ? null
          : (byTier.expanded - Math.ceil((overage / 1_000_000_000 * storageRateS.value +
              Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30) /
            (monthlyRevenueCents / byTier.expanded))) / byTier.expanded,
    // Coverage ratio / cost share never said how far revenue
    // can fall before coverage breaks, nor how far it must
    // grow when short. Signed cushion share = net / revenue:
    // positive = revenue may drop that share and still cover,
    // negative = revenue must grow that share to cover.
    // Revenue unknown / zero honest null (never fake 0/div0);
    // no cost with revenue = 1 (all revenue is cushion).
    overage_revenue_cushion_share:
      monthlyRevenueCents === null || monthlyRevenueCents === 0 ? null
        : (monthlyRevenueCents -
            (overage / 1_000_000_000 * storageRateS.value +
              Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30)) /
          monthlyRevenueCents,
    // Revenue cushion (net/revenue) never said how far COST
    // can rise before coverage breaks, nor how far cost must
    // fall when short. Signed cost cushion share = net/cost:
    // positive = cost may rise that share and still cover,
    // negative = cost must fall that share to cover (zero
    // revenue = -1). Revenue unknown / zero cost honest null
    // (never fake 0/infinity).
    overage_cost_cushion_share:
      monthlyRevenueCents === null ||
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? null
        : (monthlyRevenueCents -
            (overage / 1_000_000_000 * storageRateS.value +
              Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30)) /
          (overage / 1_000_000_000 * storageRateS.value +
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30),
    // Total coverage/shortfall never said whether revenue
    // alone covers EACH leg: it may cover storage yet not
    // ops (or vice versa), hiding which leg drives the
    // shortfall. Per-leg alone对照 — same revenue vs each
    // leg separately, never double-counted as allocation.
    // Leg cost 0 = covered, honest 0; revenue unknown with
    // leg cost = null/null (never fake covered).
    overage_storage_leg_alone_income_covered:
      overage / 1_000_000_000 * storageRateS.value === 0 ? true
        : monthlyRevenueCents === null ? null
        : monthlyRevenueCents >=
            overage / 1_000_000_000 * storageRateS.value,
    overage_storage_leg_alone_shortfall_cents_per_month:
      overage / 1_000_000_000 * storageRateS.value === 0 ? 0
        : monthlyRevenueCents === null ? null
        : Math.max(overage / 1_000_000_000 * storageRateS.value -
            monthlyRevenueCents, 0),
    overage_ops_leg_alone_income_covered:
      Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? true
        : monthlyRevenueCents === null ? null
        : monthlyRevenueCents >=
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30,
    overage_ops_leg_alone_shortfall_cents_per_month:
      Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? 0
        : monthlyRevenueCents === null ? null
        : Math.max(Math.max(ops - poolFreeOpsPerDay, 0) / 1000 *
            opsRateS.value * 30 - monthlyRevenueCents, 0),
    // Leg-alone covered+shortfall read identical whether
    // revenue barely covers a leg or far exceeds it, unlike
    // the total face (shortfall+surplus). Per-leg surplus:
    // shortfall leg honest 0, leg cost 0 surplus is the whole
    // revenue, revenue unknown honest null (never fake 0).
    overage_storage_leg_alone_surplus_cents_per_month:
      monthlyRevenueCents === null ? null
        : Math.max(monthlyRevenueCents -
            overage / 1_000_000_000 * storageRateS.value, 0),
    overage_ops_leg_alone_surplus_cents_per_month:
      monthlyRevenueCents === null ? null
        : Math.max(monthlyRevenueCents -
            Math.max(ops - poolFreeOpsPerDay, 0) / 1000 *
              opsRateS.value * 30, 0),
    // Total face has coverage ratio (revenue/cost); leg-alone
    // amounts never said how many times revenue covers each
    // leg, so per-leg resilience was invisible. Ratio =
    // revenue / leg cost; leg cost 0 or revenue unknown
    // honest null (never fake 0/div0).
    overage_storage_leg_alone_coverage_ratio:
      monthlyRevenueCents === null ||
      overage / 1_000_000_000 * storageRateS.value === 0 ? null
        : monthlyRevenueCents /
          (overage / 1_000_000_000 * storageRateS.value),
    overage_ops_leg_alone_coverage_ratio:
      monthlyRevenueCents === null ||
      Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? null
        : monthlyRevenueCents /
          (Math.max(ops - poolFreeOpsPerDay, 0) / 1000 *
            opsRateS.value * 30),
    overage_income_coverage_summary_zh:
      overage / 1_000_000_000 * storageRateS.value +
        Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 === 0
        ? "无超额成本 · 无需收入覆盖"
        : monthlyRevenueCents === null
          ? "超额成本需收入覆盖 · 月收入未知"
          : monthlyRevenueCents >= overage / 1_000_000_000 * storageRateS.value +
              Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30
            ? "收入已覆盖超额成本 · 每月余" +
              (monthlyRevenueCents - (overage / 1_000_000_000 * storageRateS.value +
                Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30)).toFixed(1) + "美分"
            : "收入未覆盖超额成本 · 每月缺" +
              (overage / 1_000_000_000 * storageRateS.value +
                Math.max(ops - poolFreeOpsPerDay, 0) / 1000 * opsRateS.value * 30 -
                monthlyRevenueCents).toFixed(1) + "美分",
    paid_capacity_burned: false,
    price: null,
    purchasable: false,
  };
}
