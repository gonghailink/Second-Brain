// Cockpit recipient index core — 接收方索引 + 严格校验 (James
// 2026-12-23: 会员在支付系统里面衍生、套餐整合进母体只连驾驶舱
// 不对外暴露; 价格与所有数值都不写死、灵活设置; price=null
// 未定价未开卖, 收款开通等 James 点头 — 收款未开通即无真实
// 真实接收方索引, 金额恒 0 示例不冒充真数; 索引只适用于升档/
// 拉长周期, 手动确认、不自动扣费、不立即收费, 到期先降级,
// 不立刻删数据). 与 cycle-change/upgrade-entry 分工: 那两核管
// 变更方向, 本核只管接收方索引面（索引稳定索引排序、位置连续、重建索引须手动确认、不许插队、不自动/不静默重建索引、索引须钉算法、索引不匹配须阻断、索引不可篡改、留痕须引用原记录、保留不清空不导出、仅掩码预览不显完整详情）（recipient-entry 核管入口、recipient-verify 核管验证面、recipient-checksum 核管校验和面、recipient-list 核管列表面、recipient-detail 核管详情面、recipient-remove 核管删除面、recipient-history 核管历史面、transfer 核管转让动作、balance/frozen/release/credit/withdraw 各管其面） (确认/回执灰锁); 余额非现金、不可转让、不可提现、不自动生成索引、查看须手动确认、身份须验证、验证码不存不显、仅掩码预览不显完整详情、未开通.
// Pure logic, no bindings, no real recipient / money movement.
// Facade is NOT finished: facade_ready pinned strictly false.
// accepted=false, price=null, purchasable=false until
// Commander acceptance / James pricing.
export const RECIPIENT_INDEX_SECTION_IDS = [
  "index-overview", "index-info", "index-confirm", "index-receipt",
] as const;
export type RecipientIndexSectionId = (typeof RECIPIENT_INDEX_SECTION_IDS)[number];

export const RECIPIENT_INDEX_SECTION_LABELS_ZH: Record<RecipientIndexSectionId, string> = {
  "index-overview": "索引总览",
  "index-info": "索引明细",
  "index-confirm": "确认索引",
  "index-receipt": "索引回执",
};

export const RECIPIENT_INDEX_TIER_IDS = ["free", "entry", "mid", "high"] as const;
export const RECIPIENT_INDEX_CYCLE_IDS = [
  "monthly", "quarterly", "semiannual", "annual",
] as const;
export const RECIPIENT_INDEX_KIND_IDS = [
  "none", "upgrade", "longer-cycle", "upgrade-and-longer",
] as const;

export const RECIPIENT_INDEX_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  index_count_min: 0, index_count_max: 9999,
  days_until_expiry_min: 0, days_until_expiry_max: 366,
  period_days_min: 1, period_days_max: 366,
  total_cents_min: 0, total_cents_max: 0,
} as const;

export interface RecipientIndexSectionEntry {
  id: string;
  label_zh: string;
  badge_count: number;
  locked: boolean;
  available: boolean;
}

export interface RecipientIndexClaim {
  enabled: boolean;
  current_tier: string;
  target_tier: string;
  current_cycle: string;
  target_cycle: string;
  index_kind: string;
  effective_mode: string;
  active_section: string;
  sections: RecipientIndexSectionEntry[];
  index_count: number;
  completed_count: number;
  pending_count: number;
  show_empty: boolean;
  days_until_expiry: number;
  target_cycle_months: number;
  period_days: number;
  total_cents: number;
  indexed_cents: number;
  remaining_cents: number;
  membership_in_payment: boolean;
  configurable: boolean;
  payment_opened: boolean;
  index_opened: boolean;
  requires_james_nod: boolean;
  downgrade_on_expiry: boolean;
  data_retained_on_index: boolean;
  clear_index_opened: boolean;
  auto_charge: boolean;
  auto_index: boolean;
  cash_index_opened: boolean;
  index_viewable: boolean;
  balance_not_cash: boolean;
  index_requires_confirmation: boolean;
  identity_verification_required: boolean;
  verification_code_not_stored: boolean;
  masked_preview_only: boolean;
  index_immutable_required: boolean;
  index_trail_required: boolean;
  index_reference_required: boolean;
  index_retention_required: boolean;
  index_notice_required: boolean;
  export_index_opened: boolean;
  index_algorithm_required: boolean;
  index_mismatch_blocks_required: boolean;
  index_continuous_required: boolean;
  index_sequence_required: boolean;
  index_gap_ignored_opened: boolean;
  index_start_at_one_required: boolean;
  index_unique_required: boolean;
  index_monotonic_required: boolean;
  index_no_reuse_after_revoke_required: boolean;
  index_gap_allowed: boolean;
  index_duplicate_allowed: boolean;
  index_reuse_after_revoke_enabled: boolean;
  index_recompute_required: boolean;
  index_stable_sort_required: boolean;
  index_position_contiguous_required: boolean;
  index_reindex_manual_confirm_required: boolean;
  index_key_unique_required: boolean;
  index_points_to_source_required: boolean;
  index_stale_blocks_required: boolean;
  index_rebuild_manual_confirm_required: boolean;
  auto_rebuild_index_opened: boolean;
  index_as_source_opened: boolean;
  priority_jumping_enabled: boolean;
  auto_reindex_opened: boolean;
  silent_reindex_opened: boolean;
  auto_index_opened: boolean;
  permanent_delete_on_index_opened: boolean;
  full_details_shown: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface RecipientIndexVerdict {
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
  "target_cycle", "index_kind", "effective_mode", "active_section",
  "sections", "index_count", "completed_count", "pending_count",
  "show_empty", "days_until_expiry", "target_cycle_months", "period_days",
  "total_cents", "indexed_cents", "remaining_cents", "membership_in_payment",
  "configurable", "payment_opened", "index_opened",
  "requires_james_nod", "downgrade_on_expiry",
  "data_retained_on_index", "clear_index_opened", "auto_charge",
  "auto_index", "cash_index_opened", "index_viewable", "balance_not_cash", "index_requires_confirmation", "identity_verification_required", "verification_code_not_stored", "masked_preview_only", "index_immutable_required", "index_trail_required", "index_reference_required", "index_retention_required", "index_notice_required", "export_index_opened", "index_algorithm_required", "index_mismatch_blocks_required", "index_continuous_required", "index_sequence_required", "index_gap_ignored_opened", "index_recompute_required", "index_start_at_one_required", "index_unique_required", "index_monotonic_required", "index_no_reuse_after_revoke_required", "index_gap_allowed", "index_duplicate_allowed", "index_reuse_after_revoke_enabled", "auto_index_opened", "index_stable_sort_required", "index_position_contiguous_required", "index_reindex_manual_confirm_required", "index_key_unique_required", "index_points_to_source_required", "index_stale_blocks_required", "index_rebuild_manual_confirm_required", "auto_rebuild_index_opened", "index_as_source_opened", "priority_jumping_enabled", "auto_reindex_opened", "silent_reindex_opened", "permanent_delete_on_index_opened", "full_details_shown", "columns", "facade_ready", "accepted",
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

/** 严格校验接收方索引声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角/Symbol 伪装键一律拒, 条目级同严);
 *  enabled/show_empty 严格 boolean; current/target_tier 四档、
 *  current/target_cycle 四周期、index_kind 四类白名单大小写
 *  敏感且方向恒对版 (longer 目标周期更长、shorter 更短、none 同周期; 目标档恒等于当前档, 方向冒充校验拒), 有待生效
 *  变更时 kind 恒非 none; effective_mode 对版 (有校验恒 manual-confirm 手动确认、none 恒 none); total/recipientn/remaining_cents 未定价恒 0; days_until_expiry 不超 period_days;
 *  active_section 四节白名单且恒未锁定可用; sections 恰四项
 *  索引/中文标签钉死, badge_count 整数 0..999, locked/
 *  available 严格 boolean 且恒互斥, 确认索引/索引回执恒灰锁
 *  (未开通不冒充可变更/已发回执); change/completed/pending
 *  整数 0..9999 且已完成+待生效恒等于总数, 藏空态无记录恒
 *  不许启用冒充有内容; 免费档恒无到期倒计时;
 *  membership_in_payment/configurable/requires_james_nod/
 *  downgrade_on_expiry/data_retained_on_index 恒严格 true;
 *  payment_opened/index_opened/clear_index_opened/auto_charge/
 *  auto_index 恒严格 false; columns 整数 1..4; 字符串数/
 *  NaN/Infinity/boolean 冒充数拒; facade_ready/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed. */
export function validateRecipientIndexClaim(
  input: unknown,
): RecipientIndexVerdict {
  const defects: string[] = [];
  const done = (): RecipientIndexVerdict => ({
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
  const tiers = RECIPIENT_INDEX_TIER_IDS as readonly string[];
  const cycles = RECIPIENT_INDEX_CYCLE_IDS as readonly string[];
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
  if ("index_kind" in rec &&
      !(RECIPIENT_INDEX_KIND_IDS as readonly string[]).includes(
        rec.index_kind as string)) {
    defects.push("index-kind-not-allowed");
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
      if (rec.index_kind !== want) {
        defects.push("index-kind-mismatch");
      }
      if ((tgt < cur || tgtC < curC) && rec.index_kind !== "none") {
        defects.push("index-not-applicable");
      }
      const wantMode = want === "none" ? "none" : "manual-confirm";
      if ("effective_mode" in rec && rec.effective_mode !== wantMode) {
        defects.push("effective-mode-mismatch");
      }
      if (want === "none" &&
          intIn(rec.pending_count, 1, RECIPIENT_INDEX_LIMITS.index_count_max)) {
        defects.push("no-index-pending-claimed");
      }
      if (cur === 0 &&
          intIn(rec.pending_count, 1, RECIPIENT_INDEX_LIMITS.index_count_max)) {
        defects.push("free-tier-index-pending");
      }
    } else if ("effective_mode" in rec &&
        !["manual-confirm", "none"].includes(
          rec.effective_mode as string)) {
      defects.push("effective-mode-not-allowed");
    }
  }
  const activeOk = "active_section" in rec &&
    (RECIPIENT_INDEX_SECTION_IDS as readonly string[]).includes(
      rec.active_section as string);
  if ("active_section" in rec && !activeOk) {
    defects.push("active-section-not-allowed");
  }
  for (const k of ["index_count", "completed_count", "pending_count"] as const) {
    if (k in rec &&
        !intIn(rec[k], RECIPIENT_INDEX_LIMITS.index_count_min,
          RECIPIENT_INDEX_LIMITS.index_count_max)) {
      defects.push(`${k.replaceAll("_", "-")}-out-of-range`);
    }
  }
  if (intIn(rec.index_count, 0, RECIPIENT_INDEX_LIMITS.index_count_max) &&
      intIn(rec.completed_count, 0, RECIPIENT_INDEX_LIMITS.index_count_max) &&
      intIn(rec.pending_count, 0, RECIPIENT_INDEX_LIMITS.index_count_max) &&
      (rec.completed_count as number) + (rec.pending_count as number) !==
        rec.index_count) {
    defects.push("index-count-mismatch");
  }
  if (rec.enabled === true && rec.show_empty === false &&
      rec.index_count === 0) {
    defects.push("hidden-empty-index-claimed");
  }
  if ("days_until_expiry" in rec &&
      !intIn(rec.days_until_expiry,
        RECIPIENT_INDEX_LIMITS.days_until_expiry_min,
        RECIPIENT_INDEX_LIMITS.days_until_expiry_max)) {
    defects.push("days-until-expiry-out-of-range");
  }
  if (rec.current_tier === "free" &&
      intIn(rec.days_until_expiry, 1,
        RECIPIENT_INDEX_LIMITS.days_until_expiry_max)) {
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
      !intIn(rec.period_days, RECIPIENT_INDEX_LIMITS.period_days_min,
        RECIPIENT_INDEX_LIMITS.period_days_max)) {
    defects.push("period-days-out-of-range");
  }
  if (intIn(rec.days_until_expiry, 0,
        RECIPIENT_INDEX_LIMITS.days_until_expiry_max) &&
      intIn(rec.period_days, RECIPIENT_INDEX_LIMITS.period_days_min,
        RECIPIENT_INDEX_LIMITS.period_days_max) &&
      (rec.days_until_expiry as number) > (rec.period_days as number)) {
    defects.push("days-until-expiry-exceeds-period");
  }
  for (const k of ["total_cents", "indexed_cents", "remaining_cents"] as const) {
    if (k in rec && rec[k] !== 0) {
      defects.push(`${k.replaceAll("_", "-")}-claimed`);
    }
  }
  const pinnedTrue: Array<[string, string]> = [
    ["membership_in_payment", "membership-not-in-payment"],
    ["configurable", "recipient-index-not-configurable"],
    ["requires_james_nod", "james-nod-not-required-claimed"],
    ["downgrade_on_expiry", "downgrade-on-expiry-not-claimed"],
    ["data_retained_on_index", "data-not-retained-on-index-claimed"],
    ["balance_not_cash", "index-as-cash-claimed"],
    ["index_requires_confirmation", "index-without-confirmation-claimed"],
    ["identity_verification_required", "identity-verification-not-required-claimed"],
    ["verification_code_not_stored", "verification-code-stored-claimed"],
    ["masked_preview_only", "full-recipient-details-claimed"],
    ["index_immutable_required", "index-immutable-not-required-claimed"],
    ["index_trail_required", "index-trail-not-required-claimed"],
    ["index_reference_required", "index-reference-not-required-claimed"],
    ["index_retention_required", "index-retention-not-required-claimed"],
    ["index_notice_required", "index-without-notice-claimed"],
    ["index_algorithm_required", "index-algorithm-not-pinned-claimed"],
    ["index_mismatch_blocks_required", "index-mismatch-not-blocking-claimed"],
    ["index_continuous_required", "index-continuous-not-required-claimed"],
    ["index_sequence_required", "index-sequence-not-required-claimed"],
    ["index_recompute_required", "index-recompute-not-required-claimed"],
    ["index_start_at_one_required", "index-start-at-one-required-not-required-claimed"],
    ["index_unique_required", "index-unique-required-not-required-claimed"],
    ["index_monotonic_required", "index-monotonic-required-not-required-claimed"],
    ["index_no_reuse_after_revoke_required", "index-no-reuse-after-revoke-required-not-required-claimed"],
    ["index_stable_sort_required", "index-stable-sort-not-required-claimed"],
    ["index_position_contiguous_required", "index-position-contiguous-not-required-claimed"],
    ["index_reindex_manual_confirm_required", "index-reindex-manual-confirm-not-required-claimed"],
    ["index_key_unique_required", "index-key-unique-required-not-required-claimed"],
    ["index_points_to_source_required", "index-points-to-source-required-not-required-claimed"],
    ["index_stale_blocks_required", "index-stale-blocks-required-not-required-claimed"],
    ["index_rebuild_manual_confirm_required", "index-rebuild-manual-confirm-required-not-required-claimed"],
  ];
  for (const [k, d] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(d);
  }
  const pinnedFalse: Array<[string, string]> = [
    ["payment_opened", "payment-opened-claimed"],
    ["index_opened", "recipient-index-opened-claimed"],
    ["clear_index_opened", "clear-index-opened-claimed"],
    ["auto_charge", "auto-charge-claimed"],
    ["auto_index", "auto-index-claimed"],
    ["cash_index_opened", "cash-index-opened-claimed"],
    ["index_viewable", "index-viewable-claimed"],
    ["export_index_opened", "export-index-opened-claimed"],
    ["auto_index_opened", "auto-index-opened-claimed"],
    ["index_gap_ignored_opened", "index-gap-ignored-opened-claimed"],
    ["index_gap_allowed", "index-gap-allowed-claimed"],
    ["index_duplicate_allowed", "index-duplicate-allowed-claimed"],
    ["index_reuse_after_revoke_enabled", "index-reuse-after-revoke-enabled-claimed"],
    ["priority_jumping_enabled", "priority-jumping-enabled-claimed"],
    ["auto_reindex_opened", "auto-reindex-opened-claimed"],
    ["silent_reindex_opened", "silent-reindex-opened-claimed"],
    ["auto_rebuild_index_opened", "auto-rebuild-index-opened-claimed"],
    ["index_as_source_opened", "index-as-source-opened-claimed"],
    ["permanent_delete_on_index_opened", "permanent-delete-on-index-opened-claimed"],
    ["full_details_shown", "full-details-shown-claimed"],
    ["facade_ready", "facade-claimed-ready"],
    ["accepted", "accepted-claimed"],
    ["purchasable", "purchasable-claimed"],
  ];
  for (const [k, d] of pinnedFalse) {
    if (k in rec && rec[k] !== false) defects.push(d);
  }
  if ("columns" in rec &&
      !intIn(rec.columns, RECIPIENT_INDEX_LIMITS.columns_min,
        RECIPIENT_INDEX_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if ("sections" in rec) {
    const sections = rec.sections;
    if (!Array.isArray(sections) ||
        sections.length !== RECIPIENT_INDEX_SECTION_IDS.length) {
      defects.push("sections-not-four");
    } else {
      sections.forEach((entry, i) => {
        const wantId = RECIPIENT_INDEX_SECTION_IDS[i];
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
            e.label_zh !== RECIPIENT_INDEX_SECTION_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("badge_count" in e &&
            !intIn(e.badge_count, RECIPIENT_INDEX_LIMITS.badge_count_min,
              RECIPIENT_INDEX_LIMITS.badge_count_max)) {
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
        if ((wantId === "index-confirm" || wantId === "index-receipt") &&
            (e.locked !== true || e.available !== false)) {
          defects.push(`index-section-not-locked:${i}`);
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

/** 当前默认声明: 免费档月周期、无变更、停在索引总览、
 *  前两节可用、确认/回执灰锁、接收方计数全 0. */
export function currentRecipientIndexClaim(): RecipientIndexClaim {
  return {
    enabled: true,
    current_tier: "free",
    target_tier: "free",
    current_cycle: "monthly",
    target_cycle: "monthly",
    index_kind: "none",
    effective_mode: "none",
    active_section: "index-overview",
    sections: RECIPIENT_INDEX_SECTION_IDS.map((id) => {
      const locked = id === "index-confirm" || id === "index-receipt";
      return {
        id,
        label_zh: RECIPIENT_INDEX_SECTION_LABELS_ZH[id],
        badge_count: 0,
        locked,
        available: !locked,
      };
    }),
    index_count: 0,
    completed_count: 0,
    pending_count: 0,
    show_empty: true,
    days_until_expiry: 0,
    target_cycle_months: 1,
    period_days: 30,
    total_cents: 0,
    indexed_cents: 0,
    remaining_cents: 0,
    membership_in_payment: true,
    configurable: true,
    payment_opened: false,
    index_opened: false,
    requires_james_nod: true,
    downgrade_on_expiry: true,
    data_retained_on_index: true,
    clear_index_opened: false,
    auto_charge: false,
    auto_index: false,
    cash_index_opened: false,
    index_viewable: false,
    balance_not_cash: true,
    index_requires_confirmation: true,
    identity_verification_required: true,
    verification_code_not_stored: true,
    masked_preview_only: true,
    index_immutable_required: true,
    index_trail_required: true,
    index_reference_required: true,
    index_retention_required: true,
    index_notice_required: true,
    export_index_opened: false,
    index_algorithm_required: true,
    index_mismatch_blocks_required: true,
    index_continuous_required: true,
    index_sequence_required: true,
    index_gap_ignored_opened: false,
    index_start_at_one_required: true,
    index_unique_required: true,
    index_monotonic_required: true,
    index_no_reuse_after_revoke_required: true,
    index_gap_allowed: false,
    index_duplicate_allowed: false,
    index_reuse_after_revoke_enabled: false,
    index_recompute_required: true,
    index_stable_sort_required: true,
    index_position_contiguous_required: true,
    index_reindex_manual_confirm_required: true,
    index_key_unique_required: true,
    index_points_to_source_required: true,
    index_stale_blocks_required: true,
    index_rebuild_manual_confirm_required: true,
    auto_rebuild_index_opened: false,
    index_as_source_opened: false,
    priority_jumping_enabled: false,
    auto_reindex_opened: false,
    silent_reindex_opened: false,
    auto_index_opened: false,
    permanent_delete_on_index_opened: false,
    full_details_shown: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 索引布局: 合法且 enabled 时只排可用节; 否则空. */
export function recipientIndexLayout(claim: unknown): string[][] {
  if (!validateRecipientIndexClaim(claim).ok) return [];
  const c = claim as RecipientIndexClaim;
  if (!c.enabled) return [];
  const ids = c.sections.filter((e) => e.available).map((e) => e.id);
  const rows: string[][] = [];
  for (let i = 0; i < ids.length; i += c.columns) {
    rows.push(ids.slice(i, i + c.columns));
  }
  return rows;
}

/** 索引摘要: 合法启用才出, 空记录明标暂无. */
export function recipientIndexSummary(claim: unknown): string {
  if (!validateRecipientIndexClaim(claim).ok) return "";
  const c = claim as RecipientIndexClaim;
  if (!c.enabled) return "";
  const count = c.index_count === 0
    ? "暂无接收方索引记录"
    : `接收方${c.index_count}个`;
  return `接收方索引 · 当前${c.current_tier} · ${count}` +
    " · 升档/拉长才看接收方索引 · 手动确认 · 余额非现金不可转让不可提现不自动生成索引·身份须验证·索引不可篡改·留痕须引用原记录·索引保留不清空不导出·索引须钉算法·索引不匹配须阻断·索引连续不断·索引不可乱·缺口不许忽略放行·索引从1起·索引唯一·单调递增·撤销后不复用·不许索引空缺重复·须重算比对·索引稳定索引排序·位置连续·重建索引须手动确认·不许插队·不自动重建索引·不静默重建索引·不自动生成索引·不永久删除·验证码不存·仅掩码预览不显完整详情·索引须提前通知·索引键须唯一·索引须指向源记录·过期索引须阻断·重建索引须手动确认·不自动重建索引·索引不作源数据 · 金额未定价恒0 · 数据与索引保留 · 索引未开通";
}

/** 规划接收方索引: opts 精确键集严格校验, kind/mode 由档周期
 *  差自动对版, reducedMotion 关面. 非法 ok=false, price null. */
export function planCockpitRecipientIndex(opts: {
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
  const base = currentRecipientIndexClaim();
  const currentTier = opts.currentTier ?? base.current_tier;
  const targetTier = opts.targetTier ?? currentTier;
  const currentCycle = opts.currentCycle ?? base.current_cycle;
  const targetCycle = opts.targetCycle ?? currentCycle;
  const tiers = RECIPIENT_INDEX_TIER_IDS as readonly string[];
  const cycles = RECIPIENT_INDEX_CYCLE_IDS as readonly string[];
  const up = tiers.indexOf(targetTier) > tiers.indexOf(currentTier);
  const longer = cycles.indexOf(targetCycle) > cycles.indexOf(currentCycle);
  const kind = up && longer ? "upgrade-and-longer"
    : up ? "upgrade" : longer ? "longer-cycle" : "none";
  const claim: RecipientIndexClaim = {
    ...base,
    enabled: !(opts.reducedMotion ?? false),
    current_tier: currentTier,
    target_tier: targetTier,
    current_cycle: currentCycle,
    target_cycle: targetCycle,
    target_cycle_months: [1, 3, 6, 12][cycles.indexOf(targetCycle)] ?? 0,
    index_kind: kind,
    effective_mode: kind === "none" ? "none" : "manual-confirm",
    ...(opts.activeSection !== undefined
      ? { active_section: opts.activeSection } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    ...(opts.daysUntilExpiry !== undefined
      ? { days_until_expiry: opts.daysUntilExpiry } : {}),
    ...(opts.periodDays !== undefined
      ? { period_days: opts.periodDays } : {}),
  };
  const verdict = validateRecipientIndexClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: recipientIndexLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? recipientIndexSummary(claim)
      : "接收方索引静止（减少动态）",
  };
}
