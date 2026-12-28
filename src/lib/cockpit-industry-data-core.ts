// Cockpit industry-data core — 行业数据面 + 严格校验
// (对齐团队定版:个人原始数据永不筛选/售卖,只有经本人明确同意、
// 可撤销、脱敏聚合且达最小队列才成行业数据;行业数据未开通、
// 未定价未开卖,军师 API 永不外卖,只卖其它引擎数据且须另行开通;
// 管理员不能看别人原始数据;OAuth 主路、scope 只读起步唯一
// mcp:read、凭证值永不进聊天;删号 30 天可恢复、导出先行).
// 与 aggregate-entry 分工:那核管聚合采集面,本核管行业数据面
// (总览/分类/报告/订阅);报告与订阅恒灰锁,示例数不冒充真数.
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed, no real user data,
// no industry data ever published or claimed published here.
export const INDUSTRY_DATA_SECTION_IDS = [
  "industry-overview", "industry-categories", "industry-reports",
  "data-subscription",
] as const;
export type IndustryDataSectionId =
  (typeof INDUSTRY_DATA_SECTION_IDS)[number];

export const INDUSTRY_DATA_LABELS_ZH:
  Record<IndustryDataSectionId, string> = {
  "industry-overview": "行业总览",
  "industry-categories": "行业分类",
  "industry-reports": "行业报告",
  "data-subscription": "数据订阅",
};

export const INDUSTRY_DATA_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 3996,
  columns_min: 1, columns_max: 4,
  recovery_window_days: 30,
  partner_count_min: 0, partner_count_max: 999,
  category_count_min: 0, category_count_max: 999,
  min_cohort_size_min: 5, min_cohort_size_max: 1000,
  report_count_min: 0, report_count_max: 999999,
} as const;

export interface IndustryDataSection {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface IndustryDataClaim {
  enabled: boolean;
  signed_in: boolean;
  primary_method: string;
  scope: string;
  write_scope_enabled: boolean;
  credential_in_chat: boolean;
  industry_data_opened: boolean;
  report_available: boolean;
  subscription_opened: boolean;
  strategist_api_sold: boolean;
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
  sections: IndustryDataSection[];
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
  sellable: 0;
}

export interface IndustryDataVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
  sellable: 0;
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
  "industry_data_opened", "report_available",
  "subscription_opened", "strategist_api_sold", "consent_required",
  "consent_revocable", "min_cohort_enforced",
  "desensitized_only", "explicit_opt_in",
  "default_off", "blanket_consent", "withdraw_available",
  "withdrawal_immediate", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "sharing_opened", "export_offered",
  "active_section", "sections", "total_badge", "columns",
  "partner_count", "subscriber_count", "category_count",
  "published_category_count",
  "report_count", "min_cohort_size", "recovery_window_days",
  "facade_ready", "accepted", "purchasable", "price", "sellable",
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

export function validateIndustryDataClaim(
  input: unknown,
): IndustryDataVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-plain-object"], sellable: 0 };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled", "credential_in_chat",
    "industry_data_opened", "report_available",
  "subscription_opened", "strategist_api_sold", "consent_required",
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
  if (input.industry_data_opened !== false) {
    defects.push("industry-data-opened-claimed");
  }
  if (input.report_available !== false) defects.push("report-available-claimed");
  if (input.subscription_opened !== false) {
    defects.push("subscription-opened-claimed");
  }
  if (input.strategist_api_sold !== false) {
    defects.push("strategist-api-sold-claimed");
  }
  if (input.consent_required !== true) defects.push("consent-not-required");
  if (input.min_cohort_enforced !== true) {
    defects.push("min-cohort-not-enforced");
  }
  if (input.export_offered !== true) defects.push("export-not-offered");
  if (input.facade_ready !== false) defects.push("facade-ready-claimed");
  if (input.accepted !== false) defects.push("accepted-claimed");
  if (input.purchasable !== false) defects.push("purchasable-claimed");
  if (input.price !== null) defects.push("price-not-null");
  if (input.sellable !== 0) defects.push("sellable-claimed");
  if (input.recovery_window_days
    !== INDUSTRY_DATA_LIMITS.recovery_window_days) {
    defects.push("recovery-window-not-30");
  }

  if (!isIntIn(input.columns, INDUSTRY_DATA_LIMITS.columns_min,
    INDUSTRY_DATA_LIMITS.columns_max)) defects.push("columns-out-of-range");
  if (!isIntIn(input.total_badge, 0, INDUSTRY_DATA_LIMITS.total_badge_max)) {
    defects.push("total-badge-out-of-range");
  }
  if (!isIntIn(input.partner_count, INDUSTRY_DATA_LIMITS.partner_count_min,
    INDUSTRY_DATA_LIMITS.partner_count_max)) {
    defects.push("partner-count-out-of-range");
  }
  if (!isIntIn(input.subscriber_count, INDUSTRY_DATA_LIMITS.partner_count_min,
    INDUSTRY_DATA_LIMITS.partner_count_max)) {
    defects.push("subscriber-count-out-of-range");
  }
  if (input.subscription_opened === false && input.subscriber_count !== 0) {
    defects.push("subscriber-count-without-subscription");
  }
  if (!isIntIn(input.category_count, INDUSTRY_DATA_LIMITS.category_count_min,
    INDUSTRY_DATA_LIMITS.category_count_max)) {
    defects.push("category-count-out-of-range");
  }
  if (!isIntIn(input.published_category_count,
    INDUSTRY_DATA_LIMITS.category_count_min,
    INDUSTRY_DATA_LIMITS.category_count_max)) {
    defects.push("published-category-count-out-of-range");
  }
  if (!isIntIn(input.report_count,
    INDUSTRY_DATA_LIMITS.report_count_min,
    INDUSTRY_DATA_LIMITS.report_count_max)) {
    defects.push("report-count-out-of-range");
  }
  // 最小队列门槛恒 >=5(小样本聚合冒充脱敏拒,防反推个人)。
  if (!isIntIn(input.min_cohort_size,
    INDUSTRY_DATA_LIMITS.min_cohort_size_min,
    INDUSTRY_DATA_LIMITS.min_cohort_size_max)) {
    defects.push("min-cohort-size-out-of-range");
  }
  // 共享未开通恒无合作方(没开通冒充已共享拒);示例数不冒充真数。
  if (input.sharing_opened === false && input.partner_count !== 0) {
    defects.push("partner-count-without-sharing");
  }
  // 按类同意对版:已同意类数不超总类数;未同意恒 0 类
  // (没同意冒充已授权某类拒);同意了恒可撤销、没同意
  // 无可撤销(锁死同意/无中生有撤销都拒)。
  if (isIntIn(input.category_count, 0, INDUSTRY_DATA_LIMITS.category_count_max)
    && isIntIn(input.published_category_count, 0,
      INDUSTRY_DATA_LIMITS.category_count_max)
    && (input.published_category_count as number)
      > (input.category_count as number)) {
    defects.push("published-categories-exceed-total");
  }
  // 聚合采集未开通恒零聚合类/零队列(没开通冒充已聚合拒);
  // 无同意不许撤销入口冒充可撤(同意本身归 consent 核)。
  if (input.industry_data_opened === false
    && input.published_category_count !== 0) {
    defects.push("published-categories-without-opening");
  }
  if (input.industry_data_opened === false
    && input.report_count !== 0) {
    defects.push("report-count-without-opening");
  }
  if (input.withdraw_available !== false) {
    defects.push("withdraw-available-without-collection");
  }

  // 四节顺序/标签钉死,徽章和对版;行业总览恒可见(访客也须先看清未开通/脱敏/最小队列);
  // 行业报告与数据订阅恒灰锁(未开通不冒充已有报告在卖)。
  let badgeSum = 0;
  let activeLocked: boolean | null = null;
  const sections = input.sections;
  if (!Array.isArray(sections)
    || sections.length !== INDUSTRY_DATA_SECTION_IDS.length) {
    defects.push("sections-not-exactly-four");
  } else {
    sections.forEach((s, i) => {
      if (!isPlainObject(s)) { defects.push(`section-not-object:${i}`); return; }
      checkKeys(s, SECTION_KEYS, defects, `section${i}:`);
      const wantId = INDUSTRY_DATA_SECTION_IDS[i];
      if (s.id !== wantId) defects.push(`section-id-order:${i}`);
      if (s.label_zh !== INDUSTRY_DATA_LABELS_ZH[wantId]) {
        defects.push(`section-label-mismatch:${i}`);
      }
      if (typeof s.locked !== "boolean") {
        defects.push(`section-not-boolean-locked:${i}`);
      }
      if (!isIntIn(s.badge_count, INDUSTRY_DATA_LIMITS.badge_count_min,
        INDUSTRY_DATA_LIMITS.badge_count_max)) {
        defects.push(`section-badge-out-of-range:${i}`);
      } else {
        badgeSum += s.badge_count as number;
      }
      if (s.id === input.active_section && typeof s.locked === "boolean") {
        activeLocked = s.locked;
      }
      if (wantId === "industry-overview" && s.locked !== false) {
        defects.push("industry-overview-not-visible");
      }
      if (wantId === "industry-reports" && s.locked !== true) {
        defects.push("industry-reports-not-locked");
      }
      if (wantId === "data-subscription" && s.locked !== true) {
        defects.push("data-subscription-not-locked");
      }
    });
    if (isIntIn(input.total_badge, 0, INDUSTRY_DATA_LIMITS.total_badge_max)
      && input.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }

  const active = input.active_section;
  if (!(INDUSTRY_DATA_SECTION_IDS as readonly string[])
    .includes(active as string)) {
    defects.push("active-section-unknown");
  }
  if (activeLocked === true) defects.push("active-section-locked");

  // 未登录访客:只许看聚合总览,不冒充已入聚合队列(没账号
  // 不冒充已授权,聚合恒默认关、须本人登录后明确同意)。
  if (input.signed_in === false) {
    if (active !== "industry-overview") {
      defects.push("guest-active-not-industry-overview");
    }
    if (input.report_count !== 0) {
      defects.push("guest-report-count-claimed");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects, sellable: 0 };
}

export function currentIndustryDataClaim(): IndustryDataClaim {
  return {
    enabled: true,
    signed_in: false,
    primary_method: "oauth",
    scope: "mcp:read",
    write_scope_enabled: false,
    credential_in_chat: false,
    industry_data_opened: false,
    report_available: false,
    subscription_opened: false,
    strategist_api_sold: false,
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
    active_section: "industry-overview",
    sections: [
      { id: "industry-overview", label_zh: "行业总览", locked: false, badge_count: 0 },
      { id: "industry-categories", label_zh: "行业分类", locked: true, badge_count: 0 },
      { id: "industry-reports", label_zh: "行业报告", locked: true, badge_count: 0 },
      { id: "data-subscription", label_zh: "数据订阅", locked: true, badge_count: 0 },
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
    sellable: 0,
  };
}

export function industryDataLayout(
  claim: IndustryDataClaim,
): IndustryDataSection[][] {
  const v = validateIndustryDataClaim(claim);
  if (!v.ok || !claim.enabled) return [];
  const rows: IndustryDataSection[][] = [];
  for (let i = 0; i < claim.sections.length; i += claim.columns) {
    rows.push(claim.sections.slice(i, i + claim.columns));
  }
  return rows;
}

export function industryDataSummary(claim: IndustryDataClaim): string {
  const v = validateIndustryDataClaim(claim);
  if (!v.ok || !claim.enabled) return "";
  if (!claim.signed_in) return "行业数据·未登录·未开通未开卖·原始数据不卖不筛";
return "行业数据·已登录·未开通未开卖·须同意脱敏且达最小队列";
}

export interface PlanIndustryDataOpts {
  signedIn?: boolean;
  minCohortSize?: number;
  columns?: number;
  reducedMotion?: boolean;
}

const PLAN_KEYS = new Set([
  "signedIn", "minCohortSize", "columns", "reducedMotion",
]);

export function planCockpitIndustryData(
  opts: PlanIndustryDataOpts = {},
): IndustryDataClaim {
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
    && !isIntIn(opts.columns, INDUSTRY_DATA_LIMITS.columns_min,
      INDUSTRY_DATA_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if (opts.minCohortSize !== undefined
    && !isIntIn(opts.minCohortSize,
      INDUSTRY_DATA_LIMITS.min_cohort_size_min,
      INDUSTRY_DATA_LIMITS.min_cohort_size_max)) {
    defects.push("min-cohort-size-out-of-range");
  }
  if (defects.length > 0) throw new Error(defects.join(","));
  const claim = currentIndustryDataClaim();
  if (opts.columns !== undefined) claim.columns = opts.columns;
  if (opts.minCohortSize !== undefined) {
    claim.min_cohort_size = opts.minCohortSize;
  }
  if (opts.signedIn) {
    claim.signed_in = true;
    // 登录后只解锁脱敏聚合说明节(行业数据/聚合记录未开通
    // 恒灰锁);访客规划不解锁、不替本人同意入聚合。
    for (const s of claim.sections) {
      if (s.id === "industry-categories") s.locked = false;
    }
  }
  if (opts.reducedMotion) claim.enabled = false;
  return claim;
}
