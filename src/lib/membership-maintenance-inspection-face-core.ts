// Maintenance inspection face (维护巡检面 2026-12-23): sentinel
// signals already land in admin_events (payment/config failures,
// order/pack/entitlement expiry, permission denials), stale
// pending orders sit in membership_orders past their 30-minute
// TTL, and corrupt tier/pricing configs fail closed in their
// resolvers — but no one face answered "is the system healthy".
// This face aggregates those existing single sources over a
// window into counts + latest per category + a verdict; it
// writes nothing and invents no signal. Admin only. price=null.
import { resolveTierConfig } from "./membership-tier-config-store";
import { resolveFlexiblePricing } from "./membership-flexible-pricing-store";

type Db = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
      first<T>(): Promise<T | null>;
      run(): Promise<{ meta?: { changes?: number } }>;
    };
    first<T>(): Promise<T | null>;
  };
};

const CATEGORIES = {
  failure: ["payment_apply_failed", "config_save_failed"],
  expiry: ["membership_order_expired", "data_pack_expired_reclaim", "entitlement_expired"],
  denial: ["membership_data_permission_denied", "self_review_denied", "self_switch_denied"],
} as const;
type Category = keyof typeof CATEGORIES;
const ALL_EVENTS = Object.values(CATEGORIES).flat();
const PENDING_TTL_MS = 30 * 60e3;

export async function planMaintenanceInspectionFace(
  db: Db,
  session: { userId: string; role: string },
  nowMs: number = Date.now(),
  windowHours = 24,
) {
  if (session.role !== "admin") {
    return { ok: false as const, reason: "admin_only", price: null };
  }
  const windowMs = Math.min(24 * 30, Math.max(1, windowHours)) * 3600_000;
  const since = nowMs - windowMs;
  const [tier, pricing, rows, stale] = await Promise.all([
    resolveTierConfig(db as never),
    resolveFlexiblePricing(db as never),
    db.prepare(
      `SELECT actor_id, target_user_id, event, created_at FROM admin_events
        WHERE event IN (${ALL_EVENTS.map(() => "?").join(",")}) AND created_at >= ?
        ORDER BY created_at DESC, rowid DESC LIMIT 500`,
    ).bind(...ALL_EVENTS, since)
      .all<{ actor_id: string; target_user_id: string; event: string; created_at: number }>()
      .then((r) => r.results ?? []),
    db.prepare(
      `SELECT COUNT(*) AS n FROM membership_orders
        WHERE status = 'pending' AND created_at <= ?`,
    ).bind(nowMs - PENDING_TTL_MS).first<{ n: number }>(),
  ]);

  const counts: Record<Category, number> = { failure: 0, expiry: 0, denial: 0 };
  const latest: Record<Category, { event: string; target_user_id: string; at_ms: number } | null> =
    { failure: null, expiry: null, denial: null };
  for (const r of rows) {
    const cat = (Object.keys(CATEGORIES) as Category[])
      .find((c) => (CATEGORIES[c] as readonly string[]).includes(r.event));
    if (!cat || r.created_at < since) continue;
    counts[cat] += 1;
    if (!latest[cat]) latest[cat] = { event: r.event, target_user_id: r.target_user_id, at_ms: r.created_at };
  }
  const corruptSections = [
    ...(tier.config ? [] : ["numeric"]),
    ...(pricing.config ? [] : ["price"]),
  ];
  const stalePending = Math.max(0, Math.floor(stale?.n ?? 0));
  const attention = counts.failure + counts.expiry + counts.denial + stalePending + corruptSections.length;
  const verdict = corruptSections.length > 0 || counts.failure >= 5
    ? "red" : attention > 0 ? "yellow" : "green";
  return {
    ok: true as const,
    verdict,
    verdict_zh: verdict === "red" ? "需处理" : verdict === "yellow" ? "待留意" : "健康",
    window_hours: windowMs / 3600_000,
    since_ms: since,
    counts: { ...counts, stale_pending: stalePending, corrupt_config: corruptSections.length },
    corrupt_sections: corruptSections,
    latest,
    attention,
    sources: { sentinel: "admin_events", stale_pending: "membership_orders", config: "tier+pricing_resolvers" },
    price: null,
  };
}
