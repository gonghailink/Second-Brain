// Cockpit upgrade entry core — 升级入口 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐整合进母体只连驾驶舱
// 不对外暴露; 价格与所有数值都不写死、灵活设置; price=null
// 未定价未开卖, 收款开通等 James 点头 — 收款未开通即无真实
// 订阅可升级, 示例计数不冒充真数; 手动升级、不自动扣费,
// 到期先降级, 不立刻删数据). Pure logic, no bindings, no real
// upgrade / money movement. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false, sellable=0 until
// Commander acceptance / James pricing.
export const UPGRADE_SECTION_IDS = [
  "upgrade-overview", "upgrade-target", "upgrade-confirm", "upgrade-receipt",
] as const;
export type UpgradeSectionId = (typeof UPGRADE_SECTION_IDS)[number];

export const UPGRADE_SECTION_LABELS_ZH: Record<UpgradeSectionId, string> = {
  "upgrade-overview": "升级总览",
  "upgrade-target": "目标档位",
  "upgrade-confirm": "确认升级",
  "upgrade-receipt": "升级回执",
};

export const UPGRADE_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const UPGRADE_CYCLE_IDS = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;

export const UPGRADE_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  upgrade_count_min: 0, upgrade_count_max: 9999,
  days_until_expiry_min: 0, days_until_expiry_max: 366,
} as const;

export interface UpgradeSectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  available: boolean;
}

export interface UpgradeEntryClaim {
  enabled: boolean;
  current_tier: string;
  target_tier: string;
  billing_cycle: string;
  active_section: string;
  sections: UpgradeSectionEntry[];
  upgrade_count: number;
  completed_count: number;
  pending_count: number;
  show_empty: boolean;
  days_until_expiry: number;
  upgrade_mode: string;
  membership_in_payment: boolean;
  configurable: boolean;
  payment_opened: boolean;
  upgrade_opened: boolean;
  requires_james_nod: boolean;
  downgrade_on_expiry: boolean;
  data_retained_on_expiry: boolean;
  delete_on_expiry: boolean;
  auto_charge: boolean;
  auto_upgrade: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface UpgradeEntryVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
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
  "enabled", "current_tier", "target_tier", "billing_cycle",
  "active_section",
  "sections", "upgrade_count", "completed_count", "pending_count",
  "show_empty", "days_until_expiry", "upgrade_mode",
  "membership_in_payment",
  "configurable", "payment_opened", "upgrade_opened",
  "requires_james_nod", "downgrade_on_expiry",
  "data_retained_on_expiry", "delete_on_expiry", "auto_charge",
  "auto_upgrade", "columns", "facade_ready", "accepted",
  "purchasable", "price", "sellable",
]);
const ENTRY_KEYS = new Set([
  "id", "label_zh", "badge_count", "locked", "available",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function intIn(v: unknown, min: number, max: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= min && v <= max;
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

/** 严格校验升级入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled/show_empty
 *  严格 boolean; current_tier 四档、billing_cycle 四周期白名单
 *  大小写敏感; active_section 四节白名单且恒未锁定可用 (锁着
 *  的节不冒充正在办); sections 恰四项顺序/中文标签钉死,
 *  badge_count 整数 0..999, locked/available 严格 boolean 且
 *  恒互斥对版, 确认升级/升级回执两节恒灰锁 (收款/升级未
 *  开通不冒充可升级真订阅/已发回执); upgrade/completed/
 *  pending 整数 0..9999 且已完成+待生效恒等于总数 (计数对
 *  不上拒), 藏空态时无升级记录恒不许启用冒充有内容; upgrade_mode 恒 manual (手动升级, 自动升级冒充拒); target_tier 四档白名单且恒不低于当前档, 有待生效时恒严格更高; membership_in_
 *  payment/configurable/requires_james_nod/downgrade_on_
 *  expiry/data_retained_on_expiry 恒严格 true (会员支付内
 *  衍生/数值不写死/开通等点头/到期先降级/数据保留);
 *  payment_opened/upgrade_opened/delete_on_expiry/auto_
 *  charge/auto_upgrade 恒严格 false (声称已收款/已开升级/
 *  到期即删/自动扣费/自动升级拒); columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒; facade_ready/
 *  accepted/purchasable 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateUpgradeEntryClaim(
  input: unknown,
): UpgradeEntryVerdict {
  const defects: string[] = [];
  const done = (): UpgradeEntryVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "show_empty"] as const) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("current_tier" in rec &&
      !(UPGRADE_TIER_IDS as readonly string[]).includes(
        rec.current_tier as string)) {
    defects.push("current-tier-not-allowed");
  }
  if ("target_tier" in rec &&
      !(UPGRADE_TIER_IDS as readonly string[]).includes(
        rec.target_tier as string)) {
    defects.push("target-tier-not-allowed");
  }
  // 目标档恒不低于当前档 (降级冒充升级拒); 有待生效升级时
  // 目标恒严格更高 (同档冒充升级拒); 最高档无更高目标,
  // 待生效恒 0.
  {
    const cur = (UPGRADE_TIER_IDS as readonly string[])
      .indexOf(rec.current_tier as string);
    const tgt = (UPGRADE_TIER_IDS as readonly string[])
      .indexOf(rec.target_tier as string);
    if (cur >= 0 && tgt >= 0 && tgt < cur) {
      defects.push("target-tier-not-higher");
    }
    if (cur >= 0 && tgt >= 0 && tgt === cur &&
        intIn(rec.pending_count, 1,
          UPGRADE_ENTRY_LIMITS.upgrade_count_max)) {
      defects.push("same-tier-upgrade-pending");
    }
  }
  if ("billing_cycle" in rec &&
      !(UPGRADE_CYCLE_IDS as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  const activeOk = "active_section" in rec &&
    (UPGRADE_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  for (const k of ["upgrade_count", "completed_count", "pending_count"] as const) {
    if (k in rec &&
        !intIn(rec[k], UPGRADE_ENTRY_LIMITS.upgrade_count_min,
          UPGRADE_ENTRY_LIMITS.upgrade_count_max)) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (intIn(rec.upgrade_count, 0, UPGRADE_ENTRY_LIMITS.upgrade_count_max) &&
      intIn(rec.completed_count, 0, UPGRADE_ENTRY_LIMITS.upgrade_count_max) &&
      intIn(rec.pending_count, 0, UPGRADE_ENTRY_LIMITS.upgrade_count_max) &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.upgrade_count) {
    defects.push("upgrade-count-mismatch");
  }
  // 藏空态却无升级记录还启用: 空面冒充有内容拒.
  if (rec.enabled === true && rec.show_empty === false &&
      rec.upgrade_count === 0) {
    defects.push("hidden-empty-upgrade-claimed");
  }
  if ("days_until_expiry" in rec &&
      !intIn(rec.days_until_expiry,
        UPGRADE_ENTRY_LIMITS.days_until_expiry_min,
        UPGRADE_ENTRY_LIMITS.days_until_expiry_max)) {
    defects.push("days-until-expiry-out-of-range");
  }
  // 免费档无付费到期日: 倒计时冒充拒.
  if (rec.current_tier === "free" &&
      intIn(rec.days_until_expiry, 1,
        UPGRADE_ENTRY_LIMITS.days_until_expiry_max)) {
    defects.push("free-tier-expiry-countdown");
  }
  if ("upgrade_mode" in rec && rec.upgrade_mode !== "manual") {
    defects.push("upgrade-mode-not-manual");
  }
  if ("membership_in_payment" in rec &&
      rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("upgrade-not-configurable");
  }
  if ("requires_james_nod" in rec && rec.requires_james_nod !== true) {
    defects.push("james-nod-not-required-claimed");
  }
  if ("downgrade_on_expiry" in rec && rec.downgrade_on_expiry !== true) {
    defects.push("downgrade-on-expiry-not-claimed");
  }
  if ("data_retained_on_expiry" in rec &&
      rec.data_retained_on_expiry !== true) {
    defects.push("data-not-retained-on-expiry-claimed");
  }
  if ("payment_opened" in rec && rec.payment_opened !== false) {
    defects.push("payment-opened-claimed");
  }
  if ("upgrade_opened" in rec && rec.upgrade_opened !== false) {
    defects.push("upgrade-opened-claimed");
  }
  if ("delete_on_expiry" in rec && rec.delete_on_expiry !== false) {
    defects.push("delete-on-expiry-claimed");
  }
  if ("auto_charge" in rec && rec.auto_charge !== false) {
    defects.push("auto-charge-claimed");
  }
  if ("auto_upgrade" in rec && rec.auto_upgrade !== false) {
    defects.push("auto-upgrade-claimed");
  }
  if ("columns" in rec &&
      !intIn(rec.columns, UPGRADE_ENTRY_LIMITS.columns_min,
        UPGRADE_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== UPGRADE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = UPGRADE_SECTION_IDS[i];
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
            e.label_zh !== UPGRADE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e &&
            !intIn(e.badge_count, UPGRADE_ENTRY_LIMITS.badge_count_min,
              UPGRADE_ENTRY_LIMITS.badge_count_max)) {
          defects.push(`badge-count-out-of-range:${i}`);
        }
        for (const k of ["locked", "available"] as const) {
          if (k in e && typeof e[k] !== "boolean") {
            defects.push(`${k}-not-boolean:${i}`);
          }
        }
        if (typeof e.locked === "boolean" &&
            typeof e.available === "boolean" &&
            e.available === e.locked) {
          defects.push(`locked-available-mismatch:${i}`);
        }
        // 升级未开通: 确认/回执恒灰锁, 不冒充可升级/已回执.
        if ((wantId === "upgrade-confirm" || wantId === "upgrade-receipt") &&
            (e.locked !== true || e.available !== false)) {
          defects.push(`upgrade-section-not-locked:${i}`);
        }
        if (activeOk && wantId === rec.active_section &&
            (e.locked === true || e.available === false)) {
          defects.push("active-section-locked");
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
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  if ("sellable" in rec && rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  return done();
}

/** 当前默认声明: 免费档、月周期、停在升级总览、前两节可用、
 *  确认/回执灰锁、升级计数全 0. 示例数字不冒充真数,
 *  price 恒 null. */
export function currentUpgradeEntryClaim(): UpgradeEntryClaim {
  return {
    enabled: true,
    current_tier: "free",
    target_tier: "entry",
    billing_cycle: "monthly",
    active_section: "upgrade-overview",
    sections: UPGRADE_SECTION_IDS.map((id) => {
      const locked = id === "upgrade-confirm" || id === "upgrade-receipt";
      return {
        id,
        label_zh: UPGRADE_SECTION_LABELS_ZH[id],
        badge_count: 0,
        locked,
        available: !locked,
      };
    }),
    upgrade_count: 0,
    completed_count: 0,
    pending_count: 0,
    show_empty: true,
    days_until_expiry: 0,
    upgrade_mode: "manual",
    membership_in_payment: true,
    configurable: true,
    payment_opened: false,
    upgrade_opened: false,
    requires_james_nod: true,
    downgrade_on_expiry: true,
    data_retained_on_expiry: true,
    delete_on_expiry: false,
    auto_charge: false,
    auto_upgrade: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 升级入口布局: 合法且 enabled 时只排可用节 id 行 (灰锁确认/
 *  回执不冒充可点); 不合法/disabled 返回空数组 fail-closed. */
export function upgradeEntryLayout(claim: unknown): string[][] {
  if (!validateUpgradeEntryClaim(claim).ok) return [];
  const c = claim as UpgradeEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 升级入口摘要: 合法启用才出当前档/计数/未开通串, 空记录明标暂无. */
export function upgradeEntrySummary(claim: unknown): string {
  if (!validateUpgradeEntryClaim(claim).ok) return "";
  const c = claim as UpgradeEntryClaim;
  if (!c.enabled) return "";
  const count = c.upgrade_count === 0
    ? "暂无升级记录"
    : `升级${c.upgrade_count}笔`;
  return `升级入口 · 当前${c.current_tier} · ${count}` +
    " · 手动升级 · 目标档更高才算升级 · 到期降级不删 · 升级未开通";
}

/** 规划升级入口: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitUpgradeEntry(opts: {
  currentTier?: string; targetTier?: string;
  billingCycle?: string;
  activeSection?: string; columns?: number;
  daysUntilExpiry?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, purchasable: false as const, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "currentTier", "targetTier", "billingCycle",
    "activeSection", "columns",
    "daysUntilExpiry", "reducedMotion",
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
  const claim: UpgradeEntryClaim = {
    ...currentUpgradeEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.currentTier !== undefined
      ? { current_tier: opts.currentTier } : {}),
    ...(opts.targetTier !== undefined
      ? { target_tier: opts.targetTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    ...(opts.daysUntilExpiry !== undefined
      ? { days_until_expiry: opts.daysUntilExpiry } : {}),
  };
  const verdict = validateUpgradeEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: upgradeEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? upgradeEntrySummary(claim)
      : "升级入口静止（减少动态）",
  };
}
