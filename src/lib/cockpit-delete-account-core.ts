// Cockpit delete-account core — 删除账号面 + 严格校验
// (对齐 James 2026-12-23 用户仓生命周期定版:主动删号/注销
// 保留 30 天可恢复、到期再删腾免费空间;退费/到期先降级
// 不立刻删、不随意删用户数据;2026-12-15 鉴权定版 OAuth
// 主路、scope 只读起步唯一 mcp:read、凭证值永不进聊天).
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed, no real account data,
// no deletion ever executed or claimed executed here.
export const DELETE_ACCOUNT_SECTION_IDS = [
  "delete-request", "consequences", "export-data", "restore-window",
] as const;
export type DeleteAccountSectionId =
  (typeof DELETE_ACCOUNT_SECTION_IDS)[number];

export const DELETE_ACCOUNT_LABELS_ZH:
  Record<DeleteAccountSectionId, string> = {
  "delete-request": "删除申请",
  "consequences": "删除后果",
  "export-data": "数据导出",
  "restore-window": "恢复窗口",
};

export const DELETE_ACCOUNT_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 3996,
  columns_min: 1, columns_max: 4,
  recovery_window_days: 30,
  days_remaining_max: 30,
  confirmation_steps_min: 2, confirmation_steps_max: 5,
  export_format_count_min: 1, export_format_count_max: 8,
} as const;

export interface DeleteAccountSection {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface DeleteAccountClaim {
  enabled: boolean;
  signed_in: boolean;
  identity_verified: boolean;
  primary_method: string;
  scope: string;
  write_scope_enabled: boolean;
  credential_in_chat: boolean;
  confirmation_required: boolean;
  export_offered: boolean;
  immediate_delete: boolean;
  delete_on_refund: boolean;
  delete_on_expiry: boolean;
  downgrade_on_expiry: boolean;
  warehouse_deleted: boolean;
  active_section: string;
  sections: DeleteAccountSection[];
  total_badge: number;
  columns: number;
  deletion_requested: boolean;
  deletion_pending: boolean;
  recovery_window_days: number;
  days_remaining: number;
  confirmation_steps: number;
  export_format_count: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface DeleteAccountVerdict {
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
  "enabled", "signed_in", "identity_verified", "primary_method",
  "scope", "write_scope_enabled", "credential_in_chat",
  "confirmation_required", "export_offered", "immediate_delete",
  "delete_on_refund", "delete_on_expiry", "downgrade_on_expiry",
  "warehouse_deleted", "active_section", "sections", "total_badge",
  "columns", "deletion_requested", "deletion_pending",
  "recovery_window_days", "days_remaining", "confirmation_steps",
  "export_format_count", "facade_ready", "accepted", "purchasable",
  "price",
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

export function validateDeleteAccountClaim(
  input: unknown,
): DeleteAccountVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-plain-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "identity_verified", "write_scope_enabled",
    "credential_in_chat", "confirmation_required", "export_offered",
    "immediate_delete", "delete_on_refund", "delete_on_expiry",
    "downgrade_on_expiry", "warehouse_deleted", "deletion_requested",
    "deletion_pending", "facade_ready", "accepted", "purchasable",
  ] as const;
  for (const k of boolKeys) {
    if (typeof input[k] !== "boolean") defects.push(`not-boolean:${k}`);
  }
  // 钉死护栏:OAuth 主路、只读 scope、写权限/凭证进聊天拒;
  // 删号须确认+先给导出机会;不立刻删、退费/到期不删先降级;
  // 仓未真删不冒充已删(到期删除未执行)。
  if (input.primary_method !== "oauth") defects.push("primary-method-not-oauth");
  if (input.scope !== "mcp:read") defects.push("scope-not-mcp-read");
  if (input.write_scope_enabled !== false) defects.push("write-scope-claimed");
  if (input.credential_in_chat !== false) {
    defects.push("credential-in-chat-claimed");
  }
  if (input.confirmation_required !== true) {
    defects.push("confirmation-not-required");
  }
  if (input.export_offered !== true) defects.push("export-not-offered");
  if (input.immediate_delete !== false) defects.push("immediate-delete-claimed");
  if (input.delete_on_refund !== false) defects.push("delete-on-refund-claimed");
  if (input.delete_on_expiry !== false) defects.push("delete-on-expiry-claimed");
  if (input.downgrade_on_expiry !== true) {
    defects.push("downgrade-on-expiry-not-set");
  }
  if (input.warehouse_deleted !== false) {
    defects.push("warehouse-deleted-claimed");
  }
  if (input.facade_ready !== false) defects.push("facade-ready-claimed");
  if (input.accepted !== false) defects.push("accepted-claimed");
  if (input.purchasable !== false) defects.push("purchasable-claimed");
  if (input.price !== null) defects.push("price-not-null");
  // 恢复窗口恒 30 天(主动删号保留 30 天可恢复定版)。
  if (input.recovery_window_days
    !== DELETE_ACCOUNT_LIMITS.recovery_window_days) {
    defects.push("recovery-window-not-30");
  }

  if (!isIntIn(input.columns, DELETE_ACCOUNT_LIMITS.columns_min,
    DELETE_ACCOUNT_LIMITS.columns_max)) defects.push("columns-out-of-range");
  if (!isIntIn(input.total_badge, 0, DELETE_ACCOUNT_LIMITS.total_badge_max)) {
    defects.push("total-badge-out-of-range");
  }
  if (!isIntIn(input.days_remaining, 0,
    DELETE_ACCOUNT_LIMITS.days_remaining_max)) {
    defects.push("days-remaining-out-of-range");
  }
  if (!isIntIn(input.confirmation_steps,
    DELETE_ACCOUNT_LIMITS.confirmation_steps_min,
    DELETE_ACCOUNT_LIMITS.confirmation_steps_max)) {
    defects.push("confirmation-steps-out-of-range");
  }
  if (!isIntIn(input.export_format_count,
    DELETE_ACCOUNT_LIMITS.export_format_count_min,
    DELETE_ACCOUNT_LIMITS.export_format_count_max)) {
    defects.push("export-format-count-out-of-range");
  }

  // 四节顺序/标签钉死,徽章和对版;删除后果恒可见(访客也须
  // 先看清后果,不藏后果冒充可删)。
  let badgeSum = 0;
  let activeLocked: boolean | null = null;
  const sections = input.sections;
  if (!Array.isArray(sections)
    || sections.length !== DELETE_ACCOUNT_SECTION_IDS.length) {
    defects.push("sections-not-exactly-four");
  } else {
    sections.forEach((s, i) => {
      if (!isPlainObject(s)) { defects.push(`section-not-object:${i}`); return; }
      checkKeys(s, SECTION_KEYS, defects, `section${i}:`);
      const wantId = DELETE_ACCOUNT_SECTION_IDS[i];
      if (s.id !== wantId) defects.push(`section-id-order:${i}`);
      if (s.label_zh !== DELETE_ACCOUNT_LABELS_ZH[wantId]) {
        defects.push(`section-label-mismatch:${i}`);
      }
      if (typeof s.locked !== "boolean") {
        defects.push(`section-not-boolean-locked:${i}`);
      }
      if (!isIntIn(s.badge_count, DELETE_ACCOUNT_LIMITS.badge_count_min,
        DELETE_ACCOUNT_LIMITS.badge_count_max)) {
        defects.push(`section-badge-out-of-range:${i}`);
      } else {
        badgeSum += s.badge_count as number;
      }
      if (s.id === input.active_section && typeof s.locked === "boolean") {
        activeLocked = s.locked;
      }
      if (wantId === "consequences" && s.locked !== false) {
        defects.push("consequences-not-visible");
      }
    });
    if (isIntIn(input.total_badge, 0, DELETE_ACCOUNT_LIMITS.total_badge_max)
      && input.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }

  const active = input.active_section;
  if (!(DELETE_ACCOUNT_SECTION_IDS as readonly string[])
    .includes(active as string)) {
    defects.push("active-section-unknown");
  }
  if (activeLocked === true) defects.push("active-section-locked");

  // 未登录访客:只许看删除后果,不冒充已核验/已申请/待删除
  // (没账号不冒充能删号)。
  if (input.signed_in === false) {
    if (active !== "consequences") defects.push("guest-active-not-consequences");
    if (input.identity_verified !== false) {
      defects.push("guest-identity-verified-claimed");
    }
    if (input.deletion_requested !== false) {
      defects.push("guest-deletion-requested-claimed");
    }
    if (input.deletion_pending !== false) {
      defects.push("guest-deletion-pending-claimed");
    }
  }
  // 申请与待删除对版:申请了恒待删除进 30 天窗口,没申请恒
  // 不待删除;申请恒须先核验身份(未核验冒充已申请拒)。
  if (input.deletion_requested === true) {
    if (input.identity_verified !== true) {
      defects.push("deletion-requested-without-identity");
    }
    if (input.deletion_pending !== true) {
      defects.push("deletion-requested-not-pending");
    }
  }
  if (input.deletion_requested === false
    && input.deletion_pending !== false) {
    defects.push("deletion-pending-without-request");
  }
  // 待删除与剩余天数对版:待删除恒 1..30 天内可恢复,
  // 不待删除恒 0(过期/未删不冒充还能恢复)。
  if (input.deletion_pending === true
    && isIntIn(input.days_remaining, 0,
      DELETE_ACCOUNT_LIMITS.days_remaining_max)
    && (input.days_remaining as number) < 1) {
    defects.push("deletion-pending-zero-days");
  }
  if (input.deletion_pending === false && input.days_remaining !== 0) {
    defects.push("deletion-not-pending-with-days");
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentDeleteAccountClaim(): DeleteAccountClaim {
  return {
    enabled: true,
    signed_in: false,
    identity_verified: false,
    primary_method: "oauth",
    scope: "mcp:read",
    write_scope_enabled: false,
    credential_in_chat: false,
    confirmation_required: true,
    export_offered: true,
    immediate_delete: false,
    delete_on_refund: false,
    delete_on_expiry: false,
    downgrade_on_expiry: true,
    warehouse_deleted: false,
    active_section: "consequences",
    sections: [
      { id: "delete-request", label_zh: "删除申请", locked: true, badge_count: 0 },
      { id: "consequences", label_zh: "删除后果", locked: false, badge_count: 0 },
      { id: "export-data", label_zh: "数据导出", locked: true, badge_count: 0 },
      { id: "restore-window", label_zh: "恢复窗口", locked: true, badge_count: 0 },
    ],
    total_badge: 0,
    columns: 1,
    deletion_requested: false,
    deletion_pending: false,
    recovery_window_days: 30,
    days_remaining: 0,
    confirmation_steps: 3,
    export_format_count: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function deleteAccountLayout(
  claim: DeleteAccountClaim,
): DeleteAccountSection[][] {
  const v = validateDeleteAccountClaim(claim);
  if (!v.ok || !claim.enabled) return [];
  const rows: DeleteAccountSection[][] = [];
  for (let i = 0; i < claim.sections.length; i += claim.columns) {
    rows.push(claim.sections.slice(i, i + claim.columns));
  }
  return rows;
}

export function deleteAccountSummary(claim: DeleteAccountClaim): string {
  const v = validateDeleteAccountClaim(claim);
  if (!v.ok || !claim.enabled) return "";
  if (!claim.signed_in) return "删除账号·未登录·先看删除后果·30天可恢复";
  if (claim.deletion_pending) {
    return `删除账号·待删除·剩${claim.days_remaining}天可恢复`;
  }
  return "删除账号·已登录·须确认核验·先导出·不立刻删";
}

export interface PlanDeleteAccountOpts {
  signedIn?: boolean;
  requestDeletion?: boolean;
  columns?: number;
  reducedMotion?: boolean;
}

const PLAN_KEYS = new Set([
  "signedIn", "requestDeletion", "columns", "reducedMotion",
]);

export function planCockpitDeleteAccount(
  opts: PlanDeleteAccountOpts = {},
): DeleteAccountClaim {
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
  for (const k of ["signedIn", "requestDeletion", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      defects.push(`not-boolean:${k}`);
    }
  }
  if (opts.columns !== undefined
    && !isIntIn(opts.columns, DELETE_ACCOUNT_LIMITS.columns_min,
      DELETE_ACCOUNT_LIMITS.columns_max)) {
    defects.push("columns-out-of-range");
  }
  if (defects.length > 0) throw new Error(defects.join(","));
  const claim = currentDeleteAccountClaim();
  if (opts.columns !== undefined) claim.columns = opts.columns;
  if (opts.signedIn) {
    claim.signed_in = true;
    // 登录后四节全解锁;访客规划不解锁、不申请、不待删除。
    for (const s of claim.sections) s.locked = false;
    if (opts.requestDeletion) {
      claim.identity_verified = true;
      claim.deletion_requested = true;
      claim.deletion_pending = true;
      claim.days_remaining = 30;
      claim.active_section = "restore-window";
    }
  }
  if (opts.reducedMotion) claim.enabled = false;
  return claim;
}
