// Lightup moment ceremony face （点亮时刻面 2026-12-23):
// when a membership switch newly turns on or the tier
// upgrades, the cockpit plays one glow ceremony — switch
// cyan, tier gold — derived from the admin_events
// entitlement ledger single source, never invented. A
// moment is the latest grant per feature that is still
// granted, unexpired, and not yet seen; seen moments are
// ledgered (lightup_moment_seen) so the ceremony plays
// exactly once per activation, and a re-grant after
// revoke lights again. Sound stays off by default
// (cockpit sound rule); reduced-motion gets a static
// glow. price=null, purchasable=false.

import { hasLoneSurrogate } from "../text/chunk";
import {
  parseStoredPayload, validStoredCreatedAt,
} from "./membership-stored-payload-core";

export const LIGHTUP_FEATURE_ZH: Record<string, string> = {
  matrix_social: "矩阵社交",
  data_sale: "数据售卖",
  byo_key_ai: "自带Key AI",
  platform_compute: "平台算力",
  advanced_charts: "高级线图",
  storage_expanded: "扩容储存",
  virtual_shop: "虚拟店铺",
  virtual_ads: "虚拟广告位",
  iot_connect: "万物互联",
  data_interface: "数据接口",
  task_center: "任务中心",
  document_creation_advanced: "文档创作高级",
  marketing_copy: "营销文案",
  business_assistant: "业务助手",
  design_creation_advanced: "设计创作高级",
  image_creation_advanced: "图片创作高级",
  ai_customer_service: "AI客服",
  content_review: "内容审核",
  dev_assistant_advanced: "开发助手高级",
  health_center: "健康中心",
  learning_center: "学习中心",
};
const TIER_ZH: Record<string, string> = {
  entry: "入门档", medium: "中级档", high: "高级档",
  advanced: "高级档",
};

export function lightupGlow(kind: "switch_on" | "tier_upgrade") {
  return kind === "tier_upgrade"
    ? {
      color: "#f59e0b", duration_ms: 3200, rings: 4,
      pulse: "expanding_rings", sound: false,
      reduced_motion: "static_glow",
    }
    : {
      color: "#22d3ee", duration_ms: 2400, rings: 3,
      pulse: "expanding_rings", sound: false,
      reduced_motion: "static_glow",
    };
}

export function decideLightupSeen(
  momentId: unknown, pendingIds: readonly string[],
) {
  if (typeof momentId !== "string" || !momentId.trim()) {
    return { ok: false as const, reason: "invalid_lightup_moment",
      price: null };
  }
  if (!pendingIds.includes(momentId)) {
    return { ok: false as const, reason: "unknown_lightup_moment",
      price: null };
  }
  return { ok: true as const, moment_id: momentId,
    already_seen: false, price: null };
}

type FaceDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export async function planLightupFace(
  db: FaceDb,
  session: { userId: string; role: string },
  targetUserId?: string,
  now: number = Date.now(),
) {
  const accountId = targetUserId || session.userId;
  if (session.role !== "admin" && accountId !== session.userId) {
    return { ok: false as const, reason: "cannot_read_other_user",
      price: null };
  }
  const rows = (
    await db.prepare(
      `SELECT id, event, payload, created_at FROM admin_events
        WHERE target_user_id = ?
          AND event IN ('membership_entitlement_set',
                        'lightup_moment_seen')
        ORDER BY created_at ASC, rowid ASC LIMIT 500`,
    ).bind(accountId)
      .all<{ id: string; event: string; payload: string;
        created_at: number }>()
  ).results ?? [];
  const seen = new Set<string>();
  // Latest entitlement row per feature wins (rows ascending,
  // later overwrite), same newest-first rule as can_use.
  const latest = new Map<string, {
    id: string; action: string; expiresAt: number | null;
    createdAt: number;
  }>();
  for (const row of rows) {
    if (!validStoredCreatedAt(row.created_at, now)) continue;
    const p = parseStoredPayload(row.payload);
    if (!p) continue;
    if (row.event === "lightup_moment_seen") {
      if (typeof p.moment_id === "string" && p.moment_id
        && p.moment_id.length <= 128 && !hasLoneSurrogate(p.moment_id)) {
        seen.add(p.moment_id);
      }
      continue;
    }
    const feature = typeof p.feature === "string" ? p.feature : "";
    const action = typeof p.action === "string" ? p.action : "";
    if (!feature || feature.length > 128 || hasLoneSurrogate(feature)
      || !action || action.length > 64 || hasLoneSurrogate(action)
      || typeof row.id !== "string" || !row.id
      || row.id.length > 128 || hasLoneSurrogate(row.id)) {
      continue;
    }
    latest.set(feature, {
      id: row.id, action,
      expiresAt: typeof p.expires_at === "number" ? p.expires_at : null,
      createdAt: row.created_at,
    });
  }
  type Moment = {
    moment_id: string; kind: "switch_on" | "tier_upgrade";
    feature: string; name_zh: string; lit_at: number;
    glow: ReturnType<typeof lightupGlow>; headline_zh: string;
  };
  const pending: Moment[] = [];
  for (const [feature, row] of latest) {
    if (row.action !== "grant" || seen.has(row.id)) continue;
    if (row.expiresAt !== null && row.expiresAt <= now) continue;
    const tierKey = feature.startsWith("tier:")
      ? feature.slice(5) : "";
    const isTier = Object.hasOwn(TIER_ZH, tierKey);
    if (!isTier && !Object.hasOwn(LIGHTUP_FEATURE_ZH, feature)) continue;
    const kind = isTier ? "tier_upgrade" as const : "switch_on" as const;
    const nameZh = isTier ? TIER_ZH[tierKey] : LIGHTUP_FEATURE_ZH[feature];
    pending.push({
      moment_id: row.id, kind, feature, name_zh: nameZh,
      lit_at: row.createdAt, glow: lightupGlow(kind),
      headline_zh: isTier
        ? `点亮时刻：已升级到${nameZh}`
        : `点亮时刻：${nameZh}开关已开通`,
    });
  }
  pending.sort((a, b) => a.lit_at - b.lit_at);
  return {
    ok: true as const,
    account_id: accountId,
    pending,
    pending_count: pending.length,
    summary_zh: pending.length
      ? `有${pending.length}个点亮时刻待播放`
      : "暂无新的点亮时刻",
    price: null,
    purchasable: false,
  };
}
