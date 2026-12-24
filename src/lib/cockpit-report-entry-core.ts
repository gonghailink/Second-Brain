// Cockpit report-entry core — 报告入口面 + 严格校验
// (对齐团队定版:个人原始数据永不筛选/售卖,只有经本人明确同意、
// 可撤销、脱敏聚合且达最小队列才成报告入口;报告入口未开通、
// 未定价未开卖,军师 API 永不外卖,只卖其它引擎数据且须另行开通;
// 管理员不能看别人原始数据;OAuth 主路、scope 只读起步唯一
// mcp:read、凭证值永不进聊天;删号 30 天可恢复、导出先行).
// 与 industry-data 分工:那核管行业数据面,本核管报告入口面
// (总览/最新/详情/下载);最新/详情/下载恒灰锁,示例数不冒充真数,
// 报告须带来源标签、官方咬合才下结论、判定恒待补.
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed, no real user data,
// no report ever published or claimed published here.
export const REPORT_ENTRY_SECTION_IDS = [
  "report-overview", "latest-reports", "report-detail",
  "report-download",
] as const;
export type ReportEntrySectionId =
  (typeof REPORT_ENTRY_SECTION_IDS)[number];

export const REPORT_ENTRY_LABELS_ZH:
  Record<ReportEntrySectionId, string> = {
  "report-overview": "报告总览",
  "latest-reports": "最新报告",
  "report-detail": "报告详情",
  "report-download": "报告下载",
};

export const REPORT_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 3996,
  columns_min: 1, columns_max: 4,
  recovery_window_days: 30,
  partner_count_min: 0, partner_count_max: 999,
  category_count_min: 0, category_count_max: 999,
  min_cohort_size_min: 5, min_cohort_size_max: 1000,
  report_count_min: 0, report_count_max: 999999,
} as const;

export interface ReportEntrySection {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface ReportEntryClaim {
  enabled: boolean;
  signed_in: boolean;
  primary_method: string;
  scope: string;
  write_scope_enabled: boolean;
  credential_in_chat: boolean;
  report_entry_opened: boolean;
  report_available: boolean;
  subscription_opened: boolean;
  strategist_api_sold: boolean;
  download_available: boolean;
  preview_available: boolean;
  source_labels_required: boolean;
  official_bite_required: boolean;
  example_data: boolean;
  show_example_label: boolean;
  data_source: string;
  judgment: string;
  published_report_count: number;
  pending_report_count: number;
  download_count: number;
  consent_required: boolean;
  consent_revocable: boolean;
  min_cohort_enforced: boolean;
  desensitized_only: boolean;
  explicit_opt_in: boolean;
  default_off: boolean;
  blanket_consent: boolean;
  withdraw_available: boolean;
  withdrawal_immediate: boolean;
  raw_data_sold: boolean;
  raw_data_screened: boolean;
  admin_sees_raw: boolean;
  sharing_opened: boolean;
  export_offered: boolean;
  active_section: string;
  sections: ReportEntrySection[];
  total_badge: number;
  columns: number;
  partner_count: number;
  subscriber_count: number;
  category_count: number;
  published_category_count: number;
  report_count: number;
  min_cohort_size: number;
  recovery_window_days: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface ReportEntryVerdict {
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
  "enabled", "signed_in", "primary_method", "scope",
  "write_scope_enabled", "credential_in_chat",
  "report_entry_opened", "report_available",
  "subscription_opened", "strategist_api_sold", "download_available",
  "preview_available", "source_labels_required",
  "official_bite_required", "example_data", "show_example_label",
  "data_source", "judgment", "published_report_count",
  "pending_report_count", "download_count", "consent_required",
  "consent_revocable", "min_cohort_enforced",
  "desensitized_only", "explicit_opt_in",
  "default_off", "blanket_consent", "withdraw_available",
  "withdrawal_immediate", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "sharing_opened", "export_offered",
  "active_section", "sections", "total_badge", "columns",
  "partner_count", "subscriber_count", "category_count",
  "published_category_count",
  "report_count", "min_cohort_size", "recovery_window_days",
  "facade_ready", "accepted", "purchasable", "price",
]);
const SECTION_KEYS = new Set(["id", "label_zh", "locked", "badge_count"]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= lo && v <= hi;
}
function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): void {
  const seen = new Map<string, string>();
  for (const k of Object.keys(rec)) {
    const f = foldKey(k);
    if (seen.has(f)) defects.push(`${prefix}duplicate-folded-key:${f}`);
    seen.set(f, k);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!Object.prototype.hasOwnProperty.call(rec, k)) {
      defects.push(`${prefix}missing-key:${k}`);
    }
  }
  for (const s of Object.getOwnPropertySymbols(rec)) {
    defects.push(`${prefix}symbol-key:${String(s)}`);
  }
}

export function validateReportEntryClaim(
  input: unknown,
): ReportEntryVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-plain-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled", "credential_in_chat",
    "report_entry_opened", "report_available",
  "subscription_opened", "strategist_api_sold", "download_available",
  "preview_available", "source_labels_required",
  "official_bite_required", "example_data", "show_example_label",
    "consent_revocable", "min_cohort_enforced", "desensitized_only",
    "explicit_opt_in", "default_off", "blanket_consent",
    "withdraw_available", "withdrawal_immediate", "raw_data_sold",
    "raw_data_screened", "admin_sees_raw", "sharing_opened",
    "export_offered", "facade_ready", "accepted", "purchasable",
  ] as const;
  for (const k of boolKeys) {
    if (typeof input[k] !== "boolean") defects.push(`not-boolean:${k}`);
  }
  // 钉死护栏:OAuth 主路、只读 scope、写权限/凭证进聊天拒;
  // 同意须明确 opt-in、默认关、非一揽子、可撤销且撤回立即
  // 生效、只脱敏聚合;原始数据永不售卖/筛选、管理员不看
  // 别人原始数据;共享未开通、导出机会先行。
  if (input.primary_method !== "oauth") defects.push("primary-method-not-oauth");
  if (input.scope !== "mcp:read") defects.push("scope-not-mcp-read");
  if (input.write_scope_enabled !== false) defects.push("write-scope-claimed");
  if (input.credential_in_chat !== false) {
    defects.push("credential-in-chat-claimed");
  }
  if (input.consent_revocable !== true) defects.push("consent-not-revocable");
  if (input.desensitized_only !== true) defects.push("not-desensitized-only");
  if (input.explicit_opt_in !== true) defects.push("not-explicit-opt-in");
  if (input.default_off !== true) defects.push("consent-not-default-off");
  if (input.blanket_consent !== false) defects.push("blanket-consent-claimed");
  if (input.withdrawal_immediate !== true) {
    defects.push("withdrawal-not-immediate");
  }
  if (input.raw_data_sold !== false) defects.push("raw-data-sold-claimed");
  if (input.raw_data_screened !== false) {
    defects.push("raw-data-screened-claimed");
  }
  if (input.admin_sees_raw !== false) defects.push("admin-sees-raw-claimed");
  if (input.sharing_opened !== false) defects.push("sharing-opened-claimed");
  if (input.report_entry_opened !== false) {
    defects.push("report-entry-opened-claimed");
  }
  if (input.report_available !== false) defects.push("report-available-claimed");
  if (input.subscription_opened !== false) {
    defects.push("subscription-opened-claimed");
  }
  if (input.strategist_api_sold !== false) {
    defects.push("strategist-api-sold-claimed");
  }
  if (input.download_available !== false) defects.push("download-available-claimed");
  if (input.preview_available !== false) defects.push("preview-available-claimed");
  if (input.source_labels_required !== true) defects.push("source-labels-not-required");
  if (input.official_bite_required !== true) defects.push("official-bite-not-required");
  if (input.example_data !== true) defects.push("example-data-not-labelled");
  if (input.show_example_label !== true) defects.push("example-label-hidden");
  if (input.data_source !== "example") defects.push("data-source-not-example");
  if (input.judgment !== "pending") defects.push("judgment-not-pending");
  if (input.consent_required !== true) defects.push("consent-not-required");
  if (input.min_cohort_enforced !== true) {
    defects.push("min-cohort-not-enforced");
  }
  if (input.export_offered !== true) defects.push("export-not-offered");
  if (input.facade_ready !== false) defects.push("facade-ready-claimed");
  if (input.accepted !== false) defects.push("accepted-claimed");
  if (input.purchasable !== false) defects.push("purchasable-claimed");
  if (input.price !== null) defects.push("price-not-null");
  if (input.recovery_window_days
    !== REPORT_ENTRY_LIMITS.recovery_window_days) {
    defects.push("recovery-window-not-30");
  }

  if (!isIntIn(input.columns, REPORT_ENTRY_LIMITS.columns_min,
    REPORT_ENTRY_LIMITS.columns_max)) defects.push("columns-out-of-range");
  if (!isIntIn(input.total_badge, 0, REPORT_ENTRY_LIMITS.total_badge_max)) {
    defects.push("total-badge-out-of-range");
  }
  if (!isIntIn(input.partner_count, REPORT_ENTRY_LIMITS.partner_count_min,
    REPORT_ENTRY_LIMITS.partner_count_max)) {
    defects.push("partner-count-out-of-range");
  }
  if (!isIntIn(input.subscriber_count, REPORT_ENTRY_LIMITS.partner_count_min,
    REPORT_ENTRY_LIMITS.partner_count_max)) {
    defects.push("subscriber-count-out-of-range");
  }
  if (input.subscription_opened === false && input.subscriber_count !== 0) {
    defects.push("subscriber-count-without-subscription");
  }
  if (!isIntIn(input.category_count, REPORT_ENTRY_LIMITS.category_count_min,
    REPORT_ENTRY_LIMITS.category_count_max)) {
    defects.push("category-count-out-of-range");
  }
  if (!isIntIn(input.published_category_count,
    REPORT_ENTRY_LIMITS.category_count_min,
    REPORT_ENTRY_LIMITS.category_count_max)) {
    defects.push("published-category-count-out-of-range");
  }
  if (!isIntIn(input.report_count,
    REPORT_ENTRY_LIMITS.report_count_min,
    REPORT_ENTRY_LIMITS.report_count_max)) {
    defects.push("report-count-out-of-range");
  }
  for (const k of ["published_report_count", "pending_report_count", "download_count"] as const) {
    if (!isIntIn(input[k], 0, REPORT_ENTRY_LIMITS.report_count_max)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if (isIntIn(input.report_count, 0, REPORT_ENTRY_LIMITS.report_count_max)
    && isIntIn(input.published_report_count, 0, REPORT_ENTRY_LIMITS.report_count_max)
    && isIntIn(input.pending_report_count, 0, REPORT_ENTRY_LIMITS.report_count_max)
    && (input.published_report_count as number) + (input.pending_report_count as number)
      !== (input.report_count as number)) {
    defects.push("report-count-mismatch");
  }
  if (input.report_entry_opened === false
    && (input.published_report_count !== 0 || input.pending_report_count !== 0
      || input.download_count !== 0)) {
    defects.push("report-counts-without-opening");
  }
  // 最小队列门槛恒 >=5(小样本聚合冒充脱敏拒,防反推个人)。
  if (!isIntIn(input.min_cohort_size,
    REPORT_ENTRY_LIMITS.min_cohort_size_min,
    REPORT_ENTRY_LIMITS.min_cohort_size_max)) {
    defects.push("min-cohort-size-out-of-range");
  }
  // 共享未开通恒无合作方(没开通冒充已共享拒);示例数不冒充真数。
  if (input.sharing_opened === false && input.partner_count !== 0) {
    defects.push("partner-count-without-sharing");
  }
  // 按类同意对版:已同意类数不超总类数;未同意恒 0 类
  // (没同意冒充已授权某类拒);同意了恒可撤销、没同意
  // 无可撤销(锁死同意/无中生有撤销都拒)。
  if (isIntIn(input.category_count, 0, REPORT_ENTRY_LIMITS.category_count_max)
    && isIntIn(input.published_category_count, 0,
      REPORT_ENTRY_LIMITS.category_count_max)
    && (input.published_category_count as number)
      > (input.category_count as number)) {
    defects.push("published-categories-exceed-total");
  }
  // 聚合采集未开通恒零聚合类/零队列(没开通冒充已聚合拒);
  // 无同意不许撤销入口冒充可撤(同意本身归 consent 核)。
  if (input.report_entry_opened === false
    && input.published_category_count !== 0) {
    defects.push("published-categories-without-opening");
  }
  if (input.report_entry_opened === false
    && input.report_count !== 0) {
    defects.push("report-count-without-opening");
  }
  if (input.withdraw_available !== false) {
    defects.push("withdraw-available-without-collection");
  }

  // 四节顺序/标签钉死,徽章和对版;报告总览恒可见(访客也须先看清未开通/脱敏/最小队列);
  // 报告详情与报告下载恒灰锁(未开通不冒充已有报告在卖)。
  let badgeSum = 0;
  let activeLocked: boolean | null = null;
  const sections = input.sections;
  if (!Array.isArray(sections)
    || sections.length !== REPORT_ENTRY_SECTION_IDS.length) {
    defects.push("sections-not-exactly-four");
  } else {
    sections.forEach((s, i) => {
      if (!isPlainObject(s)) { defects.push(`section-not-object:${i}`); return; }
      checkKeys(s, SECTION_KEYS, defects, `section${i}:`);
      const wantId = REPORT_ENTRY_SECTION_IDS[i];
      if (s.id !== wantId) defects.push(`section-id-order:${i}`);
      if (s.label_zh !== REPORT_ENTRY_LABELS_ZH[wantId]) {
        defects.push(`section-label-mismatch:${i}`);
      }
      if (typeof s.locked !== "boolean") {
        defects.push(`section-not-boolean-locked:${i}`);
      }
      if (!isIntIn(s.badge_count, REPORT_ENTRY_LIMITS.badge_count_min,
        REPORT_ENTRY_LIMITS.badge_count_max)) {
        defects.push(`section-badge-out-of-range:${i}`);
      } else {
        badgeSum += s.badge_count as number;
      }
      if (s.id === input.active_section && typeof s.locked === "boolean") {
        activeLocked = s.locked;
      }
      if (wantId === "report-overview" && s.locked !== false) {
        defects.push("report-overview-not-visible");
      }
      if (wantId === "latest-reports" && s.locked !== true) {
        defects.push("latest-reports-not-locked");
      }
      if (wantId === "report-detail" && s.locked !== true) {
        defects.push("report-detail-not-locked");
      }
      if (wantId === "report-download" && s.locked !== true) {
        defects.push("report-download-not-locked");
      }
    });
    if (isIntIn(input.total_badge, 0, REPORT_ENTRY_LIMITS.total_badge_max)
      && input.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }

  const active = input.active_section;
  if (!(REPORT_ENTRY_SECTION_IDS as readonly string[])
    .includes(active as string)) {
    defects.push("active-section-unknown");
  }
  if (activeLocked === true) defects.push("active-section-locked");

  // 未登录访客:只许看聚合总览,不冒充已入聚合队列(没账号
  // 不冒充已授权,聚合恒默认关、须本人登录后明确同意)。
  if (input.signed_in === false) {
    if (active !== "report-overview") {
      defects.push("guest-active-not-report-overview");
    }
    if (input.report_count !== 0) {
      defects.push("guest-report-count-claimed");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentReportEntryClaim(): ReportEntryClaim {
  return {
    enabled: true,
    signed_in: false,
    primary_method: "oauth",
    scope: "mcp:read",
    write_scope_enabled: false,
    credential_in_chat: false,
    report_entry_opened: false,
    report_available: false,
    subscription_opened: false,
    strategist_api_sold: false,
    download_available: false,
    preview_available: false,
    source_labels_required: true,
    official_bite_required: true,
    example_data: true,
    show_example_label: true,
    data_source: "example",
    judgment: "pending",
    published_report_count: 0,
    pending_report_count: 0,
    download_count: 0,
    consent_required: true,
    consent_revocable: true,
    min_cohort_enforced: true,
    desensitized_only: true,
    explicit_opt_in: true,
    default_off: true,
    blanket_consent: false,
    withdraw_available: false,
    withdrawal_immediate: true,
    raw_data_sold: false,
    raw_data_screened: false,
    admin_sees_raw: false,
    sharing_opened: false,
    export_offered: true,
    active_section: "report-overview",
    sections: [
      { id: "report-overview", label_zh: "报告总览", locked: false, badge_count: 0 },
      { id: "latest-reports", label_zh: "最新报告", locked: true, badge_count: 0 },
      { id: "report-detail", label_zh: "报告详情", locked: true, badge_count: 0 },
      { id: "report-download", label_zh: "报告下载", locked: true, badge_count: 0 },
    ],
    total_badge: 0,
    columns: 1,
    partner_count: 0,
    subscriber_count: 0,
    category_count: 0,
    published_category_count: 0,
    report_count: 0,
    min_cohort_size: 20,
    recovery_window_days: 30,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function reportEntryLayout(
  claim: ReportEntryClaim,
): ReportEntrySection[][] {
  const v = validateReportEntryClaim(claim);
  if (!v.ok || !claim.enabled) return [];
  const rows: ReportEntrySection[][] = [];
  for (let i = 0; i < claim.sections.length; i += claim.columns) {
    rows.push(claim.sections.slice(i, i + claim.columns));
  }
  return rows;
}

export function reportEntrySummary(claim: ReportEntryClaim): string {
  const v = validateReportEntryClaim(claim);
  if (!v.ok || !claim.enabled) return "";
  if (!claim.signed_in) return "报告入口·未登录·未开通未开卖·示例标示例·判定待补";
return "报告入口·已登录·未开通未开卖·须来源标签官方咬合·判定待补";
}

export interface PlanReportEntryOpts {
  signedIn?: boolean;
  minCohortSize?: number;
  columns?: number;
  reducedMotion?: boolean;
}

const PLAN_KEYS = new Set([
  "signedIn", "minCohortSize", "columns", "reducedMotion",
]);

export function planCockpitReportEntry(
  opts: PlanReportEntryOpts = {},
): ReportEntryClaim {
  if (!isPlainObject(opts as unknown)) throw new Error("plan-opts-not-plain-object");
  const defects: string[] = [];
  const seen = new Map<string, string>();
  for (const k of Object.keys(opts)) {
    const f = foldKey(k);
    if (seen.has(f)) defects.push(`duplicate-folded-key:${f}`);
    seen.set(f, k);
    if (!PLAN_KEYS.has(k)) defects.push(`unknown-key:${k}`);
  }
  for (const s of Object.getOwnPropertySymbols(opts)) {
    defects.push(`symbol-key:${String(s)}`);
  }
  for (const k of ["signedIn", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      defects.push(`not-boolean:${k}`);
    }
  }
  if (opts.columns !== undefined
    && !isIntIn(opts.columns, REPORT_ENTRY_LIMITS.columns_min,
      REPORT_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if (opts.minCohortSize !== undefined
    && !isIntIn(opts.minCohortSize,
      REPORT_ENTRY_LIMITS.min_cohort_size_min,
      REPORT_ENTRY_LIMITS.min_cohort_size_max)) {
    defects.push("min-cohort-size-out-of-range");
  }
  if (defects.length > 0) throw new Error(defects.join(","));
  const claim = currentReportEntryClaim();
  if (opts.columns !== undefined) claim.columns = opts.columns;
  if (opts.minCohortSize !== undefined) {
    claim.min_cohort_size = opts.minCohortSize;
  }
  if (opts.signedIn) {
    claim.signed_in = true;
    // 登录后最新/详情/下载未开通恒灰锁;访客规划不解锁。
  }
  if (opts.reducedMotion) claim.enabled = false;
  return claim;
}
