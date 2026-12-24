// Cockpit recipient manifest core — 接收方清单 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐整合进母体只连驾驶舱
// 不对外暴露; 价格与所有数值都不写死、灵活设置; price=null
// 未定价未开卖, 收款开通等 James 点头 — 收款未开通即无真实
// 真实接收方清单, 金额恒 0 示例不冒充真数; 清单只适用于升档/
// 拉长周期, 手动确认、不自动扣费、不立即收费, 到期先降级,
// 不立刻删数据). 与 cycle-change/upgrade-entry 分工: 那两核管
// 变更方向, 本核只管接收方清单面（清单须带哈希核对、清单分页查看、清单不可篡改、留痕须引用原记录、保留不清空不导出、仅掩码预览不显完整详情）（recipient-entry 核管入口、recipient-verify 核管验证面、recipient-list 核管列表面、recipient-detail 核管详情面、recipient-remove 核管删除面、recipient-history 核管历史面、transfer 核管转让动作、balance/frozen/release/credit/withdraw 各管其面） (确认/回执灰锁); 余额非现金、不可转让、不可提现、不自动清单、查看须手动确认、身份须验证、验证码不存不显、仅掩码预览不显完整详情、未开通.
// Pure logic, no bindings, no real recipient / money movement.
// Facade is NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false until
// Commander acceptance / James pricing.
export const RECIPIENT_MANIFEST_SECTION_IDS = [
  "manifest-overview", "manifest-info", "manifest-confirm", "manifest-receipt",
] as const;
export type RecipientManifestSectionId = (typeof RECIPIENT_MANIFEST_SECTION_IDS)[number];

export const RECIPIENT_MANIFEST_SECTION_LABELS_ZH: Record<RecipientManifestSectionId, string> = {
  "manifest-overview": "清单总览",
  "manifest-info": "清单明细",
  "manifest-confirm": "确认清单",
  "manifest-receipt": "清单回执",
};

export const RECIPIENT_MANIFEST_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const RECIPIENT_MANIFEST_CYCLE_IDS = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const RECIPIENT_MANIFEST_KIND_IDS = [
  "none", "upgrade", "longer-cycle", "upgrade-and-longer",
] as const;

export const RECIPIENT_MANIFEST_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  manifest_count_min: 0, manifest_count_max: 9999,
  days_until_expiry_min: 0, days_until_expiry_max: 366,
  period_days_min: 1, period_days_max: 366,
  total_cents_min: 0, total_cents_max: 0,
} as const;

export interface RecipientManifestSectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  available: boolean;
}

export interface RecipientManifestClaim {
  enabled: boolean;
  current_tier: string;
  target_tier: string;
  current_cycle: string;
  target_cycle: string;
  manifest_kind: string;
  effective_mode: string;
  active_section: string;
  sections: RecipientManifestSectionEntry[];
  manifest_count: number;
  completed_count: number;
  pending_count: number;
  show_empty: boolean;
  days_until_expiry: number;
  target_cycle_months: number;
  period_days: number;
  total_cents: number;
  listed_cents: number;
  remaining_cents: number;
  membership_in_payment: boolean;
  configurable: boolean;
  payment_opened: boolean;
  manifest_opened: boolean;
  requires_james_nod: boolean;
  downgrade_on_expiry: boolean;
  data_retained_on_manifest: boolean;
  clear_manifest_opened: boolean;
  auto_charge: boolean;
  auto_manifest: boolean;
  cash_manifest_opened: boolean;
  manifest_viewable: boolean;
  balance_not_cash: boolean;
  manifest_requires_confirmation: boolean;
  identity_verification_required: boolean;
  verification_code_not_stored: boolean;
  masked_preview_only: boolean;
  manifest_immutable_required: boolean;
  manifest_trail_required: boolean;
  manifest_reference_required: boolean;
  manifest_retention_required: boolean;
  manifest_notice_required: boolean;
  export_manifest_opened: boolean;
  manifest_hash_required: boolean;
  manifest_pagination_required: boolean;
  auto_manifest_opened: boolean;
  permanent_delete_on_manifest_opened: boolean;
  full_details_shown: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface RecipientManifestVerdict {
  ok: boolean;
  facade_ready: false;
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
  "target_cycle", "manifest_kind", "effective_mode", "active_section",
  "sections", "manifest_count", "completed_count", "pending_count",
  "show_empty", "days_until_expiry", "target_cycle_months", "period_days",
  "total_cents", "listed_cents", "remaining_cents", "membership_in_payment",
  "configurable", "payment_opened", "manifest_opened",
  "requires_james_nod", "downgrade_on_expiry",
  "data_retained_on_manifest", "clear_manifest_opened", "auto_charge",
  "auto_manifest", "cash_manifest_opened", "manifest_viewable", "balance_not_cash", "manifest_requires_confirmation", "identity_verification_required", "verification_code_not_stored", "masked_preview_only", "manifest_immutable_required", "manifest_trail_required", "manifest_reference_required", "manifest_retention_required", "manifest_notice_required", "export_manifest_opened", "manifest_hash_required", "manifest_pagination_required", "auto_manifest_opened", "permanent_delete_on_manifest_opened", "full_details_shown", "columns", "facade_ready", "accepted",
  "purchasable", "price",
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

/** 严格校验接收方清单声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/show_empty 严格 boolean; current/target_tier 四档、
 *  current/target_cycle 四周期、manifest_kind 四类白名单大小写
 *  敏感且方向恒对版 (longer 目标周期更长、shorter 更短、none 同周期; 目标档恒等于当前档, 方向冒充列示拒), 有待生效
 *  变更时 kind 恒非 none; effective_mode 对版 (有列示恒 manual-confirm 手动确认、none 恒 none); total/recipientn/remaining_cents 未定价恒 0; days_until_expiry 不超 period_days;
 *  active_section 四节白名单且恒未锁定可用; sections 恰四项
 *  顺序/中文标签钉死, badge_count 整数 0..999, locked/
 *  available 严格 boolean 且恒互斥, 确认清单/清单回执恒灰锁
 *  (未开通不冒充可变更/已发回执); change/completed/pending
 *  整数 0..9999 且已完成+待生效恒等于总数, 藏空态无记录恒
 *  不许启用冒充有内容; 免费档恒无到期倒计时;
 *  membership_in_payment/configurable/requires_james_nod/
 *  downgrade_on_expiry/data_retained_on_manifest 恒严格 true;
 *  payment_opened/manifest_opened/clear_manifest_opened/auto_charge/
 *  auto_manifest 恒严格 false; columns 整数 1..4; 字符串数/
 *  NaN/Infinity/boolean 冒充数拒; facade_ready/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed. */
export function validateRecipientManifestClaim(
  input: unknown,
): RecipientManifestVerdict {
  const defects: string[] = [];
  const done = (): RecipientManifestVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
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
  const tiers = RECIPIENT_MANIFEST_TIER_IDS as readonly string[];
  const cycles = RECIPIENT_MANIFEST_CYCLE_IDS as readonly string[];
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
  if ("manifest_kind" in rec &&
      !(RECIPIENT_MANIFEST_KIND_IDS as readonly string[]).includes(
        rec.manifest_kind as string)) {
    defects.push("manifest-kind-not-allowed");
  }
  // 种类对版: kind 必须与档/周期差一致, 冒充种类拒;
  // 降档/缩短周期不适用列示, kind 恒 none 且无待处理.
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
      if (rec.manifest_kind !== want) {
        defects.push("manifest-kind-mismatch");
      }
      if ((tgt < cur || tgtC < curC) && rec.manifest_kind !== "none") {
        defects.push("manifest-not-applicable");
      }
      const wantMode = want === "none" ? "none" : "manual-confirm";
      if ("effective_mode" in rec && rec.effective_mode !== wantMode) {
        defects.push("effective-mode-mismatch");
      }
      if (want === "none" &&
          intIn(rec.pending_count, 1, RECIPIENT_MANIFEST_LIMITS.manifest_count_max)) {
        defects.push("no-manifest-pending-claimed");
      }
      if (cur === 0 &&
          intIn(rec.pending_count, 1, RECIPIENT_MANIFEST_LIMITS.manifest_count_max)) {
        defects.push("free-tier-manifest-pending");
      }
    } else if ("effective_mode" in rec &&
        !["manual-confirm", "none"].includes(
          rec.effective_mode as string)) {
      defects.push("effective-mode-not-allowed");
    }
  }
  const activeOk = "active_section" in rec &&
    (RECIPIENT_MANIFEST_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  for (const k of ["manifest_count", "completed_count", "pending_count"] as const) {
    if (k in rec &&
        !intIn(rec[k], RECIPIENT_MANIFEST_LIMITS.manifest_count_min,
          RECIPIENT_MANIFEST_LIMITS.manifest_count_max)) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (intIn(rec.manifest_count, 0, RECIPIENT_MANIFEST_LIMITS.manifest_count_max) &&
      intIn(rec.completed_count, 0, RECIPIENT_MANIFEST_LIMITS.manifest_count_max) &&
      intIn(rec.pending_count, 0, RECIPIENT_MANIFEST_LIMITS.manifest_count_max) &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.manifest_count) {
    defects.push("manifest-count-mismatch");
  }
  if (rec.enabled === true && rec.show_empty === false &&
      rec.manifest_count === 0) {
    defects.push("hidden-empty-manifest-claimed");
  }
  if ("days_until_expiry" in rec &&
      !intIn(rec.days_until_expiry,
        RECIPIENT_MANIFEST_LIMITS.days_until_expiry_min,
        RECIPIENT_MANIFEST_LIMITS.days_until_expiry_max)) {
    defects.push("days-until-expiry-out-of-range");
  }
  if (rec.current_tier === "free" &&
      intIn(rec.days_until_expiry, 1,
        RECIPIENT_MANIFEST_LIMITS.days_until_expiry_max)) {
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
      !intIn(rec.period_days, RECIPIENT_MANIFEST_LIMITS.period_days_min,
        RECIPIENT_MANIFEST_LIMITS.period_days_max)) {
    defects.push("period-days-out-of-range");
  }
  if (intIn(rec.days_until_expiry, 0,
        RECIPIENT_MANIFEST_LIMITS.days_until_expiry_max) &&
      intIn(rec.period_days, RECIPIENT_MANIFEST_LIMITS.period_days_min,
        RECIPIENT_MANIFEST_LIMITS.period_days_max) &&
      (rec.days_until_expiry as number) > (rec.period_days as number)) {
    defects.push("days-until-expiry-exceeds-period");
  }
  for (const k of ["total_cents", "listed_cents", "remaining_cents"] as const) {
    if (k in rec && rec[k] !== 0) {
      defects.push(`${k.replaceAll("_", "-")}-claimed`);
    }
  }
  const pinnedTrue: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "recipient-manifest-not-configurable"],
    ["requires_james_nod", "james-nod-not-required-claimed"],
    ["downgrade_on_expiry", "downgrade-on-expiry-not-claimed"],
    ["data_retained_on_manifest", "data-not-retained-on-manifest-claimed"],
    ["balance_not_cash", "manifest-as-cash-claimed"],
    ["manifest_requires_confirmation", "manifest-without-confirmation-claimed"],
    ["identity_verification_required", "identity-verification-not-required-claimed"],
    ["verification_code_not_stored", "verification-code-stored-claimed"],
    ["masked_preview_only", "full-recipient-details-claimed"],
    ["manifest_immutable_required", "manifest-immutable-not-required-claimed"],
    ["manifest_trail_required", "manifest-trail-not-required-claimed"],
    ["manifest_reference_required", "manifest-reference-not-required-claimed"],
    ["manifest_retention_required", "manifest-retention-not-required-claimed"],
    ["manifest_notice_required", "manifest-without-notice-claimed"],
    ["manifest_hash_required", "manifest-without-hash-claimed"],
    ["manifest_pagination_required", "manifest-without-pagination-claimed"],
  ];
  for (const [k, d] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(d);
  }
  const pinnedFalse: Array<[string, string]> = [
    ["payment_opened", "payment-opened-claimed"],
    ["manifest_opened", "recipient-manifest-opened-claimed"],
    ["clear_manifest_opened", "clear-manifest-opened-claimed"],
    ["auto_charge", "auto-charge-claimed"],
    ["auto_manifest", "auto-manifest-claimed"],
    ["cash_manifest_opened", "cash-manifest-opened-claimed"],
    ["manifest_viewable", "manifest-viewable-claimed"],
    ["export_manifest_opened", "export-manifest-opened-claimed"],
    ["auto_manifest_opened", "auto-manifest-opened-claimed"],
    ["permanent_delete_on_manifest_opened", "permanent-delete-on-manifest-opened-claimed"],
    ["full_details_shown", "full-details-shown-claimed"],
    ["facade_ready", "facade-claimed-ready"],
    ["accepted", "accepted-claimed"],
    ["purchasable", "purchasable-claimed"],
  ];
  for (const [k, d] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(d);
  }
  if ("columns" in rec &&
      !intIn(rec.columns, RECIPIENT_MANIFEST_LIMITS.columns_min,
        RECIPIENT_MANIFEST_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== RECIPIENT_MANIFEST_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = RECIPIENT_MANIFEST_SECTION_IDS[i];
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
            e.label_zh !== RECIPIENT_MANIFEST_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e &&
            !intIn(e.badge_count, RECIPIENT_MANIFEST_LIMITS.badge_count_min,
              RECIPIENT_MANIFEST_LIMITS.badge_count_max)) {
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
        if ((wantId === "manifest-confirm" || wantId === "manifest-receipt") &&
            (e.locked !== true || e.available !== false)) {
          defects.push(`manifest-section-not-locked:${i}`);
        }
        if (activeOk && wantId === rec.active_section &&
            (e.locked === true || e.available === false)) {
          defects.push("active-section-locked");
        }
      });
    }
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: 免费档月周期、无变更、停在清单总览、
 *  前两节可用、确认/回执灰锁、接收方计数全 0. */
export function currentRecipientManifestClaim(): RecipientManifestClaim {
  return {
    enabled: true,
    current_tier: "free",
    target_tier: "free",
    current_cycle: "monthly",
    target_cycle: "monthly",
    manifest_kind: "none",
    effective_mode: "none",
    active_section: "manifest-overview",
    sections: RECIPIENT_MANIFEST_SECTION_IDS.map((id) => {
      const locked = id === "manifest-confirm" || id === "manifest-receipt";
      return {
        id,
        label_zh: RECIPIENT_MANIFEST_SECTION_LABELS_ZH[id],
        badge_count: 0,
        locked,
        available: !locked,
      };
    }),
    manifest_count: 0,
    completed_count: 0,
    pending_count: 0,
    show_empty: true,
    days_until_expiry: 0,
    target_cycle_months: 1,
    period_days: 30,
    total_cents: 0,
    listed_cents: 0,
    remaining_cents: 0,
    membership_in_payment: true,
    configurable: true,
    payment_opened: false,
    manifest_opened: false,
    requires_james_nod: true,
    downgrade_on_expiry: true,
    data_retained_on_manifest: true,
    clear_manifest_opened: false,
    auto_charge: false,
    auto_manifest: false,
    cash_manifest_opened: false,
    manifest_viewable: false,
    balance_not_cash: true,
    manifest_requires_confirmation: true,
    identity_verification_required: true,
    verification_code_not_stored: true,
    masked_preview_only: true,
    manifest_immutable_required: true,
    manifest_trail_required: true,
    manifest_reference_required: true,
    manifest_retention_required: true,
    manifest_notice_required: true,
    export_manifest_opened: false,
    manifest_hash_required: true,
    manifest_pagination_required: true,
    auto_manifest_opened: false,
    permanent_delete_on_manifest_opened: false,
    full_details_shown: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 清单布局: 合法且 enabled 时只排可用节; 否则空. */
export function recipientManifestLayout(claim: unknown): string[][] {
  if (!validateRecipientManifestClaim(claim).ok) return [];
  const c = claim as RecipientManifestClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 清单摘要: 合法启用才出, 空记录明标暂无. */
export function recipientManifestSummary(claim: unknown): string {
  if (!validateRecipientManifestClaim(claim).ok) return "";
  const c = claim as RecipientManifestClaim;
  if (!c.enabled) return "";
  const count = c.manifest_count === 0
    ? "暂无接收方清单记录"
    : `接收方${c.manifest_count}个`;
  return `接收方清单 · 当前${c.current_tier} · ${count}` +
    " · 升档/拉长才看接收方清单 · 手动确认 · 余额非现金不可转让不可提现不自动清单·身份须验证·清单不可篡改·留痕须引用原记录·清单保留不清空不导出·清单须带哈希核对·清单分页查看·不自动生成清单·不永久删除·验证码不存·仅掩码预览不显完整详情·清单须提前通知 · 金额未定价恒0 · 数据与清单保留 · 清单未开通";
}

/** 规划接收方清单: opts 精确键集严格校验, kind/mode 由档周期
 *  差自动对版, reducedMotion 关面. 非法 ok=false, price null. */
export function planCockpitRecipientManifest(opts: {
  currentTier?: string; targetTier?: string;
  currentCycle?: string; targetCycle?: string;
  activeSection?: string; columns?: number;
  daysUntilExpiry?: number; periodDays?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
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
  const base = currentRecipientManifestClaim();
  const currentTier = opts.currentTier ?? base.current_tier;
  const targetTier = opts.targetTier ?? currentTier;
  const currentCycle = opts.currentCycle ?? base.current_cycle;
  const targetCycle = opts.targetCycle ?? currentCycle;
  const tiers = RECIPIENT_MANIFEST_TIER_IDS as readonly string[];
  const cycles = RECIPIENT_MANIFEST_CYCLE_IDS as readonly string[];
  const up = tiers.indexOf(targetTier) > tiers.indexOf(currentTier);
  const longer = cycles.indexOf(targetCycle) > cycles.indexOf(currentCycle);
  const kind = up && longer ? "upgrade-and-longer"
    : up ? "upgrade" : longer ? "longer-cycle" : "none";
  const claim: RecipientManifestClaim = {
    ...base,
    enabled: !(opts.reducedMotion ?? false),
    current_tier: currentTier,
    target_tier: targetTier,
    current_cycle: currentCycle,
    target_cycle: targetCycle,
    target_cycle_months: [1, 3, 6, 12][cycles.indexOf(targetCycle)] ?? 0,
    manifest_kind: kind,
    effective_mode: kind === "none" ? "none" : "manual-confirm",
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    ...(opts.daysUntilExpiry !== undefined
      ? { days_until_expiry: opts.daysUntilExpiry } : {}),
    ...(opts.periodDays !== undefined
      ? { period_days: opts.periodDays } : {}),
  };
  const verdict = validateRecipientManifestClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: recipientManifestLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? recipientManifestSummary(claim)
      : "接收方清单静止（减少动态）",
  };
}
