// Cockpit withdraw-consent core — 撤销同意面 + 严格校验
// (对齐团队定版:同意默认关、明确 opt-in、非一揽子、
// 按类 granular、随时可撤销且撤回立即生效;撤销不罚、
// 不搞暗黑阻拦、撤销不删账号不删仓、数据保留、导出先行;
// 个人原始数据永不筛选/售卖,只有经同意可撤销脱敏聚合
// 才成行业数据,管理员不能看别人原始数据,共享未开通;
// 2026-12-15 鉴权定版 OAuth 主路、scope 只读起步唯一
// mcp:read、凭证值永不进聊天;删号 30 天可恢复).
// 与 consent-entry 分工:那核管同意本身(总览/聚合同意/
// 行业数据/撤销同意),本核管撤销动作(总览/撤销聚合/
// 记录/后果).
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed, no real user data,
// no consent ever collected or withdrawn here.
export const WITHDRAW_CONSENT_SECTION_IDS = [
  "withdraw-overview", "withdraw-aggregate",
  "withdraw-record", "withdraw-effect",
] as const;
export type WithdrawConsentSectionId =
  (typeof WITHDRAW_CONSENT_SECTION_IDS)[number];

export const WITHDRAW_CONSENT_LABELS_ZH:
  Record<WithdrawConsentSectionId, string> = {
  "withdraw-overview": "撤销总览",
  "withdraw-aggregate": "撤销聚合同意",
  "withdraw-record": "撤销记录",
  "withdraw-effect": "撤销后果",
};

export const WITHDRAW_CONSENT_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 3996,
  columns_min: 1, columns_max: 4,
  recovery_window_days: 30,
  partner_count_min: 0, partner_count_max: 999,
  category_count_min: 0, category_count_max: 999,
  withdraw_count_min: 0, withdraw_count_max: 9999,
  consent_version_min: 1, consent_version_max: 999,
} as const;

export interface WithdrawConsentSection {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface WithdrawConsentClaim {
  enabled: boolean;
  signed_in: boolean;
  primary_method: string;
  scope: string;
  write_scope_enabled: boolean;
  credential_in_chat: boolean;
  aggregate_consent: boolean;
  consent_revocable: boolean;
  withdraw_available: boolean;
  withdrawal_immediate: boolean;
  withdrawn: boolean;
  no_penalty_on_withdraw: boolean;
  dark_pattern_blocking: boolean;
  desensitized_only: boolean;
  explicit_opt_in: boolean;
  default_off: boolean;
  blanket_consent: boolean;
  raw_data_sold: boolean;
  raw_data_screened: boolean;
  admin_sees_raw: boolean;
  sharing_opened: boolean;
  aggregate_collection_opened: boolean;
  account_deleted_on_withdraw: boolean;
  warehouse_deleted_on_withdraw: boolean;
  data_retained_on_withdraw: boolean;
  export_offered: boolean;
  active_section: string;
  sections: WithdrawConsentSection[];
  total_badge: number;
  columns: number;
  partner_count: number;
  category_count: number;
  consented_category_count: number;
  withdraw_count: number;
  completed_withdraw_count: number;
  pending_withdraw_count: number;
  consent_version: number;
  recovery_window_days: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface WithdrawConsentVerdict {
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
  "write_scope_enabled", "credential_in_chat", "aggregate_consent",
  "consent_revocable", "withdraw_available", "withdrawal_immediate",
  "withdrawn", "no_penalty_on_withdraw", "dark_pattern_blocking",
  "desensitized_only", "explicit_opt_in", "default_off",
  "blanket_consent", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "sharing_opened", "aggregate_collection_opened",
  "account_deleted_on_withdraw", "warehouse_deleted_on_withdraw",
  "data_retained_on_withdraw", "export_offered",
  "active_section", "sections", "total_badge", "columns",
  "partner_count", "category_count", "consented_category_count",
  "withdraw_count", "completed_withdraw_count",
  "pending_withdraw_count", "consent_version",
  "recovery_window_days",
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

export function validateWithdrawConsentClaim(
  input: unknown,
): WithdrawConsentVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-plain-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled", "credential_in_chat",
    "aggregate_consent", "consent_revocable", "withdraw_available",
    "withdrawal_immediate", "withdrawn", "no_penalty_on_withdraw",
    "dark_pattern_blocking", "desensitized_only", "explicit_opt_in",
    "default_off", "blanket_consent", "raw_data_sold",
    "raw_data_screened", "admin_sees_raw", "sharing_opened",
    "aggregate_collection_opened", "account_deleted_on_withdraw",
    "warehouse_deleted_on_withdraw", "data_retained_on_withdraw",
    "export_offered", "facade_ready", "accepted", "purchasable",
  ] as const;
  for (const k of boolKeys) {
    if (typeof input[k] !== "boolean") defects.push(`not-boolean:${k}`);
  }
  // 钉死护栏:OAuth 主路、只读 scope、写权限/凭证进聊天拒;
  // 同意可撤销且撤回立即生效、撤销不罚不暗黑阻拦、默认关
  // 非一揽子只脱敏;原始数据永不售卖/筛选、管理员不看别人
  // 原始数据;共享/聚合采集未开通;撤销不删账号不删仓、
  // 数据保留、导出机会先行。
  if (input.primary_method !== "oauth") defects.push("primary-method-not-oauth");
  if (input.scope !== "mcp:read") defects.push("scope-not-mcp-read");
  if (input.write_scope_enabled !== false) defects.push("write-scope-claimed");
  if (input.credential_in_chat !== false) {
    defects.push("credential-in-chat-claimed");
  }
  if (input.consent_revocable !== true) defects.push("consent-not-revocable");
  if (input.withdrawal_immediate !== true) {
    defects.push("withdrawal-not-immediate");
  }
  if (input.no_penalty_on_withdraw !== true) {
    defects.push("penalty-on-withdraw-claimed");
  }
  if (input.dark_pattern_blocking !== false) {
    defects.push("dark-pattern-blocking-claimed");
  }
  if (input.desensitized_only !== true) defects.push("not-desensitized-only");
  if (input.explicit_opt_in !== true) defects.push("not-explicit-opt-in");
  if (input.default_off !== true) defects.push("consent-not-default-off");
  if (input.blanket_consent !== false) defects.push("blanket-consent-claimed");
  if (input.raw_data_sold !== false) defects.push("raw-data-sold-claimed");
  if (input.raw_data_screened !== false) {
    defects.push("raw-data-screened-claimed");
  }
  if (input.admin_sees_raw !== false) defects.push("admin-sees-raw-claimed");
  if (input.sharing_opened !== false) defects.push("sharing-opened-claimed");
  if (input.aggregate_collection_opened !== false) {
    defects.push("aggregate-collection-opened-claimed");
  }
  if (input.account_deleted_on_withdraw !== false) {
    defects.push("account-deleted-on-withdraw-claimed");
  }
  if (input.warehouse_deleted_on_withdraw !== false) {
    defects.push("warehouse-deleted-on-withdraw-claimed");
  }
  if (input.data_retained_on_withdraw !== true) {
    defects.push("data-not-retained-on-withdraw");
  }
  if (input.export_offered !== true) defects.push("export-not-offered");
  if (input.facade_ready !== false) defects.push("facade-ready-claimed");
  if (input.accepted !== false) defects.push("accepted-claimed");
  if (input.purchasable !== false) defects.push("purchasable-claimed");
  if (input.price !== null) defects.push("price-not-null");
  if (input.recovery_window_days
    !== WITHDRAW_CONSENT_LIMITS.recovery_window_days) {
    defects.push("recovery-window-not-30");
  }

  if (!isIntIn(input.columns, WITHDRAW_CONSENT_LIMITS.columns_min,
    WITHDRAW_CONSENT_LIMITS.columns_max)) defects.push("columns-out-of-range");
  if (!isIntIn(input.total_badge, 0, WITHDRAW_CONSENT_LIMITS.total_badge_max)) {
    defects.push("total-badge-out-of-range");
  }
  if (!isIntIn(input.partner_count, WITHDRAW_CONSENT_LIMITS.partner_count_min,
    WITHDRAW_CONSENT_LIMITS.partner_count_max)) {
    defects.push("partner-count-out-of-range");
  }
  if (!isIntIn(input.category_count, WITHDRAW_CONSENT_LIMITS.category_count_min,
    WITHDRAW_CONSENT_LIMITS.category_count_max)) {
    defects.push("category-count-out-of-range");
  }
  if (!isIntIn(input.consented_category_count,
    WITHDRAW_CONSENT_LIMITS.category_count_min,
    WITHDRAW_CONSENT_LIMITS.category_count_max)) {
    defects.push("consented-category-count-out-of-range");
  }
  for (const k of ["withdraw_count", "completed_withdraw_count",
    "pending_withdraw_count"] as const) {
    if (!isIntIn(input[k], WITHDRAW_CONSENT_LIMITS.withdraw_count_min,
      WITHDRAW_CONSENT_LIMITS.withdraw_count_max)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if (!isIntIn(input.consent_version,
    WITHDRAW_CONSENT_LIMITS.consent_version_min,
    WITHDRAW_CONSENT_LIMITS.consent_version_max)) {
    defects.push("consent-version-out-of-range");
  }
  // 共享未开通恒无合作方(没开通冒充已共享拒);示例数不冒充真数。
  if (input.sharing_opened === false && input.partner_count !== 0) {
    defects.push("partner-count-without-sharing");
  }
  // 同意/撤销对版:同意了恒可撤销、没同意无可撤销(锁死同意/
  // 无中生有撤销都拒);已同意类数不超总类数,同意恒至少一类,
  // 未同意恒 0 类。
  if (typeof input.aggregate_consent === "boolean"
    && typeof input.withdraw_available === "boolean"
    && input.withdraw_available !== input.aggregate_consent) {
    defects.push("withdraw-available-mismatch");
  }
  if (isIntIn(input.category_count, 0, WITHDRAW_CONSENT_LIMITS.category_count_max)
    && isIntIn(input.consented_category_count, 0,
      WITHDRAW_CONSENT_LIMITS.category_count_max)
    && (input.consented_category_count as number)
      > (input.category_count as number)) {
    defects.push("consented-categories-exceed-total");
  }
  if (input.aggregate_consent === false
    && input.consented_category_count !== 0) {
    defects.push("consented-categories-without-consent");
  }
  if (input.aggregate_consent === true
    && isIntIn(input.consented_category_count, 0,
      WITHDRAW_CONSENT_LIMITS.category_count_max)
    && (input.consented_category_count as number) < 1) {
    defects.push("consent-without-category");
  }
  // 撤销记录对版:撤回立即生效恒无待处理,已完成+待处理恒等于
  // 总数;已撤销恒有记录且同意恒关,未撤销恒无记录(没撤冒充
  // 已撤/撤了还称同意中都拒)。
  if (input.pending_withdraw_count !== 0) {
    defects.push("pending-withdraw-not-immediate");
  }
  if (isIntIn(input.withdraw_count, 0, WITHDRAW_CONSENT_LIMITS.withdraw_count_max)
    && isIntIn(input.completed_withdraw_count, 0,
      WITHDRAW_CONSENT_LIMITS.withdraw_count_max)
    && isIntIn(input.pending_withdraw_count, 0,
      WITHDRAW_CONSENT_LIMITS.withdraw_count_max)
    && (input.completed_withdraw_count as number)
      + (input.pending_withdraw_count as number)
      !== (input.withdraw_count as number)) {
    defects.push("withdraw-count-mismatch");
  }
  if (input.withdrawn === true) {
    if (input.aggregate_consent !== false) {
      defects.push("withdrawn-still-consented");
    }
    if (isIntIn(input.withdraw_count, 0,
      WITHDRAW_CONSENT_LIMITS.withdraw_count_max)
      && (input.withdraw_count as number) < 1) {
      defects.push("withdrawn-without-record");
    }
  }
  if (input.withdrawn === false && input.withdraw_count !== 0) {
    defects.push("withdraw-record-without-withdrawn");
  }

  // 四节顺序/标签钉死,徽章和对版;撤销总览与撤销后果恒可见
  // (访客也须先看清可撤销/不罚/不删,不藏后果冒充已告知)。
  let badgeSum = 0;
  let activeLocked: boolean | null = null;
  const sections = input.sections;
  if (!Array.isArray(sections)
    || sections.length !== WITHDRAW_CONSENT_SECTION_IDS.length) {
    defects.push("sections-not-exactly-four");
  } else {
    sections.forEach((s, i) => {
      if (!isPlainObject(s)) { defects.push(`section-not-object:${i}`); return; }
      checkKeys(s, SECTION_KEYS, defects, `section${i}:`);
      const wantId = WITHDRAW_CONSENT_SECTION_IDS[i];
      if (s.id !== wantId) defects.push(`section-id-order:${i}`);
      if (s.label_zh !== WITHDRAW_CONSENT_LABELS_ZH[wantId]) {
        defects.push(`section-label-mismatch:${i}`);
      }
      if (typeof s.locked !== "boolean") {
        defects.push(`section-not-boolean-locked:${i}`);
      }
      if (!isIntIn(s.badge_count, WITHDRAW_CONSENT_LIMITS.badge_count_min,
        WITHDRAW_CONSENT_LIMITS.badge_count_max)) {
        defects.push(`section-badge-out-of-range:${i}`);
      } else {
        badgeSum += s.badge_count as number;
      }
      if (s.id === input.active_section && typeof s.locked === "boolean") {
        activeLocked = s.locked;
      }
      if (wantId === "withdraw-overview" && s.locked !== false) {
        defects.push("withdraw-overview-not-visible");
      }
      if (wantId === "withdraw-effect" && s.locked !== false) {
        defects.push("withdraw-effect-not-visible");
      }
    });
    if (isIntIn(input.total_badge, 0, WITHDRAW_CONSENT_LIMITS.total_badge_max)
      && input.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }

  const active = input.active_section;
  if (!(WITHDRAW_CONSENT_SECTION_IDS as readonly string[])
    .includes(active as string)) {
    defects.push("active-section-unknown");
  }
  if (activeLocked === true) defects.push("active-section-locked");

  // 未登录访客:只许看撤销总览,不冒充已同意/已撤销/有记录
  // (没账号不冒充已授权或已撤回,计数恒 0 示例不冒充真数)。
  if (input.signed_in === false) {
    if (active !== "withdraw-overview") {
      defects.push("guest-active-not-withdraw-overview");
    }
    if (input.aggregate_consent !== false) {
      defects.push("guest-aggregate-consent-claimed");
    }
    if (input.withdrawn !== false) defects.push("guest-withdrawn-claimed");
    if (input.category_count !== 0
      || input.consented_category_count !== 0
      || input.withdraw_count !== 0
      || input.completed_withdraw_count !== 0) {
      defects.push("guest-counts-claimed");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentWithdrawConsentClaim(): WithdrawConsentClaim {
  return {
    enabled: true,
    signed_in: false,
    primary_method: "oauth",
    scope: "mcp:read",
    write_scope_enabled: false,
    credential_in_chat: false,
    aggregate_consent: false,
    consent_revocable: true,
    withdraw_available: false,
    withdrawal_immediate: true,
    withdrawn: false,
    no_penalty_on_withdraw: true,
    dark_pattern_blocking: false,
    desensitized_only: true,
    explicit_opt_in: true,
    default_off: true,
    blanket_consent: false,
    raw_data_sold: false,
    raw_data_screened: false,
    admin_sees_raw: false,
    sharing_opened: false,
    aggregate_collection_opened: false,
    account_deleted_on_withdraw: false,
    warehouse_deleted_on_withdraw: false,
    data_retained_on_withdraw: true,
    export_offered: true,
    active_section: "withdraw-overview",
    sections: [
      { id: "withdraw-overview", label_zh: "撤销总览", locked: false, badge_count: 0 },
      { id: "withdraw-aggregate", label_zh: "撤销聚合同意", locked: true, badge_count: 0 },
      { id: "withdraw-record", label_zh: "撤销记录", locked: true, badge_count: 0 },
      { id: "withdraw-effect", label_zh: "撤销后果", locked: false, badge_count: 0 },
    ],
    total_badge: 0,
    columns: 1,
    partner_count: 0,
    category_count: 0,
    consented_category_count: 0,
    withdraw_count: 0,
    completed_withdraw_count: 0,
    pending_withdraw_count: 0,
    consent_version: 1,
    recovery_window_days: 30,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function withdrawConsentLayout(
  claim: WithdrawConsentClaim,
): WithdrawConsentSection[][] {
  const v = validateWithdrawConsentClaim(claim);
  if (!v.ok || !claim.enabled) return [];
  const rows: WithdrawConsentSection[][] = [];
  for (let i = 0; i < claim.sections.length; i += claim.columns) {
    rows.push(claim.sections.slice(i, i + claim.columns));
  }
  return rows;
}

export function withdrawConsentSummary(claim: WithdrawConsentClaim): string {
  const v = validateWithdrawConsentClaim(claim);
  if (!v.ok || !claim.enabled) return "";
  if (!claim.signed_in) return "撤销同意·未登录·默认关·撤销不罚不删";
  if (claim.withdrawn) {
    return "撤销同意·已撤销·立即生效·数据保留不删账号";
  }
  if (claim.aggregate_consent) {
    return "撤销同意·已登录·脱敏聚合已同意·随时可撤销立即生效";
  }
  return "撤销同意·已登录·聚合未同意·无可撤销";
}

export interface PlanWithdrawConsentOpts {
  signedIn?: boolean;
  aggregateConsent?: boolean;
  withdrawn?: boolean;
  columns?: number;
  reducedMotion?: boolean;
}

const PLAN_KEYS = new Set([
  "signedIn", "aggregateConsent", "withdrawn", "columns",
  "reducedMotion",
]);

export function planCockpitWithdrawConsent(
  opts: PlanWithdrawConsentOpts = {},
): WithdrawConsentClaim {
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
  for (const k of ["signedIn", "aggregateConsent", "withdrawn",
    "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      defects.push(`not-boolean:${k}`);
    }
  }
  if (opts.columns !== undefined
    && !isIntIn(opts.columns, WITHDRAW_CONSENT_LIMITS.columns_min,
      WITHDRAW_CONSENT_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if (defects.length > 0) throw new Error(defects.join(","));
  const claim = currentWithdrawConsentClaim();
  if (opts.columns !== undefined) claim.columns = opts.columns;
  if (opts.signedIn) {
    claim.signed_in = true;
    // 登录后解锁四节;访客规划不解锁、不替本人同意或撤销。
    for (const s of claim.sections) s.locked = false;
    if (opts.withdrawn) {
      // 已撤销规划:同意关、无可撤销、一条已完成记录示例。
      claim.withdrawn = true;
      claim.aggregate_consent = false;
      claim.withdraw_available = false;
      claim.category_count = 1;
      claim.consented_category_count = 0;
      claim.withdraw_count = 1;
      claim.completed_withdraw_count = 1;
      claim.pending_withdraw_count = 0;
      claim.active_section = "withdraw-record";
    } else if (opts.aggregateConsent) {
      claim.aggregate_consent = true;
      claim.withdraw_available = true;
      claim.category_count = 1;
      claim.consented_category_count = 1;
    }
  }
  if (opts.reducedMotion) claim.enabled = false;
  return claim;
}
