// Cockpit proration entry core — 补差价入口 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐整合进母体只连驾驶舱
// 不对外暴露; 价格与所有数值都不写死、灵活设置; price=null
// 未定价未开卖, 收款开通等 James 点头 — 收款未开通即无真实
// 订阅可补差价, 金额恒 0 示例不冒充真数; 补差价只适用于升档/
// 拉长周期, 手动确认、不自动扣费、不立即收费, 到期先降级,
// 不立刻删数据). 与 cycle-change/upgrade-entry 分工: 那两核管
// 变更方向, 本核只管补差价入口面 (明细/确认/回执灰锁).
// Pure logic, no bindings, no real proration / money movement.
// Facade is NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false, sellable=0 until
// Commander acceptance / James pricing.
export const PRORATION_ENTRY_SECTION_IDS = [
  "proration-overview", "proration-detail", "proration-confirm", "proration-receipt",
] as const;
export type ProrationEntrySectionId = (typeof PRORATION_ENTRY_SECTION_IDS)[number];

export const PRORATION_ENTRY_SECTION_LABELS_ZH: Record<ProrationEntrySectionId, string> = {
  "proration-overview": "补差价总览",
  "proration-detail": "补差价明细",
  "proration-confirm": "确认补差价",
  "proration-receipt": "补差价回执",
};

export const PRORATION_ENTRY_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PRORATION_ENTRY_CYCLE_IDS = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const PRORATION_ENTRY_KIND_IDS = [
  "none", "upgrade", "longer-cycle", "upgrade-and-longer",
] as const;

export const PRORATION_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  proration_count_min: 0, proration_count_max: 9999,
  days_until_expiry_min: 0, days_until_expiry_max: 366,
  period_days_min: 1, period_days_max: 366,
  amount_cents_min: 0, amount_cents_max: 0,
} as const;

export interface ProrationEntrySectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  available: boolean;
}

export interface ProrationEntryClaim {
  enabled: boolean;
  current_tier: string;
  target_tier: string;
  current_cycle: string;
  target_cycle: string;
  proration_kind: string;
  effective_mode: string;
  active_section: string;
  sections: ProrationEntrySectionEntry[];
  proration_count: number;
  completed_count: number;
  pending_count: number;
  show_empty: boolean;
  days_until_expiry: number;
  target_cycle_months: number;
  period_days: number;
  amount_cents: number;
  credit_cents: number;
  charge_cents: number;
  membership_in_payment: boolean;
  configurable: boolean;
  payment_opened: boolean;
  proration_opened: boolean;
  requires_james_nod: boolean;
  downgrade_on_expiry: boolean;
  data_retained_on_proration: boolean;
  delete_on_proration: boolean;
  auto_charge: boolean;
  auto_proration: boolean;
  refund_opened: boolean;
  immediate_charge: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  sellable: 0;
  price: number | null;
}

export interface ProrationEntryVerdict {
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
  "enabled", "current_tier", "target_tier", "current_cycle",
  "target_cycle", "proration_kind", "effective_mode", "active_section",
  "sections", "proration_count", "completed_count", "pending_count",
  "show_empty", "days_until_expiry", "target_cycle_months", "period_days",
  "amount_cents", "credit_cents", "charge_cents", "membership_in_payment",
  "configurable", "payment_opened", "proration_opened",
  "requires_james_nod", "downgrade_on_expiry",
  "data_retained_on_proration", "delete_on_proration", "auto_charge",
  "auto_proration", "refund_opened", "immediate_charge", "columns", "facade_ready", "accepted",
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
    if (Object.getOwnPropertySymbols(rec).length > 0) {
      defects.push(`${prefix}symbol-key`);
      break;
    }
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}

/** 严格校验补差价声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/show_empty 严格 boolean; current/target_tier 四档、
 *  current/target_cycle 四周期、proration_kind 四类白名单大小写
 *  敏感且方向恒对版 (longer 补差价明细更长、shorter 更短、none 同周期; 目标档恒等于当前档, 升降档冒充补差价拒), 有待生效
 *  变更时 kind 恒非 none; effective_mode 对版 (有补差价恒 manual-confirm 手动确认、none 恒 none); amount/credit/charge_cents 未定价恒 0; days_until_expiry 不超 period_days;
 *  active_section 四节白名单且恒未锁定可用; sections 恰四项
 *  顺序/中文标签钉死, badge_count 整数 0..999, locked/
 *  available 严格 boolean 且恒互斥, 确认补差价/补差价回执恒灰锁
 *  (未开通不冒充可变更/已发回执); change/completed/pending
 *  整数 0..9999 且已完成+待生效恒等于总数, 藏空态无记录恒
 *  不许启用冒充有内容; 免费档恒无到期倒计时;
 *  membership_in_payment/configurable/requires_james_nod/
 *  downgrade_on_expiry/data_retained_on_proration 恒严格 true;
 *  payment_opened/proration_opened/delete_on_proration/auto_charge/
 *  auto_proration 恒严格 false; columns 整数 1..4; 字符串数/
 *  NaN/Infinity/boolean 冒充数拒; facade_ready/accepted/
 *  purchasable 恒严格 false; sellable 恒严格 0; price 恒 null. Fail-closed. */
export function validateProrationEntryClaim(
  input: unknown,
): ProrationEntryVerdict {
  const defects: string[] = [];
  const done = (): ProrationEntryVerdict => ({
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
  const tiers = PRORATION_ENTRY_TIER_IDS as readonly string[];
  const cycles = PRORATION_ENTRY_CYCLE_IDS as readonly string[];
  for (const k of ["current_tier", "target_tier"] as const) {
    if (k in rec && !tiers.includes(rec[k] as string)) {
      defects.push(`${k.replaceAll("_", "-")}-not-allowed`);
    }
  }
  for (const k of ["current_cycle", "target_cycle"] as const) {
    if (k in rec && !cycles.includes(rec[k] as string)) {
      defects.push(`${k.replaceAll("_", "-")}-not-allowed`);
    }
  }
  if ("proration_kind" in rec &&
      !(PRORATION_ENTRY_KIND_IDS as readonly string[]).includes(
        rec.proration_kind as string)) {
    defects.push("proration-kind-not-allowed");
  }
  // 种类对版: kind 必须与档/周期差一致, 冒充种类拒;
  // 降档/缩短周期不适用补差价, kind 恒 none 且无待处理.
  {
    const cur = tiers.indexOf(rec.current_tier as string);
    const tgt = tiers.indexOf(rec.target_tier as string);
    const curC = cycles.indexOf(rec.current_cycle as string);
    const tgtC = cycles.indexOf(rec.target_cycle as string);
    if (cur >= 0 && tgt >= 0 && curC >= 0 && tgtC >= 0) {
      const up = tgt > cur;
      const longer = tgtC > curC;
      const want = up && longer ? "upgrade-and-longer"
        : up ? "upgrade" : longer ? "longer-cycle" : "none";
      if (rec.proration_kind !== want) {
        defects.push("proration-kind-mismatch");
      }
      if ((tgt < cur || tgtC < curC) && rec.proration_kind !== "none") {
        defects.push("proration-not-applicable");
      }
      const wantMode = want === "none" ? "none" : "manual-confirm";
      if ("effective_mode" in rec && rec.effective_mode !== wantMode) {
        defects.push("effective-mode-mismatch");
      }
      if (want === "none" &&
          intIn(rec.pending_count, 1, PRORATION_ENTRY_LIMITS.proration_count_max)) {
        defects.push("no-proration-pending-claimed");
      }
      if (cur === 0 &&
          intIn(rec.pending_count, 1, PRORATION_ENTRY_LIMITS.proration_count_max)) {
        defects.push("free-tier-proration-pending");
      }
    } else if ("effective_mode" in rec &&
        !["manual-confirm", "none"].includes(
          rec.effective_mode as string)) {
      defects.push("effective-mode-not-allowed");
    }
  }
  const activeOk = "active_section" in rec &&
    (PRORATION_ENTRY_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  for (const k of ["proration_count", "completed_count", "pending_count"] as const) {
    if (k in rec &&
        !intIn(rec[k], PRORATION_ENTRY_LIMITS.proration_count_min,
          PRORATION_ENTRY_LIMITS.proration_count_max)) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (intIn(rec.proration_count, 0, PRORATION_ENTRY_LIMITS.proration_count_max) &&
      intIn(rec.completed_count, 0, PRORATION_ENTRY_LIMITS.proration_count_max) &&
      intIn(rec.pending_count, 0, PRORATION_ENTRY_LIMITS.proration_count_max) &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.proration_count) {
    defects.push("proration-count-mismatch");
  }
  if (rec.enabled === true && rec.show_empty === false &&
      rec.proration_count === 0) {
    defects.push("hidden-empty-proration-claimed");
  }
  if ("days_until_expiry" in rec &&
      !intIn(rec.days_until_expiry,
        PRORATION_ENTRY_LIMITS.days_until_expiry_min,
        PRORATION_ENTRY_LIMITS.days_until_expiry_max)) {
    defects.push("days-until-expiry-out-of-range");
  }
  if (rec.current_tier === "free" &&
      intIn(rec.days_until_expiry, 1,
        PRORATION_ENTRY_LIMITS.days_until_expiry_max)) {
    defects.push("free-tier-expiry-countdown");
  }
  {
    const months: Record<string, number> = {
      monthly: 1, quarterly: 3, semiannual: 6, annual: 12,
    };
    if ("target_cycle_months" in rec &&
        rec.target_cycle_months !== months[rec.target_cycle as string]) {
      defects.push("target-cycle-months-mismatch");
    }
  }
  if ("period_days" in rec &&
      !intIn(rec.period_days, PRORATION_ENTRY_LIMITS.period_days_min,
        PRORATION_ENTRY_LIMITS.period_days_max)) {
    defects.push("period-days-out-of-range");
  }
  if (intIn(rec.days_until_expiry, 0,
        PRORATION_ENTRY_LIMITS.days_until_expiry_max) &&
      intIn(rec.period_days, PRORATION_ENTRY_LIMITS.period_days_min,
        PRORATION_ENTRY_LIMITS.period_days_max) &&
      (rec.days_until_expiry as number) > (rec.period_days as number)) {
    defects.push("days-until-expiry-exceeds-period");
  }
  for (const k of ["amount_cents", "credit_cents", "charge_cents"] as const) {
    if (k in rec && rec[k] !== 0) {
      defects.push(`${k.replaceAll("_", "-")}-claimed`);
    }
  }
  const pinnedTrue: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "proration-entry-not-configurable"],
    ["requires_james_nod", "james-nod-not-required-claimed"],
    ["downgrade_on_expiry", "downgrade-on-expiry-not-claimed"],
    ["data_retained_on_proration", "data-not-retained-on-proration-entry-claimed"],
  ];
  for (const [k, d] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(d);
  }
  const pinnedFalse: Array<[string, string]> = [
    ["payment_opened", "payment-opened-claimed"],
    ["proration_opened", "proration-entry-opened-claimed"],
    ["delete_on_proration", "delete-on-proration-entry-claimed"],
    ["auto_charge", "auto-charge-claimed"],
    ["auto_proration", "auto-proration-entry-claimed"],
    ["refund_opened", "refund-opened-claimed"],
    ["immediate_charge", "immediate-charge-claimed"],
    ["facade_ready", "facade-claimed-ready"],
    ["accepted", "accepted-claimed"],
    ["purchasable", "purchasable-claimed"],
  ];
  for (const [k, d] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(d);
  }
  if ("columns" in rec &&
      !intIn(rec.columns, PRORATION_ENTRY_LIMITS.columns_min,
        PRORATION_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== PRORATION_ENTRY_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = PRORATION_ENTRY_SECTION_IDS[i];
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
            e.label_zh !== PRORATION_ENTRY_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e &&
            !intIn(e.badge_count, PRORATION_ENTRY_LIMITS.badge_count_min,
              PRORATION_ENTRY_LIMITS.badge_count_max)) {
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
        if ((wantId === "proration-confirm" || wantId === "proration-receipt") &&
            (e.locked !== true || e.available !== false)) {
          defects.push(`proration-section-not-locked:${i}`);
        }
        if (activeOk && wantId === rec.active_section &&
            (e.locked === true || e.available === false)) {
          defects.push("active-section-locked");
        }
      });
    }
  }
  if (rec.sellable !== 0) {
    defects.push("sellable-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 免费档月周期、无变更、停在补差价总览、
 *  前两节可用、确认/回执灰锁、补差价计数全 0. */
export function currentProrationEntryClaim(): ProrationEntryClaim {
  return {
    enabled: true,
    current_tier: "free",
    target_tier: "free",
    current_cycle: "monthly",
    target_cycle: "monthly",
    proration_kind: "none",
    effective_mode: "none",
    active_section: "proration-overview",
    sections: PRORATION_ENTRY_SECTION_IDS.map((id) => {
      const locked = id === "proration-confirm" || id === "proration-receipt";
      return {
        id,
        label_zh: PRORATION_ENTRY_SECTION_LABELS_ZH[id],
        badge_count: 0,
        locked,
        available: !locked,
      };
    }),
    proration_count: 0,
    completed_count: 0,
    pending_count: 0,
    show_empty: true,
    days_until_expiry: 0,
    target_cycle_months: 1,
    period_days: 30,
    amount_cents: 0,
    credit_cents: 0,
    charge_cents: 0,
    membership_in_payment: true,
    configurable: true,
    payment_opened: false,
    proration_opened: false,
    requires_james_nod: true,
    downgrade_on_expiry: true,
    data_retained_on_proration: true,
    delete_on_proration: false,
    auto_charge: false,
    auto_proration: false,
    refund_opened: false,
    immediate_charge: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    sellable: 0,
    price: null,
  };
}

/** 补差价布局: 合法且 enabled 时只排可用节; 否则空. */
export function prorationEntryLayout(claim: unknown): string[][] {
  if (!validateProrationEntryClaim(claim).ok) return [];
  const c = claim as ProrationEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 补差价摘要: 合法启用才出, 空记录明标暂无. */
export function prorationEntrySummary(claim: unknown): string {
  if (!validateProrationEntryClaim(claim).ok) return "";
  const c = claim as ProrationEntryClaim;
  if (!c.enabled) return "";
  const count = c.proration_count === 0
    ? "暂无补差价记录"
    : `补差价${c.proration_count}笔`;
  return `补差价 · 当前${c.current_tier} · ${count}` +
    " · 升档/拉长才补差价 · 手动确认 · 金额未定价恒0 · 数据保留不删 · 补差价未开通";
}

/** 规划补差价: opts 精确键集严格校验, kind/mode 由档周期
 *  差自动对版, reducedMotion 关面. 非法 ok=false, price null. */
export function planCockpitProrationEntry(opts: {
  currentTier?: string; targetTier?: string;
  currentCycle?: string; targetCycle?: string;
  activeSection?: string; columns?: number;
  daysUntilExpiry?: number; periodDays?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, sellable: 0 as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "currentTier", "targetTier", "currentCycle", "targetCycle",
    "activeSection", "columns", "daysUntilExpiry", "periodDays", "reducedMotion",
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
  const base = currentProrationEntryClaim();
  const currentTier = opts.currentTier ?? base.current_tier;
  const targetTier = opts.targetTier ?? currentTier;
  const currentCycle = opts.currentCycle ?? base.current_cycle;
  const targetCycle = opts.targetCycle ?? currentCycle;
  const tiers = PRORATION_ENTRY_TIER_IDS as readonly string[];
  const cycles = PRORATION_ENTRY_CYCLE_IDS as readonly string[];
  const up = tiers.indexOf(targetTier) > tiers.indexOf(currentTier);
  const longer = cycles.indexOf(targetCycle) > cycles.indexOf(currentCycle);
  const kind = up && longer ? "upgrade-and-longer"
    : up ? "upgrade" : longer ? "longer-cycle" : "none";
  const claim: ProrationEntryClaim = {
    ...base,
    enabled: !(opts.reducedMotion ?? false),
    current_tier: currentTier,
    target_tier: targetTier,
    current_cycle: currentCycle,
    target_cycle: targetCycle,
    target_cycle_months: [1, 3, 6, 12][cycles.indexOf(targetCycle)] ?? 0,
    proration_kind: kind,
    effective_mode: kind === "none" ? "none" : "manual-confirm",
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    ...(opts.daysUntilExpiry !== undefined
      ? { days_until_expiry: opts.daysUntilExpiry } : {}),
    ...(opts.periodDays !== undefined
      ? { period_days: opts.periodDays } : {}),
  };
  const verdict = validateProrationEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: prorationEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? prorationEntrySummary(claim)
      : "补差价静止（减少动态）",
  };
}
