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
import { hasLoneSurrogate } from "../text/chunk";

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

// Own-enumerable snapshot, read once: an inherited
// role:"admin" must not impersonate an admin session nobody
// authenticated (this face reads failure/denial signals and
// stale orders), hidden fields read absent, and accessor
// properties are never invoked (a flipping getter could pass
// the gate as admin and vanish later). Stored rows are read
// the same way, once per field.
function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return undefined;
  }
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}
function cleanCode(v: unknown, max: number): string | null {
  return typeof v === "string" && v.length >= 1 && v.length <= max
    && v.trim() === v && !hasLoneSurrogate(v)
    && !/[\u0000-\u001f\u007f]/.test(v) ? v : null;
}

export async function planMaintenanceInspectionFace(
  db: Db,
  session: { userId: string; role: string },
  nowMs: number = Date.now(),
  windowHours = 24,
) {
  const snap = {
    userId: cleanCode(ownData(session, "userId"), 128),
    role: cleanCode(ownData(session, "role"), 32),
  };
  if (!snap.userId || snap.role !== "admin") {
    return { ok: false as const, reason: "admin_only", price: null, sellable: 0 };
  }
  // Stored rows / caller clock are rebuilt to producer shape:
  // a NaN clock or window made since NaN (every row counted),
  // future rows faked the latest signal, a lone-surrogate
  // target id went out raw (UTF-8 rewrites it to U+FFFD), and
  // a NaN stale count made attention NaN -> verdict "green".
  const now = Number.isFinite(nowMs) && nowMs > 0 ? nowMs : Date.now();
  const hours = Number.isFinite(windowHours) ? windowHours : 24;
  const windowMs = Math.min(24 * 30, Math.max(1, hours)) * 3600_000;
  const since = now - windowMs;
  const [tier, pricing, rows, stale] = await Promise.all([
    resolveTierConfig(db as never),
    resolveFlexiblePricing(db as never),
    db.prepare(
      // SQL window: future/text-time rows topped ORDER BY
      // created_at DESC, ate the LIMIT 500 window and hid true
      // signals (JS filtering afterwards cannot recover them);
      // unbounded id/event text was fetched whole.
      `SELECT actor_id, target_user_id, event, created_at FROM admin_events
        WHERE event IN (${ALL_EVENTS.map(() => "?").join(",")})
          AND created_at <= ? AND created_at >= ?
          AND length(event) BETWEEN 1 AND 64
          AND (target_user_id IS NULL OR length(target_user_id) <= 128)
          AND (actor_id IS NULL OR length(actor_id) <= 128)
        ORDER BY created_at DESC, rowid DESC LIMIT 500`,
    ).bind(...ALL_EVENTS, now + 60_000, since)
      .all<{ actor_id: string; target_user_id: string; event: string; created_at: number }>()
      .then((r) => r.results ?? []),
    db.prepare(
      `SELECT COUNT(*) AS n FROM membership_orders
        WHERE status = 'pending' AND created_at > 0 AND created_at <= ?`,
    ).bind(now - PENDING_TTL_MS).first<{ n: number }>(),
  ]);

  const counts: Record<Category, number> = { failure: 0, expiry: 0, denial: 0 };
  const latest: Record<Category, { event: string; target_user_id: string | null; at_ms: number } | null> =
    { failure: null, expiry: null, denial: null };
  for (const r of (Array.isArray(rows) ? rows : []).slice(0, 500)) {
    const event = ownData(r, "event");
    const createdAt = ownData(r, "created_at");
    const cat = (Object.keys(CATEGORIES) as Category[])
      .find((c) => (CATEGORIES[c] as readonly string[]).includes(event as never));
    if (!cat || typeof createdAt !== "number" || !Number.isFinite(createdAt)
      || createdAt < since || createdAt > now + 60_000) continue;
    counts[cat] += 1;
    if (!latest[cat]) {
      latest[cat] = {
        event: event as string,
        target_user_id: cleanCode(ownData(r, "target_user_id"), 128),
        at_ms: createdAt,
      };
    }
  }
  const corruptSections = [
    ...(tier.config ? [] : ["numeric"]),
    ...(pricing.config ? [] : ["price"]),
  ];
  const staleRaw = ownData(stale, "n");
  const staleKnown = typeof staleRaw === "number"
    && Number.isFinite(staleRaw) && staleRaw >= 0;
  const stalePending = staleKnown ? Math.floor(staleRaw) : 0;
  // An unreadable stale count is itself attention, never green.
  const attention = counts.failure + counts.expiry + counts.denial
    + stalePending + corruptSections.length + (staleKnown ? 0 : 1);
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
    price: null, sellable: 0,
  };
}
