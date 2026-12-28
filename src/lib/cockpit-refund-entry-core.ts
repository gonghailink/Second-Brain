// Cockpit refund entry core — 退款入口 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐整合进母体只连驾驶舱
// 不对外暴露; 价格与所有数值都不写死、灵活设置; price=null
// 未定价未开卖, 收款开通等 James 点头 — 收款未开通即无真实
// 退款可申请/可自动退, 示例计数不冒充真数; 退费/到期先降级
// 不立刻删数据). Pure logic, no bindings, no real refund /
// money movement. Facade is NOT finished: facade_ready pinned
// strictly false — 未完成不冒充. accepted=false, price=null,
// purchasable=false, sellable=0 until Commander acceptance / James pricing.
export const REFUND_SECTION_IDS = [
  "refund-list", "refund-detail", "refund-policy", "refund-apply",
] as const;
export type RefundSectionId = (typeof REFUND_SECTION_IDS)[number];

export const REFUND_SECTION_LABELS_ZH: Record<RefundSectionId, string> = {
  "refund-list": "退款列表",
  "refund-detail": "退款详情",
  "refund-policy": "退款规则",
  "refund-apply": "申请退款",
};

export const REFUND_TIER_IDS = ["free", "entry", "mid", "high"] as const;

export const REFUND_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  refund_count_min: 0, refund_count_max: 9999,
} as const;

export interface RefundSectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  available: boolean;
}

export interface RefundEntryClaim {
  enabled: boolean;
  current_tier: string;
  active_section: string;
  sections: RefundSectionEntry[];
  refund_count: number;
  completed_count: number;
  pending_count: number;
  show_empty: boolean;
  membership_in_payment: boolean;
  configurable: boolean;
  payment_opened: boolean;
  refund_opened: boolean;
  requires_james_nod: boolean;
  auto_refund: boolean;
  downgrade_on_refund: boolean;
  delete_on_refund: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface RefundEntryVerdict {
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
  "enabled", "current_tier", "active_section", "sections",
  "refund_count", "completed_count", "pending_count", "show_empty",
  "membership_in_payment", "configurable", "payment_opened",
  "refund_opened", "requires_james_nod", "auto_refund",
  "downgrade_on_refund", "delete_on_refund", "columns",
  "facade_ready", "accepted", "purchasable", "price", "sellable",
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

/** 严格校验退款入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled/show_empty
 *  严格 boolean; current_tier 四档白名单大小写敏感;
 *  active_section 四节白名单且恒未锁定可用 (锁着的节不冒充
 *  正在看); sections 恰四项顺序/中文标签钉死, badge_count
 *  整数 0..999, locked/available 严格 boolean 且恒互斥对版,
 *  申请退款节恒灰锁 (收款/退款未开通不冒充可申请真退款);
 *  refund/completed/pending 整数 0..9999 且已完成+待处理恒
 *  等于总数 (计数对不上拒), 藏空态时无退款恒不许启用冒充
 *  有内容; membership_in_payment/configurable/
 *  requires_james_nod/downgrade_on_refund 恒严格 true (会员
 *  支付内衍生/数值不写死/开通等点头/退费先降级);
 *  payment_opened/refund_opened/auto_refund/delete_on_refund
 *  恒严格 false (声称已收款/已开退款/自动退款/退费即删拒);
 *  columns 整数 1..4; 字符串数/NaN/Infinity/boolean 冒充数
 *  拒; facade_ready/accepted/purchasable 恒严格 false;
 *  price 恒 null. Fail-closed, 不抛错. */
export function validateRefundEntryClaim(
  input: unknown,
): RefundEntryVerdict {
  const defects: string[] = [];
  const done = (): RefundEntryVerdict => ({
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
      !(REFUND_TIER_IDS as readonly string[]).includes(
        rec.current_tier as string)) {
    defects.push("current-tier-not-allowed");
  }
  const activeOk = "active_section" in rec &&
    (REFUND_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  for (const k of ["refund_count", "completed_count", "pending_count"] as const) {
    if (k in rec &&
        !intIn(rec[k], REFUND_ENTRY_LIMITS.refund_count_min,
          REFUND_ENTRY_LIMITS.refund_count_max)) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (intIn(rec.refund_count, 0, REFUND_ENTRY_LIMITS.refund_count_max) &&
      intIn(rec.completed_count, 0, REFUND_ENTRY_LIMITS.refund_count_max) &&
      intIn(rec.pending_count, 0, REFUND_ENTRY_LIMITS.refund_count_max) &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.refund_count) {
    defects.push("refund-count-mismatch");
  }
  // 藏空态却无退款还启用: 空面冒充有内容拒.
  if (rec.enabled === true && rec.show_empty === false &&
      rec.refund_count === 0) {
    defects.push("hidden-empty-refund-claimed");
  }
  if ("membership_in_payment" in rec &&
      rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("refund-not-configurable");
  }
  if ("requires_james_nod" in rec && rec.requires_james_nod !== true) {
    defects.push("james-nod-not-required-claimed");
  }
  if ("downgrade_on_refund" in rec && rec.downgrade_on_refund !== true) {
    defects.push("downgrade-on-refund-not-claimed");
  }
  if ("payment_opened" in rec && rec.payment_opened !== false) {
    defects.push("payment-opened-claimed");
  }
  if ("refund_opened" in rec && rec.refund_opened !== false) {
    defects.push("refund-opened-claimed");
  }
  if ("auto_refund" in rec && rec.auto_refund !== false) {
    defects.push("auto-refund-claimed");
  }
  if ("delete_on_refund" in rec && rec.delete_on_refund !== false) {
    defects.push("delete-on-refund-claimed");
  }
  if ("columns" in rec &&
      !intIn(rec.columns, REFUND_ENTRY_LIMITS.columns_min,
        REFUND_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== REFUND_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = REFUND_SECTION_IDS[i];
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
            e.label_zh !== REFUND_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e &&
            !intIn(e.badge_count, REFUND_ENTRY_LIMITS.badge_count_min,
              REFUND_ENTRY_LIMITS.badge_count_max)) {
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
        // 退款未开通: 申请恒灰锁不可用, 不冒充可申请真退款.
        if (wantId === "refund-apply" &&
            (e.locked !== true || e.available !== false)) {
          defects.push(`refund-apply-section-not-locked:${i}`);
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

/** 当前默认声明: 免费档、停在退款列表、前三节可用、申请退款
 *  灰锁、退款计数全 0. 示例数字不冒充真数, price 恒 null. */
export function currentRefundEntryClaim(): RefundEntryClaim {
  return {
    enabled: true,
    current_tier: "free",
    active_section: "refund-list",
    sections: REFUND_SECTION_IDS.map((id) => {
      const locked = id === "refund-apply";
      return {
        id,
        label_zh: REFUND_SECTION_LABELS_ZH[id],
        badge_count: 0,
        locked,
        available: !locked,
      };
    }),
    refund_count: 0,
    completed_count: 0,
    pending_count: 0,
    show_empty: true,
    membership_in_payment: true,
    configurable: true,
    payment_opened: false,
    refund_opened: false,
    requires_james_nod: true,
    auto_refund: false,
    downgrade_on_refund: true,
    delete_on_refund: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 退款入口布局: 合法且 enabled 时只排可用节 id 行 (灰锁申请
 *  不冒充可点); 不合法/disabled 返回空数组 fail-closed. */
export function refundEntryLayout(claim: unknown): string[][] {
  if (!validateRefundEntryClaim(claim).ok) return [];
  const c = claim as RefundEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 退款入口摘要: 合法启用才出当前档/计数/未开通串, 空退款明标暂无. */
export function refundEntrySummary(claim: unknown): string {
  if (!validateRefundEntryClaim(claim).ok) return "";
  const c = claim as RefundEntryClaim;
  if (!c.enabled) return "";
  const count = c.refund_count === 0
    ? "暂无退款"
    : `退款${c.refund_count}笔`;
  return `退款入口 · 当前${c.current_tier} · ${count}` +
    " · 退款未开通";
}

/** 规划退款入口: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitRefundEntry(opts: {
  currentTier?: string; activeSection?: string;
  columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, purchasable: false as const, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "currentTier", "activeSection", "columns", "reducedMotion",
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
  const claim: RefundEntryClaim = {
    ...currentRefundEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.currentTier !== undefined
      ? { current_tier: opts.currentTier } : {}),
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateRefundEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: refundEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? refundEntrySummary(claim)
      : "退款入口静止（减少动态）",
  };
}
