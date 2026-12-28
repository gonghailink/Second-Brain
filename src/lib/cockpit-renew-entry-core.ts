// Cockpit renew entry core — 续费入口 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐整合进母体只连驾驶舱
// 不对外暴露; 价格与所有数值都不写死、灵活设置; price=null
// 未定价未开卖, 收款开通等 James 点头 — 收款未开通即无真实
// 订阅可续费, 示例计数不冒充真数; 手动续费、不自动扣费,
// 到期先降级, 不立刻删数据). Pure logic, no bindings, no real
// renewal / money movement. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false, sellable=0 until
// Commander acceptance / James pricing.
export const RENEW_SECTION_IDS = [
  "renew-overview", "renew-cycle", "renew-confirm", "renew-receipt",
] as const;
export type RenewSectionId = (typeof RENEW_SECTION_IDS)[number];

export const RENEW_SECTION_LABELS_ZH: Record<RenewSectionId, string> = {
  "renew-overview": "续费总览",
  "renew-cycle": "续费周期",
  "renew-confirm": "确认续费",
  "renew-receipt": "续费回执",
};

export const RENEW_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const RENEW_CYCLE_IDS = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;

export const RENEW_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  renew_count_min: 0, renew_count_max: 9999,
  days_until_expiry_min: 0, days_until_expiry_max: 366,
} as const;

export interface RenewSectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  available: boolean;
}

export interface RenewEntryClaim {
  enabled: boolean;
  current_tier: string;
  billing_cycle: string;
  active_section: string;
  sections: RenewSectionEntry[];
  renew_count: number;
  completed_count: number;
  pending_count: number;
  show_empty: boolean;
  days_until_expiry: number;
  renew_mode: string;
  membership_in_payment: boolean;
  configurable: boolean;
  payment_opened: boolean;
  renew_opened: boolean;
  requires_james_nod: boolean;
  downgrade_on_expiry: boolean;
  data_retained_on_expiry: boolean;
  delete_on_expiry: boolean;
  auto_charge: boolean;
  auto_renew: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface RenewEntryVerdict {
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
  "enabled", "current_tier", "billing_cycle", "active_section",
  "sections", "renew_count", "completed_count", "pending_count",
  "show_empty", "days_until_expiry", "renew_mode",
  "membership_in_payment",
  "configurable", "payment_opened", "renew_opened",
  "requires_james_nod", "downgrade_on_expiry",
  "data_retained_on_expiry", "delete_on_expiry", "auto_charge",
  "auto_renew", "columns", "facade_ready", "accepted",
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

/** 严格校验续费入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled/show_empty
 *  严格 boolean; current_tier 四档、billing_cycle 四周期白名单
 *  大小写敏感; active_section 四节白名单且恒未锁定可用 (锁着
 *  的节不冒充正在办); sections 恰四项顺序/中文标签钉死,
 *  badge_count 整数 0..999, locked/available 严格 boolean 且
 *  恒互斥对版, 确认续费/续费回执两节恒灰锁 (收款/续费未
 *  开通不冒充可续费真订阅/已发回执); renew/completed/
 *  pending 整数 0..9999 且已完成+待生效恒等于总数 (计数对
 *  不上拒), 藏空态时无续费记录恒不许启用冒充有内容, 免费
 *  档无付费订阅恒不许有待生效续费; renew_mode 恒
 *  manual (手动续费, 自动续费冒充拒); membership_in_
 *  payment/configurable/requires_james_nod/downgrade_on_
 *  renew/data_retained_on_expiry 恒严格 true (会员支付内
 *  衍生/数值不写死/开通等点头/到期先降级/数据保留);
 *  payment_opened/renew_opened/delete_on_expiry/auto_
 *  charge/auto_renew 恒严格 false (声称已收款/已开续费/
 *  到期即删/自动扣费/自动续费拒); columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒; facade_ready/
 *  accepted/purchasable 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateRenewEntryClaim(
  input: unknown,
): RenewEntryVerdict {
  const defects: string[] = [];
  const done = (): RenewEntryVerdict => ({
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
      !(RENEW_TIER_IDS as readonly string[]).includes(
        rec.current_tier as string)) {
    defects.push("current-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(RENEW_CYCLE_IDS as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  const activeOk = "active_section" in rec &&
    (RENEW_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  for (const k of ["renew_count", "completed_count", "pending_count"] as const) {
    if (k in rec &&
        !intIn(rec[k], RENEW_ENTRY_LIMITS.renew_count_min,
          RENEW_ENTRY_LIMITS.renew_count_max)) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (intIn(rec.renew_count, 0, RENEW_ENTRY_LIMITS.renew_count_max) &&
      intIn(rec.completed_count, 0, RENEW_ENTRY_LIMITS.renew_count_max) &&
      intIn(rec.pending_count, 0, RENEW_ENTRY_LIMITS.renew_count_max) &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.renew_count) {
    defects.push("renew-count-mismatch");
  }
  // 藏空态却无续费记录还启用: 空面冒充有内容拒.
  if (rec.enabled === true && rec.show_empty === false &&
      rec.renew_count === 0) {
    defects.push("hidden-empty-renew-claimed");
  }
  // 免费档无付费订阅: 待生效续费冒充拒.
  if (rec.current_tier === "free" &&
      intIn(rec.pending_count, 1, RENEW_ENTRY_LIMITS.renew_count_max)) {
    defects.push("free-tier-renew-pending");
  }
  if ("days_until_expiry" in rec &&
      !intIn(rec.days_until_expiry,
        RENEW_ENTRY_LIMITS.days_until_expiry_min,
        RENEW_ENTRY_LIMITS.days_until_expiry_max)) {
    defects.push("days-until-expiry-out-of-range");
  }
  // 免费档无付费到期日: 倒计时冒充拒.
  if (rec.current_tier === "free" &&
      intIn(rec.days_until_expiry, 1,
        RENEW_ENTRY_LIMITS.days_until_expiry_max)) {
    defects.push("free-tier-expiry-countdown");
  }
  if ("renew_mode" in rec && rec.renew_mode !== "manual") {
    defects.push("renew-mode-not-manual");
  }
  if ("membership_in_payment" in rec &&
      rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("renew-not-configurable");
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
  if ("renew_opened" in rec && rec.renew_opened !== false) {
    defects.push("renew-opened-claimed");
  }
  if ("delete_on_expiry" in rec && rec.delete_on_expiry !== false) {
    defects.push("delete-on-expiry-claimed");
  }
  if ("auto_charge" in rec && rec.auto_charge !== false) {
    defects.push("auto-charge-claimed");
  }
  if ("auto_renew" in rec && rec.auto_renew !== false) {
    defects.push("auto-renew-claimed");
  }
  if ("columns" in rec &&
      !intIn(rec.columns, RENEW_ENTRY_LIMITS.columns_min,
        RENEW_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== RENEW_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = RENEW_SECTION_IDS[i];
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
            e.label_zh !== RENEW_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e &&
            !intIn(e.badge_count, RENEW_ENTRY_LIMITS.badge_count_min,
              RENEW_ENTRY_LIMITS.badge_count_max)) {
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
        // 续费未开通: 确认/回执恒灰锁, 不冒充可续费/已回执.
        if ((wantId === "renew-confirm" || wantId === "renew-receipt") &&
            (e.locked !== true || e.available !== false)) {
          defects.push(`renew-section-not-locked:${i}`);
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

/** 当前默认声明: 免费档、月周期、停在续费总览、前两节可用、
 *  确认/回执灰锁、续费计数全 0. 示例数字不冒充真数,
 *  price 恒 null. */
export function currentRenewEntryClaim(): RenewEntryClaim {
  return {
    enabled: true,
    current_tier: "free",
    billing_cycle: "monthly",
    active_section: "renew-overview",
    sections: RENEW_SECTION_IDS.map((id) => {
      const locked = id === "renew-confirm" || id === "renew-receipt";
      return {
        id,
        label_zh: RENEW_SECTION_LABELS_ZH[id],
        badge_count: 0,
        locked,
        available: !locked,
      };
    }),
    renew_count: 0,
    completed_count: 0,
    pending_count: 0,
    show_empty: true,
    days_until_expiry: 0,
    renew_mode: "manual",
    membership_in_payment: true,
    configurable: true,
    payment_opened: false,
    renew_opened: false,
    requires_james_nod: true,
    downgrade_on_expiry: true,
    data_retained_on_expiry: true,
    delete_on_expiry: false,
    auto_charge: false,
    auto_renew: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 续费入口布局: 合法且 enabled 时只排可用节 id 行 (灰锁确认/
 *  回执不冒充可点); 不合法/disabled 返回空数组 fail-closed. */
export function renewEntryLayout(claim: unknown): string[][] {
  if (!validateRenewEntryClaim(claim).ok) return [];
  const c = claim as RenewEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 续费入口摘要: 合法启用才出当前档/计数/未开通串, 空记录明标暂无. */
export function renewEntrySummary(claim: unknown): string {
  if (!validateRenewEntryClaim(claim).ok) return "";
  const c = claim as RenewEntryClaim;
  if (!c.enabled) return "";
  const count = c.renew_count === 0
    ? "暂无续费记录"
    : `续费${c.renew_count}笔`;
  return `续费入口 · 当前${c.current_tier} · ${count}` +
    " · 手动续费到期降级不删 · 续费未开通";
}

/** 规划续费入口: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitRenewEntry(opts: {
  currentTier?: string; billingCycle?: string;
  activeSection?: string; columns?: number;
  daysUntilExpiry?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, purchasable: false as const, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "currentTier", "billingCycle", "activeSection", "columns",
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
  const claim: RenewEntryClaim = {
    ...currentRenewEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.currentTier !== undefined
      ? { current_tier: opts.currentTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    ...(opts.daysUntilExpiry !== undefined
      ? { days_until_expiry: opts.daysUntilExpiry } : {}),
  };
  const verdict = validateRenewEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: renewEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? renewEntrySummary(claim)
      : "续费入口静止（减少动态）",
  };
}
