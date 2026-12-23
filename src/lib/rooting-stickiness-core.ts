// Rooting stickiness metrics (掌舵人 2026-12-23: 用户在我们母舰
// 落地生根, 发现离不开我们的时候就是我们升价的时候; 1G/10G
// 随便用、1群/10群显示大方, 满足虚荣心先生根). Mechanism
// only: aggregate usage metrics (never content) score how rooted
// a user is — tenure, storage filled, groups, IoT devices, data
// sources, recent activity. The score only feeds the rooted
// signal for price adjustment; a raise still needs scale +
// approval, never automatic. price stays null, nothing
// purchasable until 掌舵人 opens payment.

export const ROOTING_METRICS = [
  { key: "tenure_days", label_zh: "在舰天数", weight: 20, full_at: 90 },
  { key: "storage_ratio", label_zh: "容量占用", weight: 25, full_at: 1 },
  { key: "groups", label_zh: "群数量", weight: 15, full_at: 10 },
  { key: "iot_devices", label_zh: "万物互联设备", weight: 15, full_at: 5 },
  { key: "data_sources", label_zh: "数据源", weight: 15, full_at: 5 },
  { key: "active_days_30", label_zh: "近30天活跃", weight: 10, full_at: 20 },
] as const;

export const ROOTED_THRESHOLD = 70;

export function planRootingStickiness() {
  return {
    ok: true as const,
    state: "price_pending" as const,
    metrics: ROOTING_METRICS.map((m) => ({ ...m })),
    rooted_threshold: ROOTED_THRESHOLD,
    stages: [
      { stage: "landing", label_zh: "刚落地", min_score: 0 },
      { stage: "growing", label_zh: "生根中", min_score: 30 },
      { stage: "rooted", label_zh: "落地生根", min_score: ROOTED_THRESHOLD },
      { stage: "inseparable", label_zh: "离不开我们", min_score: 85 },
    ],
    metrics_aggregate_only: true,
    content_read: false,
    user_visible_own_score: true,
    auto_raise: false,
    requires_approval: true,
    price: null,
    purchasable: false,
  };
}

export interface RootingInput {
  tenure_days: number;
  storage_used_bytes: number;
  quota_bytes: number;
  groups: number;
  iot_devices: number;
  data_sources: number;
  active_days_30: number;
}

function bad(): never {
  throw new Error("bad_rooting_input");
}

export function evaluateRootingStickiness(input: RootingInput) {
  if (!input || typeof input !== "object") bad();
  const ints = ["tenure_days", "groups", "iot_devices", "data_sources", "active_days_30"] as const;
  for (const k of ints) {
    const v = input[k];
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0) bad();
  }
  if (input.active_days_30 > 30) bad();
  if (typeof input.storage_used_bytes !== "number" || !(input.storage_used_bytes >= 0)) bad();
  if (typeof input.quota_bytes !== "number" || !(input.quota_bytes > 0)) bad();
  if (input.storage_used_bytes > input.quota_bytes) bad();

  const ratio = input.storage_used_bytes / input.quota_bytes;
  const values: Record<string, number> = {
    tenure_days: input.tenure_days,
    storage_ratio: ratio,
    groups: input.groups,
    iot_devices: input.iot_devices,
    data_sources: input.data_sources,
    active_days_30: input.active_days_30,
  };
  const breakdown = ROOTING_METRICS.map((m) => {
    const frac = Math.min(1, values[m.key]! / m.full_at);
    return { key: m.key, label_zh: m.label_zh, weight: m.weight, points: Math.round(frac * m.weight * 10) / 10 };
  });
  const score = Math.round(breakdown.reduce((s, b) => s + b.points, 0) * 10) / 10;
  const rooted = score >= ROOTED_THRESHOLD;
  const stage = score >= 85 ? "inseparable" : rooted ? "rooted" : score >= 30 ? "growing" : "landing";
  return {
    ok: true as const,
    score,
    stage,
    rooted,
    // Signal for price adjustment only: scale + approval still gate any raise.
    raise_eligible_signal: rooted,
    breakdown,
    metrics_aggregate_only: true,
    content_read: false,
    auto_raise: false,
    requires_approval: true,
    price: null,
    purchasable: false,
  };
}
