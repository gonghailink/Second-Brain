// Cockpit payment entry core — 支付入口层 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐整合进母体只连
// 驾驶舱不对外暴露; 四档月/三月/半年/年付先收未来钱, 价格与
// 所有数值都不写死、灵活设置; price=null 未定价未开卖, 收款
// 开通等 James 点头). Pure logic, no bindings, no checkout.
// Facade is NOT finished: facade_ready pinned strictly false —
// 未完成不冒充. accepted=false, price=null, purchasable=false, sellable=0
// until Commander acceptance / James pricing. Not deployed.
export const PAYMENT_STEP_IDS = [
  "choose-plan", "confirm-cycle", "pay", "activate-membership",
] as const;
export type PaymentStepId = (typeof PAYMENT_STEP_IDS)[number];

export const PAYMENT_STEP_LABELS_ZH: Record<PaymentStepId, string> = {
  "choose-plan": "选择套餐",
  "confirm-cycle": "确认周期",
  "pay": "支付",
  "activate-membership": "开通会员",
};

export const PAYMENT_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const PAYMENT_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;

export const PAYMENT_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
} as const;

export interface PaymentStepEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  available: boolean;
}

export interface PaymentEntryClaim {
  enabled: boolean;
  active_step: string;
  steps: PaymentStepEntry[];
  selected_tier: string;
  billing_cycle: string;
  membership_in_payment: boolean;
  configurable: boolean;
  checkout_open: boolean;
  auto_renew: boolean;
  card_details_in_chat: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface PaymentEntryVerdict {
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
  "enabled", "active_step", "steps", "selected_tier",
  "billing_cycle", "membership_in_payment", "configurable",
  "checkout_open", "auto_renew", "card_details_in_chat",
  "columns", "facade_ready", "accepted", "purchasable", "price",
  "sellable",
]);
const ENTRY_KEYS = new Set([
  "id", "label_zh", "badge_count", "available",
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

/** 严格校验支付入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled 严格
 *  boolean; active_step 四步白名单且恒可用 (灰置步不冒充正在
 *  支付); steps 恰四项顺序/中文标签钉死, badge_count 整数
 *  0..999, available 严格 boolean, 支付/开通两步恒不可用
 *  (未开卖不冒充能收款); selected_tier 四档白名单;
 *  billing_cycle 四周期白名单; membership_in_payment 恒严格
 *  true (会员在支付系统内衍生, 声称独立外露拒); configurable
 *  恒严格 true (价格数值不写死); checkout_open/auto_renew/
 *  card_details_in_chat 恒严格 false (收款未开通/未开卖自动
 *  续费/卡信息进聊天冒充拒); columns 整数 1..4; 字符串数/
 *  NaN/Infinity/boolean 冒充数拒; facade_ready/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed. */
export function validatePaymentEntryClaim(
  input: unknown,
): PaymentEntryVerdict {
  const defects: string[] = [];
  const done = (): PaymentEntryVerdict => ({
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
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const activeOk = "active_step" in rec &&
    (PAYMENT_STEP_IDS as readonly string[]).includes(
      rec.active_step as string);
  if ("active_step" in rec && !activeOk) {
    defects.push("active-step-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(PAYMENT_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(PAYMENT_BILLING_CYCLES as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  if ("membership_in_payment" in rec &&
      rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("not-configurable");
  }
  if ("checkout_open" in rec && rec.checkout_open !== false) {
    defects.push("checkout-claimed-open");
  }
  if ("auto_renew" in rec && rec.auto_renew !== false) {
    defects.push("auto-renew-claimed");
  }
  if ("card_details_in_chat" in rec &&
      rec.card_details_in_chat !== false) {
    defects.push("card-details-in-chat-claimed");
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < PAYMENT_ENTRY_LIMITS.columns_min ||
        v > PAYMENT_ENTRY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("steps" in rec) {
    const steps = rec.steps;
    if (!Array.isArray(steps) || steps.length !== PAYMENT_STEP_IDS.length) {
      defects.push("steps-not-four");
    } else {
      steps.forEach((entry, i) => {
        const wantId = PAYMENT_STEP_IDS[i];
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
            e.label_zh !== PAYMENT_STEP_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < PAYMENT_ENTRY_LIMITS.badge_count_min ||
              v > PAYMENT_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if ((wantId === "pay" || wantId === "activate-membership") &&
            e.available === true) {
          defects.push(`step-claimed-available:${wantId}`);
        }
        if (activeOk && wantId === rec.active_step &&
            e.available !== true) {
          defects.push("active-step-unavailable");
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

/** 当前默认声明: 选套餐/确认周期可看、支付/开通灰置、免费档、
 *  年付周期、两列. 示例数字不冒充真数, badge 恒 0 起, price
 *  恒 null, 收款未开通. */
export function currentPaymentEntryClaim(): PaymentEntryClaim {
  return {
    enabled: true,
    active_step: "choose-plan",
    steps: PAYMENT_STEP_IDS.map((id) => ({
      id,
      label_zh: PAYMENT_STEP_LABELS_ZH[id],
      badge_count: 0,
      available: id === "choose-plan" || id === "confirm-cycle",
    })),
    selected_tier: "free",
    billing_cycle: "annual",
    membership_in_payment: true,
    configurable: true,
    checkout_open: false,
    auto_renew: false,
    card_details_in_chat: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 支付入口布局: 合法且 enabled 时只排可用步按列切分 (灰置步
 *  不冒充可点); 不合法/disabled 返回空数组 fail-closed. */
export function paymentEntryLayout(claim: unknown): string[][] {
  if (!validatePaymentEntryClaim(claim).ok) return [];
  const c = claim as PaymentEntryClaim;
  if (!c.enabled) return [];
  const ids = c.steps.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 支付入口摘要: 合法启用才出档位/周期串且明标未开卖, 非法/
 *  disabled 空串. */
export function paymentEntrySummary(claim: unknown): string {
  if (!validatePaymentEntryClaim(claim).ok) return "";
  const c = claim as PaymentEntryClaim;
  if (!c.enabled) return "";
  return `支付入口 · ${c.selected_tier} · ${c.billing_cycle}` +
    " · 未定价未开卖";
}

/** 规划支付入口: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null, 不开收款. */
export function planCockpitPaymentEntry(opts: {
  selectedTier?: string; billingCycle?: string; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, purchasable: false as const, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "columns", "reducedMotion",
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
  const claim: PaymentEntryClaim = {
    ...currentPaymentEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validatePaymentEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: paymentEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? paymentEntrySummary(claim)
      : "支付入口静止（减少动态）",
  };
}
