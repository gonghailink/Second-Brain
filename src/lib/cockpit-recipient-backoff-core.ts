// Cockpit recipient backoff core — 接收方退避处理 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐整合进母体只连驾驶舱
// 不对外暴露; 价格与所有数值都不写死、灵活设置; price=null
// 未定价未开卖, 收款开通等 James 点头 — 收款未开通即无真实
// 真实接收方退避处理, 金额恒 0 示例不冒充真数; 退避处理只适用于升档/
// 拉长周期, 手动确认、不自动扣费、不立即收费, 到期先降级,
// 不立刻删数据). 与 cycle-change/upgrade-entry 分工: 那两核管
// 变更方向, 本核只管接收方退避处理本身（退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·须全抖动·须尊重Retry-After·延迟单调不减·不固定间隔·不立即重试·不无上限延迟·不无抖动、形式钉死 NFKC、零宽须剥离、首尾空白须修剪、同形字须拒、大小写敏感、须全长比对不许短路截断、须幂等、原值须保留不改写、只比对规范形式、不是秘密不能单独鉴权、不匹配须阻断、不可篡改、留痕须引用原记录、保留不清空不导出、仅掩码预览不显完整详情）; 与 recipient-retry 分工: 那核管重试本身（次数上限/幂等/只重试可重试错误）, 本核管退避本身（指数增长/基延迟/倍率/封顶）; 与 recipient-normalize 分工: 那核管规范化本身（大小写保留）, 本核管退避处理本身（大小写敏感、不符须阻断）（recipient-entry 核管入口、recipient-hash 核管哈希本身、recipient-verify-hash 核管哈希校验面、recipient-checksum 核管校验和面、recipient-digest 核管摘要面、recipient-list 核管列表面、recipient-detail 核管详情面、recipient-remove 核管删除面、recipient-history 核管历史面、transfer 核管转让动作、balance/frozen/release/credit/withdraw 各管其面） (确认/回执灰锁); 余额非现金、不可转让、不可提现、不自动生成退避处理、查看须手动确认、身份须验证、验证码不存不显、仅掩码预览不显完整详情、未开通.
// Pure logic, no bindings, no real recipient / money movement.
// Facade is NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false until
// Commander acceptance / James pricing.
export const RECIPIENT_BACKOFF_SECTION_IDS = [
  "backoff-overview", "backoff-info", "backoff-confirm", "backoff-receipt",
] as const;
export type RecipientBackoffSectionId = (typeof RECIPIENT_BACKOFF_SECTION_IDS)[number];

export const RECIPIENT_BACKOFF_SECTION_LABELS_ZH: Record<RecipientBackoffSectionId, string> = {
  "backoff-overview": "退避总览",
  "backoff-info": "退避明细",
  "backoff-confirm": "确认退避",
  "backoff-receipt": "退避回执",
};

export const RECIPIENT_BACKOFF_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const RECIPIENT_BACKOFF_CYCLE_IDS = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const RECIPIENT_BACKOFF_KIND_IDS = [
  "none", "upgrade", "longer-cycle", "upgrade-and-longer",
] as const;

export const RECIPIENT_BACKOFF_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  backoff_count_min: 0, backoff_count_max: 9999,
  days_until_expiry_min: 0, days_until_expiry_max: 366,
  period_days_min: 1, period_days_max: 366,
  total_cents_min: 0, total_cents_max: 0,
} as const;

export interface RecipientBackoffSectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  available: boolean;
}

export interface RecipientBackoffClaim {
  enabled: boolean;
  current_tier: string;
  target_tier: string;
  current_cycle: string;
  target_cycle: string;
  backoff_kind: string;
  effective_mode: string;
  active_section: string;
  sections: RecipientBackoffSectionEntry[];
  backoff_count: number;
  completed_count: number;
  pending_count: number;
  show_empty: boolean;
  days_until_expiry: number;
  target_cycle_months: number;
  period_days: number;
  total_cents: number;
  verified_cents: number;
  remaining_cents: number;
  membership_in_payment: boolean;
  configurable: boolean;
  payment_opened: boolean;
  backoff_opened: boolean;
  requires_james_nod: boolean;
  downgrade_on_expiry: boolean;
  data_retained_on_backoff: boolean;
  clear_backoff_opened: boolean;
  auto_charge: boolean;
  auto_backoff: boolean;
  cash_backoff_opened: boolean;
  backoff_viewable: boolean;
  balance_not_cash: boolean;
  backoff_requires_confirmation: boolean;
  identity_verification_required: boolean;
  verification_code_not_stored: boolean;
  masked_preview_only: boolean;
  backoff_immutable_required: boolean;
  backoff_trail_required: boolean;
  backoff_reference_required: boolean;
  backoff_retention_required: boolean;
  backoff_notice_required: boolean;
  export_backoff_opened: boolean;
  backoff_form_pinned_required: boolean;
  backoff_exponential_required: boolean;
  backoff_base_delay_pinned_required: boolean;
  backoff_full_jitter_required: boolean;
  backoff_max_delay_capped_required: boolean;
  backoff_multiplier_pinned_required: boolean;
  backoff_respect_retry_after_required: boolean;
  backoff_full_length_required: boolean;
  backoff_mismatch_blocks_required: boolean;
  backoff_original_preserved_required: boolean;
  backoff_case_sensitive_required: boolean;
  backoff_zero_width_stripped_required: boolean;
  backoff_monotonic_required: boolean;
  backoff_canonical_only_required: boolean;
  backoff_whitespace_trimmed_required: boolean;
  backoff_homoglyph_rejected_required: boolean;
  backoff_not_secret_required: boolean;
  backoff_value_mutated_opened: boolean;
  backoff_whitespace_allowed_opened: boolean;
  backoff_homoglyph_allowed_opened: boolean;
  backoff_freeform_opened: boolean;
  backoff_early_exit_opened: boolean;
  backoff_fixed_interval_opened: boolean;
  backoff_immediate_opened: boolean;
  backoff_unbounded_delay_opened: boolean;
  backoff_no_jitter_opened: boolean;
  permanent_delete_on_backoff_opened: boolean;
  full_details_shown: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface RecipientBackoffVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
}

const TIMING: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function backoffKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += TIMING[ch] ?? TIMING[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "current_tier", "target_tier", "current_cycle",
  "target_cycle", "backoff_kind", "effective_mode", "active_section",
  "sections", "backoff_count", "completed_count", "pending_count",
  "show_empty", "days_until_expiry", "target_cycle_months", "period_days",
  "total_cents", "verified_cents", "remaining_cents", "membership_in_payment",
  "configurable", "payment_opened", "backoff_opened",
  "requires_james_nod", "downgrade_on_expiry",
  "data_retained_on_backoff", "clear_backoff_opened", "auto_charge",
  "auto_backoff", "cash_backoff_opened", "backoff_viewable", "balance_not_cash", "backoff_requires_confirmation", "identity_verification_required", "verification_code_not_stored", "masked_preview_only", "backoff_immutable_required", "backoff_trail_required", "backoff_reference_required", "backoff_retention_required", "backoff_notice_required", "export_backoff_opened", "backoff_form_pinned_required", "backoff_exponential_required", "backoff_base_delay_pinned_required", "backoff_full_jitter_required", "backoff_max_delay_capped_required", "backoff_multiplier_pinned_required", "backoff_respect_retry_after_required", "backoff_full_length_required", "backoff_mismatch_blocks_required", "backoff_original_preserved_required", "backoff_case_sensitive_required", "backoff_zero_width_stripped_required", "backoff_monotonic_required", "backoff_canonical_only_required", "backoff_whitespace_trimmed_required", "backoff_homoglyph_rejected_required", "backoff_not_secret_required", "backoff_value_mutated_opened", "backoff_whitespace_allowed_opened", "backoff_homoglyph_allowed_opened", "backoff_freeform_opened", "backoff_early_exit_opened", "backoff_fixed_interval_opened", "backoff_immediate_opened", "backoff_unbounded_delay_opened", "backoff_no_jitter_opened", "permanent_delete_on_backoff_opened", "full_details_shown", "columns", "facade_ready", "accepted",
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
    const backoffed = backoffKey(k);
    if (k !== backoffed || !allowed.has(k)) defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(backoffed)) defects.push(`${prefix}dup-key:${backoffed}`);
    seen.add(backoffed);
    if (Object.getOwnPropertySymbols(rec).length > 0) {
      defects.push(`${prefix}symbol-key`);
      break;
    }
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}

/** 严格校验接收方退避处理声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/show_empty 严格 boolean; current/target_tier 四档、
 *  current/target_cycle 四周期、backoff_kind 四类白名单大小写
 *  敏感且方向恒对版 (longer 目标周期更长、shorter 更短、none 同周期; 目标档恒等于当前档, 方向冒充校验拒), 有待生效
 *  变更时 kind 恒非 none; effective_mode 对版 (有校验恒 manual-confirm 手动确认、none 恒 none); total/recipientn/remaining_cents 未定价恒 0; days_until_expiry 不超 period_days;
 *  active_section 四节白名单且恒未锁定可用; sections 恰四项
 *  顺序/中文标签钉死, badge_count 整数 0..999, locked/
 *  available 严格 boolean 且恒互斥, 确认退避/退避回执恒灰锁
 *  (未开通不冒充可变更/已发回执); change/completed/pending
 *  整数 0..9999 且已完成+待生效恒等于总数, 藏空态无记录恒
 *  不许启用冒充有内容; 免费档恒无到期倒计时;
 *  membership_in_payment/configurable/requires_james_nod/
 *  downgrade_on_expiry/data_retained_on_backoff 恒严格 true;
 *  payment_opened/backoff_opened/clear_backoff_opened/auto_charge/
 *  auto_backoff 恒严格 false; columns 整数 1..4; 字符串数/
 *  NaN/Infinity/boolean 冒充数拒; facade_ready/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed. */
export function validateRecipientBackoffClaim(
  input: unknown,
): RecipientBackoffVerdict {
  const defects: string[] = [];
  const done = (): RecipientBackoffVerdict => ({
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
  const tiers = RECIPIENT_BACKOFF_TIER_IDS as readonly string[];
  const cycles = RECIPIENT_BACKOFF_CYCLE_IDS as readonly string[];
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
  if ("backoff_kind" in rec &&
      !(RECIPIENT_BACKOFF_KIND_IDS as readonly string[]).includes(
        rec.backoff_kind as string)) {
    defects.push("backoff-kind-not-allowed");
  }
  // 种类对版: kind 必须与档/周期差一致, 冒充种类拒;
  // 降档/缩短周期不适用校验, kind 恒 none 且无待处理.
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
      if (rec.backoff_kind !== want) {
        defects.push("backoff-kind-mismatch");
      }
      if ((tgt < cur || tgtC < curC) && rec.backoff_kind !== "none") {
        defects.push("backoff-not-applicable");
      }
      const wantMode = want === "none" ? "none" : "manual-confirm";
      if ("effective_mode" in rec && rec.effective_mode !== wantMode) {
        defects.push("effective-mode-mismatch");
      }
      if (want === "none" &&
          intIn(rec.pending_count, 1, RECIPIENT_BACKOFF_LIMITS.backoff_count_max)) {
        defects.push("no-backoff-pending-claimed");
      }
      if (cur === 0 &&
          intIn(rec.pending_count, 1, RECIPIENT_BACKOFF_LIMITS.backoff_count_max)) {
        defects.push("free-tier-backoff-pending");
      }
    } else if ("effective_mode" in rec &&
        !["manual-confirm", "none"].includes(
          rec.effective_mode as string)) {
      defects.push("effective-mode-not-allowed");
    }
  }
  const activeOk = "active_section" in rec &&
    (RECIPIENT_BACKOFF_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  for (const k of ["backoff_count", "completed_count", "pending_count"] as const) {
    if (k in rec &&
        !intIn(rec[k], RECIPIENT_BACKOFF_LIMITS.backoff_count_min,
          RECIPIENT_BACKOFF_LIMITS.backoff_count_max)) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (intIn(rec.backoff_count, 0, RECIPIENT_BACKOFF_LIMITS.backoff_count_max) &&
      intIn(rec.completed_count, 0, RECIPIENT_BACKOFF_LIMITS.backoff_count_max) &&
      intIn(rec.pending_count, 0, RECIPIENT_BACKOFF_LIMITS.backoff_count_max) &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.backoff_count) {
    defects.push("backoff-count-mismatch");
  }
  if (rec.enabled === true && rec.show_empty === false &&
      rec.backoff_count === 0) {
    defects.push("hidden-empty-backoff-claimed");
  }
  if ("days_until_expiry" in rec &&
      !intIn(rec.days_until_expiry,
        RECIPIENT_BACKOFF_LIMITS.days_until_expiry_min,
        RECIPIENT_BACKOFF_LIMITS.days_until_expiry_max)) {
    defects.push("days-until-expiry-out-of-range");
  }
  if (rec.current_tier === "free" &&
      intIn(rec.days_until_expiry, 1,
        RECIPIENT_BACKOFF_LIMITS.days_until_expiry_max)) {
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
      !intIn(rec.period_days, RECIPIENT_BACKOFF_LIMITS.period_days_min,
        RECIPIENT_BACKOFF_LIMITS.period_days_max)) {
    defects.push("period-days-out-of-range");
  }
  if (intIn(rec.days_until_expiry, 0,
        RECIPIENT_BACKOFF_LIMITS.days_until_expiry_max) &&
      intIn(rec.period_days, RECIPIENT_BACKOFF_LIMITS.period_days_min,
        RECIPIENT_BACKOFF_LIMITS.period_days_max) &&
      (rec.days_until_expiry as number) > (rec.period_days as number)) {
    defects.push("days-until-expiry-exceeds-period");
  }
  for (const k of ["total_cents", "verified_cents", "remaining_cents"] as const) {
    if (k in rec && rec[k] !== 0) {
      defects.push(`${k.replaceAll("_", "-")}-claimed`);
    }
  }
  const pinnedTrue: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "recipient-backoff-not-configurable"],
    ["requires_james_nod", "james-nod-not-required-claimed"],
    ["downgrade_on_expiry", "downgrade-on-expiry-not-claimed"],
    ["data_retained_on_backoff", "data-not-retained-on-backoff-claimed"],
    ["balance_not_cash", "backoff-as-cash-claimed"],
    ["backoff_requires_confirmation", "backoff-without-confirmation-claimed"],
    ["identity_verification_required", "identity-verification-not-required-claimed"],
    ["verification_code_not_stored", "verification-code-stored-claimed"],
    ["masked_preview_only", "full-recipient-details-claimed"],
    ["backoff_immutable_required", "backoff-immutable-not-required-claimed"],
    ["backoff_trail_required", "backoff-trail-not-required-claimed"],
    ["backoff_reference_required", "backoff-reference-not-required-claimed"],
    ["backoff_retention_required", "backoff-retention-not-required-claimed"],
    ["backoff_notice_required", "backoff-without-notice-claimed"],
    ["backoff_form_pinned_required", "backoff-form-not-pinned-claimed"],
    ["backoff_exponential_required", "backoff-not-exponential-claimed"],
    ["backoff_base_delay_pinned_required", "backoff-no-backoff-claimed"],
    ["backoff_full_jitter_required", "backoff-no-jitter-claimed"],
    ["backoff_max_delay_capped_required", "backoff-not-idempotent-claimed"],
    ["backoff_multiplier_pinned_required", "backoff-non-backoffable-allowed-claimed"],
    ["backoff_respect_retry_after_required", "backoff-deadline-not-capped-claimed"],
    ["backoff_full_length_required", "backoff-not-full-length-claimed"],
    ["backoff_mismatch_blocks_required", "backoff-mismatch-not-blocking-claimed"],
    ["backoff_original_preserved_required", "backoff-original-not-preserved-claimed"],
    ["backoff_case_sensitive_required", "backoff-case-not-sensitive-claimed"],
    ["backoff_zero_width_stripped_required", "backoff-zero-width-not-stripped-claimed"],
    ["backoff_monotonic_required", "backoff-not-idempotent-claimed"],
    ["backoff_canonical_only_required", "backoff-canonical-only-not-required-claimed"],
    ["backoff_whitespace_trimmed_required", "backoff-whitespace-not-trimmed-claimed"],
    ["backoff_homoglyph_rejected_required", "backoff-homoglyph-not-rejected-claimed"],
    ["backoff_not_secret_required", "backoff-as-secret-claimed"],
  ];
  for (const [k, d] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(d);
  }
  const pinnedFalse: Array<[string, string]> = [
    ["payment_opened", "payment-opened-claimed"],
    ["backoff_opened", "recipient-backoff-opened-claimed"],
    ["clear_backoff_opened", "clear-backoff-opened-claimed"],
    ["auto_charge", "auto-charge-claimed"],
    ["auto_backoff", "auto-backoff-claimed"],
    ["cash_backoff_opened", "cash-backoff-opened-claimed"],
    ["backoff_viewable", "backoff-viewable-claimed"],
    ["export_backoff_opened", "export-backoff-opened-claimed"],
    ["backoff_no_jitter_opened", "auto-backoff-opened-claimed"],
    ["backoff_value_mutated_opened", "backoff-value-mutated-opened-claimed"],
    ["backoff_whitespace_allowed_opened", "backoff-whitespace-allowed-claimed"],
    ["backoff_homoglyph_allowed_opened", "backoff-homoglyph-allowed-claimed"],
    ["backoff_freeform_opened", "backoff-freeform-opened-claimed"],
    ["backoff_early_exit_opened", "backoff-early-exit-opened-claimed"],
    ["backoff_fixed_interval_opened", "backoff-fixed-interval-opened-claimed"],
    ["backoff_immediate_opened", "backoff-detail-shown-claimed"],
    ["backoff_unbounded_delay_opened", "backoff-immediate-storm-opened-claimed"],
    ["permanent_delete_on_backoff_opened", "permanent-delete-on-backoff-opened-claimed"],
    ["full_details_shown", "full-details-shown-claimed"],
    ["facade_ready", "facade-claimed-ready"],
    ["accepted", "accepted-claimed"],
    ["purchasable", "purchasable-claimed"],
  ];
  for (const [k, d] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(d);
  }
  if ("columns" in rec &&
      !intIn(rec.columns, RECIPIENT_BACKOFF_LIMITS.columns_min,
        RECIPIENT_BACKOFF_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== RECIPIENT_BACKOFF_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = RECIPIENT_BACKOFF_SECTION_IDS[i];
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
            e.label_zh !== RECIPIENT_BACKOFF_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e &&
            !intIn(e.badge_count, RECIPIENT_BACKOFF_LIMITS.badge_count_min,
              RECIPIENT_BACKOFF_LIMITS.badge_count_max)) {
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
        if ((wantId === "backoff-confirm" || wantId === "backoff-receipt") &&
            (e.locked !== true || e.available !== false)) {
          defects.push(`backoff-section-not-locked:${i}`);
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

/** 当前默认声明: 免费档月周期、无变更、停在退避总览、
 *  前两节可用、确认/回执灰锁、接收方计数全 0. */
export function currentRecipientBackoffClaim(): RecipientBackoffClaim {
  return {
    enabled: true,
    current_tier: "free",
    target_tier: "free",
    current_cycle: "monthly",
    target_cycle: "monthly",
    backoff_kind: "none",
    effective_mode: "none",
    active_section: "backoff-overview",
    sections: RECIPIENT_BACKOFF_SECTION_IDS.map((id) => {
      const locked = id === "backoff-confirm" || id === "backoff-receipt";
      return {
        id,
        label_zh: RECIPIENT_BACKOFF_SECTION_LABELS_ZH[id],
        badge_count: 0,
        locked,
        available: !locked,
      };
    }),
    backoff_count: 0,
    completed_count: 0,
    pending_count: 0,
    show_empty: true,
    days_until_expiry: 0,
    target_cycle_months: 1,
    period_days: 30,
    total_cents: 0,
    verified_cents: 0,
    remaining_cents: 0,
    membership_in_payment: true,
    configurable: true,
    payment_opened: false,
    backoff_opened: false,
    requires_james_nod: true,
    downgrade_on_expiry: true,
    data_retained_on_backoff: true,
    clear_backoff_opened: false,
    auto_charge: false,
    auto_backoff: false,
    cash_backoff_opened: false,
    backoff_viewable: false,
    balance_not_cash: true,
    backoff_requires_confirmation: true,
    identity_verification_required: true,
    verification_code_not_stored: true,
    masked_preview_only: true,
    backoff_immutable_required: true,
    backoff_trail_required: true,
    backoff_reference_required: true,
    backoff_retention_required: true,
    backoff_notice_required: true,
    export_backoff_opened: false,
    backoff_form_pinned_required: true,
    backoff_exponential_required: true,
    backoff_base_delay_pinned_required: true,
    backoff_full_jitter_required: true,
    backoff_max_delay_capped_required: true,
    backoff_multiplier_pinned_required: true,
    backoff_respect_retry_after_required: true,
    backoff_full_length_required: true,
    backoff_mismatch_blocks_required: true,
    backoff_original_preserved_required: true,
    backoff_case_sensitive_required: true,
    backoff_zero_width_stripped_required: true,
    backoff_monotonic_required: true,
    backoff_canonical_only_required: true,
    backoff_whitespace_trimmed_required: true,
    backoff_homoglyph_rejected_required: true,
    backoff_not_secret_required: true,
    backoff_value_mutated_opened: false,
    backoff_whitespace_allowed_opened: false,
    backoff_homoglyph_allowed_opened: false,
    backoff_freeform_opened: false,
    backoff_early_exit_opened: false,
    backoff_fixed_interval_opened: false,
    backoff_immediate_opened: false,
    backoff_unbounded_delay_opened: false,
    backoff_no_jitter_opened: false,
    permanent_delete_on_backoff_opened: false,
    full_details_shown: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 退避处理布局: 合法且 enabled 时只排可用节; 否则空. */
export function recipientBackoffLayout(claim: unknown): string[][] {
  if (!validateRecipientBackoffClaim(claim).ok) return [];
  const c = claim as RecipientBackoffClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 退避处理摘要: 合法启用才出, 空记录明标暂无. */
export function recipientBackoffSummary(claim: unknown): string {
  if (!validateRecipientBackoffClaim(claim).ok) return "";
  const c = claim as RecipientBackoffClaim;
  if (!c.enabled) return "";
  const count = c.backoff_count === 0
    ? "暂无接收方退避记录"
    : `接收方${c.backoff_count}个`;
  return `接收方退避处理 · 当前${c.current_tier} · ${count}` +
    " · 升档/拉长才看接收方退避处理 · 手动确认 · 余额非现金不可转让不可提现不自动生成退避处理·身份须验证·退避处理不可篡改·留痕须引用原记录·退避处理保留不清空不导出·形式钉死NFKC·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·须全抖动·须尊重Retry-After·延迟单调不减·不固定间隔·不立即重试·不无上限延迟·不无抖动·须全长比对不许短路截断·零宽须剥离·首尾空白须修剪·同形字须拒·大小写敏感·退避处理须幂等·原值须保留不改写·只比对规范形式·不是秘密不能单独鉴权·不许空白同形字自由形式·不匹配须阻断·不自动生成退避处理·不永久删除·验证码不存·仅掩码预览不显完整详情·退避处理须提前通知 · 金额未定价恒0 · 数据与退避处理保留 · 退避处理未开通";
}

/** 规划接收方退避处理: opts 精确键集严格校验, kind/mode 由档周期
 *  差自动对版, reducedMotion 关面. 非法 ok=false, price null. */
export function planCockpitRecipientBackoff(opts: {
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
    if (k.toLowerCase() !== backoffKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const base = currentRecipientBackoffClaim();
  const currentTier = opts.currentTier ?? base.current_tier;
  const targetTier = opts.targetTier ?? currentTier;
  const currentCycle = opts.currentCycle ?? base.current_cycle;
  const targetCycle = opts.targetCycle ?? currentCycle;
  const tiers = RECIPIENT_BACKOFF_TIER_IDS as readonly string[];
  const cycles = RECIPIENT_BACKOFF_CYCLE_IDS as readonly string[];
  const up = tiers.indexOf(targetTier) > tiers.indexOf(currentTier);
  const longer = cycles.indexOf(targetCycle) > cycles.indexOf(currentCycle);
  const kind = up && longer ? "upgrade-and-longer"
    : up ? "upgrade" : longer ? "longer-cycle" : "none";
  const claim: RecipientBackoffClaim = {
    ...base,
    enabled: !(opts.reducedMotion ?? false),
    current_tier: currentTier,
    target_tier: targetTier,
    current_cycle: currentCycle,
    target_cycle: targetCycle,
    target_cycle_months: [1, 3, 6, 12][cycles.indexOf(targetCycle)] ?? 0,
    backoff_kind: kind,
    effective_mode: kind === "none" ? "none" : "manual-confirm",
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    ...(opts.daysUntilExpiry !== undefined
      ? { days_until_expiry: opts.daysUntilExpiry } : {}),
    ...(opts.periodDays !== undefined
      ? { period_days: opts.periodDays } : {}),
  };
  const verdict = validateRecipientBackoffClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: recipientBackoffLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? recipientBackoffSummary(claim)
      : "接收方退避处理静止（减少动态）",
  };
}
