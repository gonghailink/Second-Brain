// Cockpit privacy-entry core — 隐私入口面 + 严格校验
// (对齐团队定版:个人原始数据永不筛选/售卖,只有经同意、可
// 撤销、脱敏聚合才成行业数据;管理员不能看别人原始数据;
// 数据主权在用户;2026-12-15 鉴权定版 OAuth 主路、scope
// 只读起步唯一 mcp:read、凭证值永不进聊天;删号 30 天
// 可恢复、导出机会先行).
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed, no real user data,
// no sharing ever opened or claimed opened here.
export const PRIVACY_ENTRY_SECTION_IDS = [
  "privacy-overview", "data-use", "data-sharing", "privacy-controls",
] as const;
export type PrivacyEntrySectionId =
  (typeof PRIVACY_ENTRY_SECTION_IDS)[number];

export const PRIVACY_ENTRY_LABELS_ZH:
  Record<PrivacyEntrySectionId, string> = {
  "privacy-overview": "隐私总览",
  "data-use": "数据使用",
  "data-sharing": "数据共享",
  "privacy-controls": "隐私控制",
};

export const PRIVACY_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 3996,
  columns_min: 1, columns_max: 4,
  recovery_window_days: 30,
  partner_count_min: 0, partner_count_max: 999,
  category_count_min: 0, category_count_max: 999,
} as const;

export interface PrivacyEntrySection {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface PrivacyEntryClaim {
  enabled: boolean;
  signed_in: boolean;
  primary_method: string;
  scope: string;
  write_scope_enabled: boolean;
  credential_in_chat: boolean;
  raw_data_sold: boolean;
  raw_data_screened: boolean;
  admin_sees_raw: boolean;
  aggregate_consent: boolean;
  aggregate_consent_revocable: boolean;
  desensitized_only: boolean;
  consent_required: boolean;
  sharing_opened: boolean;
  export_offered: boolean;
  active_section: string;
  sections: PrivacyEntrySection[];
  total_badge: number;
  columns: number;
  partner_count: number;
  category_count: number;
  recovery_window_days: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface PrivacyEntryVerdict {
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
  "write_scope_enabled", "credential_in_chat", "raw_data_sold",
  "raw_data_screened", "admin_sees_raw", "aggregate_consent",
  "aggregate_consent_revocable", "desensitized_only",
  "consent_required", "sharing_opened", "export_offered",
  "active_section", "sections", "total_badge", "columns",
  "partner_count", "category_count", "recovery_window_days",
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

export function validatePrivacyEntryClaim(
  input: unknown,
): PrivacyEntryVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-plain-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled", "credential_in_chat",
    "raw_data_sold", "raw_data_screened", "admin_sees_raw",
    "aggregate_consent", "aggregate_consent_revocable",
    "desensitized_only", "consent_required", "sharing_opened",
    "export_offered", "facade_ready", "accepted", "purchasable",
  ] as const;
  for (const k of boolKeys) {
    if (typeof input[k] !== "boolean") defects.push(`not-boolean:${k}`);
  }
  // 钉死护栏:OAuth 主路、只读 scope、写权限/凭证进聊天拒;
  // 原始数据永不售卖/筛选、管理员不看别人原始数据;
  // 聚合须同意+可撤销+只脱敏;共享未开通、导出机会先行。
  if (input.primary_method !== "oauth") defects.push("primary-method-not-oauth");
  if (input.scope !== "mcp:read") defects.push("scope-not-mcp-read");
  if (input.write_scope_enabled !== false) defects.push("write-scope-claimed");
  if (input.credential_in_chat !== false) {
    defects.push("credential-in-chat-claimed");
  }
  if (input.raw_data_sold !== false) defects.push("raw-data-sold-claimed");
  if (input.raw_data_screened !== false) {
    defects.push("raw-data-screened-claimed");
  }
  if (input.admin_sees_raw !== false) defects.push("admin-sees-raw-claimed");
  if (input.aggregate_consent_revocable !== true) {
    defects.push("aggregate-consent-not-revocable");
  }
  if (input.desensitized_only !== true) defects.push("not-desensitized-only");
  if (input.consent_required !== true) defects.push("consent-not-required");
  if (input.sharing_opened !== false) defects.push("sharing-opened-claimed");
  if (input.export_offered !== true) defects.push("export-not-offered");
  if (input.facade_ready !== false) defects.push("facade-ready-claimed");
  if (input.accepted !== false) defects.push("accepted-claimed");
  if (input.purchasable !== false) defects.push("purchasable-claimed");
  if (input.price !== null) defects.push("price-not-null");
  if (input.recovery_window_days
    !== PRIVACY_ENTRY_LIMITS.recovery_window_days) {
    defects.push("recovery-window-not-30");
  }

  if (!isIntIn(input.columns, PRIVACY_ENTRY_LIMITS.columns_min,
    PRIVACY_ENTRY_LIMITS.columns_max)) defects.push("columns-out-of-range");
  if (!isIntIn(input.total_badge, 0, PRIVACY_ENTRY_LIMITS.total_badge_max)) {
    defects.push("total-badge-out-of-range");
  }
  if (!isIntIn(input.partner_count, PRIVACY_ENTRY_LIMITS.partner_count_min,
    PRIVACY_ENTRY_LIMITS.partner_count_max)) {
    defects.push("partner-count-out-of-range");
  }
  if (!isIntIn(input.category_count, PRIVACY_ENTRY_LIMITS.category_count_min,
    PRIVACY_ENTRY_LIMITS.category_count_max)) {
    defects.push("category-count-out-of-range");
  }
  // 共享未开通恒无合作方(没开通冒充已共享拒);示例数不冒充真数。
  if (input.sharing_opened === false && input.partner_count !== 0) {
    defects.push("partner-count-without-sharing");
  }

  // 四节顺序/标签钉死,徽章和对版;隐私总览恒可见(访客也须
  // 先看清原始数据不卖不筛,不藏总览冒充已告知)。
  let badgeSum = 0;
  let activeLocked: boolean | null = null;
  const sections = input.sections;
  if (!Array.isArray(sections)
    || sections.length !== PRIVACY_ENTRY_SECTION_IDS.length) {
    defects.push("sections-not-exactly-four");
  } else {
    sections.forEach((s, i) => {
      if (!isPlainObject(s)) { defects.push(`section-not-object:${i}`); return; }
      checkKeys(s, SECTION_KEYS, defects, `section${i}:`);
      const wantId = PRIVACY_ENTRY_SECTION_IDS[i];
      if (s.id !== wantId) defects.push(`section-id-order:${i}`);
      if (s.label_zh !== PRIVACY_ENTRY_LABELS_ZH[wantId]) {
        defects.push(`section-label-mismatch:${i}`);
      }
      if (typeof s.locked !== "boolean") {
        defects.push(`section-not-boolean-locked:${i}`);
      }
      if (!isIntIn(s.badge_count, PRIVACY_ENTRY_LIMITS.badge_count_min,
        PRIVACY_ENTRY_LIMITS.badge_count_max)) {
        defects.push(`section-badge-out-of-range:${i}`);
      } else {
        badgeSum += s.badge_count as number;
      }
      if (s.id === input.active_section && typeof s.locked === "boolean") {
        activeLocked = s.locked;
      }
      if (wantId === "privacy-overview" && s.locked !== false) {
        defects.push("privacy-overview-not-visible");
      }
      if (wantId === "data-sharing" && s.locked !== true) {
        defects.push("data-sharing-not-locked");
      }
    });
    if (isIntIn(input.total_badge, 0, PRIVACY_ENTRY_LIMITS.total_badge_max)
      && input.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }

  const active = input.active_section;
  if (!(PRIVACY_ENTRY_SECTION_IDS as readonly string[])
    .includes(active as string)) {
    defects.push("active-section-unknown");
  }
  if (activeLocked === true) defects.push("active-section-locked");

  // 未登录访客:只许看隐私总览,不冒充已同意聚合(没账号
  // 不冒充已授权,同意恒默认关、须本人开通)。
  if (input.signed_in === false) {
    if (active !== "privacy-overview") {
      defects.push("guest-active-not-privacy-overview");
    }
    if (input.aggregate_consent !== false) {
      defects.push("guest-aggregate-consent-claimed");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentPrivacyEntryClaim(): PrivacyEntryClaim {
  return {
    enabled: true,
    signed_in: false,
    primary_method: "oauth",
    scope: "mcp:read",
    write_scope_enabled: false,
    credential_in_chat: false,
    raw_data_sold: false,
    raw_data_screened: false,
    admin_sees_raw: false,
    aggregate_consent: false,
    aggregate_consent_revocable: true,
    desensitized_only: true,
    consent_required: true,
    sharing_opened: false,
    export_offered: true,
    active_section: "privacy-overview",
    sections: [
      { id: "privacy-overview", label_zh: "隐私总览", locked: false, badge_count: 0 },
      { id: "data-use", label_zh: "数据使用", locked: true, badge_count: 0 },
      { id: "data-sharing", label_zh: "数据共享", locked: true, badge_count: 0 },
      { id: "privacy-controls", label_zh: "隐私控制", locked: true, badge_count: 0 },
    ],
    total_badge: 0,
    columns: 1,
    partner_count: 0,
    category_count: 0,
    recovery_window_days: 30,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function privacyEntryLayout(
  claim: PrivacyEntryClaim,
): PrivacyEntrySection[][] {
  const v = validatePrivacyEntryClaim(claim);
  if (!v.ok || !claim.enabled) return [];
  const rows: PrivacyEntrySection[][] = [];
  for (let i = 0; i < claim.sections.length; i += claim.columns) {
    rows.push(claim.sections.slice(i, i + claim.columns));
  }
  return rows;
}

export function privacyEntrySummary(claim: PrivacyEntryClaim): string {
  const v = validatePrivacyEntryClaim(claim);
  if (!v.ok || !claim.enabled) return "";
  if (!claim.signed_in) return "隐私·未登录·原始数据不卖不筛·共享未开通";
  if (claim.aggregate_consent) {
    return "隐私·已登录·脱敏聚合已同意可撤销·原始数据不卖";
  }
  return "隐私·已登录·聚合未同意·原始数据不卖不筛";
}

export interface PlanPrivacyEntryOpts {
  signedIn?: boolean;
  aggregateConsent?: boolean;
  columns?: number;
  reducedMotion?: boolean;
}

const PLAN_KEYS = new Set([
  "signedIn", "aggregateConsent", "columns", "reducedMotion",
]);

export function planCockpitPrivacyEntry(
  opts: PlanPrivacyEntryOpts = {},
): PrivacyEntryClaim {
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
    && !isIntIn(opts.columns, PRIVACY_ENTRY_LIMITS.columns_min,
      PRIVACY_ENTRY_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if (defects.length > 0) throw new Error(defects.join(","));
  const claim = currentPrivacyEntryClaim();
  if (opts.columns !== undefined) claim.columns = opts.columns;
  if (opts.signedIn) {
    claim.signed_in = true;
    // 登录后除数据共享外解锁(共享未开通恒灰锁);访客规划
    // 不解锁、不替本人同意聚合。
    for (const s of claim.sections) {
      if (s.id !== "data-sharing") s.locked = false;
    }
    if (opts.aggregateConsent) claim.aggregate_consent = true;
  }
  if (opts.reducedMotion) claim.enabled = false;
  return claim;
}
