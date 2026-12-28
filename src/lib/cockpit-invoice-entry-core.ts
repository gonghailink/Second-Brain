// Cockpit invoice entry core — 发票入口 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐整合进母体只连驾驶舱
// 不对外暴露; 价格与所有数值都不写死、灵活设置; price=null
// 未定价未开卖, 收款开通等 James 点头 — 收款未开通即无真实
// 发票可开/可下载, 示例计数不冒充真数). Pure logic, no
// bindings, no real invoicing. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false, sellable=0 until Commander
// acceptance / James pricing.
export const INVOICE_SECTION_IDS = [
  "invoice-list", "invoice-detail", "tax-info", "download",
] as const;
export type InvoiceSectionId = (typeof INVOICE_SECTION_IDS)[number];

export const INVOICE_SECTION_LABELS_ZH: Record<InvoiceSectionId, string> = {
  "invoice-list": "发票列表",
  "invoice-detail": "发票详情",
  "tax-info": "开票信息",
  "download": "发票下载",
};

export const INVOICE_TIER_IDS = ["free", "entry", "mid", "high"] as const;

export const INVOICE_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  invoice_count_min: 0, invoice_count_max: 9999,
} as const;

export interface InvoiceSectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  available: boolean;
}

export interface InvoiceEntryClaim {
  enabled: boolean;
  current_tier: string;
  active_section: string;
  sections: InvoiceSectionEntry[];
  invoice_count: number;
  issued_count: number;
  pending_count: number;
  show_empty: boolean;
  membership_in_payment: boolean;
  configurable: boolean;
  payment_opened: boolean;
  invoicing_opened: boolean;
  requires_james_nod: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface InvoiceEntryVerdict {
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
  "invoice_count", "issued_count", "pending_count", "show_empty",
  "membership_in_payment", "configurable", "payment_opened",
  "invoicing_opened", "requires_james_nod", "columns",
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

/** 严格校验发票入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled/show_empty
 *  严格 boolean; current_tier 四档白名单大小写敏感;
 *  active_section 四节白名单且恒未锁定可用 (锁着的节不冒充
 *  正在看); sections 恰四项顺序/中文标签钉死, badge_count
 *  整数 0..999, locked/available 严格 boolean 且恒互斥对版,
 *  下载节恒灰锁 (收款/开票未开通不冒充可下载真发票);
 *  invoice/issued/pending 整数 0..9999 且已开+待开恒等于总数
 *  (计数对不上拒), 藏空态时无发票恒不许启用冒充有内容;
 *  membership_in_payment/configurable/requires_james_nod 恒严格
 *  true (会员支付内衍生/数值不写死/开通等点头);
 *  payment_opened/invoicing_opened 恒严格 false (声称已收款/
 *  已开票拒); columns 整数 1..4; 字符串数/NaN/Infinity/
 *  boolean 冒充数拒; facade_ready/accepted/purchasable 恒严格
 *  false; price 恒 null. Fail-closed, 不抛错. */
export function validateInvoiceEntryClaim(
  input: unknown,
): InvoiceEntryVerdict {
  const defects: string[] = [];
  const done = (): InvoiceEntryVerdict => ({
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
      !(INVOICE_TIER_IDS as readonly string[]).includes(
        rec.current_tier as string)) {
    defects.push("current-tier-not-allowed");
  }
  const activeOk = "active_section" in rec &&
    (INVOICE_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  for (const k of ["invoice_count", "issued_count", "pending_count"] as const) {
    if (k in rec &&
        !intIn(rec[k], INVOICE_ENTRY_LIMITS.invoice_count_min,
          INVOICE_ENTRY_LIMITS.invoice_count_max)) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (intIn(rec.invoice_count, 0, INVOICE_ENTRY_LIMITS.invoice_count_max) &&
      intIn(rec.issued_count, 0, INVOICE_ENTRY_LIMITS.invoice_count_max) &&
      intIn(rec.pending_count, 0, INVOICE_ENTRY_LIMITS.invoice_count_max) &&
      (rec.issued_count as number) + (rec.pending_count as number) !==
        rec.invoice_count) {
    defects.push("invoice-count-mismatch");
  }
  // 藏空态却无发票还启用: 空面冒充有内容拒.
  if (rec.enabled === true && rec.show_empty === false &&
      rec.invoice_count === 0) {
    defects.push("hidden-empty-invoice-claimed");
  }
  if ("membership_in_payment" in rec &&
      rec.membership_in_payment !== true) {
    defects.push("membership-not-in-payment");
  }
  if ("configurable" in rec && rec.configurable !== true) {
    defects.push("invoice-not-configurable");
  }
  if ("requires_james_nod" in rec && rec.requires_james_nod !== true) {
    defects.push("james-nod-not-required-claimed");
  }
  if ("payment_opened" in rec && rec.payment_opened !== false) {
    defects.push("payment-opened-claimed");
  }
  if ("invoicing_opened" in rec && rec.invoicing_opened !== false) {
    defects.push("invoicing-opened-claimed");
  }
  if ("columns" in rec &&
      !intIn(rec.columns, INVOICE_ENTRY_LIMITS.columns_min,
        INVOICE_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== INVOICE_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = INVOICE_SECTION_IDS[i];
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
            e.label_zh !== INVOICE_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e &&
            !intIn(e.badge_count, INVOICE_ENTRY_LIMITS.badge_count_min,
              INVOICE_ENTRY_LIMITS.badge_count_max)) {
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
        // 开票未开通: 下载恒灰锁不可用, 不冒充可下载真发票.
        if (wantId === "download" &&
            (e.locked !== true || e.available !== false)) {
          defects.push(`download-section-not-locked:${i}`);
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

/** 当前默认声明: 免费档、停在发票列表、前三节可用、下载灰锁、
 *  发票计数全 0. 示例数字不冒充真数, price 恒 null. */
export function currentInvoiceEntryClaim(): InvoiceEntryClaim {
  return {
    enabled: true,
    current_tier: "free",
    active_section: "invoice-list",
    sections: INVOICE_SECTION_IDS.map((id) => {
      const locked = id === "download";
      return {
        id,
        label_zh: INVOICE_SECTION_LABELS_ZH[id],
        badge_count: 0,
        locked,
        available: !locked,
      };
    }),
    invoice_count: 0,
    issued_count: 0,
    pending_count: 0,
    show_empty: true,
    membership_in_payment: true,
    configurable: true,
    payment_opened: false,
    invoicing_opened: false,
    requires_james_nod: true,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

/** 发票入口布局: 合法且 enabled 时只排可用节 id 行 (灰锁下载
 *  不冒充可点); 不合法/disabled 返回空数组 fail-closed. */
export function invoiceEntryLayout(claim: unknown): string[][] {
  if (!validateInvoiceEntryClaim(claim).ok) return [];
  const c = claim as InvoiceEntryClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 发票入口摘要: 合法启用才出当前档/计数/未开通串, 空发票明标暂无. */
export function invoiceEntrySummary(claim: unknown): string {
  if (!validateInvoiceEntryClaim(claim).ok) return "";
  const c = claim as InvoiceEntryClaim;
  if (!c.enabled) return "";
  const count = c.invoice_count === 0
    ? "暂无发票"
    : `发票${c.invoice_count}张`;
  return `发票入口 · 当前${c.current_tier} · ${count}` +
    " · 开票未开通";
}

/** 规划发票入口: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitInvoiceEntry(opts: {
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
  const claim: InvoiceEntryClaim = {
    ...currentInvoiceEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.currentTier !== undefined
      ? { current_tier: opts.currentTier } : {}),
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateInvoiceEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: invoiceEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    sellable: 0 as const,
    summary_zh: claim.enabled
      ? invoiceEntrySummary(claim)
      : "发票入口静止（减少动态）",
  };
}
