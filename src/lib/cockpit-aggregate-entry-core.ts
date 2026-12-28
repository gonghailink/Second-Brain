// Cockpit aggregate-entry core — 聚合入口面 + 严格校验
// (对齐团队定版:个人原始数据永不筛选/售卖,只有经本人
// 明确同意、可撤销、脱敏聚合才成行业数据;条款门不等于
// 一揽子同意,同意默认关、按类 granular、随时可撤且撤回
// 立即生效;管理员不能看别人原始数据;数据共享未开通;
// 2026-12-15 鉴权定版 OAuth 主路、scope 只读起步唯一
// mcp:read、凭证值永不进聊天;删号 30 天可恢复、导出先行).
// 与 privacy-entry 分工:那核管隐私总览/数据使用/共享/控制,
// 本核管聚合本身(总览/脱敏聚合/行业数据/聚合记录);聚合采集未开通,最小队列门槛防小样本反推个人.
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed, no real user data,
// no aggregate ever collected or claimed collected here.
export const AGGREGATE_ENTRY_SECTION_IDS = [
  "aggregate-overview", "desensitized-aggregate", "industry-data",
  "aggregate-records",
] as const;
export type AggregateEntrySectionId =
  (typeof AGGREGATE_ENTRY_SECTION_IDS)[number];

export const AGGREGATE_ENTRY_LABELS_ZH:
  Record<AggregateEntrySectionId, string> = {
  "aggregate-overview": "聚合总览",
  "desensitized-aggregate": "脱敏聚合",
  "industry-data": "行业数据",
  "aggregate-records": "聚合记录",
};

export const AGGREGATE_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 3996,
  columns_min: 1, columns_max: 4,
  recovery_window_days: 30,
  partner_count_min: 0, partner_count_max: 999,
  category_count_min: 0, category_count_max: 999,
  min_cohort_size_min: 5, min_cohort_size_max: 1000,
  cohort_count_min: 0, cohort_count_max: 999999,
} as const;

export interface AggregateEntrySection {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface AggregateEntryClaim {
  enabled: boolean;
  signed_in: boolean;
  primary_method: string;
  scope: string;
  write_scope_enabled: boolean;
  credential_in_chat: boolean;
  aggregate_collection_opened: boolean;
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
  sections: AggregateEntrySection[];
  total_badge: number;
  columns: number;
  partner_count: number;
  category_count: number;
  aggregated_category_count: number;
  cohort_count: number;
  min_cohort_size: number;
  recovery_window_days: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface AggregateEntryVerdict {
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
  "enabled", "signed_in", "primary_method", "scope",
  "write_scope_enabled", "credential_in_chat",
  "aggregate_collection_opened", "consent_required",
  "consent_revocable", "min_cohort_enforced",
  "desensitized_only", "explicit_opt_in",
  "default_off", "blanket_consent", "withdraw_available",
  "withdrawal_immediate", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "sharing_opened", "export_offered",
  "active_section", "sections", "total_badge", "columns",
  "partner_count", "category_count", "aggregated_category_count",
  "cohort_count", "min_cohort_size", "recovery_window_days",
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

export function validateAggregateEntryClaim(
  input: unknown,
): AggregateEntryVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, sellable: 0, defects: ["not-plain-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled", "credential_in_chat",
    "aggregate_collection_opened", "consent_required",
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
  if (input.aggregate_collection_opened !== false) {
    defects.push("aggregate-collection-opened-claimed");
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
    !== AGGREGATE_ENTRY_LIMITS.recovery_window_days) {
    defects.push("recovery-window-not-30");
  }

  if (!isIntIn(input.columns, AGGREGATE_ENTRY_LIMITS.columns_min,
    AGGREGATE_ENTRY_LIMITS.columns_max)) defects.push("columns-out-of-range");
  if (!isIntIn(input.total_badge, 0, AGGREGATE_ENTRY_LIMITS.total_badge_max)) {
    defects.push("total-badge-out-of-range");
  }
  if (!isIntIn(input.partner_count, AGGREGATE_ENTRY_LIMITS.partner_count_min,
    AGGREGATE_ENTRY_LIMITS.partner_count_max)) {
    defects.push("partner-count-out-of-range");
  }
  if (!isIntIn(input.category_count, AGGREGATE_ENTRY_LIMITS.category_count_min,
    AGGREGATE_ENTRY_LIMITS.category_count_max)) {
    defects.push("category-count-out-of-range");
  }
  if (!isIntIn(input.aggregated_category_count,
    AGGREGATE_ENTRY_LIMITS.category_count_min,
    AGGREGATE_ENTRY_LIMITS.category_count_max)) {
    defects.push("aggregated-category-count-out-of-range");
  }
  if (!isIntIn(input.cohort_count,
    AGGREGATE_ENTRY_LIMITS.cohort_count_min,
    AGGREGATE_ENTRY_LIMITS.cohort_count_max)) {
    defects.push("cohort-count-out-of-range");
  }
  // 最小队列门槛恒 >=5(小样本聚合冒充脱敏拒,防反推个人)。
  if (!isIntIn(input.min_cohort_size,
    AGGREGATE_ENTRY_LIMITS.min_cohort_size_min,
    AGGREGATE_ENTRY_LIMITS.min_cohort_size_max)) {
    defects.push("min-cohort-size-out-of-range");
  }
  // 共享未开通恒无合作方(没开通冒充已共享拒);示例数不冒充真数。
  if (input.sharing_opened === false && input.partner_count !== 0) {
    defects.push("partner-count-without-sharing");
  }
  // 按类同意对版:已同意类数不超总类数;未同意恒 0 类
  // (没同意冒充已授权某类拒);同意了恒可撤销、没同意
  // 无可撤销(锁死同意/无中生有撤销都拒)。
  if (isIntIn(input.category_count, 0, AGGREGATE_ENTRY_LIMITS.category_count_max)
    && isIntIn(input.aggregated_category_count, 0,
      AGGREGATE_ENTRY_LIMITS.category_count_max)
    && (input.aggregated_category_count as number)
      > (input.category_count as number)) {
    defects.push("aggregated-categories-exceed-total");
  }
  // 聚合采集未开通恒零聚合类/零队列(没开通冒充已聚合拒);
  // 无同意不许撤销入口冒充可撤(同意本身归 consent 核)。
  if (input.aggregate_collection_opened === false
    && input.aggregated_category_count !== 0) {
    defects.push("aggregated-categories-without-collection");
  }
  if (input.aggregate_collection_opened === false
    && input.cohort_count !== 0) {
    defects.push("cohort-count-without-collection");
  }
  if (input.withdraw_available !== false) {
    defects.push("withdraw-available-without-collection");
  }

  // 四节顺序/标签钉死,徽章和对版;聚合总览恒可见(访客也须
  // 先看清未开通/脱敏/最小队列,不藏总览冒充已告知);行业数据与聚合记录恒
  // 灰锁(共享未开通不冒充已成行业数据在卖)。
  let badgeSum = 0;
  let activeLocked: boolean | null = null;
  const sections = input.sections;
  if (!Array.isArray(sections)
    || sections.length !== AGGREGATE_ENTRY_SECTION_IDS.length) {
    defects.push("sections-not-exactly-four");
  } else {
    sections.forEach((s, i) => {
      if (!isPlainObject(s)) { defects.push(`section-not-object:${i}`); return; }
      checkKeys(s, SECTION_KEYS, defects, `section${i}:`);
      const wantId = AGGREGATE_ENTRY_SECTION_IDS[i];
      if (s.id !== wantId) defects.push(`section-id-order:${i}`);
      if (s.label_zh !== AGGREGATE_ENTRY_LABELS_ZH[wantId]) {
        defects.push(`section-label-mismatch:${i}`);
      }
      if (typeof s.locked !== "boolean") {
        defects.push(`section-not-boolean-locked:${i}`);
      }
      if (!isIntIn(s.badge_count, AGGREGATE_ENTRY_LIMITS.badge_count_min,
        AGGREGATE_ENTRY_LIMITS.badge_count_max)) {
        defects.push(`section-badge-out-of-range:${i}`);
      } else {
        badgeSum += s.badge_count as number;
      }
      if (s.id === input.active_section && typeof s.locked === "boolean") {
        activeLocked = s.locked;
      }
      if (wantId === "aggregate-overview" && s.locked !== false) {
        defects.push("aggregate-overview-not-visible");
      }
      if (wantId === "industry-data" && s.locked !== true) {
        defects.push("industry-data-not-locked");
      }
      if (wantId === "aggregate-records" && s.locked !== true) {
        defects.push("aggregate-records-not-locked");
      }
    });
    if (isIntIn(input.total_badge, 0, AGGREGATE_ENTRY_LIMITS.total_badge_max)
      && input.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }

  const active = input.active_section;
  if (!(AGGREGATE_ENTRY_SECTION_IDS as readonly string[])
    .includes(active as string)) {
    defects.push("active-section-unknown");
  }
  if (activeLocked === true) defects.push("active-section-locked");

  // 未登录访客:只许看聚合总览,不冒充已入聚合队列(没账号
  // 不冒充已授权,聚合恒默认关、须本人登录后明确同意)。
  if (input.signed_in === false) {
    if (active !== "aggregate-overview") {
      defects.push("guest-active-not-aggregate-overview");
    }
    if (input.cohort_count !== 0) {
      defects.push("guest-cohort-count-claimed");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, sellable: 0, defects };
}

export function currentAggregateEntryClaim(): AggregateEntryClaim {
  return {
    enabled: true,
    signed_in: false,
    primary_method: "oauth",
    scope: "mcp:read",
    write_scope_enabled: false,
    credential_in_chat: false,
    aggregate_collection_opened: false,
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
    active_section: "aggregate-overview",
    sections: [
      { id: "aggregate-overview", label_zh: "聚合总览", locked: false, badge_count: 0 },
      { id: "desensitized-aggregate", label_zh: "脱敏聚合", locked: true, badge_count: 0 },
      { id: "industry-data", label_zh: "行业数据", locked: true, badge_count: 0 },
      { id: "aggregate-records", label_zh: "聚合记录", locked: true, badge_count: 0 },
    ],
    total_badge: 0,
    columns: 1,
    partner_count: 0,
    category_count: 0,
    aggregated_category_count: 0,
    cohort_count: 0,
    min_cohort_size: 20,
    recovery_window_days: 30,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

export function aggregateEntryLayout(
  claim: AggregateEntryClaim,
): AggregateEntrySection[][] {
  const v = validateAggregateEntryClaim(claim);
  if (!v.ok || !claim.enabled) return [];
  const rows: AggregateEntrySection[][] = [];
  for (let i = 0; i < claim.sections.length; i += claim.columns) {
    rows.push(claim.sections.slice(i, i + claim.columns));
  }
  return rows;
}

export function aggregateEntrySummary(claim: AggregateEntryClaim): string {
  const v = validateAggregateEntryClaim(claim);
  if (!v.ok || !claim.enabled) return "";
  if (!claim.signed_in) return "聚合·未登录·采集未开通·原始数据不卖不筛";
return "聚合·已登录·采集未开通·须同意脱敏且达最小队列";
}

export interface PlanAggregateEntryOpts {
  signedIn?: boolean;
  minCohortSize?: number;
  columns?: number;
  reducedMotion?: boolean;
}

const PLAN_KEYS = new Set([
  "signedIn", "minCohortSize", "columns", "reducedMotion",
]);

export function planCockpitAggregateEntry(
  opts: PlanAggregateEntryOpts = {},
): AggregateEntryClaim {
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
    && !isIntIn(opts.columns, AGGREGATE_ENTRY_LIMITS.columns_min,
      AGGREGATE_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if (opts.minCohortSize !== undefined
    && !isIntIn(opts.minCohortSize,
      AGGREGATE_ENTRY_LIMITS.min_cohort_size_min,
      AGGREGATE_ENTRY_LIMITS.min_cohort_size_max)) {
    defects.push("min-cohort-size-out-of-range");
  }
  if (defects.length > 0) throw new Error(defects.join(","));
  const claim = currentAggregateEntryClaim();
  if (opts.columns !== undefined) claim.columns = opts.columns;
  if (opts.minCohortSize !== undefined) {
    claim.min_cohort_size = opts.minCohortSize;
  }
  if (opts.signedIn) {
    claim.signed_in = true;
    // 登录后只解锁脱敏聚合说明节(行业数据/聚合记录未开通
    // 恒灰锁);访客规划不解锁、不替本人同意入聚合。
    for (const s of claim.sections) {
      if (s.id === "desensitized-aggregate") s.locked = false;
    }
  }
  if (opts.reducedMotion) claim.enabled = false;
  return claim;
}
