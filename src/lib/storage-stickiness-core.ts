// Paid 1G use-freely stickiness face (掌舵人 2026-12-23:
// 付费后1G容量随便他们用 — the more they store, the more they
// stay). Mechanism only, price=null: paid tiers are unrestricted
// within quota with no throttling and no nagging until 90% full;
// milestones + estimated remaining articles make the generous
// capacity felt (human feel, not AI feel). Downgrade keeps data
// readonly+export, never deleted. Usage numbers come from the
// caller (user repo wiring pending) — never invented here.
export const STICKINESS_WARNING_RATIO = 0.9;
// Rough text-article size for the remaining-articles estimate,
// labelled an estimate in the payload, never a promise.
export const STICKINESS_ARTICLE_BYTES = 8 * 1024;

export type StickinessTier = "free" | "expanded" | "data_expanded" | "admin";

const STAGE_ZH: Record<string, string> = {
  just_started: "刚开始存",
  growing: "大脑在长",
  settled: "已经安家",
  deep: "存得很深",
  near_full: "快满了",
  over_quota: "已超容量",
};

export function planStorageStickiness(input: {
  tier: StickinessTier;
  quotaBytes: number | null;
  usedBytes: number;
  itemCount: number;
}) {
  const { tier, quotaBytes, usedBytes, itemCount } = input;
  const paid = tier === "expanded" || tier === "data_expanded" || tier === "admin";
  const ratio = quotaBytes ? usedBytes / quotaBytes : null;
  const over = quotaBytes !== null && usedBytes > quotaBytes;
  const stage = over
    ? "over_quota"
    : ratio === null || ratio < 0.01
      ? "just_started"
      : ratio < 0.1
        ? "growing"
        : ratio < 0.5
          ? "settled"
          : ratio < STICKINESS_WARNING_RATIO
            ? "deep"
            : "near_full";
  const remaining =
    quotaBytes === null ? null : Math.max(quotaBytes - usedBytes, 0);
  return {
    ok: true as const,
    tier,
    quota_bytes: quotaBytes,
    used_bytes: usedBytes,
    remaining_bytes: remaining,
    usage_ratio: ratio,
    item_count: itemCount,
    stage,
    stage_zh: STAGE_ZH[stage],
    // The stickiness promise: paid = use freely, no throttling,
    // no warning until 90%; free stays small on purpose.
    use_freely: paid,
    throttling: false,
    warning_threshold_ratio: STICKINESS_WARNING_RATIO,
    warn_now: ratio !== null && ratio >= STICKINESS_WARNING_RATIO,
    over_quota: over,
    estimated_remaining_articles:
      remaining === null
        ? null
        : Math.floor(remaining / STICKINESS_ARTICLE_BYTES),
    estimate_basis_bytes_per_article: STICKINESS_ARTICLE_BYTES,
    headline_zh:
      tier === "admin"
        ? "管理员不限容量随便用"
        : tier === "data_expanded"
          ? "10G随便用，存得越多越离不开"
          : tier === "expanded"
            ? "1G随便用，存得越多越离不开"
            : "免费4M先尝甜头，升级1G随便用",
    on_downgrade: "readonly_export" as const,
    data_deleted_on_downgrade: false,
    price: null,
    purchasable: false,
  };
}
