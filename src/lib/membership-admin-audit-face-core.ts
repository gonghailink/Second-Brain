// Admin audit face (管理员审计面 2026-12-23): switch / price /
// numeric changes each kept their own trail — entitlement and
// developer switches in admin_events, price changes in the
// flexible-pricing config audit chain, tier numeric changes in
// the tier-config audit chain — and audit_log only exposed raw
// membership_% events, so no one face answered "who changed
// what, when, why" across all three. This face aggregates the
// three single sources into one timeline; it writes nothing.
// Admin only: a member never sees other members' switch rows
// or the pricing/numeric change reasons. A corrupt stored
// config fails its section closed (named, no invented rows)
// while the other sections still serve. price=null.
import { resolveTierConfig } from "./membership-tier-config-store";
import { resolveFlexiblePricing } from "./membership-flexible-pricing-store";

type AuditDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
      first<T>(): Promise<T | null>;
      run(): Promise<{ meta?: { changes?: number } }>;
    };
    first<T>(): Promise<T | null>;
  };
};

const KIND_ZH = { switch: "开关", price: "价格", numeric: "数值" } as const;
type Kind = keyof typeof KIND_ZH;

interface AuditRow {
  kind: Kind;
  kind_zh: string;
  actor: string;
  field: string;
  old_value: number | null;
  new_value: number | null;
  at_ms: number;
  reason: string | null;
  summary_zh: string;
}

const SWITCH_EVENTS = [
  "membership_entitlement_set",
  "membership_data_permission_set",
  "developer_switch_opened",
  "developer_switch_closed",
  "shop_ads_split_set",
  "referral_share_set",
] as const;

function switchSummary(event: string, payload: Record<string, unknown>, target: string): string {
  const feature = typeof payload.feature === "string" ? payload.feature : "";
  const action = typeof payload.action === "string" ? payload.action : "";
  if (event === "developer_switch_opened") return `开发者开关打开 ${feature || target}`;
  if (event === "developer_switch_closed") return `开发者开关关闭 ${feature || target}`;
  if (event === "shop_ads_split_set") return "店铺广告分成数值变更";
  if (event === "referral_share_set") return "推荐分成数值变更";
  if (event === "membership_data_permission_set") return `数据权限变更 ${target}`;
  return `会员开关${action ? " " + action : ""} ${feature} ${target}`.trim();
}

export async function planAdminAuditFace(
  db: AuditDb,
  session: { userId: string; role: string },
  limitRaw?: number,
) {
  if (session.role !== "admin") {
    return { ok: false as const, reason: "admin_only", price: null };
  }
  const limit = Math.min(200, Math.max(1, Math.floor(limitRaw ?? 50) || 50));
  const rows: AuditRow[] = [];
  const corrupt: string[] = [];

  const [tier, pricing, switchRows] = await Promise.all([
    resolveTierConfig(db as never),
    resolveFlexiblePricing(db as never),
    db
      .prepare(
        `SELECT actor_id, target_user_id, event, payload, created_at
           FROM admin_events
          WHERE event IN (${SWITCH_EVENTS.map(() => "?").join(",")})
          ORDER BY created_at DESC, rowid DESC LIMIT ?`,
      )
      .bind(...SWITCH_EVENTS, limit)
      .all<{ actor_id: string; target_user_id: string; event: string; payload: string; created_at: number }>()
      .then((r) => r.results ?? []),
  ]);

  if (!tier.config) corrupt.push("numeric");
  else for (const a of tier.config.audit) rows.push({
    kind: "numeric", kind_zh: KIND_ZH.numeric, actor: a.actor, field: a.field,
    old_value: a.old_value, new_value: a.new_value,
    at_ms: Date.parse(a.at), reason: a.reason,
    summary_zh: `数值 ${a.field} ${a.old_value ?? "不限"} 改为 ${a.new_value ?? "不限"}，理由：${a.reason}`,
  });

  if (!pricing.config) corrupt.push("price");
  else for (const a of pricing.config.audit) rows.push({
    kind: "price", kind_zh: KIND_ZH.price, actor: a.actor, field: a.field,
    old_value: a.old_value, new_value: a.new_value,
    at_ms: Date.parse(a.at), reason: a.reason,
    summary_zh: `价格 ${a.field} ${a.old_value ?? "待定"} 改为 ${a.new_value ?? "待定"}，理由：${a.reason}`,
  });

  for (const r of switchRows) {
    let payload: Record<string, unknown> = {};
    try { payload = JSON.parse(r.payload) ?? {}; } catch { continue; }
    if (typeof payload !== "object" || Array.isArray(payload)) continue;
    rows.push({
      kind: "switch", kind_zh: KIND_ZH.switch, actor: r.actor_id,
      field: typeof payload.feature === "string" ? payload.feature : r.event,
      old_value: null, new_value: null, at_ms: r.created_at,
      reason: typeof payload.reason === "string" ? payload.reason : null,
      summary_zh: switchSummary(r.event, payload, r.target_user_id),
    });
  }

  const timeline = rows
    .filter((r) => Number.isFinite(r.at_ms))
    .sort((a, b) => b.at_ms - a.at_ms)
    .slice(0, limit);
  const counts = { switch: 0, price: 0, numeric: 0 };
  for (const r of timeline) counts[r.kind]++;

  return {
    ok: true as const,
    timeline,
    counts,
    total: timeline.length,
    corrupt_sections: corrupt,
    sources: {
      switch: "admin_events",
      price: pricing.source,
      numeric: tier.source,
    },
    price: null,
    purchasable: false,
  };
}
