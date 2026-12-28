// Cockpit consent-entry core — 同意入口面 + 严格校验
// (对齐团队定版:个人原始数据永不筛选/售卖,只有经本人
// 明确同意、可撤销、脱敏聚合才成行业数据;条款门不等于
// 一揽子同意,同意默认关、按类 granular、随时可撤且撤回
// 立即生效;管理员不能看别人原始数据;数据共享未开通;
// 2026-12-15 鉴权定版 OAuth 主路、scope 只读起步唯一
// mcp:read、凭证值永不进聊天;删号 30 天可恢复、导出先行).
// 与 privacy-entry 分工:那核管隐私总览/数据使用/共享/控制,
// 本核管同意本身(总览/聚合同意/行业数据/撤销同意).
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed, no real user data,
// no consent ever collected or claimed collected here.
export const CONSENT_ENTRY_SECTION_IDS = [
  "consent-overview", "aggregate-consent", "industry-data",
  "revoke-consent",
] as const;
export type ConsentEntrySectionId =
  (typeof CONSENT_ENTRY_SECTION_IDS)[number];

export const CONSENT_ENTRY_LABELS_ZH:
  Record<ConsentEntrySectionId, string> = {
  "consent-overview": "同意总览",
  "aggregate-consent": "聚合同意",
  "industry-data": "行业数据",
  "revoke-consent": "撤销同意",
};

export const CONSENT_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 3996,
  columns_min: 1, columns_max: 4,
  recovery_window_days: 30,
  partner_count_min: 0, partner_count_max: 999,
  category_count_min: 0, category_count_max: 999,
  consent_version_min: 1, consent_version_max: 999,
} as const;

export interface ConsentEntrySection {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface ConsentEntryClaim {
  enabled: boolean;
  signed_in: boolean;
  primary_method: string;
  scope: string;
  write_scope_enabled: boolean;
  credential_in_chat: boolean;
  aggregate_consent: boolean;
  consent_revocable: boolean;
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
  sections: ConsentEntrySection[];
  total_badge: number;
  columns: number;
  partner_count: number;
  category_count: number;
  consented_category_count: number;
  consent_version: number;
  recovery_window_days: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
  sellable: 0;
}

export interface ConsentEntryVerdict {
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
  "write_scope_enabled", "credential_in_chat", "aggregate_consent",
  "consent_revocable", "desensitized_only", "explicit_opt_in",
  "default_off", "blanket_consent", "withdraw_available",
  "withdrawal_immediate", "raw_data_sold", "raw_data_screened",
  "admin_sees_raw", "sharing_opened", "export_offered",
  "active_section", "sections", "total_badge", "columns",
  "partner_count", "category_count", "consented_category_count",
  "consent_version", "recovery_window_days",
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

export function validateConsentEntryClaim(
  input: unknown,
): ConsentEntryVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, sellable: 0, defects: ["not-plain-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled", "credential_in_chat",
    "aggregate_consent", "consent_revocable", "desensitized_only",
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
  if (input.export_offered !== true) defects.push("export-not-offered");
  if (input.facade_ready !== false) defects.push("facade-ready-claimed");
  if (input.accepted !== false) defects.push("accepted-claimed");
  if (input.purchasable !== false) defects.push("purchasable-claimed");
  if (input.price !== null) defects.push("price-not-null");
  if (input.sellable !== 0) defects.push("sellable-claimed");
  if (input.recovery_window_days
    !== CONSENT_ENTRY_LIMITS.recovery_window_days) {
    defects.push("recovery-window-not-30");
  }

  if (!isIntIn(input.columns, CONSENT_ENTRY_LIMITS.columns_min,
    CONSENT_ENTRY_LIMITS.columns_max)) defects.push("columns-out-of-range");
  if (!isIntIn(input.total_badge, 0, CONSENT_ENTRY_LIMITS.total_badge_max)) {
    defects.push("total-badge-out-of-range");
  }
  if (!isIntIn(input.partner_count, CONSENT_ENTRY_LIMITS.partner_count_min,
    CONSENT_ENTRY_LIMITS.partner_count_max)) {
    defects.push("partner-count-out-of-range");
  }
  if (!isIntIn(input.category_count, CONSENT_ENTRY_LIMITS.category_count_min,
    CONSENT_ENTRY_LIMITS.category_count_max)) {
    defects.push("category-count-out-of-range");
  }
  if (!isIntIn(input.consented_category_count,
    CONSENT_ENTRY_LIMITS.category_count_min,
    CONSENT_ENTRY_LIMITS.category_count_max)) {
    defects.push("consented-category-count-out-of-range");
  }
  if (!isIntIn(input.consent_version,
    CONSENT_ENTRY_LIMITS.consent_version_min,
    CONSENT_ENTRY_LIMITS.consent_version_max)) {
    defects.push("consent-version-out-of-range");
  }
  // 共享未开通恒无合作方(没开通冒充已共享拒);示例数不冒充真数。
  if (input.sharing_opened === false && input.partner_count !== 0) {
    defects.push("partner-count-without-sharing");
  }
  // 按类同意对版:已同意类数不超总类数;未同意恒 0 类
  // (没同意冒充已授权某类拒);同意了恒可撤销、没同意
  // 无可撤销(锁死同意/无中生有撤销都拒)。
  if (isIntIn(input.category_count, 0, CONSENT_ENTRY_LIMITS.category_count_max)
    && isIntIn(input.consented_category_count, 0,
      CONSENT_ENTRY_LIMITS.category_count_max)
    && (input.consented_category_count as number)
      > (input.category_count as number)) {
    defects.push("consented-categories-exceed-total");
  }
  if (input.aggregate_consent === false
    && input.consented_category_count !== 0) {
    defects.push("consented-categories-without-consent");
  }
  if (typeof input.aggregate_consent === "boolean"
    && typeof input.withdraw_available === "boolean"
    && input.withdraw_available !== input.aggregate_consent) {
    defects.push("withdraw-available-mismatch");
  }

  // 四节顺序/标签钉死,徽章和对版;同意总览恒可见(访客也须
  // 先看清默认关/可撤销,不藏总览冒充已告知);行业数据恒
  // 灰锁(共享未开通不冒充已成行业数据在卖)。
  let badgeSum = 0;
  let activeLocked: boolean | null = null;
  const sections = input.sections;
  if (!Array.isArray(sections)
    || sections.length !== CONSENT_ENTRY_SECTION_IDS.length) {
    defects.push("sections-not-exactly-four");
  } else {
    sections.forEach((s, i) => {
      if (!isPlainObject(s)) { defects.push(`section-not-object:${i}`); return; }
      checkKeys(s, SECTION_KEYS, defects, `section${i}:`);
      const wantId = CONSENT_ENTRY_SECTION_IDS[i];
      if (s.id !== wantId) defects.push(`section-id-order:${i}`);
      if (s.label_zh !== CONSENT_ENTRY_LABELS_ZH[wantId]) {
        defects.push(`section-label-mismatch:${i}`);
      }
      if (typeof s.locked !== "boolean") {
        defects.push(`section-not-boolean-locked:${i}`);
      }
      if (!isIntIn(s.badge_count, CONSENT_ENTRY_LIMITS.badge_count_min,
        CONSENT_ENTRY_LIMITS.badge_count_max)) {
        defects.push(`section-badge-out-of-range:${i}`);
      } else {
        badgeSum += s.badge_count as number;
      }
      if (s.id === input.active_section && typeof s.locked === "boolean") {
        activeLocked = s.locked;
      }
      if (wantId === "consent-overview" && s.locked !== false) {
        defects.push("consent-overview-not-visible");
      }
      if (wantId === "industry-data" && s.locked !== true) {
        defects.push("industry-data-not-locked");
      }
    });
    if (isIntIn(input.total_badge, 0, CONSENT_ENTRY_LIMITS.total_badge_max)
      && input.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }

  const active = input.active_section;
  if (!(CONSENT_ENTRY_SECTION_IDS as readonly string[])
    .includes(active as string)) {
    defects.push("active-section-unknown");
  }
  if (activeLocked === true) defects.push("active-section-locked");

  // 未登录访客:只许看同意总览,不冒充已同意聚合(没账号
  // 不冒充已授权,同意恒默认关、须本人登录后明确开通)。
  if (input.signed_in === false) {
    if (active !== "consent-overview") {
      defects.push("guest-active-not-consent-overview");
    }
    if (input.aggregate_consent !== false) {
      defects.push("guest-aggregate-consent-claimed");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, sellable: 0, defects };
}

export function currentConsentEntryClaim(): ConsentEntryClaim {
  return {
    enabled: true,
    signed_in: false,
    primary_method: "oauth",
    scope: "mcp:read",
    write_scope_enabled: false,
    credential_in_chat: false,
    aggregate_consent: false,
    consent_revocable: true,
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
    active_section: "consent-overview",
    sections: [
      { id: "consent-overview", label_zh: "同意总览", locked: false, badge_count: 0 },
      { id: "aggregate-consent", label_zh: "聚合同意", locked: true, badge_count: 0 },
      { id: "industry-data", label_zh: "行业数据", locked: true, badge_count: 0 },
      { id: "revoke-consent", label_zh: "撤销同意", locked: true, badge_count: 0 },
    ],
    total_badge: 0,
    columns: 1,
    partner_count: 0,
    category_count: 0,
    consented_category_count: 0,
    consent_version: 1,
    recovery_window_days: 30,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
    sellable: 0,
  };
}

export function consentEntryLayout(
  claim: ConsentEntryClaim,
): ConsentEntrySection[][] {
  const v = validateConsentEntryClaim(claim);
  if (!v.ok || !claim.enabled) return [];
  const rows: ConsentEntrySection[][] = [];
  for (let i = 0; i < claim.sections.length; i += claim.columns) {
    rows.push(claim.sections.slice(i, i + claim.columns));
  }
  return rows;
}

export function consentEntrySummary(claim: ConsentEntryClaim): string {
  const v = validateConsentEntryClaim(claim);
  if (!v.ok || !claim.enabled) return "";
  if (!claim.signed_in) return "同意·未登录·默认关·原始数据不卖不筛";
  if (claim.aggregate_consent) {
    return "同意·已登录·脱敏聚合已同意·随时可撤销立即生效";
  }
  return "同意·已登录·聚合未同意·默认关非一揽子";
}

export interface PlanConsentEntryOpts {
  signedIn?: boolean;
  aggregateConsent?: boolean;
  columns?: number;
  reducedMotion?: boolean;
}

const PLAN_KEYS = new Set([
  "signedIn", "aggregateConsent", "columns", "reducedMotion",
]);

export function planCockpitConsentEntry(
  opts: PlanConsentEntryOpts = {},
): ConsentEntryClaim {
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
  for (const k of ["signedIn", "aggregateConsent", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      defects.push(`not-boolean:${k}`);
    }
  }
  if (opts.columns !== undefined
    && !isIntIn(opts.columns, CONSENT_ENTRY_LIMITS.columns_min,
      CONSENT_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if (defects.length > 0) throw new Error(defects.join(","));
  const claim = currentConsentEntryClaim();
  if (opts.columns !== undefined) claim.columns = opts.columns;
  if (opts.signedIn) {
    claim.signed_in = true;
    // 登录后除行业数据外解锁(共享未开通恒灰锁);访客规划
    // 不解锁、不替本人同意聚合。
    for (const s of claim.sections) {
      if (s.id !== "industry-data") s.locked = false;
    }
    if (opts.aggregateConsent) {
      claim.aggregate_consent = true;
      claim.withdraw_available = true;
    }
  }
  if (opts.reducedMotion) claim.enabled = false;
  return claim;
}
