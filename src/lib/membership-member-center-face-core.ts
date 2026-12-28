// Member center overview face (会员中心总览面 2026-12-23,
// AI创作中心五面之会员中心): tier lived in the account
// ledger face, switch on/off in can_use verdicts, and the
// upgrade entry in the package page — a member had no one
// face answering "我什么档、哪些开关开了、往上怎么升".
// This face aggregates the same single sources: tier/expiry
// from planAccountRecordFace (stored ledger), switches from
// the caller's can_use verdicts (entitlement truth, injected
// so this core never re-derives entitlement), next tier from
// planPackageFourTier. Upgrade entry is sku tier:<next> —
// the same sku place_order gates on; price=null,
// sellable=0, purchasable=false until payment opening. Session-scoped;
// admin may audit a target. Unknown tier stays honest: no
// invented tier, no upgrade entry.
import { planAccountRecordFace } from "./membership-account-record-face-core";
import { planPackageFourTier } from "./package-four-tier-core";
import { MEMBERSHIP_BASIC_FEATURES } from "./feature-registry-core";
import { RESERVED_SWITCHES } from "./membership-tier-switch-core";
import { hasLoneSurrogate } from "../text/chunk";


// Own-face snapshot: an inherited admin role / allowed verdict /
// tier-switch config must not impersonate a session, verdict or
// canvas save nobody issued; accessors are never invoked (a
// flipping getter could pass one gate and render another).
function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return undefined;
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}
function cleanCode(v: unknown, max: number): string | null {
  return typeof v === "string" && v.length >= 1 && v.length <= max
    && !hasLoneSurrogate(v) && !/[\u0000-\u001f\u007f]/.test(v) ? v : null;
}

type MemberCenterDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export type TierSwitchConfigLike = {
  tiers?: Record<string, readonly string[]>;
  version?: unknown;
} | null;

export type SwitchVerdict = {
  allowed?: unknown;
  tier?: unknown;
  reason?: unknown;
};

export async function planMemberCenterFace(
  db: MemberCenterDb,
  session: { userId: string; role: string },
  targetUserId?: string,
  verdicts: Record<string, SwitchVerdict> = {},
  nowMs: number = Date.now(),
  tierSwitchConfig: TierSwitchConfigLike = null,
) {
  const snapSession = {
    userId: cleanCode(ownData(session, "userId"), 128),
    role: cleanCode(ownData(session, "role"), 32),
  };
  const target = targetUserId === undefined ? undefined
    : cleanCode(targetUserId, 128);
  const accountId = target || snapSession.userId;
  if (!accountId || target === null ||
      (snapSession.role !== "admin" && accountId !== snapSession.userId)) {
    return { ok: false as const, reason: "cannot_read_other_user", price: null, sellable: 0, purchasable: false };
  }
  const safeNow = Number.isSafeInteger(nowMs) && nowMs > 0 &&
      nowMs <= 253402300799999 ? nowMs : Date.now();
  const record: any = await planAccountRecordFace(
    db as never,
    { userId: snapSession.userId ?? accountId, role: snapSession.role ?? "" },
    target, new Date(safeNow).toISOString());
  const summary = record.ok ? record.summary : null;
  const tier: string | null = summary
    ? (summary.tier_effective_now ?? summary.tier ?? null)
    : null;
  const tiers = planPackageFourTier().tiers;
  const idx = tier ? tiers.findIndex((t) => t.tier === tier) : -1;
  const isAdmin = snapSession.role === "admin" && accountId === snapSession.userId;

  // Only boolean verdicts render; a malformed verdict is
  // dropped, never shown as on. Basic/advanced classifies by
  // the feature registry single source: production verdicts
  // carry tier "basic_free"/"advanced_entitlement"/"tier_switch"
  // (or none for reserved/admin), so matching v.tier === "basic"
  // mislabelled every basic switch advanced and broke ordering.
  const basicFeatures = new Set(MEMBERSHIP_BASIC_FEATURES);
  // Reserved switches hard closed in this face too (accounts
  // column already is): an injected allowed=true verdict for
  // matrix/call/strategist_api/matrix_social/matrix_group_chat
  // must never render 已开通 or inflate switch_on_count while
  // can_use stays OFF_RESERVED/NEVER_SOLD. Whitespace variants
  // trim+dedupe first-wins so " matrix_social " cannot slip by.
  const seenFeatures = new Set<string>();
  const verdictEntries: [string, SwitchVerdict][] = [];
  if (verdicts && typeof verdicts === "object" && !Array.isArray(verdicts)) {
    for (const feature of Object.keys(verdicts).slice(0, 512)) {
      const v = ownData(verdicts, feature);
      if (!v || typeof v !== "object" || Array.isArray(v)) continue;
      verdictEntries.push([feature, {
        allowed: ownData(v, "allowed"),
        tier: ownData(v, "tier"),
        reason: ownData(v, "reason"),
      }]);
    }
  }
  const switches = verdictEntries
    .filter(([feature, v]) => {
      const name = feature.trim();
      // Malformed identity dropped whole, never stripped into
      // a collision with the replacement-char name; list capped
      // at producer shape.
      if (!name || name.length > 128 || hasLoneSurrogate(name) ||
          seenFeatures.size >= 128 || seenFeatures.has(name) || !v ||
          typeof v.allowed !== "boolean") return false;
      seenFeatures.add(name);
      return true;
    })
    .map(([rawFeature, v]) => {
      const feature = rawFeature.trim();
      const reserved = RESERVED_SWITCHES.has(feature);
      const on = !reserved && v.allowed === true;
      return {
        feature,
        tier: basicFeatures.has(feature) || v.tier === "basic" ||
            v.tier === "basic_free"
          ? "basic" : "advanced",
        on,
        reserved,
        state_zh: reserved ? "预留关闭" : on ? "已开通" : "未开通",
        reason: typeof v.reason === "string" && v.reason.length <= 256 &&
            !hasLoneSurrogate(v.reason) ? v.reason : null,
      };
    })
    .sort((a, b) =>
      a.tier === b.tier
        ? (a.on === b.on ? a.feature.localeCompare(b.feature) : a.on ? -1 : 1)
        : a.tier === "basic" ? -1 : 1);
  const on = switches.filter((s) => s.on).length;

  // Canvas-saved tier switches (会员图纸可视化开关落会员系统后
  // 账号栏目要看得到): injected from the switch-config single
  // source, never re-derived here. Unknown tier or no injected
  // config stays honest null, never invented switches.
  const cfgTiers = ownData(tierSwitchConfig, "tiers");
  const cfgVersion = ownData(tierSwitchConfig, "version");
  const tierSwitchList = tier ? ownData(cfgTiers, tier) : undefined;
  const denseList: unknown[] = [];
  if (Array.isArray(tierSwitchList)) {
    for (let i = 0; i < Math.min(tierSwitchList.length, 128); i++) {
      const d = Object.getOwnPropertyDescriptor(tierSwitchList, String(i));
      denseList.push(d && d.enumerable && "value" in d ? d.value : undefined);
    }
  }
  const tier_switches = Array.isArray(tierSwitchList)
    ? [...new Set(denseList
        .filter((f) => typeof f === "string" && f.trim().length > 0)
        .map((f) => (f as string).trim())
        .filter((f) => f.length <= 64 && !hasLoneSurrogate(f) &&
          !RESERVED_SWITCHES.has(f)))]
    : null;
  const tier_switch_config_version =
    tier_switches && Number.isSafeInteger(cfgVersion)
      ? (cfgVersion as number)
      : null;

  const next = idx >= 0 && idx < tiers.length - 1 ? tiers[idx + 1] : null;
  const upgrade = isAdmin
    ? { available: false, reason: "admin_superset_no_membership_gate",
        next_tier: null, next_tier_zh: null, sku: null,
        price: null, sellable: 0, purchasable: false }
    : idx < 0
      ? { available: false, reason: "tier_unknown",
          next_tier: null, next_tier_zh: null, sku: null,
          price: null, sellable: 0, purchasable: false }
      : next
        ? { available: true, reason: "next_tier_available",
            next_tier: next.tier, next_tier_zh: next.label_zh,
            sku: `tier:${next.tier}`, price: null, sellable: 0, purchasable: false }
        : { available: false, reason: "already_top_tier",
            next_tier: null, next_tier_zh: null, sku: null,
            price: null, sellable: 0, purchasable: false };

  const current_tier_zh = idx >= 0
    ? tiers[idx].label_zh
    : isAdmin ? "管理员（全功能直通）" : "档位未知";
  return {
    ok: true as const,
    account_id: accountId,
    scope: snapSession.role === "admin" && accountId !== snapSession.userId
      ? "admin_panel" : "session_user",
    current_tier: tier,
    current_tier_zh,
    tier_expires_at: summary?.expires_at ?? summary?.paid_term?.expires_at ?? null,
    // Grace truth for accounts column (会员图纸宽限列): expose
    // ledger-derived grace end, never recompute here; no source
    // stays honest null.
    grace_until: summary?.paid_term?.grace_ends_at ?? null,
    paid_term_state: summary?.paid_term?.state ?? null,
    grace_days_remaining: summary?.paid_term?.grace_days_remaining ?? null,
    switches,
    tier_switches,
    tier_switch_config_version,
    switch_on_count: on,
    switch_off_count: switches.length - on,
    upgrade,
    summary_zh:
      `${current_tier_zh} · 开关开${on}个关${switches.length - on}个` +
      (upgrade.available ? ` · 可升级${upgrade.next_tier_zh}` : ""),
    price: null,
    sellable: 0,
    purchasable: false,
  };
}
