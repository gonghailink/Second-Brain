// Cockpit member center core — 会员中心 + 严格校验 (James
// 2026-12-23 四档定版: 免费/入门/中级/高级, 会员在支付系统里面
// 衍生、套餐整合进母体只连驾驶舱不对外暴露; 价格与所有数值都
// 不写死、会员系统灵活设置; price=null 未定价未开卖). Pure logic,
// no bindings. Facade is NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null, purchasable=
// false, sellable=0 until Commander acceptance / James pricing.
// Not deployed.
export const MEMBER_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export type MemberTierId = (typeof MEMBER_TIER_IDS)[number];

export const MEMBER_TIER_LABELS_ZH: Record<MemberTierId, string> = {
  "free": "免费",
  "entry": "入门",
  "mid": "中级",
  "high": "高级",
};

export const MEMBER_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;

export const MEMBER_CENTER_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
} as const;

export interface MemberTierEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  configurable: boolean;
}

export interface MemberCenterClaim {
  enabled: boolean;
  current_tier: string;
  tiers: MemberTierEntry[];
  billing_cycle: string;
  show_upgrade_hint: boolean;
  membership_in_payment: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  sellable: 0;
  price: number | null;
}

export interface MemberCenterVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  purchasable: false;
  defects: string[];
}

const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function foldKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "current_tier", "tiers", "billing_cycle",
  "show_upgrade_hint", "membership_in_payment", "columns",
  "facade_ready", "accepted", "purchasable", "sellable", "price",
]);
const ENTRY_KEYS = new Set([
  "id", "label_zh", "badge_count", "locked", "configurable",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): void {
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}

/** 严格校验会员中心声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled/
 *  show_upgrade_hint 严格 boolean; current_tier 四档白名单且恒
 *  未锁定 (锁着的档不冒充当前档); tiers 恰四项顺序/中文标签
 *  钉死, badge_count 整数 0..999, locked 严格 boolean, 免费档
 *  恒未锁定, configurable 恒严格 true (价格数值不写死冒充);
 *  billing_cycle 四周期白名单; membership_in_payment 恒严格
 *  true (会员在支付系统内衍生, 声称独立外露拒); columns 整数
 *  1..4; 字符串数/NaN/Infinity/boolean 冒充数拒; facade_ready/
 *  accepted/purchasable 恒严格 false; sellable 恒严格 0 硬闸;
 *  price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateMemberCenterClaim(
  input: unknown,
): MemberCenterVerdict {
  const defects: string[] = [];
  const done = (): MemberCenterVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    purchasable: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if ("show_upgrade_hint" in rec &&
      typeof rec.show_upgrade_hint !== "boolean") {
    defects.push("show-upgrade-hint-not-boolean");
  }
  const currentOk = "current_tier" in rec &&
    (MEMBER_TIER_IDS as readonly string[]).includes(
      rec.current_tier as string);
  if ("current_tier" in rec && !currentOk) {
    defects.push("current-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(MEMBER_BILLING_CYCLES as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  if ("membership_in_payment" in rec &&
      rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < MEMBER_CENTER_LIMITS.columns_min ||
        v > MEMBER_CENTER_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("tiers" in rec) {
    const tiers = rec.tiers;
    if (!Array.isArray(tiers) || tiers.length !== MEMBER_TIER_IDS.length) {
      defects.push("tiers-not-four");
    } else {
      tiers.forEach((entry, i) => {
        const wantId = MEMBER_TIER_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== MEMBER_TIER_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < MEMBER_CENTER_LIMITS.badge_count_min ||
              v > MEMBER_CENTER_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        }
        if (wantId === "free" && e.locked === true) {
          defects.push("free-tier-locked");
        }
        if (currentOk && wantId === rec.current_tier &&
            e.locked === true) {
          defects.push("current-tier-locked");
        }
        if ("configurable" in e && e.configurable !== true) {
          defects.push(`tier-not-configurable:${i}`);
        }
      });
    }
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("purchasable" in rec && rec.purchasable !== false) {
    defects.push("purchasable-claimed");
  }
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 免费档当前、付费三档灰锁、年付周期、升级提示
 *  开、两列. 示例数字不冒充真数, badge 恒 0 起, price 恒 null. */
export function currentMemberCenterClaim(): MemberCenterClaim {
  return {
    enabled: true,
    current_tier: "free",
    tiers: MEMBER_TIER_IDS.map((id) => ({
      id,
      label_zh: MEMBER_TIER_LABELS_ZH[id],
      badge_count: 0,
      locked: id !== "free",
      configurable: true,
    })),
    billing_cycle: "annual",
    show_upgrade_hint: true,
    membership_in_payment: true,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    sellable: 0,
    price: null,
  };
}

/** 会员中心布局: 合法且 enabled 时按列切分档位 id 行; 不合法/
 *  disabled 返回空数组 fail-closed. */
export function memberCenterLayout(claim: unknown): string[][] {
  if (!validateMemberCenterClaim(claim).ok) return [];
  const c = claim as MemberCenterClaim;
  if (!c.enabled) return [];
  const rows: string[][] = [];
  for (let i = 0; i < c.tiers.length; i += c.columns) {
    rows.push(c.tiers.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 会员中心摘要: 合法启用才出当前档/周期串, 非法/disabled 空串. */
export function memberCenterSummary(claim: unknown): string {
  if (!validateMemberCenterClaim(claim).ok) return "";
  const c = claim as MemberCenterClaim;
  if (!c.enabled) return "";
  const label = MEMBER_TIER_LABELS_ZH[c.current_tier as MemberTierId];
  return `会员中心 · 当前${label} · ${c.billing_cycle}` +
    (c.show_upgrade_hint ? " · 可升级" : "");
}

/** 规划会员中心: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitMemberCenter(opts: {
  currentTier?: string; billingCycle?: string; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
       sellable: 0 as const, purchasable: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "currentTier", "billingCycle", "columns", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: MemberCenterClaim = {
    ...currentMemberCenterClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.currentTier !== undefined
      ? { current_tier: opts.currentTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  // 规划到付费档时该档解锁, 其余付费档仍灰锁.
  claim.tiers = claim.tiers.map((t) => ({
    ...t,
    locked: t.id !== "free" && t.id !== claim.current_tier,
  }));
  const verdict = validateMemberCenterClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: memberCenterLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false as const,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? memberCenterSummary(claim)
      : "会员中心静止（减少动态）",
  };
}
