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
import {
  hasLoneSurrogate, sliceWholeChars, stripLoneSurrogates,
} from "../text/chunk";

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

// Stored switch rows are rebuilt to producer shape before
// serving: the price/numeric audit chains are replay-validated
// (attribution <=500, no lone surrogate), but admin_events
// rows were served raw — a poisoned row (old writer, hand-
// edited DB) could carry an unbounded/lone-surrogate actor,
// feature, action or reason straight into the admin timeline
// (UTF-8 encoding silently rewrites a lone surrogate to
// U+FFFD, so the face shows text the ledger never held, and
// a lone-surrogate actor collides with the replacement-char
// actor), an unbounded payload parsed whole, or a future
// created_at that tops the timeline as the newest change.
// Identity (actor) malformed skips the row, never stripped
// into a colliding identity; feature falls back to the
// event name, action/target drop to empty, reason is
// stripped and whole-char capped at the attribution bound.
function storedActor(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 && v.length <= 128 &&
      v === v.trim() && !hasLoneSurrogate(v)
    ? v : null;
}
function storedLabel(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  const t = v.trim();
  return t.length > 0 && t.length <= max && !hasLoneSurrogate(t) ? t : "";
}
// Own-enumerable snapshot, read once: an inherited or
// hidden role:"admin" must not impersonate an admin session
// nobody authenticated (this face serves every member's
// switch rows and pricing/numeric change reasons), and
// accessor properties are never invoked.
function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return undefined;
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}
function cleanCode(v: unknown, max: number): string | null {
  return typeof v === "string" && v.length >= 1 && v.length <= max
    && !hasLoneSurrogate(v) && !/[\u0000-\u001f\u007f]/.test(v) ? v : null;
}
function storedReason(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = sliceWholeChars(stripLoneSurrogates(v), 500);
  return t.trim() ? t : null;
}

function switchSummary(event: string, feature: string, action: string, target: string): string {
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
  const snap = {
    userId: cleanCode(ownData(session, "userId"), 128),
    role: cleanCode(ownData(session, "role"), 32),
  };
  if (snap.role !== "admin" || !snap.userId) {
    return { ok: false as const, reason: "admin_only", price: null, sellable: 0, purchasable: false };
  }
  const limit = Math.min(200, Math.max(1, Math.floor(limitRaw ?? 50) || 50));
  const nowMs = Date.now();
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
            AND created_at > 0 AND created_at <= ?
            AND length(payload) BETWEEN 1 AND 16384
          ORDER BY created_at DESC, rowid DESC LIMIT ?`,
      )
      .bind(...SWITCH_EVENTS, nowMs + 60_000, limit)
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
    const event = ownData(r, "event");
    if (typeof event !== "string" ||
        !(SWITCH_EVENTS as readonly string[]).includes(event)) continue;
    const actor = storedActor(ownData(r, "actor_id"));
    if (!actor) continue;
    // Producer stamps Date.now(); a future stamp (beyond a
    // minute of clock skew) is not a change that happened.
    const createdAt = ownData(r, "created_at");
    if (typeof createdAt !== "number" || !Number.isFinite(createdAt) ||
        createdAt <= 0 || createdAt > nowMs + 60_000) continue;
    const payloadRaw = ownData(r, "payload");
    if (typeof payloadRaw !== "string" || payloadRaw.length > 16_384) continue;
    let payload: Record<string, unknown> = {};
    try { payload = JSON.parse(payloadRaw) ?? {}; } catch { continue; }
    if (typeof payload !== "object" || Array.isArray(payload)) continue;
    const feature = storedLabel(ownData(payload, "feature"), 128);
    const action = storedLabel(ownData(payload, "action"), 64);
    const target = storedLabel(ownData(r, "target_user_id"), 128);
    rows.push({
      kind: "switch", kind_zh: KIND_ZH.switch, actor,
      field: feature || event,
      old_value: null, new_value: null, at_ms: createdAt,
      reason: storedReason(ownData(payload, "reason")),
      summary_zh: switchSummary(event, feature, action, target),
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
    sellable: 0,
    purchasable: false,
  };
}
