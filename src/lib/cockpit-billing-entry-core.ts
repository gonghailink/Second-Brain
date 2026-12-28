// Cockpit billing entry core — 账单/支付入口 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐整合进母体只连驾驶舱
// 不对外暴露; 四档免费/入门/中级/高级, 月/三月/半年/年付先收
// 未来钱; 价格与所有数值都不写死、灵活设置; price=null 未定价
// 未开卖, 收款开通等 James 点头). Pure logic, no bindings, no
// real payment. Facade is NOT finished: facade_ready pinned
// strictly false — 未完成不冒充. accepted=false, price=null,
// purchasable=false, sellable=0 until Commander acceptance / James pricing.
export const BILLING_STEP_IDS = [
  "choose-plan", "confirm-cycle", "pay", "activate",
] as const;
export type BillingStepId = (typeof BILLING_STEP_IDS)[number];

export const BILLING_STEP_LABELS_ZH: Record<BillingStepId, string> = {
  "choose-plan": "选择套餐",
  "confirm-cycle": "确认周期",
  "pay": "支付确认",
  "activate": "开通会员",
};

export const BILLING_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;

export const BILLING_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  invoice_count_min: 0, invoice_count_max: 9999,
} as const;

export interface BillingStepEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  available: boolean;
}

export interface BillingEntryClaim {
  enabled: boolean;
  current_tier: string;
  billing_cycle: string;
  active_step: string;
  steps: BillingStepEntry[];
  invoice_count: number;
  show_invoice: boolean;
  membership_in_payment: boolean;
  configurable: boolean;
  payment_opened: boolean;
  requires_james_nod: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  sellable: 0;
  price: number | null;
}

export interface BillingEntryVerdict {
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
  "enabled", "current_tier", "billing_cycle", "active_step", "steps",
  "invoice_count", "show_invoice", "membership_in_payment",
  "configurable", "payment_opened", "requires_james_nod", "columns",
  "facade_ready", "accepted", "purchasable", "sellable", "price",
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

/** 严格校验账单入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled/show_invoice
 *  严格 boolean; current_tier 四档、billing_cycle 四周期白名单
 *  大小写敏感; active_step 四步白名单且恒未锁定可用 (锁着的步
 *  不冒充正在办); steps 恰四项顺序/中文标签钉死, badge_count
 *  整数 0..999, locked/available 严格 boolean 且恒互斥对版,
 *  支付/开通两步恒灰锁 (收款未开通不冒充可付); invoice_count
 *  整数 0..9999, 藏发票时恒 0; membership_in_payment/configurable
 *  /requires_james_nod 恒严格 true (会员支付内衍生/数值不写死/
 *  收款开通等点头, 声称已开拒); payment_opened 恒严格 false;
 *  columns 整数 1..4; 字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false; sellable 恒 0;
 *  price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateBillingEntryClaim(
  input: unknown,
): BillingEntryVerdict {
  const defects: string[] = [];
  const done = (): BillingEntryVerdict => ({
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
  for (const k of ["enabled", "show_invoice"] as const) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("current_tier" in rec &&
      !(BILLING_TIER_IDS as readonly string[]).includes(
        rec.current_tier as string)) {
    defects.push("current-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(BILLING_CYCLES as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  const activeOk = "active_step" in rec &&
    (BILLING_STEP_IDS as readonly string[]).includes(
      rec.active_step as string);
  if ("active_step" in rec && !activeOk) {
    defects.push("active-step-not-allowed");
  }
  if ("invoice_count" in rec &&
      !intIn(rec.invoice_count, BILLING_ENTRY_LIMITS.invoice_count_min,
        BILLING_ENTRY_LIMITS.invoice_count_max)) {
    defects.push("invoice-count-out-of-range");
  }
  if (rec.show_invoice === false && isFiniteNumber(rec.invoice_count) &&
      rec.invoice_count !== 0) {
    defects.push("hidden-invoice-count-claimed");
  }
  if ("membership_in_payment" in rec &&
      rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("billing-not-configurable");
  }
  if ("requires_james_nod" in rec && rec.requires_james_nod !== true) {
    defects.push("james-nod-not-required-claimed");
  }
  if ("payment_opened" in rec && rec.payment_opened !== false) {
    defects.push("payment-opened-claimed");
  }
  if ("columns" in rec &&
      !intIn(rec.columns, BILLING_ENTRY_LIMITS.columns_min,
        BILLING_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("steps" in rec) {
    const steps = rec.steps;
    if (!Array.isArray(steps) || steps.length !== BILLING_STEP_IDS.length) {
      defects.push("steps-not-four");
    } else {
      steps.forEach((entry, i) => {
        const wantId = BILLING_STEP_IDS[i];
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
            e.label_zh !== BILLING_STEP_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e &&
            !intIn(e.badge_count, BILLING_ENTRY_LIMITS.badge_count_min,
              BILLING_ENTRY_LIMITS.badge_count_max)) {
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
        // 收款未开通: 支付/开通恒灰锁不可用, 不冒充可付可开通.
        if ((wantId === "pay" || wantId === "activate") &&
            (e.locked !== true || e.available !== false)) {
          defects.push(`payment-step-not-locked:${i}`);
        }
        if (activeOk && wantId === rec.active_step &&
            (e.locked === true || e.available === false)) {
          defects.push("active-step-locked");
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

/** 当前默认声明: 免费档、年付、停在选套餐步、前两步可用、
 *  支付/开通灰锁、发票 0. 示例数字不冒充真数, price 恒 null. */
export function currentBillingEntryClaim(): BillingEntryClaim {
  return {
    enabled: true,
    current_tier: "free",
    billing_cycle: "annual",
    active_step: "choose-plan",
    steps: BILLING_STEP_IDS.map((id) => {
      const locked = id === "pay" || id === "activate";
      return {
        id,
        label_zh: BILLING_STEP_LABELS_ZH[id],
        badge_count: 0,
        locked,
        available: !locked,
      };
    }),
    invoice_count: 0,
    show_invoice: true,
    membership_in_payment: true,
    configurable: true,
    payment_opened: false,
    requires_james_nod: true,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    sellable: 0,
    price: null,
  };
}

/** 账单入口布局: 合法且 enabled 时只排可用步 id 行 (灰锁步
 *  不冒充可点); 不合法/disabled 返回空数组 fail-closed. */
export function billingEntryLayout(claim: unknown): string[][] {
  if (!validateBillingEntryClaim(claim).ok) return [];
  const c = claim as BillingEntryClaim;
  if (!c.enabled) return [];
  const ids = c.steps.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 账单入口摘要: 合法启用才出当前档/周期/未开通串. */
export function billingEntrySummary(claim: unknown): string {
  if (!validateBillingEntryClaim(claim).ok) return "";
  const c = claim as BillingEntryClaim;
  if (!c.enabled) return "";
  return `账单入口 · 当前${c.current_tier} · ${c.billing_cycle}` +
    " · 收款未开通";
}

/** 规划账单入口: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null, sellable 恒 0. */
export function planCockpitBillingEntry(opts: {
  currentTier?: string; billingCycle?: string; activeStep?: string;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const,
      sellable: 0 as const, purchasable: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "currentTier", "billingCycle", "activeStep", "columns",
    "reducedMotion",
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
  const claim: BillingEntryClaim = {
    ...currentBillingEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.currentTier !== undefined
      ? { current_tier: opts.currentTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.activeStep !== undefined
      ? { active_step: opts.activeStep } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateBillingEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: billingEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? billingEntrySummary(claim)
      : "账单入口静止（减少动态）",
  };
}
