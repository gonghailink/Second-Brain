// Cockpit checkout entry core — 结账入口层 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐只连驾驶舱; 四档
// 月/三月/半年/年付, 价格与数值不写死; price=null 未定价未
// 开卖, 收款开通等 James 点头). Pure logic, no bindings, no
// real checkout/order/receipt. Facade NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false, sellable=0 until
// Commander acceptance / James pricing. Not deployed.
export const CHECKOUT_STEP_IDS = [
  "review-order", "confirm-terms", "pay", "receipt",
] as const;
export type CheckoutStepId = (typeof CHECKOUT_STEP_IDS)[number];

export const CHECKOUT_STEP_LABELS_ZH: Record<CheckoutStepId, string> = {
  "review-order": "核对订单",
  "confirm-terms": "确认条款",
  "pay": "支付",
  "receipt": "开通回执",
};

export const CHECKOUT_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const CHECKOUT_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;

export const CHECKOUT_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  item_count_min: 0, item_count_max: 99,
  columns_min: 1, columns_max: 4,
} as const;

export interface CheckoutStepEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  available: boolean;
}

export interface CheckoutEntryClaim {
  enabled: boolean;
  active_step: string;
  steps: CheckoutStepEntry[];
  selected_tier: string;
  billing_cycle: string;
  item_count: number;
  membership_in_payment: boolean;
  configurable: boolean;
  checkout_open: boolean;
  order_placed: boolean;
  receipt_issued: boolean;
  auto_renew: boolean;
  card_details_in_chat: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface CheckoutEntryVerdict {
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
  "billing_cycle", "item_count", "membership_in_payment",
  "configurable", "checkout_open", "order_placed",
  "receipt_issued", "auto_renew", "card_details_in_chat",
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

/** 严格校验结账入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled 严格
 *  boolean; active_step 四步白名单且恒可用 (灰置步不冒充正在
 *  结账); steps 恰四项顺序/中文标签钉死, badge_count 整数
 *  0..999, available 严格 boolean, 支付/回执两步恒不可用
 *  (未开卖不冒充能收款/已开通); selected_tier 四档白名单;
 *  billing_cycle 四周期白名单; item_count 整数 0..99, 空单
 *  时 active 恒核对订单 (没商品冒充确认条款拒);
 *  membership_in_payment/configurable 恒严格 true;
 *  checkout_open/order_placed/receipt_issued/auto_renew/
 *  card_details_in_chat 恒严格 false (收款未开通/未下单/未发
 *  回执/自动续费/卡信息进聊天冒充拒); columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒; facade_ready/
 *  accepted/purchasable 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateCheckoutEntryClaim(
  input: unknown,
): CheckoutEntryVerdict {
  const defects: string[] = [];
  const done = (): CheckoutEntryVerdict => ({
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
    (CHECKOUT_STEP_IDS as readonly string[]).includes(
      rec.active_step as string);
  if ("active_step" in rec && !activeOk) {
    defects.push("active-step-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(CHECKOUT_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(CHECKOUT_BILLING_CYCLES as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  if ("item_count" in rec) {
    const v = rec.item_count;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < CHECKOUT_ENTRY_LIMITS.item_count_min ||
        v > CHECKOUT_ENTRY_LIMITS.item_count_max) {
      defects.push("item-count-out-of-range");
    } else if (v === 0 && activeOk && rec.active_step !== "review-order") {
      defects.push("empty-checkout-active-step");
    }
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
  if ("order_placed" in rec && rec.order_placed !== false) {
    defects.push("order-claimed-placed");
  }
  if ("receipt_issued" in rec && rec.receipt_issued !== false) {
    defects.push("receipt-claimed-issued");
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
        v < CHECKOUT_ENTRY_LIMITS.columns_min ||
        v > CHECKOUT_ENTRY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("steps" in rec) {
    const steps = rec.steps;
    if (!Array.isArray(steps) || steps.length !== CHECKOUT_STEP_IDS.length) {
      defects.push("steps-not-four");
    } else {
      steps.forEach((entry, i) => {
        const wantId = CHECKOUT_STEP_IDS[i];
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
            e.label_zh !== CHECKOUT_STEP_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < CHECKOUT_ENTRY_LIMITS.badge_count_min ||
              v > CHECKOUT_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if ((wantId === "pay" || wantId === "receipt") &&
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

/** 当前默认声明: 核对订单/确认条款可看、支付/回执灰置、免费
 *  档、年付、空单、两列. 示例数字不冒充真数, badge/item 恒
 *  0 起, price 恒 null, 收款未开通、未下单、未发回执. */
export function currentCheckoutEntryClaim(): CheckoutEntryClaim {
  return {
    enabled: true,
    active_step: "review-order",
    steps: CHECKOUT_STEP_IDS.map((id) => ({
      id,
      label_zh: CHECKOUT_STEP_LABELS_ZH[id],
      badge_count: 0,
      available: id === "review-order" || id === "confirm-terms",
    })),
    selected_tier: "free",
    billing_cycle: "annual",
    item_count: 0,
    membership_in_payment: true,
    configurable: true,
    checkout_open: false,
    order_placed: false,
    receipt_issued: false,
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

/** 结账入口布局: 合法且 enabled 时只排可用步按列切分 (灰置步
 *  不冒充可点); 不合法/disabled 返回空数组 fail-closed. */
export function checkoutEntryLayout(claim: unknown): string[][] {
  if (!validateCheckoutEntryClaim(claim).ok) return [];
  const c = claim as CheckoutEntryClaim;
  if (!c.enabled) return [];
  const ids = c.steps.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 结账入口摘要: 合法启用才出档位/周期/件数串且明标未开卖,
 *  空单明标暂无商品; 非法/disabled 空串. */
export function checkoutEntrySummary(claim: unknown): string {
  if (!validateCheckoutEntryClaim(claim).ok) return "";
  const c = claim as CheckoutEntryClaim;
  if (!c.enabled) return "";
  const items = c.item_count === 0 ? "暂无商品" : `${c.item_count}件`;
  return `结账入口 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${items} · 未定价未开卖`;
}

/** 规划结账入口: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null, 不开收款、
 *  不下单、不发回执. 有商品才许 active 到确认条款. */
export function planCockpitCheckoutEntry(opts: {
  selectedTier?: string; billingCycle?: string; itemCount?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, purchasable: false as const, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "itemCount", "columns",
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
  const claim: CheckoutEntryClaim = {
    ...currentCheckoutEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.itemCount !== undefined
      ? { item_count: opts.itemCount } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  if (claim.item_count > 0) claim.active_step = "confirm-terms";
  const verdict = validateCheckoutEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: checkoutEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? checkoutEntrySummary(claim)
      : "结账入口静止（减少动态）",
  };
}
