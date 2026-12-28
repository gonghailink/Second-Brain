// Cockpit downgrade entry core — 降级入口 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐整合进母体只连驾驶舱
// 不对外暴露; 价格与所有数值都不写死、灵活设置; price=null
// 未定价未开卖, 收款开通等 James 点头 — 收款未开通即无真实
// 订阅可降级, 示例计数不冒充真数; 手动申请降级、不自动扣费,
// 到期先降级, 不立刻删数据). Pure logic, no bindings, no real
// downgrade / money movement. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false, sellable=0 until
// Commander acceptance / James pricing.
export const DOWNGRADE_SECTION_IDS = [
  "downgrade-overview", "downgrade-target", "downgrade-confirm", "downgrade-receipt",
] as const;
export type DowngradeSectionId = (typeof DOWNGRADE_SECTION_IDS)[number];

export const DOWNGRADE_SECTION_LABELS_ZH: Record<DowngradeSectionId, string> = {
  "downgrade-overview": "降级总览",
  "downgrade-target": "目标档位",
  "downgrade-confirm": "确认降级",
  "downgrade-receipt": "降级回执",
};

export const DOWNGRADE_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const DOWNGRADE_CYCLE_IDS = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;

export const DOWNGRADE_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  downgrade_count_min: 0, downgrade_count_max: 9999,
  days_until_expiry_min: 0, days_until_expiry_max: 366,
} as const;

export interface DowngradeSectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  available: boolean;
}

export interface DowngradeEntryClaim {
  enabled: boolean;
  current_tier: string;
  target_tier: string;
  billing_cycle: string;
  active_section: string;
  sections: DowngradeSectionEntry[];
  downgrade_count: number;
  completed_count: number;
  pending_count: number;
  show_empty: boolean;
  days_until_expiry: number;
  downgrade_mode: string;
  effective_mode: string;
  membership_in_payment: boolean;
  configurable: boolean;
  payment_opened: boolean;
  downgrade_opened: boolean;
  requires_james_nod: boolean;
  downgrade_on_expiry: boolean;
  data_retained_on_expiry: boolean;
  delete_on_expiry: boolean;
  auto_charge: boolean;
  immediate_downgrade: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  sellable: 0;
  price: number | null;
}

export interface DowngradeEntryVerdict {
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
  "sections", "downgrade_count", "completed_count", "pending_count",
  "show_empty", "days_until_expiry", "downgrade_mode", "effective_mode",
  "membership_in_payment",
  "configurable", "payment_opened", "downgrade_opened",
  "requires_james_nod", "downgrade_on_expiry",
  "data_retained_on_expiry", "delete_on_expiry", "auto_charge",
  "immediate_downgrade", "columns", "facade_ready", "accepted",
  "purchasable", "sellable", "price",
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

/** 严格校验降级入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled/show_empty
 *  严格 boolean; current_tier 四档、billing_cycle 四周期白名单
 *  大小写敏感; active_section 四节白名单且恒未锁定可用 (锁着
 *  的节不冒充正在办); sections 恰四项顺序/中文标签钉死,
 *  badge_count 整数 0..999, locked/available 严格 boolean 且
 *  恒互斥对版, 确认降级/降级回执两节恒灰锁 (收款/降级未
 *  开通不冒充可降级真订阅/已发回执); downgrade/completed/
 *  pending 整数 0..9999 且已完成+待生效恒等于总数 (计数对
 *  不上拒), 藏空态时无降级记录恒不许启用冒充有内容; downgrade_mode 恒 manual (手动申请, 自动冒充拒), effective_mode 恒 period-end (期末生效, 立即降级冒充拒); target_tier 四档白名单且恒不高于当前档, 有待生效时恒严格更低; membership_in_
 *  payment/configurable/requires_james_nod/downgrade_on_
 *  expiry/data_retained_on_expiry 恒严格 true (会员支付内
 *  衍生/数值不写死/开通等点头/到期先降级/数据保留);
 *  payment_opened/downgrade_opened/delete_on_expiry/auto_
 *  charge/immediate_downgrade 恒严格 false (声称已收款/已开降级/
 *  到期即删/自动扣费/立即降级拒); columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒; facade_ready/
 *  accepted/purchasable 恒严格 false; sellable 恒 0; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateDowngradeEntryClaim(
  input: unknown,
): DowngradeEntryVerdict {
  const defects: string[] = [];
  const done = (): DowngradeEntryVerdict => ({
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
      !(DOWNGRADE_TIER_IDS as readonly string[]).includes(
        rec.current_tier as string)) {
    defects.push("current-tier-not-allowed");
  }
  if ("target_tier" in rec &&
      !(DOWNGRADE_TIER_IDS as readonly string[]).includes(
        rec.target_tier as string)) {
    defects.push("target-tier-not-allowed");
  }
  // 目标档恒不高于当前档 (升级冒充降级拒); 有待生效降级时
  // 目标恒严格更低 (同档冒充降级拒); 免费档无更低目标,
  // 待生效恒 0.
  {
    const cur = (DOWNGRADE_TIER_IDS as readonly string[])
      .indexOf(rec.current_tier as string);
    const tgt = (DOWNGRADE_TIER_IDS as readonly string[])
      .indexOf(rec.target_tier as string);
    if (cur >= 0 && tgt >= 0 && tgt > cur) {
      defects.push("target-tier-not-lower");
    }
    if (cur >= 0 && tgt >= 0 && tgt === cur &&
        intIn(rec.pending_count, 1,
          DOWNGRADE_ENTRY_LIMITS.downgrade_count_max)) {
      defects.push("same-tier-downgrade-pending");
    }
  }
  if ("billing_cycle" in rec &&
      !(DOWNGRADE_CYCLE_IDS as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  const activeOk = "active_section" in rec &&
    (DOWNGRADE_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  for (const k of ["downgrade_count", "completed_count", "pending_count"] as const) {
    if (k in rec &&
        !intIn(rec[k], DOWNGRADE_ENTRY_LIMITS.downgrade_count_min,
          DOWNGRADE_ENTRY_LIMITS.downgrade_count_max)) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (intIn(rec.downgrade_count, 0, DOWNGRADE_ENTRY_LIMITS.downgrade_count_max) &&
      intIn(rec.completed_count, 0, DOWNGRADE_ENTRY_LIMITS.downgrade_count_max) &&
      intIn(rec.pending_count, 0, DOWNGRADE_ENTRY_LIMITS.downgrade_count_max) &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.downgrade_count) {
    defects.push("downgrade-count-mismatch");
  }
  // 藏空态却无降级记录还启用: 空面冒充有内容拒.
  if (rec.enabled === true && rec.show_empty === false &&
      rec.downgrade_count === 0) {
    defects.push("hidden-empty-downgrade-claimed");
  }
  if ("days_until_expiry" in rec &&
      !intIn(rec.days_until_expiry,
        DOWNGRADE_ENTRY_LIMITS.days_until_expiry_min,
        DOWNGRADE_ENTRY_LIMITS.days_until_expiry_max)) {
    defects.push("days-until-expiry-out-of-range");
  }
  // 免费档无付费到期日: 倒计时冒充拒.
  if (rec.current_tier === "free" &&
      intIn(rec.days_until_expiry, 1,
        DOWNGRADE_ENTRY_LIMITS.days_until_expiry_max)) {
    defects.push("free-tier-expiry-countdown");
  }
  if ("downgrade_mode" in rec && rec.downgrade_mode !== "manual") {
    defects.push("downgrade-mode-not-manual");
  }
  if ("effective_mode" in rec && rec.effective_mode !== "period-end") {
    defects.push("effective-mode-not-period-end");
  }
  if ("membership_in_payment" in rec &&
      rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("downgrade-not-configurable");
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
  if ("downgrade_opened" in rec && rec.downgrade_opened !== false) {
    defects.push("downgrade-opened-claimed");
  }
  if ("delete_on_expiry" in rec && rec.delete_on_expiry !== false) {
    defects.push("delete-on-expiry-claimed");
  }
  if ("auto_charge" in rec && rec.auto_charge !== false) {
    defects.push("auto-charge-claimed");
  }
  if ("immediate_downgrade" in rec && rec.immediate_downgrade !== false) {
    defects.push("auto-downgrade-claimed");
  }
  if ("columns" in rec &&
      !intIn(rec.columns, DOWNGRADE_ENTRY_LIMITS.columns_min,
        DOWNGRADE_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== DOWNGRADE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = DOWNGRADE_SECTION_IDS[i];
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
            e.label_zh !== DOWNGRADE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e &&
            !intIn(e.badge_count, DOWNGRADE_ENTRY_LIMITS.badge_count_min,
              DOWNGRADE_ENTRY_LIMITS.badge_count_max)) {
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
        // 降级未开通: 确认/回执恒灰锁, 不冒充可降级/已回执.
        if ((wantId === "downgrade-confirm" || wantId === "downgrade-receipt") &&
            (e.locked !== true || e.available !== false)) {
          defects.push(`downgrade-section-not-locked:${i}`);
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
  if (rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 入门档目标免费档、月周期、停在降级总览、前两节可用、
 *  确认/回执灰锁、降级计数全 0. 示例数字不冒充真数,
 *  price 恒 null. */
export function currentDowngradeEntryClaim(): DowngradeEntryClaim {
  return {
    enabled: true,
    current_tier: "entry",
    target_tier: "free",
    billing_cycle: "monthly",
    active_section: "downgrade-overview",
    sections: DOWNGRADE_SECTION_IDS.map((id) => {
      const locked = id === "downgrade-confirm" || id === "downgrade-receipt";
      return {
        id,
        label_zh: DOWNGRADE_SECTION_LABELS_ZH[id],
        badge_count: 0,
        locked,
        available: !locked,
      };
    }),
    downgrade_count: 0,
    completed_count: 0,
    pending_count: 0,
    show_empty: true,
    days_until_expiry: 0,
    downgrade_mode: "manual",
    effective_mode: "period-end",
    membership_in_payment: true,
    configurable: true,
    payment_opened: false,
    downgrade_opened: false,
    requires_james_nod: true,
    downgrade_on_expiry: true,
    data_retained_on_expiry: true,
    delete_on_expiry: false,
    auto_charge: false,
    immediate_downgrade: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    sellable: 0,
    price: null,
  };
}

/** 降级入口布局: 合法且 enabled 时只排可用节 id 行 (灰锁确认/
 *  回执不冒充可点); 不合法/disabled 返回空数组 fail-closed. */
export function downgradeEntryLayout(claim: unknown): string[][] {
  if (!validateDowngradeEntryClaim(claim).ok) return [];
  const c = claim as DowngradeEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 降级入口摘要: 合法启用才出当前档/计数/未开通串, 空记录明标暂无. */
export function downgradeEntrySummary(claim: unknown): string {
  if (!validateDowngradeEntryClaim(claim).ok) return "";
  const c = claim as DowngradeEntryClaim;
  if (!c.enabled) return "";
  const count = c.downgrade_count === 0
    ? "暂无降级记录"
    : `降级${c.downgrade_count}笔`;
  return `降级入口 · 当前${c.current_tier} · ${count}` +
    " · 手动申请 · 期末生效 · 目标档更低才算降级 · 数据保留不删 · 降级未开通";
}

/** 规划降级入口: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitDowngradeEntry(opts: {
  currentTier?: string; targetTier?: string;
  billingCycle?: string;
  activeSection?: string; columns?: number;
  daysUntilExpiry?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, sellable: 0 as const, price: null });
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
  const claim: DowngradeEntryClaim = {
    ...currentDowngradeEntryClaim(),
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
  const verdict = validateDowngradeEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: downgradeEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? downgradeEntrySummary(claim)
      : "降级入口静止（减少动态）",
  };
}
