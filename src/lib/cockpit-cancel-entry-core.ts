// Cockpit cancel entry core — 取消订阅入口 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐整合进母体只连驾驶舱
// 不对外暴露; 价格与所有数值都不写死、灵活设置; price=null
// 未定价未开卖, 收款开通等 James 点头 — 收款未开通即无真实
// 订阅可取消, 示例计数不冒充真数; 取消/退费/到期先降级、
// 期末生效, 不立刻删数据). Pure logic, no bindings, no real
// cancellation / money movement. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance / James pricing.
export const CANCEL_SECTION_IDS = [
  "cancel-overview", "cancel-effects", "cancel-confirm", "cancel-receipt",
] as const;
export type CancelSectionId = (typeof CANCEL_SECTION_IDS)[number];

export const CANCEL_SECTION_LABELS_ZH: Record<CancelSectionId, string> = {
  "cancel-overview": "取消总览",
  "cancel-effects": "取消影响",
  "cancel-confirm": "确认取消",
  "cancel-receipt": "取消回执",
};

export const CANCEL_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const CANCEL_CYCLE_IDS = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;

export const CANCEL_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  cancel_count_min: 0, cancel_count_max: 9999,
} as const;

export interface CancelSectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  available: boolean;
}

export interface CancelEntryClaim {
  enabled: boolean;
  current_tier: string;
  billing_cycle: string;
  active_section: string;
  sections: CancelSectionEntry[];
  cancel_count: number;
  completed_count: number;
  pending_count: number;
  show_empty: boolean;
  effective_mode: string;
  membership_in_payment: boolean;
  configurable: boolean;
  payment_opened: boolean;
  cancel_opened: boolean;
  requires_james_nod: boolean;
  downgrade_on_cancel: boolean;
  data_retained_on_cancel: boolean;
  delete_on_cancel: boolean;
  immediate_cancel: boolean;
  auto_renew: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface CancelEntryVerdict {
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
  "sections", "cancel_count", "completed_count", "pending_count",
  "show_empty", "effective_mode", "membership_in_payment",
  "configurable", "payment_opened", "cancel_opened",
  "requires_james_nod", "downgrade_on_cancel",
  "data_retained_on_cancel", "delete_on_cancel", "immediate_cancel",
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

/** 严格校验取消入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled/show_empty
 *  严格 boolean; current_tier 四档、billing_cycle 四周期白名单
 *  大小写敏感; active_section 四节白名单且恒未锁定可用 (锁着
 *  的节不冒充正在办); sections 恰四项顺序/中文标签钉死,
 *  badge_count 整数 0..999, locked/available 严格 boolean 且
 *  恒互斥对版, 确认取消/取消回执两节恒灰锁 (收款/取消未
 *  开通不冒充可取消真订阅/已发回执); cancel/completed/
 *  pending 整数 0..9999 且已完成+待生效恒等于总数 (计数对
 *  不上拒), 藏空态时无取消记录恒不许启用冒充有内容, 免费
 *  档无订阅可取消恒不许有待生效取消; effective_mode 恒
 *  period-end (期末生效, 立即停用冒充拒); membership_in_
 *  payment/configurable/requires_james_nod/downgrade_on_
 *  cancel/data_retained_on_cancel 恒严格 true (会员支付内
 *  衍生/数值不写死/开通等点头/取消先降级/数据保留);
 *  payment_opened/cancel_opened/delete_on_cancel/immediate_
 *  cancel/auto_renew 恒严格 false (声称已收款/已开取消/
 *  取消即删/立即取消/自动续费拒); columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒; facade_ready/
 *  accepted/purchasable 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateCancelEntryClaim(
  input: unknown,
): CancelEntryVerdict {
  const defects: string[] = [];
  const done = (): CancelEntryVerdict => ({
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
      !(CANCEL_TIER_IDS as readonly string[]).includes(
        rec.current_tier as string)) {
    defects.push("current-tier-not-allowed");
  }
  if ("billing_cycle" in rec &&
      !(CANCEL_CYCLE_IDS as readonly string[]).includes(
        rec.billing_cycle as string)) {
    defects.push("billing-cycle-not-allowed");
  }
  const activeOk = "active_section" in rec &&
    (CANCEL_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  for (const k of ["cancel_count", "completed_count", "pending_count"] as const) {
    if (k in rec &&
        !intIn(rec[k], CANCEL_ENTRY_LIMITS.cancel_count_min,
          CANCEL_ENTRY_LIMITS.cancel_count_max)) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (intIn(rec.cancel_count, 0, CANCEL_ENTRY_LIMITS.cancel_count_max) &&
      intIn(rec.completed_count, 0, CANCEL_ENTRY_LIMITS.cancel_count_max) &&
      intIn(rec.pending_count, 0, CANCEL_ENTRY_LIMITS.cancel_count_max) &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.cancel_count) {
    defects.push("cancel-count-mismatch");
  }
  // 藏空态却无取消记录还启用: 空面冒充有内容拒.
  if (rec.enabled === true && rec.show_empty === false &&
      rec.cancel_count === 0) {
    defects.push("hidden-empty-cancel-claimed");
  }
  // 免费档无付费订阅: 待生效取消冒充拒.
  if (rec.current_tier === "free" &&
      intIn(rec.pending_count, 1, CANCEL_ENTRY_LIMITS.cancel_count_max)) {
    defects.push("free-tier-cancel-pending");
  }
  if ("effective_mode" in rec && rec.effective_mode !== "period-end") {
    defects.push("effective-mode-not-period-end");
  }
  if ("membership_in_payment" in rec &&
      rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("cancel-not-configurable");
  }
  if ("requires_james_nod" in rec && rec.requires_james_nod !== true) {
    defects.push("james-nod-not-required-claimed");
  }
  if ("downgrade_on_cancel" in rec && rec.downgrade_on_cancel !== true) {
    defects.push("downgrade-on-cancel-not-claimed");
  }
  if ("data_retained_on_cancel" in rec &&
      rec.data_retained_on_cancel !== true) {
    defects.push("data-not-retained-on-cancel-claimed");
  }
  if ("payment_opened" in rec && rec.payment_opened !== false) {
    defects.push("payment-opened-claimed");
  }
  if ("cancel_opened" in rec && rec.cancel_opened !== false) {
    defects.push("cancel-opened-claimed");
  }
  if ("delete_on_cancel" in rec && rec.delete_on_cancel !== false) {
    defects.push("delete-on-cancel-claimed");
  }
  if ("immediate_cancel" in rec && rec.immediate_cancel !== false) {
    defects.push("immediate-cancel-claimed");
  }
  if ("auto_renew" in rec && rec.auto_renew !== false) {
    defects.push("auto-renew-claimed");
  }
  if ("columns" in rec &&
      !intIn(rec.columns, CANCEL_ENTRY_LIMITS.columns_min,
        CANCEL_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== CANCEL_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = CANCEL_SECTION_IDS[i];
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
            e.label_zh !== CANCEL_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e &&
            !intIn(e.badge_count, CANCEL_ENTRY_LIMITS.badge_count_min,
              CANCEL_ENTRY_LIMITS.badge_count_max)) {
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
        // 取消未开通: 确认/回执恒灰锁, 不冒充可取消/已回执.
        if ((wantId === "cancel-confirm" || wantId === "cancel-receipt") &&
            (e.locked !== true || e.available !== false)) {
          defects.push(`cancel-section-not-locked:${i}`);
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

/** 当前默认声明: 免费档、月周期、停在取消总览、前两节可用、
 *  确认/回执灰锁、取消计数全 0. 示例数字不冒充真数,
 *  price 恒 null. */
export function currentCancelEntryClaim(): CancelEntryClaim {
  return {
    enabled: true,
    current_tier: "free",
    billing_cycle: "monthly",
    active_section: "cancel-overview",
    sections: CANCEL_SECTION_IDS.map((id) => {
      const locked = id === "cancel-confirm" || id === "cancel-receipt";
      return {
        id,
        label_zh: CANCEL_SECTION_LABELS_ZH[id],
        badge_count: 0,
        locked,
        available: !locked,
      };
    }),
    cancel_count: 0,
    completed_count: 0,
    pending_count: 0,
    show_empty: true,
    effective_mode: "period-end",
    membership_in_payment: true,
    configurable: true,
    payment_opened: false,
    cancel_opened: false,
    requires_james_nod: true,
    downgrade_on_cancel: true,
    data_retained_on_cancel: true,
    delete_on_cancel: false,
    immediate_cancel: false,
    auto_renew: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 取消入口布局: 合法且 enabled 时只排可用节 id 行 (灰锁确认/
 *  回执不冒充可点); 不合法/disabled 返回空数组 fail-closed. */
export function cancelEntryLayout(claim: unknown): string[][] {
  if (!validateCancelEntryClaim(claim).ok) return [];
  const c = claim as CancelEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 取消入口摘要: 合法启用才出当前档/计数/未开通串, 空记录明标暂无. */
export function cancelEntrySummary(claim: unknown): string {
  if (!validateCancelEntryClaim(claim).ok) return "";
  const c = claim as CancelEntryClaim;
  if (!c.enabled) return "";
  const count = c.cancel_count === 0
    ? "暂无取消记录"
    : `取消${c.cancel_count}笔`;
  return `取消入口 · 当前${c.current_tier} · ${count}` +
    " · 期末生效降级不删 · 取消未开通";
}

/** 规划取消入口: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitCancelEntry(opts: {
  currentTier?: string; billingCycle?: string;
  activeSection?: string; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null, sellable: 0 as const });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "currentTier", "billingCycle", "activeSection", "columns",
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
  const claim: CancelEntryClaim = {
    ...currentCancelEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.currentTier !== undefined
      ? { current_tier: opts.currentTier } : {}),
    ...(opts.billingCycle !== undefined
      ? { billing_cycle: opts.billingCycle } : {}),
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateCancelEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: cancelEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? cancelEntrySummary(claim)
      : "取消入口静止（减少动态）",
  };
}
