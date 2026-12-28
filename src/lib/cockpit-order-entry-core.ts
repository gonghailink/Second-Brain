// Cockpit order entry core — 订单入口层 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐只连驾驶舱; 四档
// 月/三月/半年/年付, 价格与数值不写死; price=null 未定价未
// 开卖, 收款开通等 James 点头). Pure logic, no bindings, no
// real order/payment/receipt. Facade NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false, sellable=0 until
// Commander acceptance / James pricing. Not deployed.
export const ORDER_SECTION_IDS = [
  "all-orders", "order-detail", "payment-status", "activation-receipt",
] as const;
export type OrderSectionId = (typeof ORDER_SECTION_IDS)[number];

export const ORDER_SECTION_LABELS_ZH: Record<OrderSectionId, string> = {
  "all-orders": "全部订单",
  "order-detail": "订单详情",
  "payment-status": "支付状态",
  "activation-receipt": "开通回执",
};

export const ORDER_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const ORDER_BILLING_CYCLES = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;

export const ORDER_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  order_count_min: 0, order_count_max: 9999,
  columns_min: 1, columns_max: 4,
} as const;

export interface OrderSectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  available: boolean;
}

export interface OrderEntryClaim {
  enabled: boolean;
  active_section: string;
  sections: OrderSectionEntry[];
  selected_tier: string;
  billing_cycle: string;
  order_count: number;
  pending_count: number;
  completed_count: number;
  cancelled_count: number;
  membership_in_payment: boolean;
  configurable: boolean;
  orders_open: boolean;
  order_placed: boolean;
  payment_opened: boolean;
  receipt_issued: boolean;
  auto_renew: boolean;
  card_details_in_chat: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  sellable: 0;
  price: number | null;
}

export interface OrderEntryVerdict {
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
  "enabled", "active_section", "sections", "selected_tier",
  "billing_cycle", "order_count", "pending_count",
  "completed_count", "cancelled_count", "membership_in_payment",
  "configurable", "orders_open", "order_placed", "payment_opened",
  "receipt_issued", "auto_renew", "card_details_in_chat",
  "columns", "facade_ready", "accepted", "purchasable", "sellable", "price",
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

/** 严格校验订单入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled 严格
 *  boolean; active_section 四节白名单且恒可用 (灰置节不冒充
 *  正在看订单); sections 恰四项顺序/中文标签钉死, badge_count
 *  整数 0..999, available 严格 boolean, 支付状态/开通回执两节
 *  恒不可用 (未开卖不冒充能收款/已开通); selected_tier 四档
 *  白名单; billing_cycle 四周期白名单; order/pending/completed/
 *  cancelled 计数整数 0..9999 且后三者之和恒等于 order_count,
 *  未开卖期四计数恒 0 (没开通冒充有订单/待支付/已完成拒),
 *  空订单时 active 恒全部订单; membership_in_payment/
 *  configurable 恒严格 true; orders_open/order_placed/
 *  payment_opened/receipt_issued/auto_renew/card_details_in_chat
 *  恒严格 false (订单未开通/未下单/收款未开通/未发回执/自动
 *  续费/卡信息进聊天冒充拒); columns 整数 1..4; 字符串数/
 *  NaN/Infinity/boolean 冒充数拒; facade_ready/accepted/
 *  purchasable 恒严格 false; sellable 恒严格 0 (翻 1/字符串/
 *  null/缺失冒充开卖拒); price 恒 null. Fail-closed. */
export function validateOrderEntryClaim(
  input: unknown,
): OrderEntryVerdict {
  const defects: string[] = [];
  const done = (): OrderEntryVerdict => ({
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
  const activeOk = "active_section" in rec &&
    (ORDER_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  if ("selected_tier" in rec &&
      !(ORDER_TIER_IDS as readonly string[]).includes(
        rec.selected_tier as string)) {
    defects.push("selected-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(ORDER_BILLING_CYCLES as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  const countKeys = [
    "order_count", "pending_count", "completed_count", "cancelled_count",
  ] as const;
  const counts: Record<string, number> = {};
  let countsOk = true;
  for (const key of countKeys) {
    if (!(key in rec)) { countsOk = false; continue; }
    const v = rec[key];
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < ORDER_ENTRY_LIMITS.order_count_min ||
        v > ORDER_ENTRY_LIMITS.order_count_max) {
      defects.push(`${key.replaceAll("_", "-")}-out-of-range`);
      countsOk = false;
    } else {
      counts[key] = v;
      if (v !== 0) defects.push(`orders-claimed-before-open:${key}`);
    }
  }
  if (countsOk &&
      counts.pending_count + counts.completed_count +
        counts.cancelled_count !== counts.order_count) {
    defects.push("order-count-mismatch");
  }
  if (countsOk && counts.order_count === 0 && activeOk &&
      rec.active_section !== "all-orders") {
    defects.push("empty-orders-active-section");
  }
  if ("membership_in_payment" in rec &&
      rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("not-configurable");
  }
  if ("orders_open" in rec && rec.orders_open !== false) {
    defects.push("orders-claimed-open");
  }
  if ("order_placed" in rec && rec.order_placed !== false) {
    defects.push("order-claimed-placed");
  }
  if ("payment_opened" in rec && rec.payment_opened !== false) {
    defects.push("payment-claimed-opened");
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
        v < ORDER_ENTRY_LIMITS.columns_min ||
        v > ORDER_ENTRY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== ORDER_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = ORDER_SECTION_IDS[i];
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
            e.label_zh !== ORDER_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < ORDER_ENTRY_LIMITS.badge_count_min ||
              v > ORDER_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if ((wantId === "payment-status" ||
             wantId === "activation-receipt") && e.available === true) {
          defects.push(`section-claimed-available:${wantId}`);
        }
        if (activeOk && wantId === rec.active_section &&
            e.available !== true) {
          defects.push("active-section-unavailable");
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

/** 当前默认声明: 全部订单/订单详情可看、支付状态/开通回执
 *  灰置、免费档、年付、订单计数恒 0、两列. 示例数字不冒充
 *  真数, badge 恒 0 起, price 恒 null, 订单未开通、未下单、
 *  收款未开通、未发回执. */
export function currentOrderEntryClaim(): OrderEntryClaim {
  return {
    enabled: true,
    active_section: "all-orders",
    sections: ORDER_SECTION_IDS.map((id) => ({
      id,
      label_zh: ORDER_SECTION_LABELS_ZH[id],
      badge_count: 0,
      available: id === "all-orders" || id === "order-detail",
    })),
    selected_tier: "free",
    billing_cycle: "annual",
    order_count: 0,
    pending_count: 0,
    completed_count: 0,
    cancelled_count: 0,
    membership_in_payment: true,
    configurable: true,
    orders_open: false,
    order_placed: false,
    payment_opened: false,
    receipt_issued: false,
    auto_renew: false,
    card_details_in_chat: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    sellable: 0,
    price: null,
  };
}

/** 订单入口布局: 合法且 enabled 时只排可用节按列切分 (灰置节
 *  不冒充可点); 不合法/disabled 返回空数组 fail-closed. */
export function orderEntryLayout(claim: unknown): string[][] {
  if (!validateOrderEntryClaim(claim).ok) return [];
  const c = claim as OrderEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 订单入口摘要: 合法启用才出档位/周期/订单数串且明标未开卖,
 *  空订单明标暂无订单; 非法/disabled 空串. */
export function orderEntrySummary(claim: unknown): string {
  if (!validateOrderEntryClaim(claim).ok) return "";
  const c = claim as OrderEntryClaim;
  if (!c.enabled) return "";
  const orders = c.order_count === 0 ? "暂无订单" : `${c.order_count}单`;
  return `订单入口 · ${c.selected_tier} · ${c.billing_cycle}` +
    ` · ${orders} · 未定价未开卖`;
}

/** 规划订单入口: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null, 不开通
 *  订单、不下单、不收款、不发回执. */
export function planCockpitOrderEntry(opts: {
  selectedTier?: string; billingCycle?: string; orderCount?: number;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, sellable: 0 as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "selectedTier", "billingCycle", "orderCount", "columns",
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
  const claim: OrderEntryClaim = {
    ...currentOrderEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.selectedTier !== undefined
      ? { selected_tier: opts.selectedTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.orderCount !== undefined
      ? { order_count: opts.orderCount } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateOrderEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: orderEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? orderEntrySummary(claim)
      : "订单入口静止（减少动态）",
  };
}
